'use strict';

// Each unit is a decimal power relative to the SI working unit for its quantity.
const physics = (() => {
  const quantities = {
    force: {name:'Net force', symbol:['F','net'], plainSymbol:'Fₙₑₜ', si:'N', units:{'µN':-6, mN:-3, N:0, kN:3}},
    mass: {name:'Mass', symbol:['m'], si:'kg', units:{mg:-6, g:-3, kg:0}, minimum:0, strictMinimum:true},
    acceleration: {name:'Acceleration', symbol:['a'], si:'m/s²', units:{'mm/s²':-3, 'cm/s²':-2, 'm/s²':0}},
    voltage: {name:'Voltage', symbol:['V'], si:'V', units:{'µV':-6, mV:-3, V:0, kV:3}},
    current: {name:'Current', symbol:['I'], si:'A', units:{'µA':-6, mA:-3, A:0, kA:3}},
    resistance: {name:'Resistance', symbol:['R'], si:'Ω', units:{'mΩ':-3, 'Ω':0, 'kΩ':3, 'MΩ':6}, minimum:0}
  };
  const equations = {
    newton: {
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

  function convert(value, quantity, from, to) {
    const units = quantities[quantity]?.units;
    if (!units || !Object.hasOwn(units, from) || !Object.hasOwn(units, to)) {
      throw new SolverError('unit', 'Select units for the same physical quantity.');
    }
    finite(value);
    if (value === 0 || from === to) return value === 0 ? 0 : value;
    const [significand, exponent] = value.toExponential().split('e');
    return finite(Number(significand + 'e' + (Number(exponent) + units[from] - units[to])), true);
  }

  function validateQuantity(quantity, value, isResult = false) {
    const {name, minimum, strictMinimum} = quantities[quantity];
    if (minimum === undefined || value > minimum || (!strictMinimum && value === minimum)) return;
    const requirement = strictMinimum ? 'must be greater than zero' : 'cannot be negative';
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
    const a = evaluate(left, values);
    const b = evaluate(right, values);
    switch (operation) {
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

  function solve(equationId, unknown, inputs, outputUnit) {
    const equation = equations[equationId];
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
        values[key] = siValue;
        if (input.unit !== quantity.si) conversions.push({key, value, from:input.unit, siValue, to:quantity.si});
      } catch (error) {
        if (!(error instanceof SolverError)) throw error;
        if (error.field) throw error;
        throw new SolverError(error.code, quantity.name + ': ' + error.message, key);
      }
    }
    equation.validateInputs?.(values, unknown);
    const siResult = evaluate(equation.forms[unknown], values);
    validateQuantity(unknown, siResult, true);
    equation.validateResult?.(siResult, values, unknown);
    const output = quantities[unknown];
    return {values, conversions, siResult, result:convert(siResult, unknown, output.si, outputUnit)};
  }

  // Round for presentation only; neither the solver nor the conversion uses this.
  function formatNumber(value) {
    if (value === 0) return '0';
    const [mantissa, rawExponent] = value.toExponential(9).split('e');
    const exponent = Number(rawExponent);
    const clean = mantissa.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
    return exponent >= 6 || exponent < -3 ? clean + 'e' + exponent : String(Number(clean + 'e' + exponent));
  }

  return {quantities, equations, parseNumber, convert, evaluate, solve, formatNumber};
})();
