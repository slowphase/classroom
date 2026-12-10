const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {conversionCategories,convert,conversionRule,parseNumber,formatNumber}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../physics-engine.js'),'utf8')+'\nphysics');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=1e-11*Math.max(1,Math.abs(expected)),actual+' vs '+expected);

test('converts all 13 acceptance examples in both directions',()=>{
  for (const [quantity,value,from,to,expected] of [
    ['speed',72,'km/h','m/s',20],['length',500,'µm','mm',.5],['area',250,'cm²','m²',.025],
    ['volume',1,'cm³','mL',1],['volume',1,'L','m³',.001],['density',2.5,'g/cm³','kg/m³',2500],
    ['pressure',101.325,'kPa','Pa',101325],['energy',1,'kWh','MJ',3.6],['current',250,'mA','A',.25],
    ['resistance',4.7,'kΩ','Ω',4700],['temperature',25,'°C','K',298.15],
    ['temperatureChange',20,'°C','K',20],['length',1000,'nm','µm',1]
  ]) {
    near(convert(value,quantity,from,to),expected);
    near(convert(expected,quantity,to,from),value);
  }
});
test('every unit in each of the 19 categories round trips through its SI unit',()=>{
  assert.equal(Object.keys(conversionCategories).length,19);
  for (const [key,{units,si}] of Object.entries(conversionCategories)) {
    for (const unit of Object.keys(units)) {
      const original=key==='temperature'?300:2.75;
      near(convert(convert(original,key,unit,si),key,si,unit),original);
    }
  }
});
test('absolute and differential scales have distinct rules and zero behaviour',()=>{
  near(convert(32,'temperature','°F','°C'),0);
  near(convert(-40,'temperature','°F','°C'),-40);
  near(convert(0,'temperature','K','°F'),-459.67);
  assert.equal(convert(-273.15,'temperature','°C','K'),0);
  assert.equal(convert(18,'temperatureChange','°F','K'),10);
  assert.equal(conversionRule('temperatureChange','°F','K').sourceOffset,0);
  assert.equal(conversionRule('temperature','°C','K').targetOffset,273.15);
  assert.equal(conversionRule('area','cm²','m²').factor,.0001);
  assert.equal(conversionRule('volume','cm³','m³').factor,.000001);
  assert.throws(()=>convert(-1,'temperature','K','K'),/absolute zero/);
});
test('invalid, incompatible, scientific and extreme values are handled',()=>{
  assert.equal(parseNumber('5e−7'),5e-7);
  assert.equal(convert(1e290,'length','km','nm'),1e302);
  assert.equal(convert(1e-280,'length','nm','km'),1e-292);
  assert.equal(formatNumber(convert(32,'temperature','°F','°C')),'0');
  assert.throws(()=>convert(1e307,'length','km','nm'),/large/);
  assert.throws(()=>convert(1e-300,'length','nm','km'),/small/);
  assert.throws(()=>convert(1,'mass','m','kg'),/same physical quantity/);
  assert.throws(()=>parseNumber('1,2'),/Enter a number/);
});
