"""Create an external SHA-256 manifest of the packaged Windows application."""
import hashlib
import json
import sys
from pathlib import Path

root = Path(sys.argv[1])
output = Path(sys.argv[2])
version = sys.argv[3]
files = {}
for file in sorted(root.rglob("*")):
    if file.is_symlink():
        raise ValueError("Unexpected link in packaged application")
    if file.is_file():
        with file.open("rb") as source:
            files[file.relative_to(root).as_posix()] = hashlib.file_digest(source, "sha256").hexdigest()
if "resources/app.asar" not in files or "Ad Overlay Studio.exe" not in files:
    raise ValueError("Packaged application is incomplete")
output.write_text(json.dumps({"schema": 1, "version": version, "files": files}, sort_keys=True) + "\n", encoding="utf-8")
