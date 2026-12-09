// Run with: node --test tests/*.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const data = html.slice(html.indexOf('const elementData ='),html.indexOf('const elementFamilies ='));
const {elements,elementData,electronPositions} = vm.runInNewContext(data + '\n({elements,elementData,electronPositions})');

test('every neutral element has exactly Z electrons in valid principal shells', () => {
  assert.equal(elementData.length,118);
  for (const {symbol,number,shells,configurationStatus} of elementData) {
    assert.equal(shells.reduce((sum,n)=>sum+n,0),number,symbol);
    for (const [index,count] of shells.entries()) {
      assert.ok(Number.isInteger(count) && count > 0 && count <= 2*(index+1)**2,symbol);
    }
    assert.equal(configurationStatus,number >= 104 ? 'predicted' : number === 103 ? 'inferred' : 'tabulated',symbol);
  }
});

test('known configurations and irregular ground states produce the right shell populations', () => {
  for (const [symbol,expected] of Object.entries({
    H:'1',He:'2',C:'2,4',O:'2,6',Na:'2,8,1',Mg:'2,8,2',Cl:'2,8,7',Ca:'2,8,8,2',
    Cr:'2,8,13,1',Fe:'2,8,14,2',Cu:'2,8,18,1',Nb:'2,8,18,12,1',Mo:'2,8,18,13,1',
    Pd:'2,8,18,18',Ag:'2,8,18,18,1',Ce:'2,8,18,19,9,2',Pt:'2,8,18,32,17,1',
    Au:'2,8,18,32,18,1',Lr:'2,8,18,32,32,8,3',Og:'2,8,18,32,32,18,8'
  })) assert.equal(elements.get(symbol).shells.join(','),expected,symbol);
});

test('model positions preserve all shell counts and pair the first shell', () => {
  const mainGroup = element => element.group === 1 || element.group === 2 || element.group >= 13;
  for (const element of elementData) {
    for (const [index,count] of element.shells.entries()) {
      const angles = electronPositions(count,index === 0,index === element.shells.length - 1 && mainGroup(element));
      assert.equal(angles.length,count,element.symbol);
      assert.equal(new Set(angles).size,count,element.symbol);
      assert.ok(angles.every(Number.isFinite),element.symbol);
    }
  }
  const helium = electronPositions(2,true,true);
  assert.ok(Math.abs(helium[0]-helium[1]) < Math.PI/4);
  assert.equal(electronPositions(1,true,true).length,1);
});

test('main-group outer positions fill singly before a second electron pairs', () => {
  for (const [symbol,expected] of [['C','1,1,1,1'],['N','2,1,1,1'],['O','2,2,1,1'],['F','2,2,2,1'],['Ne','2,2,2,2']]) {
    const buckets = [0,0,0,0];
    for (const angle of electronPositions(elements.get(symbol).shells.at(-1),false,true)) {
      const bucket = Math.round((angle+Math.PI/2)/(Math.PI/2));
      buckets[bucket]++;
    }
    assert.equal(buckets.join(','),expected,symbol);
  }
  const iron = electronPositions(14,false,false);
  assert.ok(Math.abs(iron[1]-iron[0]-2*Math.PI/14)<1e-12);
  assert.equal(electronPositions(18,false,true).length,18);
});
