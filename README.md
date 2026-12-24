# AutoContinue 3.0.0

A browser extension that automates continuation of ChatGPT conversations.

## Features

- Automatic continuation, periodic review and recovery.
- Configurable stop conditions and prompts.
- Separate counters for continuation, review and recovery.
- Local settings, no telemetry or external network requests by the extension.

## Interface

The main popup shows the current status, three message counters and the Start/Stop control. Settings provides editable prompts, review and recovery intervals, and independently selectable stop conditions.

| Main popup | Settings |
| --- | --- |
| <img src="docs/images/main.png" width="336" alt="AutoContinue main popup"> | <img src="docs/images/settings.png" width="336" alt="AutoContinue settings, full scrollable view"> |

Previews rendered from the release HTML and CSS with simulated default settings. The settings preview shows the full scrollable content.

## Installation in Microsoft Edge (ZIP)

1. Open the repository's **Releases** section and download the AutoContinue 3.0.0 Edge installation ZIP (not the GitHub source archive).
2. Right-click the ZIP in Windows File Explorer and select **Extract All**. Extract it to a permanent folder.
3. Open Microsoft Edge and enter `edge://extensions/` in the address bar.
4. Enable **Developer mode**.
5. Click **Load unpacked** and select the extracted folder that directly contains `manifest.json`.
6. Open the Extensions menu in the Edge toolbar and pin AutoContinue if desired.
7. Open or refresh a conversation at [chatgpt.com](https://chatgpt.com/), open AutoContinue and click **Start**.

Edge does not load an unpacked extension directly from a ZIP. Keep the extracted folder in place while the extension is installed.

To update, stop automation, replace the files in the extracted folder with the new release, click **Reload** on the extension card at `edge://extensions/`, and refresh the ChatGPT tab.

## Usage

Open a ChatGPT conversation, open the extension popup and select **Start**. Select **Stop** to end automation. Configure prompts, intervals and stop conditions in Settings.

## Limitations

Background operation depends on browser scheduling. Closed browsers and discarded tabs are unsupported. A reload after a service worker restart may require manual Start. Live compatibility can change when ChatGPT updates its interface.

## Development

Run `node --test tests/*.test.cjs` for automated logic tests. Browser tests require the dependencies in `tests/requirements.txt` and Chromium. See [release checklist](docs/RELEASE-CHECKLIST.md).

Third-party license notices are in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt). No additional project-wide license is specified.
