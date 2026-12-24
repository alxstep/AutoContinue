importScripts('policy.js', 'engine.js');
async function arm() {
    if (!await chrome.alarms.get('heartbeat')) {
        await chrome.alarms.create('heartbeat', { periodInMinutes: 0.5 });
    }
}
function armSafely() {
    return arm().catch(() => {});
}
chrome.runtime.onInstalled.addListener(armSafely);
chrome.runtime.onStartup.addListener(armSafely);
armSafely();
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name !== 'heartbeat')
        return;
    try {
        const tabs = await chrome.tabs.query({ url: 'https://chatgpt.com/*' });
        await Promise.allSettled(tabs.filter(tab => !tab.discarded && Number.isSafeInteger(tab.id) && tab.id >= 0).map(tab => chrome.tabs.sendMessage(tab.id, { action: 'wake' })));
    } catch (_) { /* Retry on the next heartbeat. */ }
});
const sessionQueues = new Map();
// Fail closed while this worker survives even if both storage operations fail.
const invalidated = new Set();
// A restarted worker cannot distinguish a failed stop from a valid checkpoint.
const authorized = new Set();
function serializeSession(key, operation) {
    const next = (sessionQueues.get(key) || Promise.resolve()).catch(() => {}).then(operation);
    sessionQueues.set(key, next);
    const cleanup = () => { if (sessionQueues.get(key) === next) sessionQueues.delete(key); };
    next.then(cleanup, cleanup);
    return next;
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (!message || !['engine:decide', 'session:get', 'session:put', 'session:clear'].includes(message.action))
        return;
    if ((!Number.isSafeInteger(sender?.tab?.id) || sender.tab.id < 0) || !sender.url?.startsWith('https://chatgpt.com/') || sender.frameId !== 0) {
        reply({ error: 'Invalid sender' });
        return;
    }
    if (message.action.startsWith('session:')) {
        const key = `session:${sender.tab.id}`;
        serializeSession(key, async () => {
            if (message.action === 'session:get')
                return (invalidated.has(key) || !authorized.has(key)) ? null : (await chrome.storage.session.get(key))[key] || null;
            if (message.action === 'session:clear') {
                invalidated.add(key);
                authorized.delete(key);
                // Invalidate the checkpoint before deletion so a failed remove cannot revive it.
                try { await chrome.storage.session.set({ [key]: null }); }
                catch (_) { /* Still attempt removal if writing is unavailable. */ }
                await chrome.storage.session.remove(key);
                invalidated.delete(key);
            }
            else {
                const c = message.checkpoint;
                if (!c || typeof c.path !== "string" || !c.path.startsWith("/") || ![c.count, c.failures, c.tries].every(n => Number.isSafeInteger(n) && n >= 0) || ![c.consumed, c.assessed].every(v => v === null || typeof v === "string") || typeof c.pending !== "boolean" || typeof c.unsafe !== "boolean")
                    throw Error("Invalid checkpoint");
                const { path, count, failures, tries, consumed, assessed, pending, unsafe } = c;
                let stats = null;
                if (c.stats != null) {
                    const { continue: continuation, review, recovery } = c.stats;
                    if (![continuation, review, recovery].every(n => Number.isSafeInteger(n) && n >= 0) || continuation + review + recovery > count) throw Error("Invalid statistics");
                    stats = { continue: continuation, review, recovery };
                }
                await chrome.storage.session.set({ [key]: { path, count, failures, tries, consumed, assessed, pending, unsafe, stats } });
                invalidated.delete(key);
                authorized.add(key);
            }
            return true;
        }).then(reply, () => reply({ error: 'Checkpoint unavailable' }));
        return true;
    }
    try {
        reply(ACEngine.decide({ ...message.input, settings: AC.settings(message.input.settings) }, AC));
    }
    catch (_) {
        reply({ error: 'Decision unavailable' });
    }
});
chrome.tabs.onRemoved.addListener(id => serializeSession(`session:${id}`, async () => {
    const key = `session:${id}`;
    invalidated.delete(key);
    authorized.delete(key);
    await chrome.storage.session.remove(key);
}).catch(() => {}));
