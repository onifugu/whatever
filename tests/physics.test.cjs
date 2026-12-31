// Run with: node tests/physics.test.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ window: {} });
context.Meteor = context.window.Meteor = {};
for (const file of ['levels.js', 'physics.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', file), 'utf8'), context, { filename: file });
  context.Meteor = context.window.Meteor;
}
const M = context.window.Meteor;
const { Runner, C } = M.physics;
const dt = 1 / 120;
const input = extra => ({ left: false, right: false, down: false, pressed: false, held: false, ...extra });
const flat = [{ x: 0, y: 200, w: 300, kind: 'rock' }];
function settle(r, platforms = flat) {
  for (let i=0; i<5; i++) r.step(dt, input(), platforms, i*dt, () => true);
}
{
  const r = new Runner(); r.reset(50,200); settle(r);
  assert.equal(r.ground,0,'land on surface');
  for(let i=0;i<30;i++) r.step(dt,input({right:true}),flat,i*dt,()=>true);
  assert.ok(r.x>65 && r.vx>0,'accelerate right');
  const e=r.step(dt,input({pressed:true,held:true}),flat,1,()=>true);
  assert.ok(e.includes('jump') && r.vy<0,'jump from ground');
  for(let i=0;i<150;i++) r.step(dt,input({held:true}),flat,1+i*dt,()=>true);
  assert.equal(r.ground,0,'land after jump');
}
function jumpHeight(hold) {
  const r=new Runner();r.reset(50,200);settle(r);
  r.step(dt,input({pressed:true,held:true}),flat,0,()=>true);
  let min=r.y;
  for(let i=0;i<100;i++) {r.step(dt,input({held:hold}),flat,i*dt,()=>true);min=Math.min(min,r.y);}
  return 200-min;
}
assert.ok(jumpHeight(true)>jumpHeight(false)+15,'variable jump height');
{
  const r=new Runner();r.reset(50,160);r.vy=250;
  for(let i=0;i<30;i++) r.step(dt,input(),flat,i*dt,()=>true);
  assert.equal(r.ground,0,'swept landing');
  r.reset(50,199);r.vy=20;
  r.step(dt,input({pressed:true,held:true}),flat,0,()=>true);
  const events=[];
  for(let i=1;i<12;i++) events.push(...r.step(dt,input({held:true}),flat,i*dt,()=>true));
  assert.ok(events.includes('jump'),'buffered jump on landing');
}
{
  const r=new Runner();r.reset(50,200);settle(r);
  r.ground=-1;
  const events=r.step(dt,input({pressed:true,held:true}),flat,0,()=>true);
  assert.ok(events.includes('jump'),'coyote jump');
}
{
  const p={x:30,y:200,w:60,kind:'moving',range:10,rate:2};
  const r=new Runner();r.reset(55,200);
  r.step(dt,input(),[p],0,()=>true);
  const x=r.x;
  r.step(dt,input(),[p],dt,()=>true);
  assert.ok(Math.abs(r.x-x-(M.platformX(p,dt)-M.platformX(p,0)))<.001,'moving platform carries runner');
  r.step(dt,input(),[p],dt*2,()=>false);
  assert.equal(r.ground,-1,'inactive platform cannot support runner');
}
{
  const p={x:30,y:200,w:60,kind:'moving',range:10,rate:2,rise:6,phase:0};
  const r=new Runner();r.reset(55,M.platformY(p,0));
  r.step(dt,input(),[p],0,()=>true);
  r.step(dt,input(),[p],dt,()=>true);
  assert.equal(r.ground,0,'vertical platform retains rider');
  assert.ok(Math.abs(r.y-M.platformY(p,dt))<.001,'vertical platform carries rider');
}
// Traverse each course using only player inputs, including timed hazard avoidance.
const {plan}=require('./pilot.cjs');
for (const level of M.levels) {
  const platforms=level.platforms, r=new Runner();
  r.reset(43,platforms[0].y);
  let time=0, inputs=[];
  const fade=new Map();
  const active=(i,t=time)=>!fade.has(i)||t-fade.get(i)<(platforms[i].fadeDelay||.85)||t-fade.get(i)>3.4;
  for(let tick=0;tick<120*90;tick++) {
    if(r.ground>=0 && !inputs.length && r.ground!==platforms.length-1) {
      inputs=plan(M,level,r,time,active);
      assert.ok(inputs,level.name+' no safe jump from '+r.ground+' x='+r.x.toFixed(1)+' y='+r.y+' vx='+r.vx.toFixed(1)+' at '+time.toFixed(2));
    }
    time+=dt;
    const goal=platforms.at(-1);
    r.step(dt,inputs.shift()||(r.ground===platforms.length-1?input({right:true}):input()),platforms,time,i=>active(i,time));
    if(r.ground>=0&&platforms[r.ground].kind==='fade'&&!fade.has(r.ground)) fade.set(r.ground,time);
    assert.ok(!level.hazards.some(h=>M.hitHazard(r,h,time,C)),
      level.name+' hit a hazard at '+r.x.toFixed(1)+' time '+time.toFixed(2));
    assert.ok(r.y<320,level.name+' fell at x '+r.x.toFixed(1));
    if(r.ground===platforms.length-1&&r.x>goal.x+goal.w*.48) break;
    if(tick===120*90-1) assert.fail(level.name+' did not reach goal');
  }
  console.log('PASS course:',level.name);
}
{
  const h={center:50,spread:0,seed:1,period:5,phase:0,platforms:[]};
  const speed=(M.hazardPosition(h,1).y+35)/.25, t=.75+(190+35)/speed;
  assert.ok(M.hazardPosition(h,.2).warning,'advance warning');
  assert.ok(!M.hitHazard({x:50,y:200},h,.2,C),'warning is harmless');
  assert.ok(M.hitHazard({x:50,y:200},h,t,C),'falling hazard overlap');
  assert.ok(!M.hitHazard({x:75,y:200},h,t,C),'hazard clearance');
}
// Verify each optional upper ledge can be reached from the preceding route rock.
for(const level of M.levels) for(let i=0;i<level.platforms.length;i++) {
  const ps=level.platforms, ledge=ps[i];
  if(ledge.route) continue;
  const from=ps.reduce((best,p,j)=>p.route&&p.x<ledge.x&&p.x>ps[best].x?j:best,0);
  let reached=false;
  for(let start=0;start<5&&!reached;start+=.25) for(const margin of [5,12,20,30,40,50]) {
    const r=new Runner(), p=ps[from];
    r.reset(M.platformX(p,start)+p.w*.15,M.platformY(p,start));
    r.ground=from;r.coyote=C.coyote;
    let jumped=false;
    for(let n=1;n<180;n++) {
      const t=start+n*dt, aim=M.platformX(ledge,t)+ledge.w/2;
      const launch=!jumped&&r.x>M.platformX(p,t)+p.w-margin;
      if(launch) jumped=true;
      r.step(dt,input({right:r.x<aim-2,left:r.x>aim+2,pressed:launch,held:jumped}),ps,t,()=>true);
      if(level.hazards.some(h=>M.hitHazard(r,h,t,C))) break;
      if(jumped&&r.ground===i){reached=true;break;}
      if(r.y>280||(jumped&&r.ground>=0)) break;
    }
    if(reached) break;
  }
  assert.ok(reached,level.name+' optional ledge '+i+' is unreachable');
}
console.log('PASS physics, collision, buffering, coyote time and moving platforms');
