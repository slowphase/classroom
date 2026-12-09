// Run with: node --test tests/*.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../physics-engine.js'), 'utf8');
const {parseNumber, convert, evaluate, solve, formatNumber} = vm.runInNewContext(source + '\nphysics');
const input = (value, unit) => ({value:String(value), unit});
const near = (actual, expected) => assert.ok(Math.abs(actual / expected - 1) < 1e-12, actual + ' ≠ ' + expected);
const error = (code, field) => caught => caught.code === code && caught.field === field;

test("Newton's second law solves all three rearrangements", () => {
  assert.equal(solve('newton','force',{mass:input(5,'kg'),acceleration:input(2,'m/s²')},'N').result, 10);
  assert.equal(solve('newton','acceleration',{force:input(20,'N'),mass:input(4,'kg')},'m/s²').result, 5);
  assert.equal(solve('newton','mass',{force:input(30,'N'),acceleration:input(6,'m/s²')},'kg').result, 5);
});

test("Newton's second law converts mass and preserves directional signs", () => {
  const result = solve('newton','force',{mass:input(500,'g'),acceleration:input(4,'m/s²')},'N');
  assert.equal(result.result, 2);
  assert.equal(result.conversions[0].from, 'g');
  assert.equal(result.conversions[0].siValue, .5);
  assert.equal(solve('newton','force',{mass:input(2,'kg'),acceleration:input('−3','m/s²')},'N').result, -6);
  assert.equal(solve('newton','mass',{force:input(-12,'N'),acceleration:input(-3,'m/s²')},'kg').result, 4);
  assert.equal(solve('newton','acceleration',{force:input(.02,'kN'),mass:input(4000,'g')},'cm/s²').result, 500);
  assert.equal(solve('newton','force',{mass:input(2,'kg'),acceleration:input(0,'m/s²')},'N').result, 0);
  assert.equal(solve('newton','acceleration',{force:input(0,'N'),mass:input(4,'kg')},'m/s²').result, 0);
});

test("Ohm's law solves all three rearrangements and both example conversions", () => {
  assert.equal(solve('ohm','voltage',{current:input(2,'A'),resistance:input(6,'Ω')},'V').result, 12);
  assert.equal(solve('ohm','current',{voltage:input(12,'V'),resistance:input(4,'Ω')},'A').result, 3);
  assert.equal(solve('ohm','resistance',{voltage:input(9,'V'),current:input(.5,'A')},'Ω').result, 18);
  const result = solve('ohm','voltage',{current:input(20,'mA'),resistance:input(1,'kΩ')},'V');
  assert.equal(result.result, 20);
  assert.equal(result.conversions.map(entry => entry.siValue).join(','), '0.02,1000');
  assert.equal(solve('ohm','current',{voltage:input(-12,'V'),resistance:input(4,'Ω')},'mA').result, -3000);
  assert.equal(solve('ohm','resistance',{voltage:input(-9,'V'),current:input(-.5,'A')},'Ω').result, 18);
  assert.equal(solve('ohm','resistance',{voltage:input(0,'V'),current:input(2,'A')},'Ω').result, 0);
  assert.equal(solve('ohm','voltage',{current:input(-2,'A'),resistance:input(0,'Ω')},'V').result, 0);
  assert.equal(solve('ohm','current',{voltage:input(0,'V'),resistance:input(4,'Ω')},'A').result, 0);
});

test('all exposed units convert both ways with the correct decimal factors', () => {
  for (const [quantity, si, units] of [
    ['force','N',{'µN':1e-6,mN:1e-3,N:1,kN:1e3}],
    ['mass','kg',{mg:1e-6,g:1e-3,kg:1}],
    ['acceleration','m/s²',{'mm/s²':1e-3,'cm/s²':1e-2,'m/s²':1}],
    ['voltage','V',{'µV':1e-6,mV:1e-3,V:1,kV:1e3}],
    ['current','A',{'µA':1e-6,mA:1e-3,A:1,kA:1e3}],
    ['resistance','Ω',{'mΩ':1e-3,'Ω':1,'kΩ':1e3,'MΩ':1e6}]
  ]) {
    for (const [unit, factor] of Object.entries(units)) {
      assert.equal(convert(1,quantity,unit,si), factor);
      near(convert(factor,quantity,si,unit), 1);
    }
  }
  assert.equal(convert(2,'resistance','MΩ','kΩ'), 2000);
  assert.equal(convert(-500,'current','µA','mA'), -.5);
  assert.throws(() => convert(1,'mass','N','kg'), error('unit'));
  assert.throws(() => convert(1e307,'force','kN','N'), error('range'));
});

