"""Run local DOM fixtures in real Chromium without file URL navigation."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('BROWSER'),
        headless=True, timeout=10000,
    )
    try:
        page = browser.new_page()
        page.route('**/*', lambda route: route.abort())
        page.set_content('<main id="fixture"></main><pre id="result"></pre>')
        for name in ('policy.js', 'adapter.js', 'indicator.js', 'tests/browser.js'):
            page.add_script_tag(content=(root / name).read_text(encoding='utf-8'))
        lines = page.locator('#result').inner_text(timeout=5000).splitlines()
        print('\n'.join(lines))
        if len(lines) != 9 or not all(line.startswith('PASS ') for line in lines):
            raise SystemExit('Browser checks incomplete or failed')
    finally:
        browser.close()
