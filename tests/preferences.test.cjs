const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const script=fs.readFileSync(path.join(__dirname,'../preferences.js'),'utf8');
function boot(storage) {
  const root={dataset:{}};
  const prefs=vm.runInNewContext(script+'\nclassroomPreferences',{document:{documentElement:root},localStorage:storage});
  return {prefs,root};
}
test('theme defaults to Midnight Blue and restores Scientific Paper before rendering',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  const {prefs,root}=boot(storage);
  assert.equal(root.dataset.theme,'midnight');
  prefs.set('theme','paper');
  assert.equal(root.dataset.theme,'paper');
  assert.equal(boot(storage).root.dataset.theme,'paper');
  prefs.set('theme','unknown');
  assert.equal(prefs.get('theme'),'paper');
  prefs.reset();
  assert.equal(boot(storage).root.dataset.theme,'midnight');
});
test('preferences tolerate corrupt or disabled storage for the current session',()=>{
  const storage={getItem:()=>'{',setItem(){throw Error('unavailable');},removeItem(){throw Error('unavailable');}};
  const {prefs,root}=boot(storage);
  assert.equal(root.dataset.theme,'midnight');
  prefs.set('theme','paper');
  assert.equal(root.dataset.theme,'paper');
  prefs.reset();
  assert.equal(root.dataset.theme,'midnight');
});

const colour=value=>value.match(/[0-9a-f]{2}/gi).map(part=>parseInt(part,16)/255);
function luminance(value){
  return colour(value).map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4).reduce((sum,channel,i)=>sum+channel*[.2126,.7152,.0722][i],0);
}
function contrast(a,b){
  const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);
  return (values[0]+.05)/(values[1]+.05);
}
test('Scientific Paper text, focus and interaction tokens meet target contrast',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../classroom.css'),'utf8');
  const values=Object.fromEntries([...css.match(/:root\[data-theme=paper\]\{([\s\S]*?)\}/)[1].matchAll(/--([\w-]+):\s*(#[\da-f]{6})/gi)].map(([,key,value])=>[key,value]));
  for(const token of ['ink','muted','accent','amber','rose','teal']){
    for(const background of ['panel','surface','bg'])assert.ok(contrast(values[token],values[background])>=4.5,token+' / '+background);
  }
  assert.ok(contrast(values['action-ink'],values.accent)>=4.5);
  for(const backdrop of ['panel','surface'])assert.ok(contrast(values.control,values[backdrop])>=3);
});

test('atomic masses and alarm preferences survive reopening and reset together',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  let {prefs}=boot(storage);
  prefs.set('mass','qcaa');
  prefs.set('countdownSound',true);
  ({prefs}=boot(storage));
  assert.equal(prefs.get('mass'),'qcaa');
  assert.equal(prefs.get('countdownSound'),true);
  prefs.set('mass','unknown');
  assert.equal(prefs.get('mass'),'qcaa');
  prefs.reset();
  ({prefs}=boot(storage));
  assert.equal(prefs.get('mass'),'school');
  assert.equal(prefs.get('countdownSound'),false);
});
