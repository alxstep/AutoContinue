# Architecture
The content script owns the running state; the background alarm wakes existing tabs. A session checkpoint detects reloads and deliberately requires manual restart rather than risking duplicate sends. It stores only path, count and pending flag in tab session storage. This is not automatic resumption. The popup and policy interfaces remain unchanged. Browser integration and background throttling remain unverified.

## 2.2.0
The worker hosts the pure decision engine. The page owns DOM observation, send confirmation and the per-document execution lock. Worker requests carry operational counters, settings and a status marker, not response text. The worker is stateless between decisions. Reload still requires manual restart; no automatic replay of uncertain sends. Full worker-owned session lifecycle remains pending.

## 2.3 session checkpoints
The service worker owns tab-scoped checkpoints in chrome.storage.session. Reload recovery is conservative: a stable consumed response identifier and matching conversation path are required. Pending sends or draft insertion are never replayed. Checkpoints contain operational identifiers and counters, not conversation text. Browser restart clears session storage. Current settings are reloaded on recovery.

## 2.4.0 page modules

The content script loads adapter.js (DOM access and composer operations), indicator.js (presentation), then page.js (session orchestration). Existing policy and session modules remain unchanged in responsibility. Module smoke tests use a simulated DOM; they do not establish live browser compatibility.

Lifecycle integration tests exercise the actual page controller with simulated browser APIs and adapter. They do not replace live browser tests.
