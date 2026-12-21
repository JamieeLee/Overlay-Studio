"""Verify curated Nightly history without exposing commit subjects."""
import importlib.util
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("nightly_notes", Path(__file__).resolve().parents[1] / "tools/nightly-notes.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def fake_git(*args):
    if args[0] == "log":
        return "a\nb"
    if args[0] == "show":
        return "Consolidate release documentation." if args[-1] == "b" else ""
    if args[0] == "diff":
        return "+++ b/CHANGELOG.md\n+- Improve update validation.\n+- Improve update validation."
    raise AssertionError(args)

with patch.object(module, "git", side_effect=fake_git):
    assert module.notes_between("old", "new") == ["Improve update validation.", "Consolidate release documentation."]
with patch.object(module, "git", return_value=""):
    assert module.notes_between("old", "new") == ["Maintenance build. No new user-facing changelog entries."]
print("Curated nightly notes and maintenance fallback passed.")

current = {"run_number": 56, "head_sha": "current"}
def run(number, branch="nightly", status="completed", conclusion="success"):
    return {"run_number": number, "head_sha": str(number), "head_branch": branch, "status": status, "conclusion": conclusion}
with patch.object(module, "ancestor", return_value=True), patch.object(module, "notes_between", return_value=["Verified change."]):
    sections = module.make_sections(current, [run(55), run(54, conclusion="failure"), run(53, branch="dev"), run(52, status="in_progress"), run(51)])
    assert [section["heading"] for section in sections] == ["Nightly #56 · since #55", "Nightly #55 · since #51"]
print("Local filtering of workflow history passed.")

# Request fresh workflow metadata without changing authentication or artifact validation.
import json
import tempfile
with tempfile.TemporaryDirectory() as directory:
    output = Path(directory) / "notes.json"
    with patch.dict(module.os.environ, {"GITHUB_RUN_NUMBER": "57", "GITHUB_SHA": "current", "GITHUB_REPOSITORY": "owner/repo", "GH_TOKEN": "test-token"}), patch.object(module.sys, "argv", ["nightly-notes.py", str(output)]), patch.object(module.urllib.request, "urlopen") as open_url:
        open_url.return_value.__enter__.return_value.read.return_value = json.dumps({"workflow_runs": []})
        module.main()
        request = open_url.call_args.args[0]
        assert request.get_header("Cache-control") == "no-cache"
        assert request.full_url.endswith("/runs?per_page=100")
        assert json.loads(output.read_text(encoding="utf-8"))[0]["heading"] == "Nightly #57"
print("Nightly history cache revalidation passed.")

# New numbering: prior published 76; 77 may pass or fail during transition.
def candidate(raw):
    return {"run_number": raw, "head_sha": str(raw)}
assert module.assign_numbers(candidate(78), [run(76), run(77)]) == 78
assert module.assign_numbers(candidate(78), [run(76), run(77, conclusion="failure")]) == 77
rows = [run(76), run(77), run(78, conclusion="failure"), run(79, conclusion="cancelled")]
assert module.assign_numbers(candidate(80), rows) == 78
rows.append(run(80))
assert module.assign_numbers(candidate(81), rows) == 79
with patch.object(module, "ancestor", return_value=True), patch.object(module, "notes_between", return_value=["Verified change."]):
    assert module.make_sections(candidate(81) | {"nightly_number": 79}, rows)[0]["heading"] == "Nightly #79 · since #78"
for invalid in ([run(76), run(78)], [run(76), run(77), run(78, status="in_progress")], [run(76), run(77), run(78), run(79)]):
    try:
        module.assign_numbers(candidate(79), invalid)
    except ValueError:
        pass
    else:
        raise AssertionError("Missing, pending or superseded workflow must not consume a version")
# More than one page and a successful earlier attempt with a failed rerun.
old = [run(n) for n in range(76, 80)]
new = [run(n, conclusion="failure") for n in range(179, 79, -1)]
new[0].update(id=999, run_attempt=2)
with patch.dict(module.os.environ, {"GITHUB_REPOSITORY": "owner/repo"}), patch.object(module, "fetch_json", side_effect=[{"workflow_runs": new}, {"workflow_runs": old}, run(179)]) as fetch:
    history = module.history(candidate(180))
    assert fetch.call_count == 3
    assert module.assign_numbers(candidate(180), history) == 81
print("Gapless successful Nightly numbering, cancelled/failed retries, pagination, and earlier successful reruns passed.")
