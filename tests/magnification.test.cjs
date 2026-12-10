const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {solve,convert,topics,equations}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../physics-engine.js'),'utf8')+'\nphysics');
const input=(value,unit)=>({value:String(value),unit});
test('magnification solves all three microscopy examples via the shared solver',()=>{
  assert.equal(solve('magnification','magnification',{imageSize:input(40,'mm'),actualSize:input(100,'µm')},'ratio').result,400);
  assert.equal(solve('magnification','imageSize',{magnification:input(200,'ratio'),actualSize:input(50,'µm')},'mm').result,10);
  assert.equal(solve('magnification','actualSize',{magnification:input(500,'ratio'),imageSize:input(25,'mm')},'µm').result,50);
  assert.equal(convert(2,'actualSize','cm','nm'),20000000);
  assert.equal(convert(1,'actualSize','m','mm'),1000);
  assert.equal(topics.length,6);
  assert.equal(Object.keys(equations).length,24);
});
test('magnification rejects zero, negative, missing and mismatched quantities',()=>{
  const imageSize=input(25,'mm');
  for (const invalid of ['0','-3','']) assert.throws(()=>solve('magnification','actualSize',{imageSize,magnification:input(invalid,'ratio')},'µm'));
  assert.throws(()=>solve('magnification','magnification',{imageSize,actualSize:input(4,'s')},'ratio'),/units/);
});