test('input, domain and division errors remain distinct', () => {
  assert.throws(() => solve('newton','force',{},'N'), error('missing','mass'));
  assert.throws(() => solve('newton','force',{mass:input('5kg','kg')},'N'), error('number','mass'));
  for (const mass of [0,-2]) {
    assert.throws(() => solve('newton','acceleration',{force:input(2,'N'),mass:input(mass,'kg')},'m/s²'), error('physical','mass'));
  }
  assert.throws(() => solve('newton','mass',{force:input(0,'N'),acceleration:input(2,'m/s²')},'kg'), error('physical'));
  assert.throws(() => solve('newton','mass',{force:input(2,'N'),acceleration:input(-2,'m/s²')},'kg'), error('physical'));
  assert.throws(() => solve('ohm','voltage',{current:input(2,'A'),resistance:input(-3,'Ω')},'V'), error('physical','resistance'));
  assert.throws(() => solve('ohm','resistance',{voltage:input(9,'V'),current:input(-.5,'A')},'Ω'), error('physical'));
  for (const [equation, unknown, numerator, denominator, nUnit, dUnit, out] of [
    ['newton','mass','force','acceleration','N','m/s²','kg'],
    ['ohm','current','voltage','resistance','V','Ω','A'],
    ['ohm','resistance','voltage','current','V','A','Ω']
  ]) {
    assert.throws(() => solve(equation,unknown,{[numerator]:input(0,nUnit),[denominator]:input(0,dUnit)},out), error('indeterminate'));
    assert.throws(() => solve(equation,unknown,{[numerator]:input(1,nUnit),[denominator]:input(0,dUnit)},out), error('inconsistent'));
  }
});

test('scientific notation, wide magnitudes and clean display', () => {
  assert.equal(parseNumber(' −2.5e−3 '), -.0025);
  assert.equal(parseNumber('0e-1000'), 0);
  for (const text of ['NaN','Infinity','1,000','0x10','1e']) assert.throws(() => parseNumber(text), error('number'));
  for (const text of ['1e309','1e-320','1e-400']) assert.throws(() => parseNumber(text), error('range'));
  near(solve('newton','force',{mass:input('1e150','kg'),acceleration:input('1e150','m/s²')},'N').result, 1e300);
  near(solve('newton','force',{mass:input('1e-150','kg'),acceleration:input('1e-150','m/s²')},'N').result, 1e-300);
  assert.throws(() => solve('ohm','voltage',{current:input('1e300','A'),resistance:input('1e20','Ω')},'V'), error('range'));
  assert.throws(() => solve('ohm','voltage',{current:input('1e-300','A'),resistance:input('1e-30','Ω')},'V'), error('range'));
  for (const [value, display] of [[.1+.2,'0.3'],[1/3,'0.3333333333'],[1e300,'1e300'],[-2e-200,'-2e-200'],[-0,'0']]) {
    assert.equal(formatNumber(value),display);
  }
});

test('expression trees support powers, roots, extra variables and real domains', () => {
  assert.equal(evaluate(['multiply',['divide','mass',2],['power','speed','exponent']],{mass:4,speed:3,exponent:2}), 18);
  near(evaluate(['root',-27,3],{}), -3);
  assert.equal(evaluate(['root',25,2],{}), 5);
  assert.throws(() => evaluate(['root',-4,2],{}), error('domain'));
  assert.throws(() => evaluate(['power',-4,.5],{}), error('domain'));
});
