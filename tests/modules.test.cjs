const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
function load(nodes = [], getComputedStyle) {
    const context = vm.createContext({getComputedStyle, document: {querySelectorAll: () => nodes}});
    for (const file of ['policy.js', 'adapter.js', 'indicator.js']) {
        vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
    }
    return context;
}
test('adapter ignores invisible controls', () => {
    const c = load([{isConnected:true,getClientRects:()=>[]}]);
    assert.equal(vm.runInContext('ACAdapter.generating()',c),false);
});
test('adapter detects visible generation control', () => {
    const c = load([{isConnected:true,getClientRects:()=>[{}]}]);
    assert.equal(vm.runInContext('ACAdapter.generating()',c),true);
});
test('indicator safely handles absent composer', () => {
    const c = load();
    assert.doesNotThrow(()=>vm.runInContext('ACIndicator.paint("Idle","idle",0)',c));
    assert.equal(vm.runInContext('ACIndicator.owns({})',c),false);
});
test('manifest loads adapter before indicator and controller', () => {
    const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
    const files=m.content_scripts[0].js;
    assert.ok(files.indexOf('adapter.js') < files.indexOf('indicator.js'));
    assert.ok(files.indexOf('indicator.js') < files.indexOf('page.js'));
    for(const file of files) assert.ok(fs.existsSync(path.join(root,file)));
});

test('adapter ignores CSS visibility hidden controls', () => {
    const c = load([{isConnected:true,getClientRects:()=>[{}]}], () => ({visibility:'hidden'}));
    assert.equal(vm.runInContext('ACAdapter.generating()',c),false);
});
test('adapter accepts visible CSS controls', () => {
    const c = load([{isConnected:true,getClientRects:()=>[{}]}], () => ({visibility:'visible'}));
    assert.equal(vm.runInContext('ACAdapter.generating()',c),true);
});
