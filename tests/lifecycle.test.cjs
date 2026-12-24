const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const policy = require('../policy.js');
const engine = require('../engine.js');
const flush = async () => { for(let i=0;i<8;i++) await new Promise(setImmediate); };
async function harness(saved=null, holdGet=null) {
  let failClear = false, failConfirmation = false, failPut = false, holdDecision, listener, tick, time=10000, checkpoint=saved, clicks=0, writes=0, busy=false, marker='PROGRESS', turn={key:'a',role:'assistant',el:{}}, draft='';
  const editor={}; const button={disabled:false,getAttribute:()=>null,click(){clicks++;draft='';turn={key:'u'+clicks,role:'user',el:{}};busy=true;}};
  const context=vm.createContext({location:{pathname:'/c/test'},document:{documentElement:{}},Date:{now:()=>time},MutationObserver:class{observe(){}},setInterval:f=>{tick=f;},setTimeout:f=>{queueMicrotask(f);},ACAdapter:{editor:()=>editor,generating:()=>busy,send:()=>button,draft:()=>draft,normalize:s=>s.replace(/\s+/g,' ').trim(),latest:()=>turn,readMarker:()=>marker,insert:(_,text)=>{draft=text;}},ACIndicator:{paint(){},owns:()=>false},chrome:{storage:{local:{get:async()=>({settings:{delay:1}})}},runtime:{onMessage:{addListener:f=>{listener=f;}},sendMessage:async m=>{switch(m.action){case 'session:get':{const snapshot=checkpoint;if(holdGet) await holdGet;return snapshot;}case 'session:put':writes++;if((failConfirmation && clicks && !m.checkpoint.unsafe) || (failPut && m.checkpoint.unsafe)) throw Error('storage failure');checkpoint=structuredClone(m.checkpoint);return true;case 'session:clear':writes++;if(failClear) throw Error('clear failure');checkpoint=null;return true;case 'engine:decide':if(holdDecision) await holdDecision;return engine.decide(m.input,policy);}}}}});
  for(const file of ['policy.js','session.js','page.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
  await flush();
  const command=(action,settings)=>{let result;listener({action,settings},null,r=>result=r);return result;};
  return {command,failClear(v){failClear=v;},failConfirmation(){failConfirmation=true;},failUnsafe(){failPut=true;},raw(msg){let result;listener(msg,null,r=>result=r);return result;},hold(p){holdDecision=p;},step:async(ms=0)=>{time+=ms;await tick();await flush();},get writes(){return writes;},get clicks(){return clicks;},get checkpoint(){return checkpoint;},set busy(v){busy=v;},set marker(v){marker=v;},set draft(v){draft=v;},set turn(v){turn={key:v,role:'assistant',el:{}};}};
}
test('controller sends once and counts only confirmed submission',async()=>{const h=await harness();h.command('start',{delay:1});await flush();await h.step(1000);assert.equal(h.clicks,1);assert.equal(h.command('status').count,0);await h.step();assert.equal(h.command('status').count,1);await h.step(5000);assert.equal(h.clicks,1);});
test('controller never sends while generating or user draft exists',async()=>{const h=await harness();h.busy=true;h.command('start',{delay:1});await h.step(5000);h.busy=false;h.draft='user text';await h.step(5000);assert.equal(h.clicks,0);});
test('terminal marker stops without submission',async()=>{const h=await harness();h.marker='TASK_COMPLETE';h.command('start',{delay:1});await flush();assert.equal(h.command('status').running,false);assert.equal(h.clicks,0);assert.equal(h.checkpoint,null);});
test('uncertain checkpoint does not resume',async()=>{const h=await harness({path:'/c/test',count:1,consumed:'a',pending:true});assert.equal(h.command('status').running,false);assert.equal(h.checkpoint,null);});
test('safe checkpoint resumes without resending consumed answer',async()=>{const h=await harness({path:'/c/test',count:1,consumed:'a',assessed:null,pending:false,unsafe:false,failures:0,tries:0});await h.step(5000);assert.equal(h.clicks,0);assert.equal(h.command('status').running,true);h.turn='b';await h.step();await h.step(1000);assert.equal(h.clicks,1);});

test('restart cannot race an unfinished controller tick',async()=>{const h=await harness();h.command('start',{delay:1});await flush();let release;h.hold(new Promise(r=>release=r));const pending=h.step(1000);await flush();h.command('stop');assert.equal(h.command('start',{delay:1}).running,false);release();await pending;assert.equal(h.clicks,0);assert.equal(h.command('start',{delay:1}).running,true);});

test('terminal response after confirmed send clears checkpoint and never resends',async()=>{const h=await harness();h.command('start',{delay:1});await flush();await h.step(1000);assert.equal(h.clicks,1);h.busy=false;h.turn='b';h.marker='TASK_COMPLETE';await h.step();assert.equal(h.command('status').count,1);assert.equal(h.command('status').running,false);assert.equal(h.checkpoint,null);await h.step(10000);assert.equal(h.clicks,1);});

test("malformed page messages do not throw or start automation",async()=>{const h=await harness();assert.equal(h.raw(null).running,false);assert.equal(h.raw(undefined).running,false);assert.equal(h.raw(42).running,false);});

test('missing durable response ID prevents unsafe submission',async()=>{const h=await harness();h.turn={};h.command('start',{delay:1});await flush();await h.step(5000);assert.equal(h.clicks,0);assert.equal(h.command('status').running,false);});

test("unchanged waiting state does not repeatedly write checkpoints",async()=>{const h=await harness();h.busy=true;h.command("start",{delay:1});await flush();const before=h.writes;for(let i=0;i<10;i++)await h.step(1000);assert.equal(h.writes,before);h.command("stop");await flush();assert.equal(h.writes,before+1);assert.equal(h.checkpoint,null);});

test("failed pre-send checkpoint prevents submission and stops safely",async()=>{const h=await harness();h.command("start",{delay:1});await flush();h.failUnsafe();await h.step(1000);assert.equal(h.clicks,0);assert.equal(h.command("status").running,false);assert.equal(h.checkpoint,null);});

 test("failed confirmation persistence stops without duplicate submission",async()=>{const h=await harness();h.command("start",{delay:1});await flush();await h.step(1000);assert.equal(h.clicks,1);const pending=h.checkpoint;assert.equal(pending.pending,true);h.failConfirmation();await h.step();assert.equal(h.command("status").running,false);assert.equal(h.checkpoint,null);await h.step(10000);assert.equal(h.clicks,1);const restarted=await harness(pending);await restarted.step(10000);assert.equal(restarted.command("status").running,false);assert.equal(restarted.clicks,0);});

test("failed stop cleanup retries and blocks restart until cleared",async()=>{const h=await harness();h.command("start",{delay:1});await flush();h.failClear(true);h.command("stop");await flush();assert.equal(h.command("start",{delay:1}).running,false);assert.ok(h.checkpoint);h.failClear(false);await h.step();assert.equal(h.checkpoint,null);assert.equal(h.clicks,0);assert.equal(h.command("start",{delay:1}).running,true);});

test('confirmed sends are classified, restored and reset',async()=>{const h=await harness();h.command('start',{delay:1,review:true,every:2,recovery:true,threshold:1,recoveryDelay:1});await flush();await h.step(1000);await h.step();assert.deepEqual({...h.command('status').stats},{continue:1,review:0,recovery:0});h.busy=false;h.turn='b';await h.step();await h.step(1000);await h.step();assert.deepEqual({...h.command('status').stats},{continue:1,review:1,recovery:0});h.busy=false;h.turn='c';h.marker='NO_PROGRESS';await h.step();await h.step(1000);await h.step();assert.deepEqual({...h.command('status').stats},{continue:1,review:1,recovery:1});const r=await harness(h.checkpoint);assert.deepEqual({...r.command('status').stats},{continue:1,review:1,recovery:1});h.command('stop');await flush();h.command('start',{delay:1});assert.deepEqual({...h.command('status').stats},{continue:0,review:0,recovery:0});});

test('two independent sessions complete 120 confirmed sends without duplicates',async()=>{
 const a=await harness(), b=await harness();
 for(const h of [a,b]) h.command('start',{delay:1,review:true,every:5});
 await flush();
 for(let i=0;i<60;i++){
  await Promise.all([a,b].map(async h=>{
   h.busy=false; h.turn='response-'+i;
   await h.step(); await h.step(1000); await h.step();
   assert.equal(h.clicks,i+1); assert.equal(h.command('status').count,i+1);
   await h.step(1000); assert.equal(h.clicks,i+1);
  }));
 }
 for(const h of [a,b]){
  assert.deepEqual({...h.command('status').stats},{continue:48,review:12,recovery:0});
  h.busy=false;h.turn='final';h.marker='TASK_COMPLETE';await h.step();
  assert.equal(h.command('status').running,false);assert.equal(h.checkpoint,null);
 }
});

test('stop during initialization prevents restoring a stale checkpoint',async()=>{let release;const gate=new Promise(r=>release=r);const h=await harness({path:'/c/test',count:1,consumed:'a',assessed:null,pending:false,unsafe:false,failures:0,tries:0},gate);h.command('stop');await flush();release();await flush();h.turn='b';await h.step(5000);await h.step(5000);assert.equal(h.command('status').running,false);assert.equal(h.clicks,0);assert.equal(h.checkpoint,null);});
