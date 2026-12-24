"""Exercise the installed MV3 extension on a synthetic ChatGPT origin, offline."""
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
html = '''<div id="turns"><div data-message-author-role="assistant" data-message-id="a"><div class="markdown"><p>[PROGRESS]</p></div></div></div><div data-composer-input><div contenteditable="true" style="min-height:20px"></div></div><div data-composer-trailing-controls><div style="display:flex"><div data-composer-model-picker>Instant</div></div><button aria-label="Send prompt" data-composer-primary-action>Send</button></div><script>document.querySelector('button').onclick=()=>{const e=document.querySelector('[contenteditable]');if(!e.innerText.trim())return; e.innerText='';document.querySelector('#turns').insertAdjacentHTML('beforeend','<div data-message-author-role="user" data-message-id="u">Sent</div><div data-message-author-role="assistant" data-message-id="b"><div class="markdown"><p>[TASK_COMPLETE]</p></div></div>');};</script>'''
with tempfile.TemporaryDirectory() as profile, sync_playwright() as p:
    context = p.chromium.launch_persistent_context(profile, executable_path=os.environ.get('BROWSER'), channel=None if os.environ.get('BROWSER') else 'chromium', headless=os.environ.get('HEADED') != '1', ignore_default_args=['--disable-extensions'], args=[f'--disable-extensions-except={root}',f'--load-extension={root}'], timeout=15000)
    try:
        context.route('**/*', lambda r: r.fulfill(status=200,content_type='text/html',body=html) if r.request.url=='https://chatgpt.com/c/test' else r.abort())
        worker = context.service_workers[0] if context.service_workers else context.wait_for_event('serviceworker',timeout=10000)
        page=context.new_page(); page.goto('https://chatgpt.com/c/test'); page.wait_for_selector('[data-composer-model-picker]')
        page.wait_for_timeout(1000)
        tab=worker.evaluate("async () => (await chrome.tabs.query({url:'https://chatgpt.com/*'}))[0].id")
        def message(action):
            return worker.evaluate('async ([id,action]) => chrome.tabs.sendMessage(id,{action,settings:{delay:1}})',[tab,action])
        assert message('status')['running'] is False
        print('PASS installed content script and worker messaging',flush=True)
        assert message('start')['running'] is True
        page.wait_for_selector('[data-message-id=b]',timeout=10000)
        page.wait_for_timeout(1500)
        status=message('status'); assert status['running'] is False and status['count']==1 and status['status']=='Task completed',status
        assert page.locator('[data-message-author-role=user]').count()==1
        print('PASS native composer send, confirmation and terminal stop',flush=True)
        assert worker.evaluate("async id => !(await chrome.storage.session.get('session:'+id))['session:'+id]",tab)
        print('PASS terminal checkpoint cleanup',flush=True)
        assert worker.evaluate("async () => !!(await chrome.alarms.get('heartbeat'))")
        print('PASS heartbeat alarm registered',flush=True)
    finally:
        context.close()
