// Coordinates are world pixels. Platform tops are one-way surfaces.
window.Meteor = window.Meteor || {};
(() => {
  const kinds = { r:'rock', f:'fade', m:'moving', c:'checkpoint' };
  // Each leg specifies the gap, height change, width and surface type.
  // The changing elevations create climbs, descents and short recovery ledges.
  const courses = [
    ['ECHO BELT','The outer debris field','#a784ff',[
      [34,-16,54,'r'],[36,14,49,'r'],[37,-21,50,'f'],[34,12,75,'c'],
      [38,-18,48,'m'],[35,14,44,'f'],[40,-17,49,'r'],[34,12,70,'c'],
      [39,-20,43,'r'],[36,-16,42,'f'],[38,23,48,'m'],[34,-15,70,'c'],
      [40,12,48,'f'],[37,-19,49,'r'],[35,13,85,'g']]],
    ['ION RIFT','Unstable ion currents','#5ecbff',[
      [36,-19,48,'r'],[38,-18,43,'f'],[38,19,45,'m'],[35,-12,68,'c'],
      [40,-22,42,'f'],[39,-15,40,'r'],[37,20,43,'m'],[36,-17,65,'c'],
      [41,16,40,'f'],[38,-23,42,'m'],[40,-14,39,'f'],[35,19,68,'c'],
      [40,-19,42,'r'],[39,17,39,'m'],[41,-20,40,'f'],[36,-15,42,'r'],[37,17,82,'g']]],
    ['XENOS REACH','The alien perimeter','#69f6b1',[
      [37,-19,39,'f'],[39,-19,39,'m'],[38,20,38,'r'],[37,-15,42,'f'],[37,13,64,'c'],
      [42,-22,38,'m'],[38,-18,37,'f'],[40,22,38,'r'],[37,-17,64,'c'],
      [41,17,37,'f'],[39,-22,38,'m'],[40,-16,36,'f'],[36,20,64,'c'],
      [41,-19,37,'m'],[40,18,36,'f'],[40,-21,38,'r'],[38,-15,37,'m'],[36,17,82,'g']]],
    ['CINDER SPIRAL','Molten fragments in orbit','#ff9678',[
      [38,-20,43,'m'],[39,-20,39,'f'],[39,21,38,'r'],[38,-16,38,'m'],[36,13,64,'c'],
      [42,-22,37,'f'],[40,-18,36,'r'],[39,22,37,'m'],[37,-17,62,'c'],
      [41,18,36,'f'],[40,-23,37,'m'],[40,-16,35,'f'],[37,20,62,'c'],
      [42,-20,36,'m'],[39,18,36,'f'],[40,-22,37,'r'],[39,-16,35,'m'],
      [38,19,36,'f'],[38,-16,82,'g']]],
    ['VOID FOUNDRY','The broken refinery','#b78aff',[
      [39,-20,40,'f'],[40,-20,37,'m'],[39,22,37,'r'],[39,-18,36,'f'],[36,14,62,'c'],
      [42,-23,36,'m'],[40,-18,35,'f'],[41,23,36,'r'],[38,-17,60,'c'],
      [42,17,35,'m'],[40,-23,36,'f'],[40,-17,34,'m'],[38,21,60,'c'],
      [42,-21,35,'f'],[40,19,35,'m'],[41,-23,36,'r'],[39,-17,34,'f'],
      [39,20,35,'m'],[38,-17,80,'g']]],
    ['PULSAR RUN','A corridor of ion storms','#64dfff',[
      [39,-21,39,'m'],[41,-20,36,'f'],[40,22,35,'r'],[39,-17,36,'m'],[38,14,60,'c'],
      [42,-23,35,'f'],[40,-18,34,'m'],[41,23,35,'f'],[38,-17,60,'c'],
      [42,18,34,'m'],[40,-23,35,'f'],[41,-18,34,'r'],[38,22,60,'c'],
      [42,-21,35,'m'],[41,19,34,'f'],[41,-23,35,'m'],[39,-17,33,'f'],
      [40,20,34,'r'],[39,-17,80,'g']]],
    ['FRACTURE 9','The collapsing inner belt','#f68bdc',[
      [40,-21,36,'f'],[41,-20,35,'m'],[40,22,34,'f'],[40,-17,35,'r'],[38,14,58,'c'],
      [42,-23,34,'m'],[40,-18,33,'f'],[41,23,34,'m'],[38,-17,58,'c'],
      [42,18,33,'f'],[41,-23,34,'m'],[41,-18,33,'f'],[38,22,58,'c'],
      [42,-21,34,'m'],[41,19,33,'f'],[41,-23,34,'r'],[40,-17,32,'m'],
      [40,20,33,'f'],[39,-18,80,'g']]],
    ['NEXUS APPROACH','The final docking corridor','#75ffc2',[
      [40,-21,35,'m'],[41,-21,34,'f'],[40,23,33,'m'],[40,-18,34,'f'],[38,15,57,'c'],
      [42,-24,33,'m'],[40,-19,32,'f'],[41,23,33,'m'],[38,-17,57,'c'],
      [42,18,32,'f'],[41,-24,33,'m'],[41,-18,32,'f'],[38,22,57,'c'],
      [42,-22,33,'m'],[41,20,32,'f'],[41,-24,33,'m'],[40,-18,31,'f'],
      [40,21,32,'m'],[39,-18,80,'g']]]
  ];
  const platform = (x,y,w,kind,extra={}) => ({
    x,y,w,h:Math.round(w*.48+10),kind,route:true,...extra
  });
  const levels = courses.map(([name,subtitle,color,legs], index) => {
    const platforms=[platform(0,207,96,'start')];
    let previous=platforms[0];
    legs.forEach(([gap,dy,w,type], i) => {
      const x=previous.x+previous.w+gap, y=previous.y+dy;
      const kind=type==='g'?'goal':kinds[type];
      const next=platform(x,y,w,kind,kind==='moving'?{
        range:5+Math.min(4,index),rate:1.25+index*.13+(i%3)*.12,
        rise:index>=3&&i%2===0?4+Math.floor(index/2):0,phase:i*.7
      }:kind==='fade'?{fadeDelay:Math.max(.60,.85-index*.035)}:{});
      platforms.push(next);
      // Optional upper ledges offer a second route through selected gaps.
      if(i>1 && i<legs.length-1 && i%3===0) {
        const ledge=platform(previous.x+previous.w+gap*.5-12,
          Math.max(Math.min(previous.y,y)-20,previous.y-36),24,'fade',
          {route:false,fadeDelay:Math.max(.60,.85-index*.035)});
        platforms.push(ledge);
      }
      previous=next;
    });
    // Keep the goal last for camera bounds and completion checks.
    const goalIndex=platforms.findIndex(p=>p.kind==='goal');
    platforms.push(...platforms.splice(goalIndex,1));
    // Each stream chooses a new impact column each cycle. The seeded schedule
    // repeats on restart so a saved time-trial ghost sees the same shower.
    const end=platforms.at(-1).x, spacing=125-index*5, hazards=[];
    for(let x=155,n=0;x<end-65;x+=spacing,n++) {
      const seed=1031+index*7919+n*3571;
      hazards.push({center:x,spread:Math.min(48,spacing*.42),seed,
        period:4.1+random(seed)*1.1,phase:random(seed+17)*4.1,platforms});
    }
    return {name,subtitle,color,platforms,hazards,version:2};
  });
  Meteor.levels=levels;
  Meteor.platformX=(p,t)=>p.x+(p.kind==='moving'?Math.sin(t*p.rate)*p.range:0);
  Meteor.platformY=(p,t)=>p.y+(p.rise?Math.sin(t*p.rate+p.phase)*p.rise:0);
  function random(seed) {
    let n=seed|0;n=Math.imul(n^(n>>>16),0x45d9f3b);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  Meteor.hazardPosition=(h,t)=>{
    const clock=t+h.phase, cycle=Math.floor(clock/h.period), age=clock-cycle*h.period;
    if(!h.drop || h.drop.cycle!==cycle) {
      const seed=h.seed+cycle*104729;
      const x=h.center+(random(seed)*2-1)*h.spread;
      const speed=126+random(seed+31)*28, r=4+random(seed+59)*2.5;
      const spawn=cycle*h.period-h.phase+.75;
      let floor=310, duration=(floor+35-r)/speed;
      // Predict the first surface at the time of impact, including moving rocks.
      for(const p of h.platforms) {
        let at=(p.y+35-r)/speed;
        for(let k=0;k<3;k++) at=(Meteor.platformY(p,spawn+at)+35-r)/speed;
        const px=Meteor.platformX(p,spawn+at);
        if(at<duration && x>=px+2 && x<=px+p.w-2) {
          duration=at;floor=Meteor.platformY(p,spawn+at);
        }
      }
      h.drop={cycle,x,speed,r,floor,duration};
    }
    const d=h.drop, fallingAge=age-.75, y=-35+Math.max(0,fallingAge)*d.speed;
    const warning=fallingAge<0, falling=fallingAge>=0 && fallingAge<d.duration;
    const impactAge=fallingAge-d.duration, impact=impactAge>=0 && impactAge<.24;
    return {x:d.x,y,r:d.r,floor:d.floor,warning,falling,impact,
      warningProgress:warning?age/.75:1,impactProgress:impact?impactAge/.24:0};
  };
  Meteor.hitHazard=(runner,h,t,C)=>{
    const {x,y,r,falling}=Meteor.hazardPosition(h,t);
    if(!falling) return false;
    const cx=Math.max(runner.x-C.width/2,Math.min(x,runner.x+C.width/2));
    const cy=Math.max(runner.y-C.height,Math.min(y,runner.y));
    return (x-cx)**2+(y-cy)**2<(r-1)**2;
  };
})();
