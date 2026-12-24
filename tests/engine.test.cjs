const test = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../policy.js');
const engine = require('../engine.js');
const decide = (overrides = {}) => engine.decide({marker:'PROGRESS',count:0,failures:0,tries:0,settings:policy.settings(),elapsed:5000,assessed:false,...overrides},policy);
test('terminal wins over delay',()=>assert.equal(decide({marker:'TASK_COMPLETE',elapsed:0}).phase,'terminal'));
test('delay before assessment',()=>assert.equal(decide({elapsed:4999}).phase,'delay'));
test('message limit',()=>assert.equal(decide({count:1,settings:policy.settings({max:1})}).phase,'terminal'));
test('progress resets recovery',()=>assert.equal(decide({failures:2,tries:2}).failures,0));
test('second failure waits for recovery',()=>assert.equal(decide({marker:'NO_PROGRESS',failures:1}).phase,'recovery-delay'));
test('assessed response not counted twice',()=>assert.equal(decide({marker:'NO_PROGRESS',failures:2,assessed:true,elapsed:30000}).failures,2));
test('recovery exhaustion',()=>assert.equal(decide({marker:'RETRY_REQUIRED',tries:3}).phase,'terminal'));
test('review scheduled',()=>assert.ok(decide({count:4}).text.startsWith(policy.defaults.reviewPrompt)));
test('recovery command',()=>assert.ok(decide({marker:'RETRY_REQUIRED',elapsed:30000}).text.startsWith(policy.defaults.recoveryPrompt)));

test('each stop marker can be disabled independently',()=>{for(const [marker,key] of Object.entries({TASK_COMPLETE:'stopComplete',USER_REQUIRED:'stopRequired',TASK_BLOCKED:'stopBlocked'})){assert.equal(decide({marker,settings:policy.settings({recovery:false})}).phase,'terminal');assert.equal(decide({marker,settings:policy.settings({[key]:false,recovery:false})}).phase,'ready');}});
