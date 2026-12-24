'use strict';
const DEFAULTS=AC.defaults, validate=AC.settings;
const $=id=>document.getElementById(id);let tab,busy=false,running=false,config=DEFAULTS;
const keys=Object.keys(DEFAULTS);
function summaries(){$('reviewSummary').textContent=config.review?`Every ${config.every} messages`:'Off';const n=['stopComplete','stopRequired','stopBlocked'].filter(k=>config[k]).length;$('stopSummary').textContent=n===0?'Off':n===3?'Enabled':`${n} of 3 enabled`;}
function show(s){$('status').textContent=s.status;for(const k of ['continue','review','recovery']) $(k+'Count').textContent=s.stats?.[k] ?? 0;running=s.running;document.body.classList.toggle('running',running);$('toggle').textContent=running?'Stop':'Start';$('toggle').disabled=false;$('open').disabled=running;}
async function send(type){if(busy||!tab)return;busy=true;try{show(await chrome.tabs.sendMessage(tab.id,{action:type,settings:config}));}catch(e){$('status').textContent='Reload the ChatGPT tab and reopen this popup.';$('toggle').disabled=true;}finally{busy=false;}}
function fields(){$('recoveryFields').hidden=!$('recovery').checked;$('reviewFields').hidden=!$('review').checked;}
$('recovery').onchange=fields;$('review').onchange=fields;
function fillFields(config){for(const k of keys){if(typeof DEFAULTS[k]==='boolean')$(k).checked=config[k];else $(k).value=config[k];}fields();} $('reset').onclick=()=>fillFields(DEFAULTS); $('open').onclick=()=>{fillFields(config);$('home').hidden=true;$('settings').hidden=false;};
$('back').onclick=()=>{$('settings').hidden=true;$('home').hidden=false;};
$('form').onsubmit=async e=>{e.preventDefault();const raw={};for(const k of keys)raw[k]=typeof DEFAULTS[k]==='boolean'?$(k).checked:$(k).value;const next=validate(raw);if(!next.prompt||(next.review&&!next.reviewPrompt)){$('error').textContent='Enabled prompts cannot be empty.';return;}try{await chrome.storage.local.set({settings:next});config=next;summaries();$('error').textContent='';$('back').click();}catch(e){$('error').textContent=e.message;}};
$('toggle').onclick=()=>send(running?'stop':'start');
(async()=>{try{const stored=await chrome.storage.local.get('settings');const saved=stored.settings||{}; config=validate({...DEFAULTS,...saved});summaries();[tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.url?.startsWith('https://chatgpt.com/'))throw Error('Open a ChatGPT tab first.');await send('status');setInterval(()=>send('status'),1000);}catch(e){$('status').textContent=e.message;}})();
