'use strict';

const classroomPresentation=(()=>{
  const root=document.getElementById('classroom-main');
  const toggle=document.getElementById('presentation-toggle');
  const controls=document.getElementById('presentation-controls');
  const countdownToggle=document.getElementById('countdown-present');
  const fit=document.getElementById('element-fit');
  const regions=[document.querySelector('.top'),document.querySelector('.footer'),document.getElementById('skip-tool')];
  let tool=null, active=null, entryButton=null, native=false, reveal=false, fitChanged=false;

  const supported=()=>Boolean(tool?.dataset.presentation);
  const fullscreenElement=()=>document.fullscreenElement??document.webkitFullscreenElement;
  function exitFullscreen() {
    if (fullscreenElement()!==root) return;
    const method=document.exitFullscreen??document.webkitExitFullscreen;
    if (method) Promise.resolve(method.call(document)).catch(()=>{});
  }
  function updateControls() {
    toggle.hidden=!supported()||tool?.id==='countdown-panel';
    toggle.textContent=active?'Exit presentation':'Present';
    toggle.setAttribute('aria-pressed',String(Boolean(active)));
    countdownToggle.textContent=active?.id==='countdown-panel'?'Exit presentation':'Presentation view';
    countdownToggle.setAttribute('aria-pressed',String(active?.id==='countdown-panel'));
    controls.hidden=!active||active.dataset.presentation!=='output';
    controls.textContent=reveal?'Hide controls':'Show controls';
    controls.setAttribute('aria-expanded',String(reveal));
    const pane=active?.querySelector(':scope > .pane:first-child');
    if (pane?.id&&controls.hidden===false) controls.setAttribute('aria-controls',pane.id);
    else controls.removeAttribute('aria-controls');
    root.dataset.presentationControls=String(reveal);
  }
  function announce() {
    updateControls();
    document.dispatchEvent(new CustomEvent('classroom:presentationchange'));
  }
  function leave(restoreFocus=true) {
    if (!active) return;
    if (fitChanged && fit.getAttribute('aria-pressed')==='true') fit.click();
    fitChanged=false;
    active=null;
    reveal=false;
    native=false;
    delete root.dataset.presentation;
    document.body.classList.remove('classroom-presenting');
    for (const region of regions) region.inert=false;
    announce();
    exitFullscreen();
    if (restoreFocus && !entryButton?.hidden) entryButton?.focus();
  }
  async function enter(event) {
    if (active) {leave();return;}
    if (!supported()) return;
    active=tool;
    entryButton=event.currentTarget;
    root.dataset.presentation=tool.id;
    document.body.classList.add('classroom-presenting');
    for (const region of regions) region.inert=true;
    if (tool.id==='elements-panel' && fit.getAttribute('aria-pressed')==='false') {
      fit.click();
      fitChanged=true;
    }
    announce();
    entryButton.focus();
    const request=root.requestFullscreen??root.webkitRequestFullscreen;
    if (request) {
      try {
        await request.call(root);
        if (!active) exitFullscreen();
      } catch { /* The in-page presentation is already visible. */ }
    }
  }
  function fullscreenChanged() {
    if (fullscreenElement()===root) native=true;
    else if (native) leave();
  }
  for (const event of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(event,fullscreenChanged);
  for (const button of [toggle,countdownToggle]) button.addEventListener('click',enter);
  controls.addEventListener('click',()=>{reveal=!reveal;updateControls();});
  document.addEventListener('keydown',event=>{
    if (!active) return;
    if (event.key==='Escape') {
      event.preventDefault();
      leave();
    }
  });
  return {
    setTool(id){
      const next=id?document.getElementById(id):null;
      if (active && active!==next) leave(false);
      tool=next;
      updateControls();
    },
    active(id){return active?.id===id;}
  };
})();
