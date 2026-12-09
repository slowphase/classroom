// Run with: node --test tests/classroom.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const graphCode = script.slice(script.indexOf('function numberFrom('), script.indexOf('function drawPlot('));
const chemistryCode = script.slice(script.indexOf('const elementData ='), script.indexOf('function showCounts('));
const api = vm.runInNewContext(graphCode + chemistryCode + `
  ({elementData, elements, elementMassLabel, matchingElements, calculateFormulaMass,
    parseEquation, balanceEquation, countSides, reactionText, numberFrom, axis, regress,
    elementFamilies, elementFamily, ionData, parseIon, buildIonicFormula, checkIonicFormula})
`, {}, {timeout: 1000});

test('element data covers all 118 elements and gives each a unique table position', () => {
  assert.equal(api.elements.size, 118);
  assert.equal(new Set(api.elementData.map(element => element.name)).size, 118);
  const positions = new Set();
  for (const [index, element] of api.elementData.entries()) {
    assert.equal(element.number, index + 1);
    assert.match(element.qcaa, /^(?:\d+(?:\.\d+)?|\(\d+(?:\.\d+)?\))$/);
    const position = element.group ? element.period + ':' + element.group : 'series:' + element.number;
    assert.ok(!positions.has(position), position);
    positions.add(position);
  }
  assert.equal(api.elements.get('He').group, 18);
  assert.equal(api.elements.get('Hf').group, 4);
  assert.equal(api.elements.get('Og').group, 18);
  assert.equal(api.elements.get('Lu').group, 0);
  assert.equal(api.elements.get('Lr').period, 7);
});

test('element lookup supports names, partial names, symbols and atomic numbers', () => {
  for (const query of ['chlorine', 'chlor', 'CL', '17']) {
    assert.equal(api.matchingElements(query)[0].symbol, 'Cl');
  }
  assert.equal(api.matchingElements('118')[0].symbol, 'Og');
  assert.equal(api.matchingElements('119').length, 0);
});

test('mass conventions reproduce the classroom examples and preserve QCAA values', () => {
  for (const [formula, school, qcaa] of [
    ['H₂O', 1800n, 1802n],
    ['CO2', 4400n, 4401n],
    ['Ca(OH)2', 7400n, 7410n],
    ['Al2(SO4)3', 34200n, 34214n],
    ['NaCl', 5850n, 5844n],
    ['CuCl2', 13450n, 13445n],
    ['K4[Fe(CN)6]', 36800n, 36837n]
  ]) {
    assert.equal(api.calculateFormulaMass(formula, 'school').total, school, formula);
    assert.equal(api.calculateFormulaMass(formula, 'qcaa').total, qcaa, formula);
  }
  assert.equal(api.elementMassLabel(api.elements.get('Cl'), 'school'), '35.5');
  assert.equal(api.elementMassLabel(api.elements.get('Cu'), 'school'), '63.5');
  assert.equal(api.elementMassLabel(api.elements.get('Dy'), 'school'), '163');
  assert.equal(api.elementMassLabel(api.elements.get('O'), 'qcaa'), '16.00');
  const formula = api.calculateFormulaMass('K4[Fe(CN)6]', 'school');
  assert.equal(formula.compound.atoms.get('N'), 6n);
  assert.equal(formula.compound.atoms.get('C'), 6n);
});

test('malformed formulas get specific errors and isotope values remain distinct', () => {
  for (const [formula, error] of [
    ['', /chemical formula/], ['nacl', /element symbols/], ['Xx2O', /element symbols/],
    ['Ca(OH]2', /brackets/], ['Ca(OH2', /brackets/], ['CaOH)2', /brackets/],
    ['H0', /subscript/], ['H10000', /subscript/], ['2H2O', /coefficient/],
    ['CuSO4·5H2O', /Hydrate/], ['Fe^3+', /neutral formulas/]
  ]) {
    assert.throws(() => api.calculateFormulaMass(formula, 'school'), error, formula);
  }
  assert.equal(api.elementMassLabel(api.elements.get('Tc'), 'school'), '—');
  assert.equal(api.elementMassLabel(api.elements.get('Tc'), 'qcaa'), '(98.91)');
  assert.throws(() => api.calculateFormulaMass('Tc', 'school'), /standard atomic weight/);
  assert.equal(api.calculateFormulaMass('Tc', 'qcaa').total, 9891n);
});

