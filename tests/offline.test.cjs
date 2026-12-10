const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const {webcrypto,createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name));
const assetScript=read('offline-assets.js').toString();
const release=vm.runInNewContext(assetScript+'\nCLASSROOM_OFFLINE');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const local=(url,scope)=>{
  const rel=url.pathname.slice(new URL(scope).pathname.length);
  return rel||'index.html';
};
function browser(scope, options={}) {
  let claimed=0,network=0;
  const handlers={},data=new Map(options.data);
  const context={
    self:{registration:{scope},addEventListener:(key,handler)=>{handlers[key]=handler;},clients:{claim:async()=>{claimed++;}}},
    caches:{
      async open(name) {
        if (!data.has(name)) data.set(name,new Map());
        const cache=data.get(name);
        return {put:async(k,v)=>{cache.set(k,v);},match:async k=>cache.get(k)?.clone()};
      },
      keys:async()=>[...data.keys()],delete:async name=>data.delete(name)
    },
    crypto:webcrypto,URL,Response,Uint8Array,
    fetch:async url=>{
      network++;
      if (options.offline) throw Error('offline');
      const file=local(new URL(url),scope);
      return new Response(options.corrupt===file?'outdated bytes':read(file));
    }
  };
  vm.createContext(context);
  context.importScripts=()=>vm.runInContext(assetScript,context);
  vm.runInContext(read('service-worker.js').toString(),context);
  return {
    async fire(name){let result;handlers[name]({waitUntil:value=>{result=value;}});await result;},
    get(url,mode='navigate'){
      let response;
      handlers.fetch({request:{url:new URL(url,scope).href,method:'GET',mode},respondWith:value=>{response=value;}});
      return response;
    },
    data, scope, claims:()=>claimed, hits:()=>network
  };
}
test('published shell hashes include the relative PWA paths, engines and all icons',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));
  const html=read('index.html').toString();
  assert.equal(manifest.start_url,'./');
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.display,'standalone');
  for(const path of [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map(result=>result[1]).concat(manifest.icons.map(icon=>icon.src))){
    assert.ok(release.assets[path],path);
  }
  for(const [name,bytes] of Object.entries(release.assets)){
    assert.equal(hash(read(name==='./'?'index.html':name.split('?')[0])),bytes,name);
  }
  for(const icon of manifest.icons){
    const bytes=read(icon.src.split('?')[0]);
    assert.equal(bytes.readUInt32BE(16),Number(icon.sizes.split('x')[0]));
  }
  assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
});
for(const scope of ['https://classroom.example/','https://example.github.io/classroom/']){
  test('installed offline shell serves every resource under '+scope,async()=>{
    const options={};
    const worker=browser(scope,options);
    await worker.fire('install');
    await worker.fire('activate');
    options.offline=true;
    const before=worker.hits();
    assert.equal(worker.claims(),1);
    for(const item of Object.keys(release.assets)){
      const response=await worker.get(item,item==='./'?'navigate':'cors');
      assert.ok(response.ok,item);
    }
    assert.ok((await worker.get('./index.html?from=offline')).ok);
    assert.equal(worker.get('https://elsewhere.example/'),undefined);
    assert.equal(worker.hits(),before);
  });
}
test('failed or waiting installs preserve the current cache, activation cleans only its own scope',async()=>{
  const scope='https://example.github.io/classroom/';
  const previous='classroom-shell:'+scope+':old';
  const other='classroom-shell:https://example.github.io/:other';
  const seed=[[previous,new Map()],[other,new Map()],['other-app',new Map()]];
  const bad=browser(scope,{data:seed,corrupt:'classroom.css'});
  await assert.rejects(bad.fire('install'),/out of sync/);
  assert.deepEqual([...bad.data.keys()].sort(),seed.map(pair=>pair[0]).sort());
  const next=browser(scope,{data:seed});
  await next.fire('install');
  assert.ok(next.data.has(previous));
  await next.fire('activate');
  assert.ok(!next.data.has(previous));
  assert.ok(next.data.has(other));
  assert.ok(next.data.has('other-app'));
});
test('a waiting worker reports an update and never reloads in-progress work',async()=>{
  const status={};
  const registration={waiting:{},addEventListener(){},update:async()=>{}};
  const listeners=new Map();
  const service={controller:{},register:async()=>registration,addEventListener:(k,v)=>listeners.set(k,v)};
  const context={document:{getElementById:()=>status,baseURI:'https://example.github.io/classroom/',addEventListener(){}},
    window:{isSecureContext:true,addEventListener(){}},
    navigator:{serviceWorker:service},location:{protocol:'https:'},URL};
  await vm.runInNewContext(read('offline.js').toString(),context);
  assert.match(status.textContent,/Update ready/);
  registration.waiting=null;
  listeners.get('controllerchange')();
  assert.equal(status.textContent,'Offline ready');
});
