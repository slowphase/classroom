const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const script=fs.readFileSync(path.join(__dirname,'../presentation.js'),'utf8');
function setup() {
  function node(id,mode) {
    const attrs=new Map(),listeners=new Map();
    return {id,dataset:{presentation:mode},inert:false,hidden:false,value:'retained draft',
      setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
      addEventListener:(name,handler)=>listeners.set(name,handler),click(){listeners.get('click')?.({currentTarget:this});},
      focus(){this.focused=true;},querySelector(){return {id:id+'-controls'};}};
  }
  const ids=['classroom-main','presentation-toggle','presentation-controls','countdown-present','element-fit','skip-tool'];
  const nodes=Object.fromEntries(ids.map(id=>[id,node(id)]));
  nodes.graph=node('graph','output');nodes.countdown=node('countdown-panel','timer');nodes['elements-panel']=node('elements-panel','table');
  nodes['element-fit'].setAttribute('aria-pressed','false');
  nodes['element-fit'].addEventListener('click',()=>nodes['element-fit'].setAttribute('aria-pressed',String(nodes['element-fit'].getAttribute('aria-pressed')==='false')));
  const regions=new Map(),events=new Map();
  const classes=new Set();
  const document={getElementById:id=>nodes[id],querySelector:s=>{if(!regions.has(s))regions.set(s,node(s));return regions.get(s);},
    addEventListener:(k,v)=>events.set(k,v),dispatchEvent(){},body:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}}};
  const mode=vm.runInNewContext(script+'\nclassroomPresentation',{document,CustomEvent:class{}});
  return {mode,nodes,classes,events};
}
test('presenting preserves tool fields, reveals controls and restores normal view on Escape',()=>{
  const {mode,nodes,classes,events}=setup();
  mode.setTool('graph');
  const toggle=nodes['presentation-toggle'];
  toggle.click();
  assert.equal(mode.active('graph'),true);
  assert.ok(classes.has('classroom-presenting'));
  nodes['presentation-controls'].click();
  assert.equal(nodes['classroom-main'].dataset.presentationControls,'true');
  events.get('keydown')({key:'Escape',preventDefault(){}});
  assert.equal(mode.active('graph'),false);
  assert.equal(nodes.graph.value,'retained draft');
  assert.equal(toggle.focused,true);
});
test('table presentation restores the previous fit setting and navigation exits presentation',()=>{
  const {mode,nodes}=setup();
  mode.setTool('elements-panel');
  nodes['presentation-toggle'].click();
  assert.equal(nodes['element-fit'].getAttribute('aria-pressed'),'true');
  mode.setTool('graph');
  assert.equal(nodes['element-fit'].getAttribute('aria-pressed'),'false');
  assert.equal(mode.active('elements-panel'),false);
});
