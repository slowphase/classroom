'use strict';

// Units are decimal exponents, or explicit scale factors, relative to the working unit.
const physics = (() => {
  const lengthUnits = {nm:-9,'µm':-6,mm:-3,cm:-2,dm:-1,m:0,km:3};
  const forceUnits = {'µN':-6,mN:-3,N:0,kN:3,MN:6};
  const speedUnits = {'cm/s':-2,'m/s':0,'km/s':3,'km/h':{factor:1/3.6}};
  const accelerationUnits = {'mm/s²':-3,'cm/s²':-2,'m/s²':0,'km/s²':3};
  const timeUnits = {ns:-9,'µs':-6,ms:-3,s:0,min:{factor:60},h:{factor:3600},d:{factor:86400}};
  const energyUnits = {'µJ':-6,mJ:-3,J:0,kJ:3,MJ:6,GJ:9,Wh:{factor:3600},kWh:{factor:3600000}};
  const powerUnits = {'µW':-6,mW:-3,W:0,kW:3,MW:6,GW:9};
  const absoluteTemperatureUnits = {K:{factor:1,anchor:273.15,min:0},'°C':{factor:1,anchor:0,min:-273.15},'°F':{factor:5/9,anchor:32,min:-459.67}};
  const differenceUnits = {mK:-3,K:0,'°C':0,'°F':{factor:5/9}};
  const powerUnitsForLength = power => Object.fromEntries(Object.entries(lengthUnits).map(([unit,exponent]) =>
    [unit + (power === 2 ? '²' : '³'),exponent * power]));
  const conversionCategories = {
    length:{label:'Length',si:'m',units:lengthUnits},
    mass:{label:'Mass',si:'kg',units:{ng:-12,'µg':-9,mg:-6,cg:-5,g:-3,kg:0,t:3}},
    time:{label:'Time',si:'s',units:timeUnits},
    area:{label:'Area',si:'m²',units:{...powerUnitsForLength(2),ha:4}},
    volume:{label:'Volume',si:'m³',units:{...powerUnitsForLength(3),'µL':-9,mL:-6,cL:-5,L:-3,kL:0}},
    speed:{label:'Speed',si:'m/s',units:speedUnits},
    acceleration:{label:'Acceleration',si:'m/s²',units:accelerationUnits},
    temperature:{label:'Temperature (absolute)',si:'K',units:absoluteTemperatureUnits},
    temperatureChange:{label:'Temperature difference',si:'K',units:differenceUnits},
    force:{label:'Force',si:'N',units:forceUnits},
    pressure:{label:'Pressure',si:'Pa',units:{Pa:0,hPa:2,kPa:3,MPa:6,GPa:9,bar:5,atm:{factor:101325}}},
    energy:{label:'Energy',si:'J',units:energyUnits},
    power:{label:'Power',si:'W',units:powerUnits},
    density:{label:'Density',si:'kg/m³',units:{'kg/m³':0,'g/cm³':3,'g/mL':3,'kg/L':3,'g/L':0}},
    frequency:{label:'Frequency',si:'Hz',units:{mHz:-3,Hz:0,kHz:3,MHz:6,GHz:9}},
    current:{label:'Electric current',si:'A',units:{nA:-9,'µA':-6,mA:-3,A:0,kA:3}},
    voltage:{label:'Potential difference',si:'V',units:{nV:-9,'µV':-6,mV:-3,V:0,kV:3,MV:6}},
    resistance:{label:'Electrical resistance',si:'Ω',units:{mΩ:-3,Ω:0,kΩ:3,MΩ:6,GΩ:9}},
    amount:{label:'Amount of substance',si:'mol',units:{nmol:-9,'µmol':-6,mmol:-3,mol:0,kmol:3}}
  };
  function quantity(name, symbol, si, units, domain = {}) {
    return {name,symbol:typeof symbol === 'string' ? [symbol] : symbol,si,units,...domain};
  }
  const nonnegative = {minimum:0};
  const positive = {minimum:0,strictMinimum:true};
  const quantities = {
    magnification: quantity('Magnification','M','ratio',{ratio:0},positive),
    imageSize: quantity('Image size',['s','image'],'m',lengthUnits,{...positive,defaultUnit:'mm'}),
    actualSize: quantity('Actual size',['s','actual'],'m',lengthUnits,{...positive,defaultUnit:'µm'}),
    force: quantity('Net force',['F','net'],'N',forceUnits,{plainSymbol:'Fₙₑₜ'}),
    mass: quantity('Mass','m','kg',conversionCategories.mass.units,positive),
    acceleration: quantity('Acceleration','a','m/s²',accelerationUnits),
    voltage: {name:'Voltage', symbol:['V'], si:'V', units:conversionCategories.voltage.units},
    current: {name:'Current', symbol:['I'], si:'A', units:conversionCategories.current.units},
    resistance: {name:'Resistance', symbol:['R'], si:'Ω', units:conversionCategories.resistance.units, minimum:0},
    speed: quantity('Speed','v','m/s',speedUnits,nonnegative),
    distance: quantity('Distance','d','m',lengthUnits,nonnegative),
    displacement: quantity('Displacement','s','m',lengthUnits),
    time: quantity('Elapsed time','t','s',timeUnits,nonnegative),
    initialVelocity: quantity('Initial velocity','u','m/s',speedUnits),
    finalVelocity: quantity('Final velocity','v','m/s',speedUnits),
    velocity: quantity('Velocity','v','m/s',speedUnits),
    gravity: quantity('Gravitational acceleration','g','m/s²',accelerationUnits,{...nonnegative,initialValue:'9.81'}),
    weight: quantity('Weight (magnitude)',['F','g'],'N',forceUnits,{...nonnegative,plainSymbol:'Fᵍ'}),
    density: quantity('Density','ρ','kg/m³',conversionCategories.density.units,positive),
    volume: quantity('Volume','V','m³',conversionCategories.volume.units,positive),
    momentum: quantity('Momentum','p','kg·m/s',{'g·m/s':-3,'kg·m/s':0,'N·s':0}),
    changeMomentum: quantity('Change in momentum','Δp','kg·m/s',{'g·m/s':-3,'kg·m/s':0,'N·s':0}),
    impulse: quantity('Impulse','J','N·s',{'mN·s':-3,'N·s':0,'kN·s':3,'kg·m/s':0}),
    averageForce: quantity('Average force',['F','avg'],'N',forceUnits,{plainSymbol:'Fₐᵥɡ'}),
    impulseTime: quantity('Time interval','Δt','s',timeUnits,nonnegative),
    kinetic: quantity('Kinetic energy',['E','k'],'J',energyUnits,{...nonnegative,plainSymbol:'Eₖ'}),
    potential: quantity('Change in gravitational potential energy',['E','p'],'J',energyUnits,{plainSymbol:'Eₚ'}),
    height: quantity('Height relative to reference','h','m',lengthUnits),
    work: quantity('Work','W','J',energyUnits),
    parallelForce: quantity('Force component along displacement','F','N',forceUnits),
    power: quantity('Power','P','W',powerUnits),
    electricalEnergy: quantity('Electrical energy','E','J',energyUnits),
    waveSpeed: quantity('Wave speed','v','m/s',speedUnits,positive),
    frequency: quantity('Frequency','f','Hz',conversionCategories.frequency.units,positive),
    wavelength: quantity('Wavelength','λ','m',lengthUnits,positive),
    period: quantity('Period','T','s',timeUnits,positive),
    pressure: quantity('Pressure','p','Pa',conversionCategories.pressure.units,nonnegative),
    normalForce: quantity('Normal force (magnitude)','F','N',forceUnits,nonnegative),
    area: quantity('Area','A','m²',conversionCategories.area.units,positive),
    heat: quantity('Thermal energy transferred','Q','J',energyUnits),
    specificHeat: quantity('Specific heat capacity','c','J/(kg·K)',{'J/(kg·K)':0,'kJ/(kg·K)':3,'J/(g·°C)':3},positive),
    temperatureChange: quantity('Temperature change','ΔT','K',differenceUnits),
    efficiency: quantity('Efficiency','η','ratio',{'%':-2,ratio:0},{...nonnegative,maximum:1,defaultUnit:'%'}),
    usefulEnergy: quantity('Useful energy output',['E','useful'],'J',energyUnits,nonnegative),
    inputEnergy: quantity('Total energy input',['E','in'],'J',energyUnits,positive)
  };
  const magnification = {
    original:'magnification',
    forms:{
      magnification:['divide','imageSize','actualSize'],
      imageSize:['multiply','magnification','actualSize'],
      actualSize:['divide','imageSize','magnification']
    }
  };
  const equations = {
    newton: {
      topic:'Motion and forces',
      name:"Newton's second law",
      context:'Use the net force and acceleration along one axis. A negative value points opposite to your chosen positive direction.',
      original:'force', defaultUnknown:'acceleration',
      forms:{
        force:['multiply','mass','acceleration'],
        mass:['divide','force','acceleration'],
        acceleration:['divide','force','mass']
      },
      example:{unknown:'acceleration', inputs:{force:{value:'20',unit:'N'}, mass:{value:'4',unit:'kg'}}}
    },
    ohm: {
      topic:'Electricity',
      name:"Ohm's law",
      context:'Use a fixed resistance and consistent voltage and current directions. Zero resistance models an ideal short.',
      original:'voltage', defaultUnknown:'voltage',
      forms:{
        voltage:['multiply','current','resistance'],
        current:['divide','voltage','resistance'],
        resistance:['divide','voltage','current']
      },
      example:{unknown:'voltage', inputs:{current:{value:'20',unit:'mA'}, resistance:{value:'1',unit:'kΩ'}}}
    }
  };

  const mul = (a,b) => ['multiply',a,b];
  const div = (a,b) => ['divide',a,b];
  const add = (a,b) => ['add',a,b];
  const sub = (a,b) => ['subtract',a,b];
  const square = a => ['power',a,2];
  const sqrt = a => ['root',a,2];
  const reciprocal = a => div(1,a);
  const half = value => mul(div(1,2),value);
  const x = (value,unit) => ({value:String(value),unit});
  function definition(topic,name,context,forms,values,{unknown = Object.keys(forms)[0],validate} = {}) {
    const original = Object.keys(forms)[0];
    return {topic,name,context,original,forms,defaultUnknown:unknown,validate,
      example:{unknown,inputs:Object.fromEntries(Object.entries(values).filter(([key]) => key !== unknown))}};
  }
  function product(out,...factors) {
    const multiplyAll = terms => terms.reduce(mul);
    return Object.fromEntries([[out,multiplyAll(factors)],...factors.map(factor =>
      [factor,div(out,multiplyAll(factors.filter(key => key !== factor)))])]);
  }
  const quotient = (out,numerator,denominator) => ({
    [out]:div(numerator,denominator), [numerator]:mul(out,denominator), [denominator]:div(numerator,out)
  });
  const positiveTime = (key,value) => {
    if (key === 'time' && value === 0) throw new SolverError('physical','Elapsed time must be greater than zero for an average.');
  };
  const topics = ['Motion and forces','Energy, work and power','Electricity','Waves','Matter and pressure','Thermal physics'];
  const [motion,energy,electricity,waves,matter,thermal] = topics;
  Object.assign(equations, {
    speed:definition(motion,'Average speed','Use the total distance travelled and a positive elapsed time. Speed has no direction.',
      quotient('speed','distance','time'),{distance:x(90,'km'),time:x(1.5,'h')},{validate:positiveTime}),
    acceleration:definition(motion,'Average acceleration','Use signed velocities along one axis and a positive time interval.',
      {acceleration:div(sub('finalVelocity','initialVelocity'),'time'),
       finalVelocity:add('initialVelocity',mul('acceleration','time')),initialVelocity:sub('finalVelocity',mul('acceleration','time')),
       time:div(sub('finalVelocity','initialVelocity'),'acceleration')},
      {initialVelocity:x(12,'m/s'),finalVelocity:x(4,'m/s'),time:x(2,'s')},{validate:positiveTime}),
    weight:definition(motion,'Weight','Weight here is the magnitude of gravitational force. Enter the local gravitational acceleration.',
      product('weight','mass','gravity'),{mass:x(2,'kg'),gravity:x(9.81,'m/s²')}),
    momentum:definition(motion,'Momentum','Use a signed velocity along one axis.',
      product('momentum','mass','velocity'),{mass:x(3,'kg'),velocity:x(-4,'m/s')}),
    impulseMomentum:definition(motion,'Impulse and momentum change','Use the same positive direction for impulse and change in momentum.',
      {impulse:'changeMomentum',changeMomentum:'impulse'},{changeMomentum:x(-6,'kg·m/s')}),
    impulseForce:definition(motion,'Impulse from average force','Use the signed average net force along one axis over the time interval.',
      product('impulse','averageForce','impulseTime'),{averageForce:x(-5,'N'),impulseTime:x(400,'ms')}),
    finalVelocity:definition(motion,'Final velocity from time','Use constant acceleration and signed velocities along one axis.',
      {finalVelocity:add('initialVelocity',mul('acceleration','time')),initialVelocity:sub('finalVelocity',mul('acceleration','time')),
       acceleration:div(sub('finalVelocity','initialVelocity'),'time'),time:div(sub('finalVelocity','initialVelocity'),'acceleration')},
      {initialVelocity:x(2,'m/s'),acceleration:x(3,'m/s²'),time:x(4,'s')}),
    displacementAcceleration:definition(motion,'Displacement from acceleration','Use constant acceleration along one axis. Solving for elapsed time can give two valid answers.',
      {displacement:add(mul('initialVelocity','time'),half(mul('acceleration',square('time')))),
       initialVelocity:div(sub('displacement',half(mul('acceleration',square('time')))),'time'),
       acceleration:div(mul(2,sub('displacement',mul('initialVelocity','time'))),square('time')),
       time:['quadratic',half('acceleration'),'initialVelocity',['negate','displacement']]},
      {displacement:x(6,'m'),initialVelocity:x(4,'m/s'),acceleration:x(-1,'m/s²')},{unknown:'time'}),
    velocityDisplacement:definition(motion,'Velocity without time','Use constant acceleration along one axis. Squared velocity alone leaves the direction ambiguous.',
      {finalVelocity:['plusMinus',sqrt(add(square('initialVelocity'),mul(2,mul('acceleration','displacement'))))],
       initialVelocity:['plusMinus',sqrt(sub(square('finalVelocity'),mul(2,mul('acceleration','displacement'))))],
       acceleration:div(sub(square('finalVelocity'),square('initialVelocity')),mul(2,'displacement')),
       displacement:div(sub(square('finalVelocity'),square('initialVelocity')),mul(2,'acceleration'))},
      {initialVelocity:x(3,'m/s'),acceleration:x(2,'m/s²'),displacement:x(4,'m')}),
    displacementAverage:definition(motion,'Displacement from average velocity','For constant acceleration, average the signed initial and final velocities.',
      {displacement:half(mul(add('initialVelocity','finalVelocity'),'time')),
       initialVelocity:sub(div(mul(2,'displacement'),'time'),'finalVelocity'),
       finalVelocity:sub(div(mul(2,'displacement'),'time'),'initialVelocity'),
       time:div(mul(2,'displacement'),add('initialVelocity','finalVelocity'))},
      {initialVelocity:x(-3,'m/s'),finalVelocity:x(1,'m/s'),time:x(5,'s')}),
    kinetic:definition(energy,'Kinetic energy','Use speed, a non-negative scalar, and a positive mass.',
      {kinetic:half(mul('mass',square('speed'))),mass:div(mul(2,'kinetic'),square('speed')),speed:sqrt(div(mul(2,'kinetic'),'mass'))},
      {mass:x(2,'kg'),speed:x(3,'m/s')}),
    potential:definition(energy,'Gravitational potential energy','Use a uniform gravitational field. Height is measured relative to a reference and can be negative.',
      product('potential','mass','gravity','height'),{mass:x(2,'kg'),gravity:x(9.81,'m/s²'),height:x(5,'m')}),
    work:definition(energy,'Work','Use a constant force component along the displacement. A component opposing the motion does negative work.',
      product('work','parallelForce','distance'),{parallelForce:x(-8,'N'),distance:x(3,'m')}),
    power:definition(energy,'Average power','Use the signed work done over a positive elapsed time.',
      quotient('power','work','time'),{work:x(120,'J'),time:x(4,'s')},{validate:positiveTime}),
    efficiency:definition(energy,'Energy-transfer efficiency','Use positive total energy input. Ordinary energy transfers have an efficiency from 0% to 100%.',
      {efficiency:mul(div('usefulEnergy','inputEnergy'),['percent',100]),
       usefulEnergy:mul(div('efficiency',['percent',100]),'inputEnergy'),
       inputEnergy:div('usefulEnergy',div('efficiency',['percent',100]))},
      {usefulEnergy:x(75,'J'),inputEnergy:x(100,'J')}),
    electricalPower:definition(electricity,'Electrical power','Use DC values and a consistent voltage polarity and current direction.',
      product('power','voltage','current'),{voltage:x(12,'V'),current:x(500,'mA')}),
    electricalEnergy:definition(electricity,'Electrical energy','Use constant power, or average power over the interval.',
      product('electricalEnergy','power','time'),{power:x(1.5,'kW'),time:x(2,'h')}),
    waves:definition(waves,'Wave speed','Use positive frequency and wavelength in the same medium.',
      product('waveSpeed','frequency','wavelength'),{frequency:x(50,'Hz'),wavelength:x(4,'m')}),
    period:definition(waves,'Period and frequency','Use a positive frequency or a positive time per cycle.',
      {period:reciprocal('frequency'),frequency:reciprocal('period')},{frequency:x(50,'Hz')}),
    density:definition(matter,'Density','Use a positive mass and volume.',
      quotient('density','mass','volume'),{mass:x(270,'g'),volume:x(100,'cm³')}),
    pressure:definition(matter,'Pressure','Use the magnitude of the normal force, spread uniformly over the contact area.',
      quotient('pressure','normalForce','area'),{normalForce:x(200,'N'),area:x(20,'cm²')}),
    thermal:definition(thermal,'Thermal energy','Assumes constant specific heat capacity and no change of state. Temperature change is final minus initial temperature.',
      product('heat','mass','specificHeat','temperatureChange'),{mass:x(2,'kg'),specificHeat:x(4.18,'kJ/(kg·K)'),temperatureChange:x(-5,'°C')})
  });
  equations.velocityDisplacement.originalForm = [
    square('finalVelocity'),add(square('initialVelocity'),mul(2,mul('acceleration','displacement')))
  ];
  // A simplified equivalent to the general quadratic formula for this model.
  equations.displacementAcceleration.working = {
    time:div(['plusMinusPair',['negate','initialVelocity'],
      sqrt(add(square('initialVelocity'),mul(2,mul('acceleration','displacement'))))],'acceleration')
  };

  class SolverError extends Error {
    constructor(code, message, field) {
      super(message);
      this.code = code;
      this.field = field;
    }
  }

  const rangeError = () => new SolverError('range', 'This value is too large or too small to calculate reliably.');
  function finite(value, nonzero = false) {
    if (!Number.isFinite(value) || (value === 0 ? nonzero : Math.abs(value) < 2 ** -1022)) throw rangeError();
    return value === 0 ? 0 : value;
  }

  function parseNumber(raw) {
    const input = String(raw ?? '').trim().replaceAll('−', '-');
    if (!input) throw new SolverError('missing', 'Enter a value.');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(input)) {
      throw new SolverError('number', 'Enter a number, such as 2.5 or 2.5e-3.');
    }
    const significand = input.split(/e/i)[0];
    return finite(Number(input), /[1-9]/.test(significand));
  }

  function unitPair(quantity, from, to) {
    const units = (Object.hasOwn(conversionCategories,quantity) ? conversionCategories[quantity] : quantities[quantity])?.units;
    if (!units || !Object.hasOwn(units, from) || !Object.hasOwn(units, to)) {
      throw new SolverError('unit', 'Select units for the same physical quantity.');
    }
    return [units[from],units[to]];
  }
  const scaleFor = unit => typeof unit === 'number' ? 10 ** unit : unit.factor;
  function conversionRule(quantity, from, to) {
    const [source,target] = unitPair(quantity,from,to);
    return {factor:scaleFor(source)/scaleFor(target),sourceOffset:-(source.anchor || 0) || 0,targetOffset:target.anchor ?? 0};
  }
  function convert(value, quantity, from, to) {
    const [source,target] = unitPair(quantity,from,to);
    finite(value);
    if (quantity === 'temperature') {
      if (value < source.min) throw new SolverError('physical','Absolute temperatures cannot be below absolute zero.');
      if (from === to) return finite(value);
      if (value === source.min) return target.min;
      return finite(Math.max(target.min,(value-source.anchor)*(source.factor/target.factor)+target.anchor));
    }
    if (from === to) return finite(value);
    if (typeof source === 'number' && typeof target === 'number') {
      if (value === 0) return 0;
      const [significand, exponent] = value.toExponential().split('e');
      return finite(Number(significand + 'e' + (Number(exponent) + source - target)), true);
    }
    const factor=scaleFor(source)/scaleFor(target);
    return finite(value*factor,value!==0);
  }

  function validateQuantity(quantity, value, isResult = false) {
    const {name, minimum, maximum, strictMinimum} = quantities[quantity];
    const bounded = maximum !== undefined;
    if (value <= (maximum ?? Infinity) && (minimum === undefined || value > minimum || (!strictMinimum && value === minimum))) return;
    const requirement = bounded ? 'must be between 0% and 100%' : strictMinimum ? 'must be greater than zero' : 'cannot be negative';
    const message = isResult ? 'The mathematical result is outside this model. ' : '';
    throw new SolverError('physical', message + name + ' ' + requirement + '.', isResult ? undefined : quantity);
  }

  // A form is an expression tree. Leaves can be variable keys or constants.
  // Rearrangements can be supplied independently, including when an equation
  // has more than three quantities or an equation-specific solution domain.
  function evaluate(expression, values) {
    if (typeof expression === 'string') return values[expression];
    if (typeof expression === 'number') return expression;
    const [operation, left, right] = expression;
    if (operation === 'percent') return left / 100;
    const a = evaluate(left, values);
    if (operation === 'negate') return finite(-a);
    const b = evaluate(right, values);
    switch (operation) {
      case 'add': return finite(a + b);
      case 'subtract': return finite(a - b);
      case 'multiply': return finite(a * b, a !== 0 && b !== 0);
      case 'divide':
        if (b === 0) {
          if (a === 0) throw new SolverError('indeterminate', 'No unique solution. Both the numerator and denominator are zero.');
          throw new SolverError('inconsistent', 'No solution for these values. A non-zero numerator cannot be divided by zero.');
        }
        return finite(a / b, a !== 0);
      case 'power':
        if ((a === 0 && b <= 0) || (a < 0 && !Number.isInteger(b))) {
          throw new SolverError('domain', 'This power has no defined real value.');
        }
        return finite(a ** b, a !== 0);
      case 'root':
        if (!Number.isInteger(b) || b < 1 || (a < 0 && b % 2 === 0)) {
          throw new SolverError('domain', 'This root has no defined real value.');
        }
        return finite(Math.sign(a) * Math.abs(a) ** (1 / b), a !== 0);
      default: throw new Error('Unknown expression operation: ' + operation);
    }
  }

  function candidates(form, values) {
    if (Array.isArray(form) && form[0] === 'plusMinus') {
      const value = evaluate(form[1], values);
      return value === 0 ? [0] : [-value,value];
    }
    if (!Array.isArray(form) || form[0] !== 'quadratic') return [evaluate(form,values)];
    const coefficients = form.slice(1).map(term => evaluate(term,values));
    const [a0,b0,c0] = coefficients;
    if (a0 === 0) return [evaluate(div(-c0,b0),{})];
    // Scaling avoids squaring huge coefficients. The second root uses the
    // product of the roots to avoid cancellation for unequal magnitudes.
    const scale = Math.max(...coefficients.map(Math.abs));
    const [a,b,c] = coefficients.map(value => finite(value / scale,value !== 0));
    const bSquared = finite(b * b,b !== 0);
    const fourAC = finite(4 * a * c,c !== 0);
    const discriminant = bSquared - fourAC;
    if (discriminant < 0) throw new SolverError('inconsistent','No real solution for these inputs. The discriminant is negative.');
    if (discriminant === 0) return [finite(-b / (2 * a),b !== 0)];
    const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(discriminant)) / 2;
    return [...new Set([finite(q / a,true),finite(c / q,c !== 0)])].sort((left,right) => left - right);
  }

  function solve(equationId, unknown, inputs, outputUnit) {
    const equation = equationId === 'magnification' ? magnification : equations[equationId];
    if (!equation || !Object.hasOwn(equation.forms, unknown)) throw new SolverError('equation', 'Choose an equation and an unknown quantity.');
    const values = {};
    const conversions = [];
    for (const key of Object.keys(equation.forms)) {
      if (key === unknown) continue;
      const quantity = quantities[key];
      const input = inputs[key];
      try {
        const value = parseNumber(input?.value);
        const siValue = convert(value, key, input.unit, quantity.si);
        validateQuantity(key, siValue);
        equation.validate?.(key,siValue);
        values[key] = siValue;
        if (input.unit !== quantity.si) conversions.push({key, value, from:input.unit, siValue, to:quantity.si});
      } catch (error) {
        if (!(error instanceof SolverError)) throw error;
        if (error.field) throw error;
        throw new SolverError(error.code, quantity.name + ': ' + error.message, key);
      }
    }
    const form = equation.forms[unknown];
    const siResults = [];
    const excluded = [];
    for (const value of candidates(form,values)) {
      try {
        validateQuantity(unknown,value,true);
        equation.validate?.(unknown,value);
        siResults.push(value);
      } catch (error) {
        if (!(error instanceof SolverError) || error.code !== 'physical') throw error;
        excluded.push({value,message:error.message});
      }
    }
    if (!siResults.length) throw new SolverError('physical',excluded[0].message);
    const output = quantities[unknown];
    const results = siResults.map(value => convert(value,unknown,output.si,outputUnit));
    const linearForm = Array.isArray(form) && form[0] === 'quadratic' && evaluate(form[1],values) === 0
      ? div(form[3][0] === 'negate' ? form[3][1] : ['negate',form[3]],form[2]) : null;
    return {values,conversions,siResults,results,excluded,linearForm,
      siResult:siResults.length === 1 ? siResults[0] : undefined,result:results.length === 1 ? results[0] : undefined};
  }

  // Round for presentation only; neither the solver nor the conversion uses this.
  function formatNumber(value) {
    if (value === 0) return '0';
    const [mantissa, rawExponent] = value.toExponential(9).split('e');
    const exponent = Number(rawExponent);
    const clean = mantissa.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
    return exponent >= 6 || exponent < -3 ? clean + 'e' + exponent : String(Number(clean + 'e' + exponent));
  }

  return {quantities,equations,topics,magnification,parseNumber,convert,conversionCategories,conversionRule,evaluate,solve,formatNumber};
})();
