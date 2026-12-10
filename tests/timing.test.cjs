const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createClock,createStopwatch,formatStopwatch,lapRecords,lapTransfer,parseDuration,createCountdown,formatCountdown}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../timing-engine.js'),'utf8')+'\ntiming');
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

test('countdown uses the deadline through sparse callbacks and stops at zero',()=>{
  let time=0;
  const countdown=createCountdown(()=>time);
  assert.equal(countdown.start(30000),true);
  time=25020;
  assert.deepEqual(plain(countdown.state()),{phase:'running',duration:30000,remaining:4980});
  time+=7500;
  assert.deepEqual(plain(countdown.state()),{phase:'expired',duration:30000,remaining:0});
  countdown.resume();
  assert.equal(countdown.state().phase,'expired');
});
test('pause preserves exact remaining time, restart uses a fresh deadline and reset clears state',()=>{
  let time=0;
  const countdown=createCountdown(()=>time);
  assert.equal(countdown.start(0),false);
  countdown.start(5000);time=1499;countdown.pause();
  time=6000;
  assert.equal(countdown.state().remaining,3501);
  countdown.resume();time=9500;
  assert.equal(countdown.state().remaining,1);
  assert.equal(formatCountdown(countdown.state().remaining),'00:01');
  time++;
  countdown.pause();
  assert.equal(countdown.state().phase,'expired');
  countdown.start(countdown.state().duration);
  assert.equal(countdown.state().remaining,5000);
  countdown.reset();
  assert.deepEqual(plain(countdown.state()),{phase:'ready',duration:0,remaining:0});
});
test('custom durations validate each field and show hours without truncation',()=>{
  assert.equal(parseDuration('1','2','3'),3723000);
  assert.equal(parseDuration('','0','30'),30000);
  assert.equal(parseDuration('99','59','59'),359999000);
  for (const invalid of [['0','60','0'],['0','0','-1'],['1.5','0','0'],['100','0','0']]) assert.throws(()=>parseDuration(...invalid),/whole/);
  assert.equal(formatCountdown(3723000),'01:02:03');
  assert.equal(formatCountdown(0),'00:00');
});
