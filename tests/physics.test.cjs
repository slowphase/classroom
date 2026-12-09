// Run with: node --test tests/*.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../physics-engine.js'), 'utf8');
const {quantities, equations, topics, parseNumber, convert, evaluate, solve, formatNumber} = vm.runInNewContext(source + '\nphysics');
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

test('all 24 equations and every rearrangement recover coherent values', () => {
  const fixtures = {
    newton:{force:20,mass:4,acceleration:5},
    ohm:{voltage:12,current:2,resistance:6},
    speed:{speed:15,distance:90,time:6},
    acceleration:{acceleration:-4,finalVelocity:4,initialVelocity:12,time:2},
    weight:{weight:20,mass:2,gravity:10},
    momentum:{momentum:-12,mass:3,velocity:-4},
    impulseMomentum:{impulse:-6,changeMomentum:-6},
    impulseForce:{impulse:-2,averageForce:-5,impulseTime:.4},
    finalVelocity:{finalVelocity:14,initialVelocity:2,acceleration:3,time:4},
    displacementAcceleration:{displacement:6,initialVelocity:4,acceleration:-1,time:2},
    velocityDisplacement:{finalVelocity:5,initialVelocity:3,acceleration:2,displacement:4},
    displacementAverage:{displacement:-5,initialVelocity:-3,finalVelocity:1,time:5},
    kinetic:{kinetic:9,mass:2,speed:3},
    potential:{potential:-100,mass:2,gravity:10,height:-5},
    work:{work:-24,parallelForce:-8,distance:3},
    power:{power:30,work:120,time:4},
    efficiency:{efficiency:.75,usefulEnergy:75,inputEnergy:100},
    electricalPower:{power:6,voltage:12,current:.5},
    electricalEnergy:{electricalEnergy:3000,power:1500,time:2},
    waves:{waveSpeed:200,frequency:50,wavelength:4},
    period:{period:.02,frequency:50},
    density:{density:2700,mass:.27,volume:.0001},
    pressure:{pressure:100000,normalForce:200,area:.002},
    thermal:{heat:-41800,mass:2,specificHeat:4180,temperatureChange:-5}
  };
  assert.equal(Object.keys(equations).sort().join(','),Object.keys(fixtures).sort().join(','));
  assert.equal(new Set(Object.values(equations).map(item=>item.topic)).size,topics.length);
  let rearrangements = 0;
  for (const [id, values] of Object.entries(fixtures)) {
    assert.equal(Object.keys(equations[id].forms).sort().join(','),Object.keys(values).sort().join(','));
    for (const [unknown, expected] of Object.entries(values)) {
      const known = Object.fromEntries(Object.entries(values).filter(([key]) => key !== unknown)
        .map(([key,value]) => [key,input(value,quantities[key].si)]));
      const {results} = solve(id,unknown,known,quantities[unknown].si);
      assert.ok(results.some(value=>Math.abs(value/expected-1)<1e-12),id + ' → ' + unknown + ': ' + results);
      const expectedCount = (id === 'displacementAcceleration' && unknown === 'time') ||
        (id === 'velocityDisplacement' && ['initialVelocity','finalVelocity'].includes(unknown)) ? 2 : 1;
      assert.equal(results.length,expectedCount,id + ' → ' + unknown);
      rearrangements++;
    }
  }
  assert.equal(rearrangements,77);
});

test('every configured worked example produces finite answers', () => {
  for (const [id, {example:{unknown,inputs}}] of Object.entries(equations)) {
    const {si,defaultUnit} = quantities[unknown];
    const solved = solve(id,unknown,inputs,defaultUnit ?? si);
    assert.ok(solved.results.length > 0 && solved.results.every(Number.isFinite),id);
  }
});

