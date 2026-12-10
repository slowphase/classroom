'use strict';

(async function initialiseOffline() {
  const status=document.getElementById('offline-status');
  if (!window.isSecureContext||!navigator.serviceWorker||location.protocol==='file:') return;
  const service=navigator.serviceWorker;
  const home=new URL('./',document.baseURI);
  try {
    const registration=await service.register(new URL('service-worker.js',home),{updateViaCache:'none'});
    const render=()=>{
      if (status.dataset) status.dataset.state=registration.waiting&&service.controller?'update':service.controller?'ready':registration.installing?'pending':'error';
      status.textContent=registration.waiting&&service.controller
        ? 'Update ready. Save your work, then close and reopen all Classroom tabs.'
        : service.controller
          ? 'Offline ready'
          : registration.installing
            ? 'Preparing offline access…'
            : 'Offline setup is incomplete. Try again while connected.';
    };
    const watch=()=>{registration.installing?.addEventListener('statechange',render);render();};
    service.addEventListener('controllerchange',render);
    registration.addEventListener('updatefound',watch);
    watch();
    let lastCheck=Date.now();
    const check=()=>{
      if (document.hidden||Date.now()-lastCheck<60000) return;
      lastCheck=Date.now();
      registration.update().catch(()=>{});
    };
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
  } catch {
    if (status.dataset) status.dataset.state='error';
    status.textContent='Offline setup is unavailable in this browser or session.';
  }
})();
