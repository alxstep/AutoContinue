const test=require('node:test'),assert=require('node:assert/strict'),p=require('../policy.js');
test('all markers',()=>{for(const m of ['TASK_COMPLETE','PROGRESS','NO_PROGRESS','RETRY_REQUIRED','USER_REQUIRED','TASK_BLOCKED'])assert.equal(p.marker('text\n['+m+']\n'),m);assert.equal(p.marker('mention [PROGRESS]'),'');});
test('recovery and reset',()=>{const s=p.settings();assert.deepEqual(p.assess('NO_PROGRESS',1,0,s),{failures:2,tries:0});assert.deepEqual(p.assess('PROGRESS',2,2,s),{failures:0,tries:0});assert.equal(p.assess('RETRY_REQUIRED',0,0,s).failures,2);});
test('review and status instruction',()=>{const s=p.settings({recovery:false});assert.ok(p.command(s,4,false).startsWith(s.reviewPrompt));assert.ok(p.command(s,0,false).endsWith(s.progressPrompt));});
test('settings bounds',()=>{assert.equal(p.settings({delay:-1,max:-2}).delay,1);assert.equal(p.settings({max:-2}).max,0);});
test('upper bounds',()=>{assert.equal(p.settings({delay:1e12}).delay,86400);assert.equal(p.settings({max:1e12}).max,100000);});
test('terminal statuses',()=>{assert.deepEqual(Object.keys(p.terminal).sort(),['TASK_BLOCKED','TASK_COMPLETE','USER_REQUIRED']);});
test('recovery disabled resets counters',()=>{assert.deepEqual(p.assess('RETRY_REQUIRED',4,3,p.settings({recovery:false})),{failures:0,tries:0});});
test('null and primitive settings use defaults',()=>{for(const value of [null, false, 42, 'bad']) assert.deepEqual(p.settings(value),p.defaults);});
