'use strict';

const timing = (() => {
  // performance.now is monotonic. Some systems stop it during sleep. A
  // substantial forward wall-clock gap is treated as time spent asleep.
  function createClock(monotonic = () => performance.now(), wall = () => Date.now()) {
    let previous = monotonic(), previousWall = wall(), elapsed = 0;
    return () => {
      const next = monotonic(), nextWall = wall();
      const delta = Math.max(0,next-previous), wallDelta = nextWall-previousWall;
      elapsed += wallDelta > delta+1000 ? wallDelta : delta;
      previous = next;
      previousWall = nextWall;
      return elapsed;
    };
  }

  function createStopwatch(now = createClock()) {
    let started = null, elapsed = 0, laps = [];
    const read = () => elapsed + (started === null ? 0 : now()-started);
    return {
      start() { if (started === null) started=now(); },
      pause() {
        if (started === null) return;
        elapsed=read();
        started=null;
      },
      lap() {
        if (started === null || laps.length >= 1000) return null;
        const total=read(), last=laps.at(-1)?.total ?? 0;
        if (total <= last) return null;
        const lap={number:laps.length+1,duration:total-last,total};
        laps.push(lap);
        return lap;
      },
      reset() { started=null;elapsed=0;laps=[]; },
      state() { return {active:started !== null,elapsed:read(),laps:laps.slice()}; }
    };
  }

  function formatStopwatch(ms) {
    const ticks=Math.floor(ms/10), seconds=Math.floor(ticks/100);
    return String(Math.floor(seconds/60)).padStart(2,'0') + ':' +
      String(seconds%60).padStart(2,'0') + '.' + String(ticks%100).padStart(2,'0');
  }
  const lapSeconds=ms=>(Math.floor(ms/10)/100).toFixed(2);
  function lapRecords(laps) {
    return [['Lap number','Lap duration (s)','Cumulative elapsed time (s)'],
      ...laps.map(lap=>[String(lap.number),lapSeconds(lap.duration),lapSeconds(lap.total)])];
  }
  function lapTransfer(laps,measurement='duration') {
    const [header,...rows]=lapRecords(laps);
    const column=measurement==='total'?2:1;
    return {labels:[header[0],header[column]],rows:rows.map(row=>[row[0],row[column]])};
  }
  return {createClock,createStopwatch,formatStopwatch,lapRecords,lapTransfer};
})();
