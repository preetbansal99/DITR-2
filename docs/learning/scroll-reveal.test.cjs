const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../dist/learn/learning-scroll.js'),'utf8');
function harness(reduced=false){
  const focused={};
  const listeners={};
  const makeNode=(top)=>{const c=new Set();return {classList:{add:(...x)=>x.forEach(v=>c.add(v)),remove:x=>c.delete(x),contains:x=>c.has(x)},getBoundingClientRect:()=>({top}),contains:e=>e===focused&&top===1300}};
  const above=makeNode(100), below=makeNode(900), other=makeNode(1100), active=makeNode(1300);
  const nodes=[above,below,other,active];
  const root={querySelectorAll:()=>nodes,addEventListener:(event,fn)=>{listeners[event]=fn;}};
  let observer;
  class IO{constructor(callback,options){this.callback=callback;this.options=options;this.targets=new Set();observer=this;}observe(n){this.targets.add(n);}unobserve(n){this.targets.delete(n);}disconnect(){this.targets.clear();}}
  const window={IntersectionObserver:IO,matchMedia:()=>({matches:reduced,addEventListener(){}}),addEventListener(){}};
  vm.runInNewContext(source,{window,IntersectionObserver:IO,innerHeight:800,document:{activeElement:focused},AbortController});
  return {window,root,nodes,listeners,getObserver:()=>observer};
}
test('DITR reveal is offscreen-only and releases pending rows on intersection and unmount',()=>{
  const h=harness(),m=h.window.NursepaperMotion;
  m.connect(h.root); const [above,below,other,active]=h.nodes,obs=h.getObserver();
  assert.equal(obs.options.threshold,.08);assert.equal(obs.targets.size,2);
  assert.equal(above.classList.contains('study-reveal-pending'),false);
  assert.equal(active.classList.contains('study-reveal-pending'),false);
  assert.equal(below.classList.contains('study-reveal-pending'),true);
  obs.callback([{target:below,isIntersecting:true}]);assert.equal(below.classList.contains('study-reveal-pending'),false);
  m.disconnect();assert.equal(other.classList.contains('study-reveal-pending'),false);assert.equal(obs.targets.size,0);
});
test('prefers-reduced-motion never hides rows',()=>{const h=harness(true);h.window.NursepaperMotion.connect(h.root);assert.equal(h.getObserver(),undefined);assert.ok(h.nodes.every(n=>!n.classList.contains('study-reveal-pending')));});
