const fixture = document.querySelector('#fixture');
const results = [];
function check(name, fn) { try { if (!fn()) throw Error('assertion failed'); results.push('PASS '+name); } catch(e) { results.push('FAIL '+name+': '+e.message); } }
fixture.innerHTML = `<div data-message-author-role="assistant" data-message-id="a"><div class="markdown"><p>Work done</p><p>[PROGRESS]</p></div><div data-testid="file-attachment">file.zip</div></div><div data-composer-input><div contenteditable="true" style="min-height:20px"></div></div><div data-composer-trailing-controls><div style="display:flex;align-items:center"><div data-composer-model-picker>Instant</div></div><button data-composer-primary-action aria-label="Send prompt">Send</button></div>`;
check('attachment excluded',()=>ACAdapter.readMarker(ACAdapter.latest().el)==='PROGRESS');
check('latest message identity',()=>ACAdapter.latest().key==='a');
check('send control',()=>!!ACAdapter.send()&&!ACAdapter.generating());
check('contenteditable insertion',()=>{ACAdapter.insert(ACAdapter.editor(),'Continue');return ACAdapter.draft(ACAdapter.editor())==='Continue'});
check('indicator adjacent',()=>{ACIndicator.paint('Working','working',1);const p=document.querySelector('[data-composer-model-picker]');return ACIndicator.owns(p.previousElementSibling)&&p.previousElementSibling.id==='autocontinue-lite-indicator' && getComputedStyle(p.previousElementSibling).width==='20px'});
check('generation control',()=>{const b=ACAdapter.send();b.setAttribute('aria-label','Stop generating');return ACAdapter.generating()&&!ACAdapter.send()});
check('hidden stop ignored',()=>{fixture.querySelector('button').style.display='none';return !ACAdapter.generating()});
check('quoted marker ignored',()=>{fixture.querySelector('.markdown').innerHTML='<p>Not finished</p><pre>[TASK_COMPLETE]</pre>';return !ACAdapter.readMarker(ACAdapter.latest().el)});
check('multiple blocks',()=>{const a=ACAdapter.latest().el;a.innerHTML='<div class="markdown">Work</div><div class="markdown"><p>[PROGRESS]</p></div>';return ACAdapter.readMarker(a)==='PROGRESS'});
document.querySelector('#result').textContent=results.join('\n');
