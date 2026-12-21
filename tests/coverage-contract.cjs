'use strict';
// Regression inventory contract: every roadmap area, production module and
// executable test must be accounted for. This guards against forgotten tests,
// not the much stronger claim that the listed tests cover every interaction.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const generated=new Set(['js/source-bundle.js','js/release-notes-data.js']);
const manifest=json('tests/coverage-manifest.json'),ledger=json('tests/change-coverage.json'),pkg=json('package.json');
const entries=(dir,filter)=>fs.readdirSync(path.join(root,dir)).filter(filter).map(f=>dir+'/'+f);
// Exact offline upstream browser distribution; upgrades must update pin and regression evidence.
assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'js/vendor/ag-psd.js'))).digest('hex'),'c9faa0df30ee75fad48054bbf494db9ce495a965caa396429c0bcd88434abaac','Unexpected PSD decoder bundle');
assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'js/vendor/bezier-easing.js'))).digest('hex'),'abfb33395d9ec3b49f9f7ee4eff66ac56b957e1cb284b8f3c6a076dfa0fd3bbb','Unexpected easing bundle');
const sourceFiles=[
 'Setup.html','package.json','VERSION',
 ...entries('js',f=>f.endsWith('.js')),
 ...entries('js/vendor',f=>f.endsWith('.js')),
 ...entries('src',f=>/\.(js|html)$/.test(f)),
 ...entries('desktop',f=>/\.(cjs|js|nsh)$/.test(f)),
 ...entries('css',f=>f.endsWith('.css')),
 ...entries('tools',f=>/\.(py|ps1)$/.test(f)),
 ...entries('.github/workflows',f=>/\.ya?ml$/.test(f))
].filter(f=>!generated.has(f)).sort();
function equalSets(actual,expected,label){assert.deepEqual([...actual].sort(),[...expected].sort(),label)}
const roadmap=[...read('EDITOR-ROADMAP.md').matchAll(/^\| ([A-Z]\d{2}) (?:existing|partial|split|candidate|gap|open) \|/gm)].map(m=>m[1]);
for(const id of ['B04','B05']){assert(read('EDITOR-ROADMAP.md').includes(id));roadmap.push(id)}
assert.equal(manifest.schema,1);
equalSets(new Set(roadmap),Object.keys(manifest.areas),'Roadmap changed: update regression coverage inventory');
equalSets(sourceFiles,Object.keys(manifest.modules),'Production module added/removed: record its acceptance area');
const nodeTests=entries('tests',f=>f.endsWith('.cjs'));
const declared=[...pkg.scripts.test.matchAll(/\bnode (tests\/[^\s&]+\.cjs)/g)].map(m=>m[1]).concat([...pkg.scripts['test:studio'].matchAll(/\belectron (tests\/[^\s&]+\.cjs)/g)].map(m=>m[1]));
equalSets(nodeTests,declared,'Every executable Node and Electron test must run before packaging');
assert.equal(pkg.scripts.predist,'npm run test:studio','Windows package must remain blocked by Electron failures');
const mapped=new Set();
for(const [id,row] of Object.entries(manifest.areas)){
 assert(['partial','deferred'].includes(row.status)&&row.remaining?.length>20,id+' needs an explicit remaining acceptance gap');
 assert(row.status==='deferred'||row.tests.length,id+' has no regression tests');
 for(const t of row.tests){assert(fs.existsSync(path.join(root,t)),id+' has a missing test: '+t);mapped.add(t)}
}
for(const t of [...nodeTests,'tests/nightly-notes.py'])assert(mapped.has(t),'Unmapped executable test '+t);
for(const [file,ids] of Object.entries(manifest.modules)){
 assert(ids.length&&ids.every(id=>manifest.areas[id]),'Unmapped production behavior '+file);
}
function checkChanges(changed,records,oldIDs){
 const production=changed.filter(p=>!generated.has(p)&&manifest.modules[p]);
 if(!production.length)return;
 const added=records.filter(e=>!oldIDs.has(e.id));
 assert(added.length,"Behavior changed: append a change-coverage record before packaging.");
 for(const f of production){
  const relevant=added.filter(e=>e.areas.some(id=>manifest.modules[f].includes(id)));
  assert(relevant.length,"No affected area declared for "+f);
  assert(relevant.some(e=>e.kind==="maintenance"||e.tests.some(t=>changed.includes(t)&&manifest.modules[f].some(id=>e.areas.includes(id)&&manifest.areas[id].tests.includes(t)))),
   "No changed regression test or documented maintenance rationale for "+f);
 }
}
const unique=new Set();
for(const e of ledger){
 assert(typeof e.id==='string'&&!unique.has(e.id)&&e.reason?.length>40&&['behavior','maintenance'].includes(e.kind),'Invalid audit record');
 unique.add(e.id);
 assert(e.areas.length&&e.areas.every(id=>manifest.areas[id]),'Unknown change area');
 assert(e.tests.every(t=>mapped.has(t))&&(e.kind==='maintenance'||e.tests.length),'Missing targeted test');
}
// Prove the gate rejects a changed behavior with no updated evidence.
assert.throws(()=>checkChanges(['js/obs-test.js'],[],new Set()),/append/);
assert.throws(()=>checkChanges(['js/obs-test.js'],[{kind:'behavior',areas:['A09'],tests:['tests/obs-live.cjs']}],new Set()),/No changed regression/);
checkChanges(['js/obs-test.js','tests/obs-live.cjs'],[{kind:'behavior',areas:['A09'],tests:['tests/obs-live.cjs']}],new Set());
if(process.argv[2]==='--base'){
 const base=process.argv[3];assert(/^[a-f0-9]{40}$/i.test(base),'Invalid coverage base');
 const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
 const changed=git(['diff','--name-only',base,'HEAD']).trim().split('\n').filter(Boolean);
 let previous=[];
 git(['cat-file','-e',base+'^{commit}']);
 if(git(['ls-tree','--name-only',base,'tests/change-coverage.json']).trim())previous=JSON.parse(git(['show',base+':tests/change-coverage.json']));
 checkChanges(changed,ledger,new Set(previous.map(e=>e.id)));
}
// Prevent a false green when an asynchronous regression silently stops awaiting.
const {spawnSync}=require('node:child_process');
const guard=path.join(root,'tests/async-completion.js');
const exercise=body=>spawnSync(process.execPath,['-e','require('+JSON.stringify(guard)+')("fixture",'+body+')'],{encoding:'utf8',timeout:5000});
const unfinished=exercise('async()=>new Promise(()=>{})');
assert.equal(unfinished.status,1,'Unsettled async tests must fail even if no handles keep Node alive');
assert.match(unfinished.stderr,/did not complete/);
assert.equal(exercise('async()=>42').status,0);
assert.equal(exercise('async()=>{throw Error("fixture failure")}').status,1);
console.log('Acceptance inventory:',roadmap.length,'roadmap areas,',sourceFiles.length,'production modules,',nodeTests.length,'runnable Node/Electron test files; unmapped features/tests block packaging.');
