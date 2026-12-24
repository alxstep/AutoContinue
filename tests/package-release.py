"""Build a minimal installable archive, retaining attribution."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'manifest.json').read_text())
files = {'manifest.json', 'README.md', 'THIRD_PARTY_LICENSES.txt',
         'docs/RELEASE-CHECKLIST.md',
         'panel.html', 'panel.css', 'panel.js', 'engine.js'}
files.add(manifest['background']['service_worker'])
for script in manifest['content_scripts']:
    files.update(script['js'])
assert manifest['action']['default_popup'] in files
with ZipFile(sys.argv[1], 'w', ZIP_DEFLATED) as archive:
    for name in sorted(files):
        archive.write(root / name, 'AutoContinue/' + name)
with ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None
    assert set(archive.namelist()) == {'AutoContinue/' + name for name in files}
print(f'Packaged {len(files)} files; version {manifest["version"]}')
