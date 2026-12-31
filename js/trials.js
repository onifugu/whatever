window.Meteor = window.Meteor || {};
(() => {
  const KEY='meteor-trials-v2', RATE=15, LIMIT=RATE*300;
  class Trials {
    constructor() {
      this.records={}; this.ghostEnabled=true; this.frames=[]; this.lastSample=-1;
      try {
        const data=JSON.parse(localStorage.getItem(KEY)||'{}');
        if(data.records && typeof data.records==='object') this.records=data.records;
        if(data.ghostEnabled===false) this.ghostEnabled=false;
      } catch (_) {}
    }
    save() {
      try {localStorage.setItem(KEY,JSON.stringify({records:this.records,ghostEnabled:this.ghostEnabled}));} catch (_) {}
    }
    best(level) {
      const r=this.records[level];
      return r && Number.isFinite(r.time) && Array.isArray(r.frames) ? r : null;
    }
    reset() {this.frames=[];this.lastSample=-1;}
    sample(time,runner) {
      const tick=Math.floor(time*RATE+1e-6);
      if(tick===this.lastSample || tick>=LIMIT) return;
      // Quantized positions keep records small enough for browser storage.
      this.frames.push([Math.round(runner.x*4),Math.round(runner.y*4),
        (runner.facing<0?1:0)|(runner.ground<0?2:0)]);
      this.lastSample=tick;
    }
    finish(level,time) {
      const old=this.best(level);
      if(!this.frames.length || time>300 || (old && old.time<=time)) return false;
      this.records[level]={time,frames:this.frames};this.save();return true;
    }
    ghost(level,time,record) {
      const r=record;
      if(!this.ghostEnabled || !r || time>r.time) return null;
      const at=Math.max(0,Math.min(r.frames.length-1,time*RATE));
      const a=r.frames[Math.floor(at)], b=r.frames[Math.min(r.frames.length-1,Math.floor(at)+1)];
      if(!a || !b) return null;
      const f=at-Math.floor(at);
      return {x:(a[0]+(b[0]-a[0])*f)/4,y:(a[1]+(b[1]-a[1])*f)/4,
        facing:a[2]&1?-1:1,ground:a[2]&2?-1:0,vx:100,vy:0};
    }
  }
  Meteor.Trials=Trials;
})();
