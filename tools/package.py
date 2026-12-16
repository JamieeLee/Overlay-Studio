"""Build a release archive using only explicitly allowed public project files."""
from pathlib import Path
import re
import sys
import zipfile
root = Path(__file__).resolve().parent.parent
version = (root / 'VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+(?:\.\d+)?', version):
    raise SystemExit('Invalid VERSION')
output = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / f'Ad_Overlay_Studio_v{version}.zip'
files = [root / name for name in ('Setup.html', 'README.md', 'CHANGELOG.md', 'LICENSE', 'VERSION')]
for folder, suffix in [('css', '.css'), ('js', '.js'), ('src', '.js'), ('src', '.html'), ('tests', '.cjs'), ('tests', '.txt'), ('tools', '.py'), ('desktop', '.cjs'), ('desktop', '.js')]:
    files.extend(sorted((root / folder).glob('*' + suffix)))
if (root / 'package.json').exists():
    files.append(root / 'package.json')
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for file in files:
        archive.write(file, file.relative_to(root).as_posix())
print(output)
