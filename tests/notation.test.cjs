const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('function parseMeasurementDecimal('),html.indexOf('const notationMode='));
const {parseMeasurementDecimal:p,formatMeasurementDecimal:d,measurementScientific:s,roundMeasurementSignificant:sf,roundMeasurementPlaces:dp}=vm.runInNewContext(code+'\n({parseMeasurementDecimal,formatMeasurementDecimal,measurementScientific,roundMeasurementSignificant,roundMeasurementPlaces})');
test('written digits, trailing zeros and ambiguous whole-number precision are preserved',()=>{
  assert.equal(p('0.00450').digits.length,3);
  assert.equal(p('12.030').digits.length,5);
  assert.equal(p('4,580').ambiguous,true);
  assert.equal(p('4,580').minimum,3);
  assert.equal(p('4.580e3').ambiguous,false);
  assert.equal(p('0').digits,'0');
});
test('scientific notation round trips signs, superscripts, exponents and zeros',()=>{
  assert.deepEqual({...s(p('0.00072'))},{coefficient:'7.2',exponent:-4});
  assert.equal(d(p('−4.50 × 10⁻³')),'−0.00450');
  assert.equal(d(p('7.2 × 10^+4')),'72000');
  assert.equal(d(p('0e100')),'0');
  assert.deepEqual({...s(p('-0.00'))},{coefficient:'0.00',exponent:0});
  assert.throws(()=>p('1e1001'),/exponent/);
  assert.throws(()=>p('2 + 2'),/number/);
  assert.throws(()=>p('4,50'),/number/);
});
test('rounding uses exact written decimal digits and halfway away from zero',()=>{
  assert.deepEqual({...s(sf(p('4,580'),2))},{coefficient:'4.6',exponent:3});
  assert.equal(d(sf(p('9.996'),3)),'10.0');
  assert.equal(d(dp(p('2.5'),3)),'2.500');
  assert.equal(d(dp(p('1.005'),2)),'1.01');
  assert.equal(d(dp(p('-1.005'),2)),'−1.01');
  assert.equal(d(dp(p('-0.001'),2)),'0.00');
  assert.equal(d(dp(p('.005'),2)),'0.01');
  assert.throws(()=>sf(p('2'),0),/significant figures/);
  assert.throws(()=>dp(p('2'),-1),/decimal places/);
});
