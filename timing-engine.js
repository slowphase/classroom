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
  function parseDuration(hours,minutes,seconds) {
    const limits=[99,59,59];
    const parts=[hours,minutes,seconds].map((raw,index)=>{
      const text=String(raw).trim();
      if (!/^\d*$/.test(text)||Number(text)>limits[index]) throw new RangeError('Use whole hours (0–99), minutes (0–59) and seconds (0–59).');
      return Number(text);
    });
    return (parts[0]*3600+parts[1]*60+parts[2])*1000;
  }
  function createCountdown(now = createClock()) {
    let phase='ready',duration=0,remaining=0,deadline=0;
    function state() {
      if (phase==='running') {
        remaining=Math.max(0,deadline-now());
        if (!remaining) phase='expired';
      }
      return {phase,duration,remaining};
    }
    return {
      start(ms) {
        if (!Number.isInteger(ms)||ms<=0||ms>359999000) return false;
        duration=remaining=ms;
        deadline=now()+ms;
        phase='running';
        return true;
      },
      pause() { if (state().phase==='running') phase='paused'; },
      resume() { if (phase==='paused') {deadline=now()+remaining;phase='running';} },
      reset() {phase='ready';duration=remaining=deadline=0;},
      state
    };
  }
  function formatCountdown(ms) {
    const total=Math.ceil(ms/1000), hours=Math.floor(total/3600);
    const pair=value=>String(value).padStart(2,'0');
    return (hours?pair(hours)+':':'')+pair(Math.floor(total/60)%60)+':'+pair(total%60);
  }
  return {createClock,createStopwatch,formatStopwatch,lapRecords,lapTransfer,parseDuration,createCountdown,formatCountdown};
})();
