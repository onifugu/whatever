(() => {
  'use strict';
  const M = window.Meteor;
  const $ = id => document.getElementById(id);
  const panel=$('panel'), hud=$('hud'), footer=$('footer'), toast=$('toast');
  const renderer=new M.Renderer($('world')), audio=new M.Soundscape(), runner=new M.physics.Runner(), trials=new M.Trials();
  const keys=new Set(), particles=[];
  const homePlatforms=[
    {x:165,y:224,w:101,h:52,kind:'rock'},
    {x:277,y:190,w:59,h:38,kind:'checkpoint'},
    {x:366,y:202,w:105,h:60,kind:'goal'}
  ];
  let mode='home', page='home', returnPage='home', level=0, checkpoint=-1;
  let sim=0, ambient=0, elapsed=0, accumulator=0, previous=0, pressed=false, death=0, win=0, respawn=0;
  let cam={x:0,y:0}, toastTime=0, unlocked=0;
  let runType='expedition', trialStarted=false, finishTime=0, newRecord=false, shake=0, flash=0, motion=true, ghostRun=null;
  try {motion=localStorage.getItem('meteor-motion')!=='off';} catch (_) {}
  const faded=new Map();
  try { unlocked=Math.min(M.levels.length-1,Math.max(0,Number(localStorage.getItem('meteor-unlocked'))||0)); } catch (_) {}
  const timeString = t => {
    const m=Math.floor(t/60), s=Math.floor(t%60), d=Math.floor(t*100)%100;
    return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(d).padStart(2,'0');
  };
  function notify(message) { toast.textContent=message; toast.classList.add('show'); toastTime=2; }
  function button(action, label, cls='', extra='') {
    return '<button data-action="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>';
  }
  function show(which) {
    page=which; panel.hidden=false;
    panel.className='panel '+(which==='home'?'home':'dialog');
    hud.hidden=mode==='home'; footer.hidden=mode!=='home';
    if(which==='home') {
      panel.innerHTML='<div class="kicker">DEEP SPACE / 07</div><h1>METEOR<br><span>PARKOUR</span></h1>'+
        '<p>Cross the debris field. Reach the alien vessel.</p><div class="actions">'+
        button('play','▶ &nbsp; LAUNCH EXPEDITION','primary')+button('levels','LEVELS')+button('trials','TIME TRIALS')+button('settings','SETTINGS')+
        button('controls','FLIGHT CONTROLS')+'</div>';
    } else if(which==='levels') {
      panel.innerHTML='<div class="eyebrow">NAVIGATION</div><h2>Sector chart</h2><p>Select an unlocked expedition.</p><div class="actions">'+
        M.levels.map((l,i)=>button('level'+i, String(i+1).padStart(2,'0')+' &nbsp; '+l.name+(i>unlocked?' · LOCKED':''),'',i>unlocked?'disabled':'')).join('')+
        '</div>'+button('back','← BACK','back');
    } else if(which==='trials') {
      panel.innerHTML='<div class="eyebrow">RACE ARCHIVE</div><h2>Time trials</h2><p>Race each sector from the start. A fall restarts the attempt. Your fastest run becomes your ghost.</p><div class="actions">'+
        M.levels.map((l,i)=>button('trial'+i,String(i+1).padStart(2,'0')+' &nbsp; '+l.name+' <span class="record">'+(trials.best(i)?timeString(trials.best(i).time):'NO TIME')+'</span>')).join('')+
        '</div>'+button('back','← BACK','back');
    } else if(which==='settings') {
      panel.innerHTML='<div class="eyebrow">SYSTEMS</div><h2>Game settings</h2>'+
        '<label class="setting">Music volume <input id="music-volume" type="range" min="0" max="100" value="'+Math.round(audio.music*100)+'"></label>'+
        '<label class="setting">Sound effects <input id="fx-volume" type="range" min="0" max="100" value="'+Math.round(audio.fx*100)+'"></label>'+
        '<label class="setting"><span><input id="mute" type="checkbox" '+(audio.muted?'checked':'')+' style="width:auto"> Mute all audio</span></label>'+
        '<label class="setting"><span><input id="motion" type="checkbox" '+(motion?'checked':'')+' style="width:auto"> Screen shake and docking motion</span></label>'+
        '<label class="setting"><span><input id="ghost-enabled" type="checkbox" '+(trials.ghostEnabled?'checked':'')+' style="width:auto"> Show personal-best ghost</span></label>'+
        button('back','← BACK','back');
      $('music-volume').oninput=e=>{audio.music=Number(e.target.value)/100;audio.save();};
      $('fx-volume').oninput=e=>{audio.fx=Number(e.target.value)/100;audio.save();};
      $('mute').onchange=e=>{audio.muted=e.target.checked;audio.save();};
      $('motion').onchange=e=>{motion=e.target.checked;try{localStorage.setItem('meteor-motion',motion?'on':'off');}catch(_){}};
      $('ghost-enabled').onchange=e=>{trials.ghostEnabled=e.target.checked;trials.save();};
    } else if(which==='controls') {
      panel.innerHTML='<div class="eyebrow">PILOT MANUAL</div><h2>Flight controls</h2>'+
        '<div class="guide"><span><b class="key">A</b> Left</span><span><b class="key">D</b> Right</span>'+
        '<span><b class="key">W / SPACE</b> Jump</span><span><b class="key">S</b> Fast fall</span>'+
        '<span><b class="key">ESC</b> Pause</span><span><b class="key">R</b> Restart</span></div>'+
        '<p>Hold jump for height. Green beacons save expedition progress. Purple platforms fade after contact. Orange markers warn of falling meteors. Trials restart after a fall or hazard hit.</p>'+
        button('back','← BACK','back');
    } else if(which==='pause') {
      panel.innerHTML='<div class="eyebrow">FLIGHT SUSPENDED</div><h2>Paused</h2><div class="actions">'+
        button('resume','▶ RESUME','primary')+button('restart','RESTART LEVEL')+button('settings','SETTINGS')+button('home','MAIN MENU')+'</div>';
    } else if(which==='victory') {
      panel.innerHTML='<div class="eyebrow">TRANSMISSION RECEIVED</div><h2>Docking complete</h2><p>Sector '+(level+1)+' cleared in '+timeString(finishTime)+'.'+
        (runType==='trial'?(newRecord?' New personal best!':' Best '+timeString(trials.best(level)?.time||finishTime)+'.'):'')+'</p><div class="actions">'+
        (runType==='trial'?button('trials','TIME TRIALS','primary'):level<M.levels.length-1?button('next','NEXT SECTOR →','primary'):button('levels','SECTOR CHART','primary'))+
        button('restart','REPLAY SECTOR')+button('home','MAIN MENU')+'</div>';
    }
  }
  function clearInput() { keys.clear(); pressed=false; }
  function start(i,type='expedition') {
    level=i; runType=type; mode='playing'; page=''; panel.hidden=true; hud.hidden=false; footer.hidden=true;
    checkpoint=-1; sim=0; elapsed=0; death=0; win=0; respawn=0; accumulator=0; shake=0; flash=0;
    trialStarted=false; finishTime=0; newRecord=false; ghostRun=trials.best(i);
    trials.reset(); faded.clear(); particles.length=0;
    runner.reset(43,M.levels[i].platforms[0].y); cam={x:0,y:0}; clearInput();
    $('hud-level').textContent=(type==='trial'?'TRIAL / ':'')+String(i+1).padStart(2,'0')+' / '+M.levels[i].name;
    $('hud-best').hidden=type!=='trial';
    notify(M.levels[i].subtitle.toUpperCase()); updateHud();
  }
  function home() {
    mode='home'; flash=0; clearInput(); particles.length=0; toast.classList.remove('show'); toastTime=0; show('home');
  }
  function pause() { if(mode!=='playing') return; mode='paused'; clearInput(); accumulator=0; show('pause'); }
  function resume() { mode='playing'; panel.hidden=true; page=''; clearInput(); accumulator=0; }
  function action(a) {
    audio.unlock(); audio.effect('click');
    if(a==='play') start(0);
    else if(a==='home') home();
    else if(a==='resume') resume();
    else if(a==='restart') start(level,runType);
    else if(a==='next') start(Math.min(level+1,M.levels.length-1),runType);
    else if(/^level[0-9]+$/.test(a)) { const i=Number(a.slice(5)); if(i<=unlocked) start(i); }
    else if(/^trial[0-9]+$/.test(a)) {const i=Number(a.slice(5));if(M.levels[i])start(i,'trial');}
    else if(a==='back') show(returnPage);
    else if(['levels','trials','settings','controls'].includes(a)) {
      returnPage=page==='pause'?'pause':page==='victory'?'victory':'home'; show(a);
    }
  }
  panel.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(b&&!b.disabled)action(b.dataset.action);});
  $('pause-button').addEventListener('click',pause);
  const controls=new Set(['KeyA','KeyD','KeyW','Space','KeyS','Escape','KeyR']);
  window.addEventListener('keydown',e=>{
    if(!controls.has(e.code)) return;
    if(e.target instanceof HTMLInputElement) return;
    if(mode==='home' || ['settings','controls','levels','trials','victory'].includes(page)) {
      if(e.code==='Escape'&&!e.repeat&&['settings','controls','levels','trials'].includes(page)) {e.preventDefault();show(returnPage);}
      return;
    }
    e.preventDefault(); audio.unlock();
    if(e.repeat) return;
    if(e.code==='Escape') { if(mode==='playing') pause(); else if(mode==='paused') resume(); return; }
    if(e.code==='KeyR' && (mode==='playing'||mode==='paused')) {start(level,runType);return;}
    if(mode!=='playing') return;
    keys.add(e.code);
    if(e.code==='KeyW'||e.code==='Space') pressed=true;
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{clearInput();if(mode==='playing')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause();});
  document.addEventListener('pointerdown',()=>audio.unlock(),{once:true});
  function burst(x,y,color,n=12) {
    for(let i=0;i<n;i++) {
      const life=.25+Math.random()*.45;
      particles.push({x,y,vx:(Math.random()-.5)*95,vy:-Math.random()*75,life,max:life,color,size:Math.random()>.7?2:1});
    }
  }
  function active(i) {
    const p=M.levels[level].platforms[i];
    if(p.kind!=='fade'||!faded.has(i)) return true;
    const age=sim-faded.get(i);
    return age<(p.fadeDelay||.85) || age>3.4;
  }
  function fadeProgress(i) {
    if(!faded.has(i)) return 0;
    const p=M.levels[level].platforms[i];
    return Math.max(0,Math.min(1,(sim-faded.get(i))/(p.fadeDelay||.85)));
  }
  function updateHud() {
    const end=M.levels[level].platforms.at(-1);
    $('progress').style.width=Math.min(100,Math.max(0,runner.x/(end.x+end.w*.5)*100))+'%';
    $('hud-check').textContent=runType==='trial'?(trialStarted?'TIME TRIAL':'MOVE TO START'):(checkpoint<0?'START':'CHECKPOINT SECURED');
    $('timer').textContent=timeString(elapsed);
    if(runType==='trial') $('hud-best').textContent='PB '+(ghostRun?timeString(ghostRun.time):'--:--.--');
  }
  function die() {
    if(death>0 || win>0) return;
    death=.65; flash=1; shake=motion?6:0; audio.effect('death');
    burst(runner.x,runner.y-8,'#ff8eae',24);
  }
  function step(dt) {
    shake=Math.max(0,shake-dt*22); respawn=Math.max(0,respawn-dt);
    if(runType==='trial' && !trialStarted && !death && !win) {
      if(keys.has('KeyA')||keys.has('KeyD')||pressed) trialStarted=true;
      else {updateHud();return;}
    }
    sim+=dt;
    if(!win) elapsed+=dt;
    for(const [i,at] of faded) if(sim-at>3.4) faded.delete(i);
    for(let i=particles.length-1;i>=0;i--) {
      const p=particles[i];p.life-=dt;
      if(p.life<=0){particles.splice(i,1);continue;}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=80*dt;
    }
    const platforms=M.levels[level].platforms;
    if(death>0) {
      death-=dt;
      if(death<=0) {
        death=0;
        if(runType==='trial') {
          elapsed=0; sim=0; trialStarted=false; trials.reset(); faded.clear();
          clearInput(); notify('TRIAL RESET');
        }
        const p=platforms[runType!=='trial'&&checkpoint>=0?checkpoint:0];
        runner.reset(M.platformX(p,sim)+p.w*.45,M.platformY(p,sim));
        respawn=.48;
        burst(runner.x,runner.y-8,'#86efff',18);
        updateHud();
      }
      return;
    }
    if(win>0) {
      win-=dt;
      if(win<=0) {mode='won';show('victory');}
      return;
    }
    const events=runner.step(dt,{
      left:keys.has('KeyA'),right:keys.has('KeyD'),down:keys.has('KeyS'),
      pressed,held:keys.has('KeyW')||keys.has('Space')
    },platforms,sim,active);
    pressed=false;
    if(runType==='trial') trials.sample(elapsed,runner);
    for(const e of events) {
      audio.effect(e);
      if(e==='land' && motion && runner.impact>100) shake=Math.max(shake,Math.min(2.2,runner.impact/145));
      burst(runner.x,runner.y-1,e==='jump'?'#76e8ff':'#b4b5dc',e==='jump'?9:6);
    }
    if(runner.ground>=0) {
      const i=runner.ground, p=platforms[i];
      if(p.kind==='fade'&&!faded.has(i)) faded.set(i,sim);
      if(p.kind==='checkpoint'&&runType==='expedition'&&i>checkpoint) {
        checkpoint=i;audio.effect('checkpoint');burst(runner.x,runner.y-10,'#74ffc0',24);notify('CHECKPOINT SECURED');
      }
    }
    if(M.levels[level].hazards.some(h=>M.hitHazard(runner,h,sim,M.physics.C))) {
      die(); updateHud(); return;
    }
    const goal=platforms.at(-1);
    if(runner.ground===platforms.length-1 && runner.x>goal.x+goal.w*.48) {
      finishTime=elapsed;
      if(runType==='trial') newRecord=trials.finish(level,finishTime);
      win=motion?2.8:.3; clearInput();audio.effect('victory');burst(runner.x,runner.y-20,'#74ffc0',35);
      if(runType==='expedition') {
        unlocked=Math.max(unlocked,Math.min(M.levels.length-1,level+1));
        try {localStorage.setItem('meteor-unlocked',String(unlocked));} catch (_) {}
      }
    }
    if(runner.y>320) die();
    const targetX=Math.max(0,Math.min(platforms.at(-1).x+platforms.at(-1).w-440,runner.x-145));
    const targetY=Math.max(-38,Math.min(30,runner.y-190));
    cam.x+=(targetX-cam.x)*Math.min(1,dt*5);
    cam.y+=(targetY-cam.y)*Math.min(1,dt*3);
    updateHud();
  }
  function frame(ms) {
    const dt=previous?Math.min(.05,(ms-previous)/1000):0;previous=ms;ambient+=dt;
    audio.update();
    if(mode==='playing') {
      accumulator+=dt;
      while(accumulator>=1/120 && mode==='playing') {step(1/120);accumulator-=1/120;}
    }
    flash=Math.max(0,flash-dt*2.8);
    $('death-flash').style.opacity=String(flash*.48);
    if(toastTime>0) {toastTime-=dt;if(toastTime<=0)toast.classList.remove('show');}
    if(mode==='home') {
      renderer.draw({cam:{x:0,y:0},t:ambient,platforms:homePlatforms,
        player:{x:303,y:190,facing:1,ground:1,vx:0},active:()=>true,particles:[],home:true,checkpoint:-1,won:false});
    } else {
      renderer.draw({cam,t:sim,platforms:M.levels[level].platforms,player:death>0?null:runner,
        active,fadeProgress,particles,home:false,checkpoint,won:win>0||mode==='won',respawn,shake,
        hazards:M.levels[level].hazards, dock:mode==='won'?1:win>0?Math.max(0,1-win/(motion?2.8:.3)):0,
        ghost:runType==='trial'&&trialStarted?trials.ghost(level,elapsed,ghostRun):null,motion});
    }
    requestAnimationFrame(frame);
  }
  show('home');requestAnimationFrame(frame);
})();