test('equation balancing and formatted copying still support subscripts and brackets', () => {
  for (const [equation, expected] of [
    ['Fe + O2 -> Fe2O3', '4 Fe + 3 O₂ → 2 Fe₂O₃'],
    ['Ca(OH)₂ + HCl → CaCl₂ + H₂O', 'Ca(OH)₂ + 2 HCl → CaCl₂ + 2 H₂O'],
    ['Al(OH)3 + H2SO4 -> Al2(SO4)3 + H2O', '2 Al(OH)₃ + 3 H₂SO₄ → Al₂(SO₄)₃ + 6 H₂O'],
    ['K4[Fe(CN)6](aq) -> K4[Fe(CN)6](s)', 'K₄[Fe(CN)₆](aq) → K₄[Fe(CN)₆](s)']
  ]) {
    const sides = api.parseEquation(equation);
    const symbols = [...new Set(sides.flat().flatMap(compound => [...compound.atoms.keys()]))];
    const coefficients = api.balanceEquation(sides, symbols);
    const [left, right] = api.countSides(sides, coefficients);
    for (const symbol of symbols) assert.equal(left.get(symbol), right.get(symbol));
    assert.equal(api.reactionText(sides, coefficients), expected);
  }
});

test('graph number parsing, regression and axes still handle ordinary and degenerate data', () => {
  assert.equal(api.numberFrom('1e-3'), .001);
  assert.ok(Number.isNaN(api.numberFrom('2m')));
  const fit = api.regress([[0,2], [1,5], [2,8]]);
  assert.equal(fit.gradient, 3);
  assert.equal(fit.intercept, 2);
  assert.equal(api.regress([[4,1], [4,3]]), null);
  const scale = api.axis([4,4], 6);
  assert.ok(scale.low < 4 && scale.high > 4);
  assert.ok(scale.ticks.length > 1);
});

test('the periodic table covers all ten colour families and the documented edge cases', () => {
  const families = new Set(api.elementData.map(api.elementFamily));
  assert.equal(families.size, Object.keys(api.elementFamilies).length);
  for (const [symbol, family] of [['H','nonmetal'], ['Po','post-transition'], ['At','halogen'],
    ['Te','metalloid'], ['La','lanthanoid'], ['Lr','actinoid'], ['Og','noble']]) {
    assert.equal(api.elementFamily(api.elements.get(symbol)), family, symbol);
  }
});

const makeIon = (formula, charge) => api.parseIon(formula, String(Math.abs(charge)), Math.sign(charge));

test('ionic formulas use the simplest neutral ratio and retain polyatomic groups', () => {
  for (const [cation, positive, anion, negative, expected] of [
    ['Na',1,'Cl',-1,'NaCl'], ['Mg',2,'Cl',-1,'MgCl2'], ['Al',3,'O',-2,'Al2O3'],
    ['Ca',2,'O',-2,'CaO'], ['Ca',2,'OH',-1,'Ca(OH)2'], ['Al',3,'SO4',-2,'Al2(SO4)3'],
    ['NH4',1,'SO4',-2,'(NH4)2SO4'], ['Fe',3,'NO3',-1,'Fe(NO3)3'],
    ['Mg',2,'SO4',-2,'MgSO4'], ['NH4',1,'NO3',-1,'NH4NO3'],
    ['Cu',1,'O',-2,'Cu2O'], ['Cu',2,'O',-2,'CuO'],
    ['K',1,'[Fe(CN)6]',-4,'K4[Fe(CN)6]']
  ]) {
    const result = api.buildIonicFormula(makeIon(cation, positive), makeIon(anion, negative));
    assert.equal(result.formula, expected);
    assert.equal(result.positiveTotal + result.negativeTotal, 0n);
    assert.ok(api.checkIonicFormula(expected, result).correct);
  }
  for (const {formula, charge} of api.ionData) assert.equal(makeIon(formula, charge).charge, charge);
});

test('ionic checking distinguishes grouping, capitalisation, charge and simplest-ratio errors', () => {
  const result = api.buildIonicFormula(makeIon('Al',3), makeIon('SO4',-2));
  assert.ok(api.checkIonicFormula('Al₂(SO₄)₃', result).correct);
  for (const [answer, message] of [
    ['Al4(SO4)6', /smallest/], ['Al2S3O12', /polyatomic/], ['(SO4)3Al2', /cation first/],
    ['(Al2)(SO4)3', /brackets/], ['Al(SO4)2', /ion counts/], ['al2(SO4)3', /capitals/],
    ['Al2(SO4]3', /brackets/], ['2Al2(SO4)3', /coefficient/]
  ]) {
    const checked = api.checkIonicFormula(answer, result);
    assert.equal(checked.correct, false, answer);
    assert.match(checked.feedback, message, answer);
    assert.ok(!checked.feedback.includes(result.formula));
  }
  for (const charge of ['0','-2','1.5','NaN','100','']) {
    assert.throws(() => api.parseIon('Na', charge, 1), /charge magnitude/);
  }
  for (const formula of ['na','Xx','(OH)','SO4(aq)','2H','Ca(OH]']) {
    assert.throws(() => makeIon(formula, 1));
  }
});
