const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('../session.js');
const run = {path:'/c/1', consumed:'a', assessed:'a', failures:2, tries:1, s:{prompt:'secret'}};
test('checkpoint excludes prompt and preserves counters',()=>{const c=session.checkpoint(run,4);assert.equal(c.count,4);assert.equal(c.failures,2);assert.ok(!JSON.stringify(c).includes('secret'));});
test('restore confirmed checkpoint',()=>assert.equal(session.restore(session.checkpoint(run,4),'/c/1',{}).consumed,'a'));
test('reject pending send',()=>assert.equal(session.restore(session.checkpoint({...run,pending:{}},4),'/c/1',{}),null));
test('reject unsafe draft',()=>assert.equal(session.restore(session.checkpoint({...run,unsafe:true},4),'/c/1',{}),null));
test('reject changed conversation',()=>assert.equal(session.restore(session.checkpoint(run,4),'/c/2',{}),null));
test('reject missing stable identifier',()=>assert.equal(session.restore(session.checkpoint({...run,consumed:{}},4),'/c/1',{}),null));

test('reject corrupted stored checkpoints',()=>{const c=session.checkpoint(run,4);for(const patch of [{count:-1},{failures:'2'},{tries:NaN},{consumed:42},{consumed:' '},{assessed:{}},{pending:undefined},{unsafe:0}])assert.equal(session.restore({...c,...patch},'/c/1',{}),null);});
