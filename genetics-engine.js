'use strict';

const genetics = (() => {
  const types = {
    dominant: {key:'dominant', label:'Homozygous dominant'},
    heterozygous: {key:'heterozygous', label:'Heterozygous'},
    recessive: {key:'recessive', label:'Homozygous recessive'}
  };
  const order = ['dominant','heterozygous','recessive'];
  const gcd = (a,b) => b ? gcd(b,a%b) : a;

  // Upper case (dominant) allele first, so "aA" is written "Aa".
  function sortAlleles(a,b) {
    const pair=[a,b].sort((x,y)=>(x===x.toLowerCase())-(y===y.toLowerCase()));
    return pair.join('');
  }

  function classify(genotype) {
    const [a,b]=genotype;
    if (a!==b) return types.heterozygous;
    return a===a.toUpperCase() ? types.dominant : types.recessive;
  }

  function parseGenotype(text) {
    const value=String(text??'').replace(/\s+/g,'');
    if (!value) return {ok:false, error:'Enter a genotype for each parent, like Aa.'};
    if (!/^[A-Za-z]{2}$/.test(value)) return {ok:false, error:`“${value}” is not a genotype. Use two letters for one gene, like Aa, AA or aa.`};
    if (value[0].toLowerCase()!==value[1].toLowerCase()) return {ok:false, error:`“${value}” uses two different letters. Both alleles of one gene use the same letter, like Aa.`};
    const genotype=sortAlleles(value[0],value[1]);
    return {ok:true, genotype, letter:genotype[0].toUpperCase(), type:classify(genotype)};
  }

  function ratio(counts) {
    const present=counts.filter(count=>count>0);
    const divisor=present.reduce(gcd);
    return counts.map(count=>count/divisor);
  }

  function cross(first, second) {
    const one=parseGenotype(first), two=parseGenotype(second);
    if (!one.ok) return {ok:false, parent:1, error:one.error};
    if (!two.ok) return {ok:false, parent:2, error:two.error};
    if (one.letter!==two.letter) return {ok:false, parent:2, error:`The parents use different letters (${one.letter} and ${two.letter}). Use the same letter for both parents, because they share one gene.`};
    const top=[...one.genotype], side=[...two.genotype];
    const grid=side.map(row=>top.map(column=>{
      const genotype=sortAlleles(column,row);
      return {genotype, type:classify(genotype).key};
    }));
    const cells=grid.flat();
    const genotypes=order.map(key=>{
      const matching=cells.filter(cell=>cell.type===key);
      return {
        type:key,
        label:types[key].label,
        genotype:key==='dominant'?one.letter+one.letter:key==='recessive'?one.letter.toLowerCase().repeat(2):one.letter+one.letter.toLowerCase(),
        count:matching.length,
        percent:matching.length*25
      };
    });
    const present=genotypes.filter(item=>item.count>0);
    const genotypeRatio=ratio(present.map(item=>item.count));
    const dominantCount=genotypes[0].count+genotypes[1].count, recessiveCount=genotypes[2].count;
    const phenotypes=[
      {type:'dominant', label:'Dominant trait', count:dominantCount, percent:dominantCount*25},
      {type:'recessive', label:'Recessive trait', count:recessiveCount, percent:recessiveCount*25}
    ];
    const shownPhenotypes=phenotypes.filter(item=>item.count>0);
    const phenotypeRatio=ratio(shownPhenotypes.map(item=>item.count));
    return {
      ok:true,
      parents:[one,two],
      top, side, grid, genotypes,
      genotypeRatio:present.map((item,index)=>({genotype:item.genotype, value:genotypeRatio[index]})),
      phenotypes,
      phenotypeRatio:shownPhenotypes.map((item,index)=>({type:item.type, value:phenotypeRatio[index]}))
    };
  }

  return {parseGenotype, classify, cross, sortAlleles};
})();
