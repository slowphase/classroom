const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createClock,createStopwatch,formatStopwatch,lapRecords,lapTransfer}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../timing-engine.js'),'utf8')+'\ntiming');
const plain=value=>JSON.parse(JSON.stringify(value));

test('stopwatch starts, pauses, resumes and resets without timer callbacks',()=>{
  let time=0;
  const stopwatch=createStopwatch(()=>time);
  assert.equal(stopwatch.lap(),null);
  stopwatch.start();time=1234;
  stopwatch.start();
  assert.equal(stopwatch.state().elapsed,1234);
  stopwatch.pause();time=9999;
  assert.equal(stopwatch.state().elapsed,1234);
  stopwatch.start();time+=250;
  assert.equal(stopwatch.state().elapsed,1484);
  stopwatch.reset();time+=1000;
  assert.deepEqual(plain(stopwatch.state()),{active:false,elapsed:0,laps:[]});
});

test('laps are individual and cumulative, formatted for spreadsheet export and both transfers',()=>{
  let time=0;
  const stopwatch=createStopwatch(()=>time);
  stopwatch.start();time=1240;stopwatch.lap();time=3500;stopwatch.lap();
  assert.equal(stopwatch.lap(),null);
  const {laps}=stopwatch.state();
  assert.deepEqual(plain(lapRecords(laps)),[
    ['Lap number','Lap duration (s)','Cumulative elapsed time (s)'],['1','1.24','1.24'],['2','2.26','3.50']
  ]);
  assert.deepEqual(plain(lapTransfer(laps,'total')),{labels:['Lap number','Cumulative elapsed time (s)'],rows:[['1','1.24'],['2','3.50']]});
  assert.deepEqual(plain(lapTransfer(laps)),{labels:['Lap number','Lap duration (s)'],rows:[['1','1.24'],['2','2.26']]});
  assert.equal(formatStopwatch(3806339),'63:26.33');
});

test('timer clock bridges sleep, callback throttling and a backward wall-clock adjustment',()=>{
  let mono=100,wall=50000;
  const now=createClock(()=>mono,()=>wall);
  mono+=100;wall+=103;
  assert.equal(now(),100);
  mono+=50;wall+=12050;
  assert.equal(now(),12150);
  mono+=350;wall-=10000;
  assert.equal(now(),12500);
  mono+=5000;wall+=5000;
  assert.equal(now(),17500);
});
