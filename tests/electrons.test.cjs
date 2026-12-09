// Run with: node --test tests/*.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const data = html.slice(html.indexOf('const elementData ='),html.indexOf('const elementFamilies ='));
const {elements,elementData} = vm.runInNewContext(data + '\n({elements,elementData})');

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

test('expanded electron configurations preserve the population in each shell', () => {
  for (const element of elementData) {
    const shells = Array(element.shells.length).fill(0);
    const orbitals = new Set();
    for (const {shell,orbital,population} of element.orbitals) {
      assert.ok(population > 0 && population <= {s:2,p:6,d:10,f:14}[orbital],element.symbol);
      const key = shell + orbital;
      assert.ok(!orbitals.has(key),element.symbol + ' ' + key);
      orbitals.add(key);
      shells[shell - 1] += population;
    }
    assert.deepEqual(shells,Array.from(element.shells),element.symbol);
  }
  assert.equal(elements.get('Mg').orbitals.map(({shell,orbital,population})=>shell+orbital+population).join(' '),'1s2 2s2 2p6 3s2');
});
