(() => {
    const { editor, generating, send, draft, normalize, latest, readMarker, insert } = ACAdapter;
    let run = null, status = 'Idle', count = 0, mode = 'idle', locked = false;
    let clearing = false, stopRequested = false;
    const emptyStats = () => ({ continue: 0, review: 0, recovery: 0 });
    let stats = emptyStats();
    let initialized = false, writes = Promise.resolve(), lastWrite = null;
    function persist() { const message = run ? { action: 'session:put', checkpoint: ACSession.checkpoint(run, count) } : { action: 'session:clear' }; const key = JSON.stringify(message); if (lastWrite === key) return writes; lastWrite = key; writes = writes.catch(() => { }).then(async () => { const result = await chrome.runtime.sendMessage(message); if (result !== true)
        throw Error('Checkpoint unavailable'); }); const current = writes; current.catch(() => { if (writes === current) lastWrite = null; }); return writes; }
    async function initialize() { try {
        const saved = await chrome.runtime.sendMessage({ action: 'session:get' });
        if (saved?.error)
            throw Error(saved.error);
        if (saved && !clearing && !stopRequested) {
            count = 0;
            const settings = AC.settings((await chrome.storage.local.get('settings')).settings);
            if (stopRequested) return;
            run = ACSession.restore(saved, location.pathname, settings);
            if (run) {
                count = saved.count;
                stats = run.stats = run.stats || emptyStats();
                status = 'Resumed';
                mode = 'waiting';
            }
            else {
                status = 'Reloaded; inspect conversation and restart';
                mode = 'error';
                await persist();
            }
        }
    }
    catch (e) {
        status = 'Checkpoint unavailable; restart manually';
        mode = 'error';
    }
    finally {
        initialized = true;
        paint();
        tick();
    } }
    function paint() { ACIndicator.paint(status, mode, count); }
    function state(s, m) { status = s; mode = m; paint(); persist(); }
    function clearStopped() { if (!clearing) return; persist().then(() => { clearing = false; }, () => { status = 'Checkpoint cleanup failed; retrying'; mode = 'error'; paint(); }); }
    function stop(s = 'Stopped', m = 'idle') { stopRequested = true; run = null; clearing = true; status = s; mode = m; paint(); clearStopped(); }
    async function tick() { if (!initialized || !run || locked) {
        if (!run) {
            paint();
            clearStopped();
        }
        return;
    } locked = true; const r = run; try {
        if (location.pathname !== r.path) {
            if (r.path === '/' && r.pending && location.pathname.startsWith('/c/'))
                r.path = location.pathname;
            else
                return stop('Conversation changed');
        }
        const t = latest();
        const busy = generating();
        if (r.pending) {
            if (t.key !== r.pending.key && (t.role === 'user' || t.role === 'assistant') && (busy || t.role === 'user' || !draft(editor()))) {
                count++;
                stats[r.pending.kind]++;
                if (r.pending.recover)
                    r.tries++;
                r.consumed = r.pending.key;
                r.pending = null;
                r.unsafe = false;
                r.stable = null;
                await persist();
                if (run !== r) return;
            }
            else if (Date.now() - r.pending.time > 90000)
                return stop('Send not confirmed', 'error');
            else
                return state('Waiting for confirmation', busy ? 'working' : 'waiting');
        }
        if (busy) {
            r.stable = null;
            return state('Generating', 'working');
        }
        if (t.role !== 'assistant' || t.key === r.consumed)
            return state('Waiting for response', 'waiting');
        const m = readMarker(t.el);
        if (AC.shouldStop(m, r.s))
            return stop(AC.terminal[m], m === 'TASK_COMPLETE' ? 'done' : 'error');
        if (typeof t.key !== 'string' || !t.key)
            return stop('Response identifier unavailable; restart manually', 'error');
        if (r.s.max && count >= r.s.max)
            return stop('Message limit reached');
        const e = editor();
        if (!e || draft(e)) {
            r.stable = null;
            return state('Waiting for empty composer', 'waiting');
        }
        if (r.stable !== t.key || r.marker !== m) {
            r.stable = t.key;
            r.marker = m;
            r.since = Date.now();
        }
        if (Date.now() - r.since < r.s.delay * 1000)
            return state('Waiting for delay', 'waiting');
        const decision = await chrome.runtime.sendMessage({ action: 'engine:decide', input: { marker: m, count, failures: r.failures, tries: r.tries, settings: r.s, elapsed: Date.now() - r.since, assessed: r.assessed === t.key } });
        if (run !== r)
            return;
        if (!decision || decision.error)
            return stop('Decision unavailable; restart manually', 'error');
        if (decision.phase === 'terminal')
            return stop(decision.status, decision.mode);
        if (decision.phase === 'delay')
            return state('Waiting for delay', 'waiting');
        r.failures = decision.failures;
        r.tries = decision.tries;
        r.assessed = t.key;
        if (decision.phase === 'recovery-delay')
            return state('Recovery delay', 'recovery');
        if (decision.phase !== 'ready')
            return stop('Invalid decision', 'error');
        const { recover, text, kind } = decision;
        if (location.pathname !== r.path || generating() || latest().key !== t.key || editor() !== e || draft(e))
            return;
        r.unsafe = true;
        await persist();
        if (run !== r) return;
        if (location.pathname !== r.path || generating() || latest().key !== t.key || editor() !== e || draft(e)) {
            r.unsafe = false;
            await persist();
            return;
        }
        insert(e, text);
        for (let i = 0; i < 40; i++) {
            await new Promise(resolve => setTimeout(resolve, 200));
            if (run !== r || location.pathname !== r.path)
                return;
            const b = send();
            if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !generating() && normalize(draft(editor())) === normalize(text)) {
                const now = latest();
                if (now.key !== t.key || readMarker(now.el) !== m)
                    return stop('Response changed; inspect draft', 'error');
                r.pending = { key: t.key, time: Date.now(), recover, kind };
                await persist();
                if (run !== r) return;
                if (location.pathname !== r.path || generating() || latest().key !== t.key || readMarker(latest().el) !== m || normalize(draft(editor())) !== normalize(text) || send() !== b || b.disabled || b.getAttribute('aria-disabled') === 'true')
                    return stop('Send interrupted; inspect draft', 'error');
                b.click();
                return state('Submitted', 'working');
            }
        }
        stop('Send unavailable; inspect draft', 'error');
    }
    catch (e) {
        stop(String(e.message), 'error');
    }
    finally {
        locked = false;
    } }
    chrome.runtime.onMessage.addListener((msg, _, reply) => { if (!msg || typeof msg !== 'object') { reply({ running: !!run, status, count, stats: { ...stats } }); return; } if (msg.action === 'start' && initialized && !run && !locked && !clearing) {
        count = 0;
        stats = emptyStats();
        run = { stats, s: AC.settings(msg.settings), path: location.pathname, failures: 0, tries: 0 };
        state('Started', 'waiting');
        tick();
    } if (msg.action === 'stop')
        stop(); if (msg.action === 'wake')
        tick(); reply({ running: !!run, status, count, stats: { ...stats } }); });
    let queued = false;
    new MutationObserver(records => { if (records.every(r => ACIndicator.owns(r.target)))
        return; if (!queued) {
        queued = true;
        setTimeout(() => { queued = false; tick(); }, 200);
    } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-label', 'data-testid'] });
    setInterval(tick, 1000);
    initialize();
})();
