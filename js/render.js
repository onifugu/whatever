window.Meteor = window.Meteor || {};
(() => {
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const surface = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const poly = (g, pts, fill) => {
    g.fillStyle = fill; g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
    g.closePath(); g.fill();
  };
  const oval = (g, x, y, rx, ry, fill) => {
    g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2); g.fill();
  };
  function makeSky() {
    const c = surface(720, 270), g = c.getContext('2d'), r = rng(7261);
    const grid = Array.from({ length: 128 * 64 }, () => r());
    const noise = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const at = (a, b) => grid[((b & 63) * 128) + (a & 127)];
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (at(ix, iy) * (1-u) + at(ix+1, iy) * u) * (1-v) + (at(ix, iy+1) * (1-u) + at(ix+1, iy+1) * u) * v;
    };
    const img = g.createImageData(720, 270);
    for (let y = 0; y < 270; y++) for (let x = 0; x < 720; x++) {
      const n = noise(x/75, y/48)*.55 + noise(x/28+14, y/22)*.28 + noise(x/10, y/9+20)*.17;
      const band = Math.exp(-Math.pow((y - (145 + 48 * Math.sin(x/105))) / 62, 2));
      const cloud = Math.max(0, n - .26) * band * 1.8;
      const blue = .5 + .5 * Math.sin(x/85 + y/78);
      const i = (y * 720 + x) * 4;
      img.data[i] = 7 + cloud * (68 - 32 * blue);
      img.data[i+1] = 10 + cloud * (20 + 32 * blue);
      img.data[i+2] = 25 + cloud * 100; img.data[i+3] = 255;
    }
    g.putImageData(img, 0, 0);
    // Distant spiral galaxy.
    g.save(); g.translate(512, 57); g.rotate(-.28); g.scale(1, .38);
    for (let i = 0; i < 1300; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 1.7) * 44;
      const arm = a + d * .17;
      g.fillStyle = ['#a9a0ff66','#8bdcff55','#e4ccff77'][Math.floor(r()*3)];
      g.fillRect(Math.round(Math.cos(arm)*d), Math.round(Math.sin(arm)*d), 1, 1);
    }
    oval(g, 0, 0, 6, 5, '#ded1ff'); g.restore();
    for (let i = 0; i < 2650; i++) {
      const x = Math.floor(r()*720), y = Math.floor(r()*270), a = .20 + r()*.70;
      g.fillStyle = 'rgba(' + (r() > .55 ? '167,203,255,' : '232,215,255,') + a + ')';
      g.fillRect(x, y, 1, 1);
      if (i % 113 === 0) { g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); }
    }
    return c;
  }
  function rockSprite(w, h, kind, seed) {
    const c = surface(w+4, h+5), g = c.getContext('2d'), r = rng(seed);
    const pts = [[2,4],[Math.round(w*.12),1],[Math.round(w*.32),2],[Math.round(w*.51),0],
      [Math.round(w*.74),2],[w-3,1],[w+1,5],[w-3,Math.round(h*.42)],
      [Math.round(w*.79),Math.round(h*.76)],[Math.round(w*.57),h+2],
      [Math.round(w*.33),Math.round(h*.84)],[Math.round(w*.12),Math.round(h*.57)]];
    poly(g, pts, '#28304c');
    g.save(); g.clip();
    const colors = ['#303653','#353b58','#252b45','#404762','#49465f','#20263f','#53516b'];
    for (let i=0; i<w*h/10; i++) {
      const x = Math.floor(r()*w), y = Math.floor(r()*h), s = 1+Math.floor(r()*5);
      poly(g, [[x,y],[x+s+2,y-1],[x+s,y+2],[x-1,y+3]], colors[Math.floor(r()*colors.length)]);
    }
    for (let i=0; i<w/11; i++) {
      const x=5+r()*(w-10), y=8+r()*h*.62, rad=2+r()*5;
      oval(g,x,y,rad,rad*.48,'#171e35'); oval(g,x,y+1,rad*.65,rad*.27,'#353a54');
      g.fillStyle='#56536d'; g.fillRect(Math.round(x-rad*.7),Math.round(y-1),Math.ceil(rad),1);
    }
    const shade = g.createLinearGradient(0,0,0,h); shade.addColorStop(0,'#7682a055'); shade.addColorStop(1,'#050c22aa');
    g.fillStyle=shade; g.fillRect(0,0,w+4,h+5); g.restore();
    const edge = kind === 'checkpoint' || kind === 'goal' ? '#70f4bd' : kind === 'fade' ? '#cb8afa' : kind === 'moving' ? '#66d8ff' : '#8294c0';
    g.fillStyle=edge; g.fillRect(Math.round(w*.12),1,Math.round(w*.60),1);
    g.fillStyle='#69799e'; g.fillRect(3,4,Math.max(3,w-8),1);
    if (kind === 'checkpoint' || kind === 'moving' || kind === 'fade') {
      g.fillStyle=edge;
      for (let x=8; x<w-5; x+=8) g.fillRect(x,6,3,1);
    }
    return c;
  }
  function ship(g, x, y, t, scale = 1, dock = 0) {
    g.save(); g.translate(Math.round(x),Math.round(y)); g.scale(scale,scale);
    const pulse = Math.round(Math.sin(t*5)*2);
    // Engine exhaust and suspended landing struts.
    poly(g, [[-39,15],[-27,17],[-33,29+pulse],[-39,22]], '#3bf3bd55');
    poly(g, [[27,16],[39,14],[35,28+pulse],[29,23]], '#35dfff66');
    g.fillStyle='#375573'; g.fillRect(-22,13,3,10); g.fillRect(19,13,3,10);
    poly(g,[[-56,4],[-42,-3],[-28,-12],[-12,-21],[12,-21],[29,-12],[44,-3],[56,4],[43,13],[23,18],[-24,18],[-44,12]],'#243454');
    poly(g,[[-56,4],[-39,-4],[-24,-13],[-10,-20],[12,-20],[29,-11],[43,-3],[56,4],[29,2],[-30,2]],'#506a88');
    poly(g,[[-43,0],[-24,-11],[-9,-17],[9,-17],[23,-11],[37,-2],[11,-5],[-16,-5]],'#6988a2');
    poly(g,[[-15,-8],[-10,-15],[-4,-18],[6,-18],[13,-13],[17,-8]],'#102944');
    poly(g,[[-10,-10],[-6,-15],[4,-16],[10,-12],[12,-9]],'#39c9d4');
    g.fillStyle='#b0fff0'; g.fillRect(-5,-15,8,1);
    poly(g,[[-54,5],[-30,8],[-14,12],[16,12],[31,8],[54,5],[42,13],[20,17],[-22,17],[-43,12]],'#192740');
    g.fillStyle='#64f6bc'; g.fillRect(-37,5,15,2); g.fillRect(23,5,15,2);
    for(let k=-18;k<=18;k+=6) { g.fillStyle=k%12===0?'#8dffcf':'#35cbd6'; g.fillRect(k,9,3,2); }
    g.fillStyle='#0a1828'; g.fillRect(-5,12,10,6); g.fillStyle='#63eac3'; g.fillRect(-3,13,6,1);
    g.fillStyle='#70f5ca'; g.fillRect(-42,13,9,2); g.fillRect(33,13,9,2);
    // Hull plating, engine cores and the segmented docking hatch.
    g.fillStyle='#263b55';
    for(let k=-34;k<=28;k+=9) {g.fillRect(k,-2,6,1);g.fillRect(k+1,1,4,1);}
    for(const side of [-1,1]) {
      const ex=side*35;
      oval(g,ex,12,7,4,'#101e32'); oval(g,ex,12,4,2,'#52ead1');
      g.fillStyle='#c1fff0';g.fillRect(ex-2,11,4,1);
    }
    const opening=Math.round(Math.min(1,dock*4)*4);
    g.fillStyle='#061324';g.fillRect(-6,11,12,7);
    g.fillStyle='#54718b';g.fillRect(-5,12,Math.max(0,5-opening),5);
    g.fillRect(opening,12,Math.max(0,5-opening),5);
    g.fillStyle='#8bffcf';g.fillRect(-7,10,14,1);
    if(dock>0) {
      g.fillStyle='#a1ffe5';g.fillRect(-2,13,4,3);
      for(let k=0;k<5;k++){
        g.fillStyle=(k+Math.floor(t*8))%3?'#42d7c4':'#d0ffcf';
        g.fillRect(-23+k*10,7,3,1);
      }
    }
    g.restore();
  }
  function molten(g,h,t,pos) {
    const {x,y,r}=pos;
    // A bright, tapered tail makes the direction of travel clear.
    poly(g,[[x-r*.7,y-r*.2],[x+r*.7,y-r*.2],[x+1,y-r*5]],'#ff713c55');
    poly(g,[[x-r*.4,y-r*.2],[x+r*.4,y-r*.2],[x,y-r*3.5]],'#ffb85d99');
    g.save();g.translate(Math.round(x),Math.round(y));
    oval(g,0,0,r+4,r+4,'#ff572c22');oval(g,0,0,r+2,r+2,'#ff784b44');
    g.rotate(t*1.8+h.phase);
    const pts=[];
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9, d=r*(i%3===0?1.15:.92);
      pts.push([Math.cos(a)*d,Math.sin(a)*d]);
    }
    poly(g,pts,'#6d3035');g.save();g.clip();
    oval(g,-2,-2,r*.8,r*.75,'#ad4b38');
    poly(g,[[-r,-2],[-1,-1],[1,-r],[2,-2],[0,1],[r,3],[0,3],[-2,1]],'#ff9a45');
    g.fillStyle='#ffe29a';g.fillRect(-2,-2,3,2);
    g.fillStyle='#f36535';g.fillRect(2,1,2,2);g.restore();
    g.restore();
  }
  function meteorWarning(g,pos) {
    const {x,floor,r,impact,impactProgress,warningProgress}=pos;
    if(impact) {
      const f=impactProgress;
      oval(g,x,floor-1,r+3+f*12,2+f*2,'#ff9b4b'+(f<.5?'aa':'55'));
      for(let i=0;i<5;i++) {
        const dx=(i-2)*f*13, dy=-Math.sin(f*Math.PI)*(4+(i%2)*5);
        g.fillStyle='#ffbe72';g.fillRect(Math.round(x+dx),Math.round(floor+dy),2,2);
      }
    } else {
      // The impact marker appears before the meteor enters the scene.
      const a=.35+.35*warningProgress;
      g.globalAlpha=a;g.strokeStyle='#ff814b';g.lineWidth=1;
      g.beginPath();g.ellipse(x,floor-1,r+3,2,0,0,Math.PI*2);g.stroke();
      g.fillStyle='#ff9b60';g.fillRect(Math.round(x-1),Math.round(floor-9),2,4);
      g.globalAlpha=1;
    }
  }
  function astronaut(g, x, y, facing, state, t, landing) {
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(facing,1);
    const run = state === 'run', air = state === 'jump' || state === 'fall';
    const stride = run ? Math.round(Math.sin(t*19)*3) : 0;
    const bob = state === 'idle' ? Math.round(Math.sin(t*3)*.6) : 0;
    g.translate(0,bob);
    if (landing > 0) { g.scale(1 + landing*.8, 1 - landing*1.4); }
    // Backpack, legs, boots, suit and helmet.
    g.fillStyle='#24334d'; g.fillRect(-8,-13,4,9);
    g.fillStyle='#7593ac'; g.fillRect(-8,-12,2,6);
    g.fillStyle='#62e8fa'; g.fillRect(-8,-9,1,3);
    g.fillStyle='#62758e'; g.fillRect(-4,-6,4,5+Math.max(0,stride));
    g.fillRect(1,-6,4,5+Math.max(0,-stride));
    g.fillStyle='#d7e4e7'; g.fillRect(-4,-5,3,4); g.fillRect(1,-5,3,4);
    g.fillStyle='#26344d'; g.fillRect(-5+stride,-2,5,2); g.fillRect(1-stride,-2,5,2);
    if(air) { g.fillStyle='#efaf66'; g.fillRect(-5,-2,3,1); }
    g.fillStyle='#a5bccb'; g.fillRect(-5,-13,10,8);
    g.fillStyle='#e2edf0'; g.fillRect(-3,-13,6,6);
    g.fillStyle='#56738f'; g.fillRect(-5,-7,10,2);
    g.fillStyle='#51e3f2'; g.fillRect(1,-11,3,2);
    g.fillStyle='#cbdce2'; g.fillRect(4,-12,3,5);
    g.fillStyle='#f0ae62'; g.fillRect(5,-8,2,2);
    g.fillStyle='#526e88'; g.fillRect(-6,-19,11,7);
    g.fillStyle='#d9e9ed'; g.fillRect(-5,-20,9,8); g.fillRect(-6,-18,11,4);
    g.fillStyle='#13334c'; g.fillRect(-2,-18,7,5);
    g.fillStyle='#28749a'; g.fillRect(-1,-18,5,3);
    g.fillStyle='#90eeff'; g.fillRect(0,-18,3,1);
    g.restore();
  }
  class Renderer {
    constructor(canvas) {
      this.g = canvas.getContext('2d'); this.g.imageSmoothingEnabled = false;
      this.sky = makeSky(); this.rocks = new Map();
    }
    background(cam, t, home) {
      const g=this.g, offset = ((Math.floor(cam.x*.20 + t*1.2)%720)+720)%720;
      const sy = Math.round(-cam.y*.12);
      g.fillStyle='#090e25'; g.fillRect(0,0,480,270);
      g.drawImage(this.sky,-offset,sy); g.drawImage(this.sky,720-offset,sy);
      // A distant planet with a lit crescent and rings.
      const px = Math.round(390 - cam.x*.055), py=77 + Math.round(-cam.y*.07);
      g.save(); g.translate(px,py); g.rotate(-.22);
      g.strokeStyle='#7971b97a'; g.lineWidth=2; g.beginPath(); g.ellipse(0,0,40,8,0,0,Math.PI*2); g.stroke(); g.restore();
      oval(g,px,py,17,17,'#29234e'); oval(g,px-3,py-3,14,14,'#554685');
      oval(g,px-6,py-6,8,9,'#7867a6');
      const phase = t % 12;
      if (phase < 1.1) {
        const x = 480 - phase*230, y=24+phase*39;
        g.fillStyle='#a9dcff'; g.fillRect(Math.round(x),Math.round(y),3,2);
        g.fillStyle='#75baff77'; g.fillRect(Math.round(x+3),Math.round(y-1),15,1);
      }
      if(home) {
        const shade=g.createLinearGradient(0,0,300,0);
        shade.addColorStop(0,'#070b1bea'); shade.addColorStop(.65,'#080d2090'); shade.addColorStop(1,'#080d2000');
        g.fillStyle=shade; g.fillRect(0,0,300,270);
      }
    }
    rock(p, x, i, y=p.y) {
      const key = [p.w,p.h,p.kind,i].join(':');
      if (!this.rocks.has(key)) this.rocks.set(key,rockSprite(p.w,p.h,p.kind,119+i*873));
      this.g.drawImage(this.rocks.get(key),Math.round(x)-2,Math.round(y)-2);
    }
    draw(scene) {
      const { cam, t, platforms, player, active, particles, home, checkpoint, won, respawn,
        hazards=[],shake=0,dock=0,ghost,motion=true,fadeProgress=()=>0 }=scene;
      const g=this.g; this.background(cam,t,home);
      g.save();
      if(shake>0 && motion) g.translate(Math.round(Math.sin(t*173)*shake),Math.round(Math.cos(t*137)*shake*.7));
      g.translate(-Math.round(cam.x),-Math.round(cam.y));
      for(let i=0;i<platforms.length;i++) {
        const p=platforms[i], x=Meteor.platformX(p,t), y=Meteor.platformY(p,t);
        if(x+p.w<cam.x-20 || x>cam.x+500) continue;
        if(!active(i)) { g.fillStyle='#bb8bff35'; g.fillRect(Math.round(x),Math.round(y), p.w,1); continue; }
        const fade=fadeProgress(i);
        if(fade>.6) g.globalAlpha=.65+.35*Math.abs(Math.sin(t*35));
        this.rock(p,x,i,y);g.globalAlpha=1;
        if(p.kind==='checkpoint') {
          const bx=x+p.w*.5;
          g.fillStyle='#526981'; g.fillRect(Math.round(bx-2),p.y-12,4,12);
          oval(g,bx,p.y-13,4,4,checkpoint===i?'#78ffc5':'#64b5dc');
          g.fillStyle='#d4fff2'; g.fillRect(Math.round(bx-1),p.y-15,2,2);
        }
        if(p.kind==='goal') {
          const sx=x+p.w*.5, sy=p.y-24+(motion?Math.round(Math.sin(t*2)*2):0);
          ship(g,sx,sy,t, home ? 1.24 : .88,dock);
          if(won) {
            const beam=Math.min(1,dock*4), by=sy+15;
            poly(g,[[sx-4,by],[sx+4,by],[sx+13*beam,p.y],[sx-13*beam,p.y]],'#63ffbc38');
            g.fillStyle='#9affdb88';g.fillRect(Math.round(sx-2),Math.round(by),4,Math.max(0,p.y-by));
            if(motion) for(let k=0;k<4;k++) {
              const yy=p.y-((t*27+k*7)%Math.max(1,p.y-by));
              g.fillStyle='#9dffde';g.fillRect(Math.round(sx-6+k*4),Math.round(yy),1,2);
            }
          }
        }
      }
      for(const h of hazards) {
        const pos=Meteor.hazardPosition(h,t);
        if(pos.x<cam.x-20 || pos.x>cam.x+500) continue;
        if(pos.warning||pos.falling||pos.impact) meteorWarning(g,pos);
        if(pos.falling) molten(g,h,t,pos);
      }
      if(ghost && !won) {
        g.globalAlpha=.38;
        astronaut(g,ghost.x,ghost.y,ghost.facing,ghost.ground>=0?'run':'jump',t,0);
        g.globalAlpha=1;
      }
      for(const p of particles) {
        g.globalAlpha=Math.max(0,p.life/p.max); g.fillStyle=p.color;
        g.fillRect(Math.round(p.x),Math.round(p.y),p.size,p.size);
      }
      g.globalAlpha=1;
      if(player) {
        if(respawn>0) {
          g.globalAlpha=respawn*1.4; g.fillStyle='#80f5ff';
          g.fillRect(Math.round(player.x-7),Math.round(player.y-48),14,1);
          g.fillStyle='#67dfff55'; g.fillRect(Math.round(player.x-5),Math.round(player.y-48),10,48);
          g.globalAlpha=1;
        }
        const state=player.ground>=0 ? (Math.abs(player.vx)>12?'run':'idle') : player.vy<0?'jump':'fall';
        if(won && motion) {
          const goal=platforms.at(-1), f=Math.max(0,Math.min(1,(dock-.18)/.68));
          g.globalAlpha=1-f*.88;
          astronaut(g,player.x+(goal.x+goal.w*.5-player.x)*f,player.y-19*f,
            player.facing,'jump',t,0);
          g.globalAlpha=1;
        } else astronaut(g,player.x,player.y,player.facing,state,t,player.landing||0);
      }
      g.restore();
    }
  }
  Meteor.Renderer=Renderer;
})();