test('scaled time, volume, energy and temperature changes convert correctly', () => {
  for (const [quantity, from, to, value, expected] of [
    ['distance','km','m',2,2000], ['mass','t','kg',.5,500],
    ['speed','km/h','m/s',90,25], ['velocity','m/s','km/h',-20,-72],
    ['time','h','min',2,120], ['time','µs','s',2,2e-6],
    ['volume','cm³','m³',100,.0001], ['volume','L','mL',2,2000],
    ['area','cm²','m²',20,.002], ['density','g/cm³','kg/m³',2.7,2700],
    ['electricalEnergy','kWh','J',2,7200000], ['power','kW','W',2,2000],
    ['temperatureChange','°C','K',-10,-10], ['temperatureChange','°F','K',-18,-10],
    ['specificHeat','J/(g·°C)','J/(kg·K)',4.18,4180], ['efficiency','%','ratio',75,.75],
    ['frequency','MHz','Hz',2,2000000], ['wavelength','nm','m',500,5e-7],
    ['pressure','bar','kPa',2,200], ['impulse','kN·s','N·s',.5,500]
  ]) {
    near(convert(value,quantity,from,to),expected);
    near(convert(expected,quantity,to,from),value);
  }
  assert.equal(solve('efficiency','efficiency',{usefulEnergy:input(3,'kJ'),inputEnergy:input(4,'kJ')},'%').result,75);
  assert.equal(solve('efficiency','usefulEnergy',{efficiency:input(75,'%'),inputEnergy:input(4,'kJ')},'kJ').result,3);
  near(solve('electricalEnergy','electricalEnergy',{power:input(1.5,'kW'),time:input(2,'h')},'kWh').result,3);
  assert.equal(solve('thermal','heat',{mass:input(2,'kg'),specificHeat:input(4180,'J/(kg·K)'),temperatureChange:input(-9,'°F')},'kJ').result,-41.8);
});

test('quadratic and squared-velocity solvers distinguish two, one and no roots', () => {
  const time = (s,u,a) => solve('displacementAcceleration','time',{
    displacement:input(s,'m'),initialVelocity:input(u,'m/s'),acceleration:input(a,'m/s²')
  },'s');
  assert.equal(time(6,4,-1).results.join(','),'2,6');
  assert.equal(time(8,4,-1).results.join(','),'4');
  assert.equal(time(8,4,0).result,2);
  assert.ok(time(8,4,0).linearForm);
  const filtered = time(3,2,2);
  assert.equal(filtered.result,1);
  assert.equal(filtered.excluded[0].value,-3);
  assert.throws(()=>time(-2,0,2),error('inconsistent'));
  assert.throws(()=>time(2,0,0),error('inconsistent'));
  assert.throws(()=>time(0,0,0),error('indeterminate'));
  assert.throws(()=>time(-3,2,0),error('physical'));
  const v = (u,a,s) => solve('velocityDisplacement','finalVelocity',{
    initialVelocity:input(u,'m/s'),acceleration:input(a,'m/s²'),displacement:input(s,'m')
  },'m/s');
  assert.equal(v(3,2,4).results.join(','),'-5,5');
  assert.equal(v(2,-1,2).results.join(','),'0');
  assert.throws(()=>v(1,-2,1),error('domain'));
});

test('equation domains distinguish signed quantities, invalid values and zero denominators', () => {
  assert.throws(()=>solve('speed','distance',{speed:input(-2,'m/s'),time:input(4,'s')},'m'),error('physical','speed'));
  assert.throws(()=>solve('speed','time',{speed:input(2,'m/s'),distance:input(0,'m')},'s'),error('physical'));
  assert.throws(()=>solve('acceleration','time',{initialVelocity:input(3,'m/s'),finalVelocity:input(3,'m/s'),acceleration:input(0,'m/s²')},'s'),error('indeterminate'));
  assert.throws(()=>solve('weight','weight',{mass:input(2,'kg'),gravity:input(-1,'m/s²')},'N'),error('physical','gravity'));
  assert.throws(()=>solve('period','period',{frequency:input(0,'Hz')},'s'),error('physical','frequency'));
  assert.throws(()=>solve('density','density',{mass:input(1,'kg'),volume:input(0,'L')},'kg/m³'),error('physical','volume'));
  assert.throws(()=>solve('pressure','pressure',{normalForce:input(1,'N'),area:input(0,'m²')},'Pa'),error('physical','area'));
  assert.throws(()=>solve('efficiency','efficiency',{usefulEnergy:input(5,'J'),inputEnergy:input(4,'J')},'%'),error('physical'));
  assert.throws(()=>solve('efficiency','usefulEnergy',{efficiency:input(101,'%'),inputEnergy:input(4,'J')},'J'),error('physical','efficiency'));
  assert.equal(solve('efficiency','efficiency',{usefulEnergy:input(4,'J'),inputEnergy:input(4,'J')},'%').result,100);
  assert.equal(solve('efficiency','efficiency',{usefulEnergy:input(0,'J'),inputEnergy:input(4,'J')},'%').result,0);
  assert.throws(()=>solve('thermal','mass',{heat:input(0,'J'),specificHeat:input(4180,'J/(kg·K)'),temperatureChange:input(0,'K')},'kg'),error('indeterminate'));
  assert.equal(evaluate(['subtract',['add',8,4],6],{}),6);
});
