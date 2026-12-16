"""Bundle changes between successful nightly builds, including skipped builds.
Use curated release-note trailers or changelog additions, never raw commit subjects.
"""
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

def git(*args):
    return subprocess.check_output(["git", *args], encoding="utf-8").strip()

def ancestor(a, b):
    return subprocess.run(["git", "merge-base", "--is-ancestor", a, b],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0

def notes_between(older, newer):
    notes = []
    commits = git("log", "--first-parent", "--reverse", "--format=%H", older + ".." + newer)
    for commit in commits.splitlines():
        curated = git("show", "-s", "--format=%(trailers:key=Nightly-Note,valueonly)", commit)
        if curated:
            entries = curated.splitlines()
        else:
            diff = git("diff", commit + "^", commit, "--", "CHANGELOG.md")
            entries = [line[3:] for line in diff.splitlines() if line.startswith("+- ")]
        for entry in entries:
            entry = entry.strip().replace("**", "").replace("`", "")
            if entry and entry not in notes:
                notes.append(entry)
    return notes or ["Maintenance build. No new user-facing changelog entries."]

def make_sections(current, previous):
    chain = [current]
    eligible = (run for run in previous if run.get("head_branch") == "nightly" and run.get("status") == "completed" and run.get("conclusion") == "success")
    for run in sorted(eligible, key=lambda x: x["run_number"], reverse=True):
        if run["run_number"] < chain[-1]["run_number"] and ancestor(run["head_sha"], chain[-1]["head_sha"]):
            chain.append(run)
        if len(chain) >= 9:
            break
    sections = []
    for newer, older in zip(chain, chain[1:]):
        notes = notes_between(older["head_sha"], newer["head_sha"])
        sections.append({"heading": f'Nightly #{newer["run_number"]} · since #{older["run_number"]}', "notes": notes})
    if not sections:
        sections.append({"heading": f'Nightly #{current["run_number"]}', "notes": ["Previous successful build history unavailable; see the bundled project changelog below."]})
    return sections

def main():
    current = {"run_number": int(os.environ["GITHUB_RUN_NUMBER"]), "head_sha": os.environ["GITHUB_SHA"]}
    repo = os.environ["GITHUB_REPOSITORY"]
    url = f"https://api.github.com/repos/{repo}/actions/workflows/nightly.yml/runs?per_page=100"
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json", "User-Agent": "Ad-Overlay-Studio-CI", "Cache-Control": "no-cache"})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            runs = json.load(response)["workflow_runs"]
        sections = make_sections(current, runs)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        print("Nightly history unavailable:", type(error).__name__, file=sys.stderr)
        sections = make_sections(current, [])
    Path(sys.argv[1]).write_text(json.dumps(sections, ensure_ascii=False), encoding="utf-8")

if __name__ == "__main__":
    main()
