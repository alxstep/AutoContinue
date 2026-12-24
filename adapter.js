const ACAdapter = (() => {
    const visible = e => {
        if (!e?.isConnected || !e.getClientRects().length) return false;
        const style = typeof getComputedStyle === 'function' ? getComputedStyle(e) : null;
        return !style || (style.visibility !== 'hidden' && style.visibility !== 'collapse');
    };
    const find = s => Array.from(document.querySelectorAll(s)).find(visible);
    const editor = () => find('[data-composer-input] [contenteditable=true],#prompt-textarea');
    const generating = () => !!find('button[data-testid="stop-button"],button[data-composer-stop],button[data-composer-primary-action][aria-label*="Stop" i],button[aria-label="Stop generating"],button[data-testid="fruitjuice-stop-button"]');
    const send = () => find('button[data-testid="send-button"],button[data-composer-primary-action][aria-label*="Send" i],button[aria-label="Send prompt"],button[aria-label="Send message"]');
    const draft = e => (e?.value ?? e?.innerText ?? '').trim();
    const normalize = s => s.replace(/\s+/g, ' ').trim();
    function latest() { const nodes = [...document.querySelectorAll('[data-message-author-role], [data-turn="assistant"], [data-turn="user"], [data-chatgpt-search-unit-key$=":assistant"], [data-chatgpt-search-unit-key$=":user"]')].filter(visible); const el = nodes.at(-1); if (!el)
        return {}; return { el, role: el.dataset.messageAuthorRole || el.dataset.turn || el.dataset.chatgptSearchUnitKey?.split(':').pop(), key: el.dataset.messageId || el.dataset.turnKey || el.dataset.chatgptSearchUnitKey || el }; }
    function readMarker(el) { const blocks = [...el.querySelectorAll('.markdown,[data-testid="assistant-message-content"]')]; const leaves = blocks.filter(b => !blocks.some(c => b !== c && b.contains(c))); let text = ''; for (const b of leaves.length ? leaves : [el]) {
        const copy = b.cloneNode(true);
        copy.querySelectorAll('pre,code,button,svg,[role=toolbar],[role=button],[data-testid*=attachment],[data-testid*=file],a[download],a[href^="sandbox:"]').forEach(n => n.remove());
        copy.querySelectorAll('p,div,li,br').forEach(n => n.append('\n'));
        text += copy.textContent + '\n';
    } return AC.marker(text); }
    function insert(e, text) { e.focus(); if (e instanceof HTMLTextAreaElement) {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, text);
        e.dispatchEvent(new Event('input', { bubbles: true }));
    }
    else {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(e);
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand('insertText', false, text);
    } }
    return { visible, find, editor, generating, send, draft, normalize, latest, readMarker, insert };
})();
