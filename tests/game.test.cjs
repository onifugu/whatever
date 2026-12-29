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
for(const file of ['levels.js','audio.js','physics.js','render.js','game.js']) {
  // Replace drawing only after loading the renderer, keeping the simulation intact.
  if(file==='game.js') {
    const renderer=new window.Meteor.Renderer(canvas());
    renderer.draw({cam:{x:0,y:0},t:1,platforms:window.Meteor.levels[0].platforms,
      player:{x:43,y:200,facing:1,ground:0,vx:0},active:()=>true,particles:[],home:true,checkpoint:-1,won:false});
    window.Meteor.Renderer=class { draw() {} };
    window.Meteor.Soundscape=class { unlock(){} effect(){} update(){} };
    const Original=window.Meteor.physics.Runner;
    window.Meteor.physics.Runner=class extends Original {
      constructor(){super();window.runner=this;}
      step(...args){window.lastTime=args[3];return super.step(...args);}
    };
  }
  vm.runInContext(fs.readFileSync(path.join(root,'js',file),'utf8'),context,{filename:file});
}
const click=action=>element('panel').events.click({target:{closest:()=>({dataset:{action},disabled:false})}});
const key=(code,down)=>handlers.get(down?'keydown':'keyup')({
  code,repeat:false,target:null,preventDefault(){}
});
let ms=1;
function tick(n=1){for(let i=0;i<n;i++){ms+=1000/120;frame(ms);}}
tick(2);
assert.match(element('panel').innerHTML,/METEOR/);
click('play');tick(5);
assert.equal(element('panel').hidden,true);
key('Escape',true);const paused=element('timer').textContent;tick(60);
assert.equal(element('timer').textContent,paused,'pause freezes timer');
assert.match(element('panel').innerHTML,/Paused/);
click('settings');assert.match(element('panel').innerHTML,/Audio settings/);
click('back');assert.match(element('panel').innerHTML,/Paused/);
click('resume');tick(5);key('KeyR',true);tick(5);
assert.equal(window.runner.ground,0,'restart returns to start');
// Fall off the starting rock and wait for automatic respawn.
key('KeyD',true);tick(200);key('KeyD',false);tick(150);
assert.ok(window.runner.y<250,'automatic respawn');
key('KeyR',true);tick(5);
const M=window.Meteor;
for(let li=0;li<M.levels.length;li++) {
  if(li>0){click('next');tick(5);}
  const platforms=M.levels[li].platforms;
  let lastGround=0,lastJump=-10,heldKeys=new Set();
  const setKey=(code,desired)=>{
    if(heldKeys.has(code)!==desired){key(code,desired);if(desired)heldKeys.add(code);else heldKeys.delete(code);}
  };
  for(let i=0;i<120*90;i++){
    const r=window.runner,t=window.lastTime||0;
    if(r.ground>=0)lastGround=r.ground;
    const p=platforms[lastGround],target=Math.min(platforms.length-1,lastGround+1),next=platforms[target];
    const jump=r.ground>=0&&target!==lastGround&&r.x>M.platformX(p,t)+p.w-15&&t-lastJump>.2;
    if(jump)lastJump=t;
    const aim=M.platformX(next,t)+next.w*.52;
    setKey('KeyD',r.x<aim-3);setKey('KeyA',r.x>aim+3);
    setKey('KeyW',jump||(r.ground<0&&t-lastJump<.65));
    tick();
    if(!element('panel').hidden)break;
    if(i===120*90-1)assert.fail('Game did not finish '+M.levels[li].name+' x='+window.runner.x+' y='+window.runner.y+' ground='+window.runner.ground+' target='+lastGround+' panel='+element('panel').innerHTML);
  }
  for(const code of heldKeys)key(code,false);
  assert.match(element('panel').innerHTML,/Docking complete/);
  assert.equal(element('hud-check').textContent,'CHECKPOINT SECURED','checkpoint activated');
  console.log('PASS game flow:',M.levels[li].name);
}
assert.equal(storage.get('meteor-unlocked'),'2');
click('home');assert.match(element('panel').innerHTML,/METEOR/);
console.log('PASS menus, pause, restart, respawn, checkpoints and victory');
