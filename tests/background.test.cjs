const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
function harness() {
  const handlers = {}, sent = [];
  const event = name => ({addListener: fn => handlers[name] = fn});
  const reject = async () => {throw Error('unavailable');};
  const chrome = {runtime:{onInstalled:event('install'),onStartup:event('startup'),onMessage:event('message')},alarms:{get:reject,onAlarm:event('alarm')},tabs:{query:reject,onRemoved:event('removed'),sendMessage:async id=>sent.push(id)},storage:{session:{get:reject,set:reject,remove:reject}}};
  vm.runInNewContext(source,{chrome,importScripts(){}});
  return {handlers,chrome,sent};
}
test('alarm setup and query rejection are contained',async()=>{const h=harness();await h.handlers.install();await h.handlers.startup();await h.handlers.alarm({name:'heartbeat'});});
test('heartbeat skips discarded and invalid tabs',async()=>{const h=harness();h.chrome.tabs.query=async()=>[{id:1},{id:2,discarded:true},{}];await h.handlers.alarm({name:'heartbeat'});assert.deepEqual(h.sent,[1]);});
test('malformed messages and cleanup failures are contained',async()=>{const h=harness();assert.equal(h.handlers.message(null,{},()=>{}),undefined);await h.handlers.removed(1);});
test('checkpoint storage rejection returns explicit error',async()=>{const h=harness();const result=await new Promise(resolve=>{assert.equal(h.handlers.message({action:'session:put',checkpoint:{path:"/c/test",count:0,failures:0,tries:0,consumed:null,assessed:null,pending:false,unsafe:false}},{tab:{id:1},url:'https://chatgpt.com/c/test',frameId:0},resolve),true);});assert.equal(result.error,'Checkpoint unavailable');});

test('checkpoint strips unexpected fields and rejects malformed data',async()=>{const h=harness();let stored;h.chrome.storage.session.set=async v=>{stored=v};const sender={tab:{id:1},url:'https://chatgpt.com/c/test',frameId:0};const call=checkpoint=>new Promise(resolve=>h.handlers.message({action:'session:put',checkpoint},sender,resolve));assert.equal((await call({})).error,'Checkpoint unavailable');assert.equal(stored,undefined);assert.equal(await call({path:'/c/test',count:0,failures:0,tries:0,consumed:null,assessed:null,pending:false,unsafe:false,text:'private'}),true);assert.equal(stored['session:1'].text,undefined);});

 test("negative and unsafe tab IDs are rejected", async()=>{const h=harness();h.chrome.tabs.query=async()=>[{id:-1},{id:Number.MAX_SAFE_INTEGER+1},{id:3}];await h.handlers.alarm({name:"heartbeat"});assert.deepEqual(h.sent,[3]);for(const id of [-1,Number.MAX_SAFE_INTEGER+1]){let result;h.handlers.message({action:"session:get"},{tab:{id},url:"https://chatgpt.com/c/test",frameId:0},r=>result=r);assert.equal(result.error,"Invalid sender");}});

test('missing sender is rejected without throwing',()=>{const h=harness();let result;h.handlers.message({action:'session:get'},undefined,r=>result=r);assert.equal(result.error,'Invalid sender');});

test('tab cleanup waits for in-flight checkpoint write without blocking other tabs', async()=>{
 const h=harness(), stored={}; let release, entered;
 const started=new Promise(r=>entered=r), gate=new Promise(r=>release=r);
 h.chrome.storage.session.set=async v=>{entered();await gate;Object.assign(stored,v);};
 h.chrome.storage.session.remove=async k=>{delete stored[k];};
 h.chrome.storage.session.get=async k=>({[k]:stored[k]});
 const call=(id,message)=>new Promise(r=>h.handlers.message(message,{tab:{id},url:'https://chatgpt.com/c/test',frameId:0},r));
 const put=call(1,{action:'session:put',checkpoint:{path:'/c/test',count:0,failures:0,tries:0,consumed:null,assessed:null,pending:false,unsafe:false}});
 await started; const removed=h.handlers.removed(1);
 assert.equal(await call(2,{action:'session:get'}),null);
 release(); assert.equal(await put,true); await removed;
 assert.equal(await call(1,{action:'session:get'}),null);
});

test('failed removal leaves a durable invalid checkpoint across worker restart', async()=>{
 const h=harness(), stored={'session:1':{consumed:'a'}};
 h.chrome.storage.session.set=async v=>Object.assign(stored,v);
 h.chrome.storage.session.get=async k=>({[k]:stored[k]});
 const sender={tab:{id:1},url:'https://chatgpt.com/c/test',frameId:0};
 const call=(worker,action)=>new Promise(r=>worker.handlers.message({action},sender,r));
 assert.equal((await call(h,'session:clear')).error,'Checkpoint unavailable');
 assert.equal(stored['session:1'],null);
 const restarted=harness(); restarted.chrome.storage.session.get=h.chrome.storage.session.get;
 assert.equal(await call(restarted,'session:get'),null);
});

test('double storage failure cannot revive stopped session within surviving worker', async()=>{
 const h=harness(), stored={'session:1':{consumed:'a'}};
 h.chrome.storage.session.get=async k=>({[k]:stored[k]});
 const sender={tab:{id:1},url:'https://chatgpt.com/c/test',frameId:0};
 const call=(action,checkpoint)=>new Promise(r=>h.handlers.message({action,checkpoint},sender,r));
 assert.equal((await call('session:clear')).error,'Checkpoint unavailable');
 assert.equal(await call('session:get'),null);
 h.chrome.storage.session.set=async v=>Object.assign(stored,v);
 assert.equal(await call('session:put',{path:'/c/test',count:0,failures:0,tries:0,consumed:null,assessed:null,pending:false,unsafe:false}),true);
 assert.equal((await call('session:get')).count,0);
});

test('worker restart fails closed even when both stop storage operations failed', async()=>{
 const h=harness(), stored={};
 const sender={tab:{id:1},url:'https://chatgpt.com/c/test',frameId:0};
 const call=(w,action,checkpoint)=>new Promise(r=>w.handlers.message({action,checkpoint},sender,r));
 const checkpoint={path:'/c/test',count:1,failures:0,tries:0,consumed:'a',assessed:null,pending:false,unsafe:false};
 h.chrome.storage.session.set=async v=>Object.assign(stored,v);
 h.chrome.storage.session.get=async k=>({[k]:stored[k]});
 assert.equal(await call(h,'session:put',checkpoint),true);
 assert.equal((await call(h,'session:get')).count,1);
 h.chrome.storage.session.set=async()=>{throw Error('failed');};
 assert.equal((await call(h,'session:clear')).error,'Checkpoint unavailable');
 assert.equal(stored['session:1'].count,1);
 const restarted=harness(); restarted.chrome.storage.session.get=h.chrome.storage.session.get;
 assert.equal(await call(restarted,'session:get'),null);
 restarted.chrome.storage.session.set=async v=>Object.assign(stored,v);
 assert.equal(await call(restarted,'session:put',checkpoint),true);
 assert.equal((await call(restarted,'session:get')).count,1);
});
