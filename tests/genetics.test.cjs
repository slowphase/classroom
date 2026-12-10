const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const genetics = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../genetics-engine.js'),'utf8')+'\ngenetics');
const plain = value => JSON.parse(JSON.stringify(value));

test('genotypes are tidied with the dominant allele first and classified',()=>{
  assert.equal(genetics.parseGenotype(' aA ').genotype,'Aa');
  assert.equal(genetics.parseGenotype('BB').type.label,'Homozygous dominant');
  assert.equal(genetics.parseGenotype('Tt').type.label,'Heterozygous');
  assert.equal(genetics.parseGenotype('rr').type.label,'Homozygous recessive');
  assert.equal(genetics.parseGenotype('Aa').letter,'A');
});

test('invalid genotypes give student-friendly errors',()=>{
  assert.match(genetics.parseGenotype('').error,/Enter a genotype/);
  assert.match(genetics.parseGenotype('A').error,/two letters/);
  assert.match(genetics.parseGenotype('Aaa').error,/two letters/);
  assert.match(genetics.parseGenotype('A1').error,/two letters/);
  assert.match(genetics.parseGenotype('Ab').error,/different letters/);
  const mismatch=genetics.cross('Aa','Bb');
  assert.equal(mismatch.ok,false);
  assert.equal(mismatch.parent,2);
  assert.match(mismatch.error,/same letter/);
  assert.equal(genetics.cross('A','Aa').parent,1);
});

test('Aa × Aa gives the classic 1 : 2 : 1 genotype and 3 : 1 phenotype ratios',()=>{
  const result=genetics.cross('Aa','Aa');
  assert.deepEqual(plain(result.grid.map(row=>row.map(cell=>cell.genotype))),[['AA','Aa'],['Aa','aa']]);
  assert.deepEqual(plain(result.genotypes.map(item=>[item.genotype,item.count,item.percent])),[['AA',1,25],['Aa',2,50],['aa',1,25]]);
  assert.deepEqual(plain(result.genotypeRatio.map(item=>item.value)),[1,2,1]);
  assert.deepEqual(plain(result.phenotypes.map(item=>item.percent)),[75,25]);
  assert.deepEqual(plain(result.phenotypeRatio.map(item=>item.value)),[3,1]);
});

test('ratios simplify and leave out genotypes that cannot occur',()=>{
  const allHet=genetics.cross('AA','aa');
  assert.deepEqual(plain(allHet.genotypeRatio),[{genotype:'Aa',value:1}]);
  assert.equal(allHet.genotypes[1].percent,100);
  assert.deepEqual(plain(allHet.phenotypeRatio),[{type:'dominant',value:1}]);
  const testCross=genetics.cross('Aa','aa');
  assert.deepEqual(plain(testCross.genotypeRatio),[{genotype:'Aa',value:1},{genotype:'aa',value:1}]);
  assert.deepEqual(plain(testCross.phenotypes.map(item=>item.percent)),[50,50]);
  const recessive=genetics.cross('bb','bb');
  assert.deepEqual(plain(recessive.genotypes.map(item=>item.genotype)),['BB','Bb','bb']);
  assert.deepEqual(plain(recessive.phenotypeRatio),[{type:'recessive',value:1}]);
});

test('parent 1 alleles run across the top and parent 2 alleles down the side',()=>{
  const result=genetics.cross('AA','Aa');
  assert.deepEqual(plain(result.top),['A','A']);
  assert.deepEqual(plain(result.side),['A','a']);
  assert.deepEqual(plain(result.grid.map(row=>row.map(cell=>cell.type))),[['dominant','dominant'],['heterozygous','heterozygous']]);
});
