/* Operational checkpoint only; no conversation text or prompts. */
const ACSession = (() => {
    function checkpoint(run, count) {
        return { path: run.path, count, stats: run.stats || null, failures: run.failures, tries: run.tries,
            consumed: typeof run.consumed === 'string' ? run.consumed : null,
            assessed: typeof run.assessed === 'string' ? run.assessed : null,
            pending: Boolean(run.pending), unsafe: Boolean(run.unsafe) };
    }
    function restore(saved, path, settings) {
        if (!saved || saved.path !== path || saved.pending !== false || saved.unsafe !== false ||
            typeof saved.consumed !== "string" || !saved.consumed.trim() ||
            !(saved.assessed === null || typeof saved.assessed === "string") ||
            ![saved.count, saved.failures, saved.tries].every(n => Number.isSafeInteger(n) && n >= 0))
            return null;
        if (saved.stats != null && (!validStats(saved.stats, saved.count))) return null;
        return { path, s: settings, stats: saved.stats || null, failures: saved.failures, tries: saved.tries,
            consumed: saved.consumed, assessed: saved.assessed };
    }
    function validStats(s, count) { return s && [s.continue, s.review, s.recovery].every(n => Number.isSafeInteger(n) && n >= 0) && s.continue + s.review + s.recovery <= count; }
    return { checkpoint, restore, validStats };
})();
if (typeof module !== 'undefined')
    module.exports = ACSession;
