# Release checklist

- Verify logic tests, browser DOM tests and popup tests.
- Verify installed MV3 extension, live foreground/background and minimized operation, independent tabs, worker restart and stop/reload behavior.
- Confirm runtime permissions are limited to storage, alarms and ChatGPT host access.
- Preserve third-party license notices.
- Build the installable archive with `python tests/package-release.py OUTPUT.zip`.

Installed MV3 automation checks and final live Edge verification remain outstanding. Simulated tests do not establish live compatibility.
