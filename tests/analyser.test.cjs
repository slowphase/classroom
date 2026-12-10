const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const {describeMeasurements,measurementUncertainty}=vm.runInNewContext(html.slice(html.indexOf('function describeMeasurements('),html.indexOf('const analyserRows='))+'\n({describeMeasurements,measurementUncertainty})');
test('data analyser describes odd, even, negative and constant datasets',()=>{
  const summary=describeMeasurements([-1,3,2,4]);
  assert.deepEqual({...summary},{n:4,sum:8,mean:2,median:2.5,min:-1,max:4,range:5,sd:Math.sqrt(14/3)});
  assert.equal(describeMeasurements([3,5,1]).median,3);
  assert.equal(describeMeasurements([3,3]).sd,0);
  assert.equal(describeMeasurements([]).n,0);
});
test('sample and population standard deviations use the intended denominators',()=>{
  assert.equal(describeMeasurements([1,2,3]).sd,1);
  assert.equal(describeMeasurements([1,2,3],false).sd,Math.sqrt(2/3));
  assert.equal(describeMeasurements([1]).sd,null);
  assert.equal(describeMeasurements([1],false).sd,0);
});
test('error and uncertainty remain separate with zero and missing input checks',()=>{
  const input={observed:9,reference:10,absolute:.9,stats:describeMeasurements([2,4,10])};
  assert.equal(measurementUncertainty('error',input),10);
  assert.equal(measurementUncertainty('absolute',input),.9);
  assert.equal(measurementUncertainty('percentage',input),10);
  assert.equal(measurementUncertainty('halfRange',input),4);
  assert.equal(measurementUncertainty('percentage',{...input,observed:-9}),10);
  assert.throws(()=>measurementUncertainty('error',{...input,reference:0}),/zero/);
  assert.throws(()=>measurementUncertainty('percentage',{...input,observed:0}),/zero/);
  assert.throws(()=>measurementUncertainty('absolute',{...input,absolute:-1}),/negative/);
  assert.throws(()=>measurementUncertainty('absolute',{...input,absolute:NaN}),/valid/);
  assert.throws(()=>measurementUncertainty('halfRange',{...input,stats:{n:1}}),/two/);
});
