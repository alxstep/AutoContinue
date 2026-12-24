/* Pure decision engine: no DOM or browser dependencies. */
const ACEngine = (() => {
    function decide(input, policy) {
        const { marker, count, failures, tries, settings, elapsed, assessed } = input;
        if (policy.shouldStop(marker, settings))
            return { phase: 'terminal', status: policy.terminal[marker], mode: marker === 'TASK_COMPLETE' ? 'done' : 'error' };
        if (settings.max && count >= settings.max)
            return { phase: 'terminal', status: 'Message limit reached', mode: 'idle' };
        if (elapsed < settings.delay * 1000)
            return { phase: 'delay' };
        const counters = assessed ? { failures, tries } : policy.assess(marker, failures, tries, settings);
        const recover = settings.recovery && counters.failures >= settings.threshold;
        if (recover && counters.tries >= settings.attempts)
            return { phase: 'terminal', status: 'Recovery exhausted', mode: 'error' };
        if (recover && elapsed < settings.recoveryDelay * 1000)
            return { phase: 'recovery-delay', ...counters };
        return { phase: 'ready', ...counters, recover, kind: recover ? "recovery" : settings.review && (count + 1) % settings.every === 0 ? "review" : "continue", text: policy.command(settings, count, recover) };
    }
    return { decide };
})();
if (typeof module !== 'undefined')
    module.exports = ACEngine;
