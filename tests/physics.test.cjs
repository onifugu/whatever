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
// Traverse each authored course using only the same inputs available to a player.
for (const level of M.levels) {
  const platforms=level.platforms, r=new Runner();
  r.reset(43,platforms[0].y);
  let time=0, target=1, lastGround=0, lastJump=-10;
  const fade=new Map();
  const active=i=>!fade.has(i)||time-fade.get(i)<.85||time-fade.get(i)>3.4;
  for(let tick=0;tick<120*90;tick++) {
    time+=dt;
    if(r.ground>=0) {
      lastGround=r.ground;
      if(platforms[lastGround].kind==='fade'&&!fade.has(lastGround)) fade.set(lastGround,time);
      target=Math.min(platforms.length-1,lastGround+1);
    }
    const p=platforms[lastGround], next=platforms[target];
    const px=M.platformX(p,time), nx=M.platformX(next,time);
    const jump=r.ground>=0&&target!==lastGround&&r.x>px+p.w-15&&time-lastJump>.2;
    if(jump) lastJump=time;
    const aim=nx+next.w*.52;
    const right=r.x<aim-3;
    const left=r.x>aim+3;
    r.step(dt,input({right,left,pressed:jump,held:time-lastJump<.65}),platforms,time,active);
    assert.ok(r.y<320,level.name+' fell near platform '+lastGround+' at x '+r.x.toFixed(1));
    if(r.ground===platforms.length-1&&r.x>platforms.at(-1).x+platforms.at(-1).w*.48) break;
    if(tick===120*90-1) assert.fail(level.name+' did not reach goal');
  }
  console.log('PASS course:',level.name);
}
console.log('PASS physics, collision, buffering, coyote time and moving platforms');
