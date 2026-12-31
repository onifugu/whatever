window.Meteor = window.Meteor || {};
(() => {
  const C = { width: 11, height: 19, speed: 125, gravity: 650, jump: 242, fast: 1050, coyote: .105, buffer: .12 };
  const approach = (v, target, step) => v < target ? Math.min(v + step, target) : Math.max(v - step, target);
  class Runner {
    constructor() { this.reset(0, 200); }
    reset(x, y) {
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.ground = -1; this.coyote = 0; this.buffer = 0; this.facing = 1; this.landing = 0; this.impact = 0;
    }
    step(dt, input, platforms, time, active) {
      const events = [];
      if (input.pressed) this.buffer = C.buffer;
      else this.buffer = Math.max(0, this.buffer - dt);
      this.landing = Math.max(0, this.landing - dt);
      const oldGround = this.ground;
      if (oldGround >= 0 && active(oldGround)) {
        const plat = platforms[oldGround];
        this.x += Meteor.platformX(plat, time) - Meteor.platformX(plat, time - dt);
        this.y += Meteor.platformY(plat, time) - Meteor.platformY(plat, time - dt);
        this.coyote = C.coyote;
      } else {
        this.ground = -1;
        this.coyote = Math.max(0, this.coyote - dt);
      }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir) this.facing = dir;
      const grounded = this.ground >= 0;
      this.vx = approach(this.vx, dir * C.speed, (dir ? (grounded ? 850 : 510) : (grounded ? 1000 : 220)) * dt);
      if (this.buffer > 0 && this.coyote > 0) {
        this.vy = -C.jump; this.ground = -1; this.coyote = 0; this.buffer = 0;
        events.push('jump');
      }
      if (!input.held && this.vy < -80) this.vy = -80;
      this.x = Math.max(0, this.x + this.vx * dt);
      const previousY = this.y;
      this.vy = Math.min(this.vy + (input.down && this.vy > 0 ? C.fast : C.gravity) * dt, input.down ? 360 : 310);
      this.y += this.vy * dt;
      this.ground = -1;
      if (this.vy >= 0) {
        let best = -1, bestY = Infinity;
        for (let i = 0; i < platforms.length; i++) {
          if (!active(i)) continue;
          const p = platforms[i], x = Meteor.platformX(p, time), y = Meteor.platformY(p,time);
          if (this.x + C.width / 2 > x + 2 && this.x - C.width / 2 < x + p.w - 2 &&
              previousY <= Meteor.platformY(p,time-dt) + .5 && this.y >= y && y < bestY) {
            best = i; bestY = y;
          }
        }
        if (best >= 0) {
          this.impact = Math.max(0,this.vy);
          this.y = bestY; this.vy = 0; this.ground = best; this.coyote = C.coyote;
          if (oldGround !== best) { this.landing = .13; events.push('land'); }
        }
      }
      return events;
    }
  }
  Meteor.physics = { Runner, C };
})();
