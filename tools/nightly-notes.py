"""Bundle changes between successful nightly builds, including skipped builds.
Use curated release-note trailers or changelog additions, never raw commit subjects.
"""
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

# Existing published numbers remain immutable. Run 77 still used the old scheme.
NUMBERING_ANCHOR = 76
NUMBERING_START = 78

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
        sections.append({"heading": f'Nightly #{newer.get("nightly_number", newer["run_number"])} · since #{older.get("nightly_number", older["run_number"])}', "notes": notes})
    if not sections:
        sections.append({"heading": f'Nightly #{current.get("nightly_number", current["run_number"])}', "notes": ["Previous successful build history unavailable; see the bundled project changelog below."]})
    return sections

def success(run):
    return run.get("head_branch") == "nightly" and run.get("status") == "completed" and run.get("conclusion") == "success"

def assign_numbers(current, runs):
    """Fail closed on incomplete history. Only successful prior Nightlies consume versions."""
    raw = current["run_number"]
    if raw < NUMBERING_START:
        current["nightly_number"] = raw
        return raw
    prior = {run["run_number"]: run for run in runs if NUMBERING_ANCHOR <= run["run_number"] < raw}
    if len(prior) != raw - NUMBERING_ANCHOR or not success(prior.get(NUMBERING_ANCHOR, {})):
        raise ValueError("Nightly numbering history is incomplete; retry instead of guessing a version.")
    if any(run.get("status") != "completed" for run in prior.values()):
        raise ValueError("An earlier workflow is still unresolved; retry after it completes.")
    if any(success(run) for run in runs if run["run_number"] >= raw):
        raise ValueError("A successful Nightly already exists at or after this workflow; use a new run.")
    number = NUMBERING_ANCHOR
    prior[NUMBERING_ANCHOR]["nightly_number"] = number
    for run_number in range(NUMBERING_ANCHOR + 1, raw):
        run = prior[run_number]
        if success(run):
            number += 1
            run["nightly_number"] = number
    current["nightly_number"] = number + 1
    return number + 1

def fetch_json(url):
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json", "User-Agent": "Twitch-Overlay-CI", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)

def history(current):
    repo = os.environ["GITHUB_REPOSITORY"]
    api = f"https://api.github.com/repos/{repo}/actions"
    url = api + "/workflows/nightly.yml/runs?per_page=100"
    runs = fetch_json(url)["workflow_runs"]
    if current["run_number"] >= NUMBERING_START:
        # Do not let the first 100 results or expired installer artifacts reset numbering.
        page = 1
        while runs and min(run["run_number"] for run in runs) > NUMBERING_ANCHOR:
            page += 1
            batch = fetch_json(url + f"&page={page}")["workflow_runs"]
            if not batch or min(run["run_number"] for run in batch) >= min(run["run_number"] for run in runs):
                raise ValueError("Nightly workflow history is incomplete.")
            runs.extend(batch)
        # GitHub reruns can replace a previously successful conclusion. Preserve
        # the earlier successful attempt's numbering even if a rerun failed.
        for run in runs:
            if run["run_number"] < NUMBERING_ANCHOR or run.get("head_branch") != "nightly":
                continue
            for attempt in range(1, run.get("run_attempt", 1)):
                past = fetch_json(api + f'/runs/{run["id"]}/attempts/{attempt}')
                if success(past):
                    run.update(status="completed", conclusion="success")
                    break
    return runs

def main():
    current = {"run_number": int(os.environ["GITHUB_RUN_NUMBER"]), "head_sha": os.environ["GITHUB_SHA"]}
    try:
        runs = history(current)
        number = assign_numbers(current, runs)
        sections = make_sections(current, runs)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        if current["run_number"] >= NUMBERING_START:
            raise SystemExit("Cannot safely assign Nightly version: " + str(error)) from error
        print("Nightly history unavailable:", type(error).__name__, file=sys.stderr)
        number = current["run_number"]
        sections = make_sections(current, [])
    Path(sys.argv[1]).write_text(json.dumps(sections, ensure_ascii=False), encoding="utf-8")
    if len(sys.argv) > 2:
        Path(sys.argv[2]).write_text(str(number), encoding="ascii")

if __name__ == "__main__":
    main()
