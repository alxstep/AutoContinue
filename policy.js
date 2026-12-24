const AC = (() => {
    const defaults = { stopComplete: true, stopRequired: true, stopBlocked: true, prompt: 'Continue', delay: 5, review: true, every: 5, reviewPrompt: 'Review the original objectives, verify implementation and tests, fix issues and execute the next priority task.', max: 0, recovery: true, threshold: 2, attempts: 3, recoveryDelay: 30, recoveryPrompt: 'Check actual tool and workspace availability, investigate failures and attempt the next task using supported alternatives. Do not fabricate results.', progressPrompt: 'End with exactly one standalone marker outside code blocks: [TASK_COMPLETE] entire original task verified; [PROGRESS] verified work, task unfinished; [NO_PROGRESS] no work; [RETRY_REQUIRED] recoverable failure; [USER_REQUIRED] user action needed; [TASK_BLOCKED] cannot proceed after recovery. Never mark intermediate steps complete.' };
    const terminal = { TASK_COMPLETE: 'Task completed', USER_REQUIRED: 'User action required', TASK_BLOCKED: 'Task blocked' };
    function shouldStop(m, s) { const key = {TASK_COMPLETE:'stopComplete', USER_REQUIRED:'stopRequired', TASK_BLOCKED:'stopBlocked'}[m]; return !!key && s[key] !== false; }
    function settings(raw = {}) { if (!raw || typeof raw !== 'object') raw = {}; const s = { ...defaults }; for (const k of Object.keys(s)) {
        const v = raw[k];
        if (typeof s[k] === 'number' && Number.isFinite(Number(v)) && v !== undefined)
            s[k] = Math.min(k === 'max' ? 100000 : 86400, Math.max(k === 'max' ? 0 : 1, Math.floor(Number(v))));
        else if (typeof v === typeof s[k] && typeof v !== 'number')
            s[k] = v;
    } for (const k of ['prompt', 'reviewPrompt', 'recoveryPrompt', 'progressPrompt'])
        if (!s[k].trim())
            s[k] = defaults[k]; return s; }
    function marker(text) { return /^\[(TASK_COMPLETE|PROGRESS|NO_PROGRESS|RETRY_REQUIRED|USER_REQUIRED|TASK_BLOCKED)\]$/.exec(text.trim().split(/\r?\n/).pop().trim())?.[1] || ''; }
    function assess(m, failures, tries, s) { if (!s.recovery || !['NO_PROGRESS', 'RETRY_REQUIRED'].includes(m))
        return { failures: 0, tries: 0 }; return { failures: m === 'RETRY_REQUIRED' ? Math.max(s.threshold, failures + 1) : failures + 1, tries }; }
    function command(s, count, recover) { return (recover ? s.recoveryPrompt : s.review && (count + 1) % s.every === 0 ? s.reviewPrompt : s.prompt) + '\n\n' + s.progressPrompt; }
    return { defaults, terminal, shouldStop, settings, marker, assess, command };
})();
if (typeof module !== 'undefined')
    module.exports = AC;
