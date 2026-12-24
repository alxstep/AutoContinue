from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BROWSER'),headless=True,timeout=10000)
    page=b.new_page()
    page.route('**/*',lambda r:r.abort())
    page.set_content((root/'panel.html').read_text())
    page.add_style_tag(content=(root/'panel.css').read_text())
    page.evaluate('''() => {let running=false; window.saved={review:false}; window.chrome={storage:{local:{get:async()=>({settings:window.saved}),set:async x=>{window.saved=x.settings}}},tabs:{query:async()=>[{id:1,url:'https://chatgpt.com/c/test'}],sendMessage:async(id,m)=>{if(m.action==='start')running=true;if(m.action==='stop')running=false;return {running,status:running?'Generating':'Idle',count:28,stats:{continue:22,review:5,recovery:1}}}}}}''')
    for name in ['policy.js','panel.js']: page.add_script_tag(content=(root/name).read_text())
    page.locator('#toggle').wait_for(); page.wait_for_function("!document.querySelector('#toggle').disabled")
    assert page.locator('#reviewSummary').inner_text()=='Off'
    assert page.locator('.metrics .metric strong').all_inner_texts()==['22','5','1']
    assert page.locator('.metrics .metric').count()==3
    assert page.locator('.metrics strong').first.evaluate('(e)=>getComputedStyle(e).fontSize')=='18.4px'
    assert page.locator('.metrics .metric span').first.evaluate('(e)=>getComputedStyle(e).fontSize')=='12.65px'
    assert page.locator('.metrics .metric').first.evaluate('(e)=>e.getBoundingClientRect().height')<=56
    assert page.locator('#stopSummary').inner_text()=='Enabled'
    for scheme in ('light','dark'):
        page.emulate_media(color_scheme=scheme)
        assert page.locator('.metrics .metric').evaluate_all("es=>es.every(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgba(0, 0, 0, 0)' && s.borderTopWidth==='1px' && s.borderRadius==='8px' && s.padding==='5.75px 8px'})")
        assert page.locator('#toggle').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(80, 92, 101)'
        assert page.locator('.logo svg').count()==1
        assert page.locator('.logo').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgba(0, 0, 0, 0)'
    assert page.locator('.logo svg path').evaluate_all("paths => paths.map(p => p.getAttribute('d'))") == ['M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16', 'M16 16h5v5']
    page.emulate_media(color_scheme='light')
    page.locator('#open').click(); assert page.locator('#settings').is_visible(); assert not page.locator('#reviewFields').is_visible()
    assert all(page.locator('#'+k).is_checked() for k in ['stopComplete','stopRequired','stopBlocked'])
    page.locator('#stopComplete').uncheck()
    page.locator('#recovery').uncheck(); assert page.locator('#stopConditions').is_visible()
    page.locator('#review').check(); assert page.locator('#reviewFields').is_visible()
    page.locator('#every').fill('7'); page.locator('button[type=submit]').click(); assert page.locator('#reviewSummary').inner_text()=='Every 7 messages'
    assert page.evaluate('window.saved.every')==7
    assert page.evaluate('window.saved.stopComplete') is False
    assert page.locator('#stopSummary').inner_text()=='2 of 3 enabled'
    for scheme in ('light','dark'):
        page.emulate_media(color_scheme=scheme)
        toggle=page.locator('#toggle')
        toggle.hover()
        style="e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color,s.borderColor,s.borderRadius,s.padding,s.width,s.height]}"
        before=toggle.evaluate(style)
        assert before[0]=='rgb(80, 92, 101)'
        toggle.click(); page.wait_for_function("document.querySelector('#toggle').textContent==='Stop'")
        assert page.locator('#open').is_disabled()
        toggle.hover(); assert toggle.evaluate(style)==before
        toggle.click(); page.wait_for_function("document.querySelector('#toggle').textContent==='Start'")
    page.locator('#toggle').click(); page.wait_for_function("document.querySelector('#toggle').textContent==='Stop'")
    page.locator('#toggle').click(); page.wait_for_function("document.querySelector('#toggle').textContent==='Start'")
    print('PASS legacy popup settings, persistence, start and stop')
    b.close()
