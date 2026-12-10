const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const labelCode=html.slice(html.indexOf('function analyserColumnLabel('),html.indexOf("byId('graph-to-analyser').addEventListener("));
const label=vm.runInNewContext(labelCode+'\nanalyserColumnLabel');
test('analyser transfers preserve names, simple units and nested compound units',()=>{
  assert.deepEqual({...label('Time, elapsed (s)')},{name:'Time, elapsed',unit:'s'});
  assert.deepEqual({...label('Specific heat (J/(kg·K))')},{name:'Specific heat',unit:'J/(kg·K)'});
  assert.deepEqual({...label('  Trial number  ')},{name:'Trial number',unit:''});
  assert.deepEqual({...label('Voltage (smoothed) (V)')},{name:'Voltage (smoothed)',unit:'V'});
});
test('shared analyser transfer requires confirmation before replacing data',()=>{
  const transfer=html.slice(html.indexOf('function sendMeasurementsToAnalyser('),html.indexOf('function initialiseStopwatch('));
  const fields=Object.fromEntries(['analyser-name','analyser-unit','analyser-observed','analyser-reference','analyser-absolute'].map(id=>[id,{value:'existing'}]));
  const location={hash:'#graph-maker'};
  let approved=false,loaded,asked=0;
  const send=vm.runInNewContext(transfer+'\nsendMeasurementsToAnalyser',{
    analyserRows:{querySelectorAll:()=>[{value:'2'}]},
    window:{confirm:()=>{asked++;return approved;}},
    byId:id=>fields[id],loadAnalyserRows:values=>{loaded=values;},location
  });
  assert.equal(send(['1.20'],'Lap duration','s'),false);
  assert.equal(location.hash,'#graph-maker');
  assert.equal(fields['analyser-name'].value,'existing');
  assert.equal(loaded,undefined);
  approved=true;
  assert.equal(send(['1.20'],'Lap duration','s'),true);
  assert.equal(asked,2);
  assert.deepEqual(loaded,['1.20']);
  assert.equal(fields['analyser-name'].value,'Lap duration');
  assert.equal(fields['analyser-unit'].value,'s');
  assert.equal(fields['analyser-reference'].value,'');
  assert.equal(location.hash,'data-analyser');
});
