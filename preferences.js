'use strict';

const classroomPreferences=(()=>{
  const key='classroom.preferences';
  const defaults={theme:'midnight',mass:'school',countdownSound:false};
  const allowed={theme:['midnight','paper'],mass:['school','qcaa'],countdownSound:[false,true]};
  let saved={};
  try { saved=JSON.parse(localStorage.getItem(key)) ?? {}; }
  catch { /* Storage can be unavailable in private browsing or on file URLs. */ }
  let values={...defaults};
  for (const [name,choices] of Object.entries(allowed)) {
    if (choices.includes(saved[name])) values[name]=saved[name];
  }
  const applyTheme=()=>{document.documentElement.dataset.theme=values.theme;};
  applyTheme();
  return {
    get(name){return values[name];},
    set(name,value){
      if (!Object.hasOwn(allowed,name)||!allowed[name].includes(value)) return;
      values[name]=value;
      if (name==='theme') applyTheme();
      try {localStorage.setItem(key,JSON.stringify(values));} catch { /* Use session memory. */ }
    },
    reset(){
      values={...defaults};
      applyTheme();
      try {localStorage.removeItem(key);} catch { /* Use session memory. */ }
    }
  };
})();
