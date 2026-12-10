const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function numberFrom('),html.indexOf('function drawPlot('));
const {axis,regress,gradientTriangle,readCSV,writeCSV,reportGraphSize}=vm.runInNewContext(source+'\n({axis,regress,gradientTriangle,readCSV,writeCSV,reportGraphSize})');

test('axes support independent zero origins and exact manual limits',()=>{
  assert.ok(axis([12,18],6).low>0);
  assert.equal(axis([12,18],6,{zero:true}).low,0);
  assert.equal(axis([-18,-12],6,{zero:true}).high,0);
  const manual=axis([12,18],6,{low:11.2,high:23.7});
  assert.equal(manual.low,11.2);
  assert.equal(manual.high,23.7);
  assert.ok(manual.ticks.every(t=>t>=manual.low&&t<=manual.high));
  assert.throws(()=>axis([12,18],6,{low:10,high:10}),/minimum/);
  assert.throws(()=>axis([12,18],6,{low:NaN}),/minimum/);
});
test('regression uses coefficient of determination, also for negative slopes',()=>{
  const fit=regress([[0,7],[1,5],[2,3]]);
  assert.equal(fit.gradient,-2);
  assert.equal(fit.intercept,7);
  assert.ok(Math.abs(fit.rSquared-1)<1e-12);
  assert.equal(regress([[0,5],[1,5]]).rSquared,null);
  assert.equal(regress([[0,5],[0,6]]),null);
  assert.equal(regress([[0,5]]),null);
  assert.ok(Math.abs(regress([[0,1],[0,3],[1,5]]).gradient-3)<1e-12);
  assert.ok(regress([[0,0],[1,1],[2,1]]).rSquared<1);
});
test('gradient triangle keeps points on the line when moved or reversed',()=>{
  const fit=regress([[0,2],[2,8]]);
  const tri=gradientTriangle(fit,3,-1);
  assert.deepEqual(Array.from(tri.a),[3,11]);
  assert.deepEqual(Array.from(tri.b),[-1,-1]);
  assert.equal(tri.dx,-4);
  assert.equal(tri.dy,-12);
  assert.equal(tri.gradient,3);
  assert.equal(gradientTriangle(fit,0,0).gradient,null);
});
test('CSV round trips quotes and commas and accepts BOM, quoted fields and blank rows',()=>{
  const source=[['Time, elapsed (s)','Velocity "y" (m/s)'],['0.1','2'],['','4']];
  assert.equal(JSON.stringify(readCSV('\uFEFF'+writeCSV(source)+'\r\n')),JSON.stringify(source));
  assert.throws(()=>readCSV('a,b\r\n1,2,3'),/two fields/);
  assert.throws(()=>readCSV('"a,b'),/not closed/);
  assert.throws(()=>readCSV('"a"x,b'),/Invalid quote/);
});
test('graph report exports share fixed 1200 by 800 dimensions',()=>{
  assert.equal(reportGraphSize.width,1200);
  assert.equal(reportGraphSize.height,800);
});
