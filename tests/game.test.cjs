// Exercise the game state machine without a browser. Run with Node.js.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), elements=new Map(), handlers=new Map(), storage=new Map();
class Element {
  constructor() {
    this.hidden=false; this.textContent=''; this.innerHTML=''; this.style={}; this.events={};
    this.classList={add(){},remove(){}};
  }
  addEventListener(name,fn){this.events[name]=fn;}
}
const element=id=>{if(!elements.has(id)) elements.set(id,new Element());return elements.get(id);};
const gradient=()=>({addColorStop(){}});
const ctx=new Proxy({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createLinearGradient:gradient
},{get:(o,k)=>k in o?o[k]:()=>{}});
const canvas=()=>({width:480,height:270,getContext:()=>ctx});
let frame;
const document={
  getElementById:element, createElement:canvas,
  addEventListener:(name,fn)=>handlers.set('document:'+name,fn), hidden:false
};
const window={addEventListener:(name,fn)=>handlers.set(name,fn)};
const context=vm.createContext({window,document,HTMLInputElement:class {},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  requestAnimationFrame:fn=>{frame=fn;},console});
Object.defineProperty(context,'Meteor',{get:()=>window.Meteor,set:v=>{window.Meteor=v;}});
for(const file of ['levels.js','audio.js','physics.js','render.js','trials.js','game.js']) {
  // Replace drawing only after loading the renderer, keeping the simulation intact.
  if(file==='game.js') {
    const renderer=new window.Meteor.Renderer(canvas());
    renderer.draw({cam:{x:0,y:0},t:1,platforms:window.Meteor.levels[0].platforms,
      player:{x:43,y:200,facing:1,ground:0,vx:0},active:()=>true,particles:[],home:true,checkpoint:-1,won:false});
    window.Meteor.Renderer=class { draw(scene) {
      window.scene=scene;
      if(scene.shake>0) window.sawShake=true;
      if(scene.dock>0&&scene.dock<1) window.sawDock=true;
    } };
    window.Meteor.Soundscape=class { unlock(){} effect(){} update(){} save(){} };
    const Original=window.Meteor.physics.Runner;
    window.Meteor.physics.Runner=class extends Original {
      constructor(){super();if(!window.runner)window.runner=this;}
      step(...args){if(this===window.runner)window.lastTime=args[3];return super.step(...args);}
    };
  }
  vm.runInContext(fs.readFileSync(path.join(root,'js',file),'utf8'),context,{filename:file});
}
const click=action=>element('panel').events.click({target:{closest:()=>({dataset:{action},disabled:false})}});
const key=(code,down)=>handlers.get(down?'keydown':'keyup')({
  code,repeat:false,target:null,preventDefault(){}
});
let ms=1;
function tick(n=1){for(let i=0;i<n;i++){ms+=1000/120+1e-7;frame(ms);}}
tick(2);
assert.match(element('panel').innerHTML,/METEOR/);
click('play');tick(5);
assert.equal(element('panel').hidden,true);
key('Escape',true);const paused=element('timer').textContent;tick(60);
assert.equal(element('timer').textContent,paused,'pause freezes timer');
assert.match(element('panel').innerHTML,/Paused/);
click('settings');assert.match(element('panel').innerHTML,/Game settings/);
click('back');assert.match(element('panel').innerHTML,/Paused/);
click('resume');tick(5);key('KeyR',true);tick(5);
assert.equal(window.runner.ground,0,'restart returns to start');
// Fall off the starting rock and wait for automatic respawn.
key('KeyD',true);tick(200);key('KeyD',false);tick(150);
assert.ok(window.runner.y<250,'automatic respawn');
key('KeyR',true);tick(5);
const M=window.Meteor;
const {plan}=require('./pilot.cjs');
function complete(li) {
  const level=M.levels[li], platforms=level.platforms, fade=new Map();
  let inputs=[],heldKeys=new Set();
  const setKey=(code,desired)=>{
    if(heldKeys.has(code)!==desired){key(code,desired);if(desired)heldKeys.add(code);else heldKeys.delete(code);}
  };
  for(let i=0;i<120*90;i++){
    const r=window.runner,t=window.lastTime||0;
    if(r.ground>=0&&platforms[r.ground].kind==='fade'&&!fade.has(r.ground)) fade.set(r.ground,t);
    const active=(j,at)=>!fade.has(j)||at-fade.get(j)<(platforms[j].fadeDelay||.85)||at-fade.get(j)>3.4;
    if(r.ground>=0 && !inputs.length && r.ground!==platforms.length-1) {
      inputs=plan(M,level,r,t,active);
      assert.ok(inputs,level.name+' no safe input plan at '+r.ground+' x='+r.x.toFixed(1)+' t='+t.toFixed(2)+' vx='+r.vx.toFixed(1));
    }
    const input=inputs.shift()||{right:r.ground===platforms.length-1};
    setKey('KeyD',!!input.right);setKey('KeyA',!!input.left);
    if(input.pressed) setKey('KeyW',false);
    setKey('KeyW',!!input.held);
    tick();
    if(!element('panel').hidden)break;
    if(i===120*90-1)assert.fail('Game did not finish '+level.name);
  }
  for(const code of heldKeys)key(code,false);
  assert.match(element('panel').innerHTML,/Docking complete/);
}
for(let li=0;li<M.levels.length;li++) {
  if(li>0){
    click('next');tick(5);
    assert.match(element('hud-level').textContent,new RegExp(M.levels[li].name),'next sector started');
    assert.ok(window.runner.x<100,'next sector respawned at start');
  }
  complete(li);
  assert.equal(element('hud-check').textContent,'CHECKPOINT SECURED');
  console.log('PASS game flow:',M.levels[li].name);
}
assert.equal(storage.get('meteor-unlocked'),String(M.levels.length-1));
assert.ok(window.sawShake,'landing impacts shake the scene');
assert.ok(window.sawDock,'docking animation advances');
click('home');assert.match(element('panel').innerHTML,/METEOR/);
// A direct collision with a molten meteor triggers death and a respawn.
click('play');tick(5);
let hp;
for(let i=0;i<600&&!hp;i++) {
  const t=window.lastTime+.008333;
  hp=M.levels[0].hazards.map(h=>M.hazardPosition(h,t)).find(p=>p.falling&&p.y>90&&p.y<200);
  if(!hp)tick();
}
assert.ok(hp,'a meteor falls');
Object.assign(window.runner,{x:hp.x,y:hp.y+5,vy:0,ground:-1});
tick();assert.equal(window.scene.player,null,'hazard kills the runner');
assert.ok(Number(element('death-flash').style.opacity)>0,'death flashes red');
tick(100);assert.ok(window.runner.x<100,'hazard respawns at start');
click('home');
click('trials');assert.match(element('panel').innerHTML,/Time trials/);
click('trial0');tick(120);assert.equal(element('timer').textContent,'00:00.00','trial waits for movement');
key('KeyD',true);tick(300);key('KeyD',false);tick(100);
assert.equal(element('timer').textContent,'00:00.00','trial resets after a fall');
key('KeyD',true);tick(5);key('KeyD',false);
complete(0);
assert.match(element('panel').innerHTML,/New personal best/);
const record=JSON.parse(storage.get('meteor-trials-v2')).records[0];
assert.ok(record.time>0&&record.frames.length>0,'record and ghost saved');
click('restart');tick(2);key('KeyD',true);tick(10);key('KeyD',false);
assert.ok(window.scene.ghost,'saved ghost shown on replay');
const trials=new M.Trials();
assert.equal(trials.finish(0,record.time+1),false,'slower run does not replace best');
assert.equal(trials.ghost(0,0,trials.best(0)).x,record.frames[0][0]/4);
trials.ghostEnabled=false;
assert.equal(trials.ghost(0,0,trials.best(0)),null,'ghost toggle');
click('home');console.log('PASS menus, pause, restart, respawn, checkpoints, victory and trials');
