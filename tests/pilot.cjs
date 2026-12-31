// A deterministic test pilot. It searches takeoff timing against moving hazards.
const DT=1/120;
const neutral=()=>({left:false,right:false,down:false,pressed:false,held:false});
function plan(M,level,runner,time,active=()=>true) {
  const ps=level.platforms, current=runner.ground;
  if(current<0) return null;
  const p=ps[current], target=ps.findIndex(q=>q.route && q.x>p.x+p.w*.5);
  if(target<0) return null;
  for(let wait=0;wait<=240;wait+=12) for(const margin of [24,30,18,12,34]) for(const hold of [90,38,29,24]) {
    const r=new M.physics.Runner();Object.assign(r,runner);
    const inputs=[];let jumped=false, jumpAt=0;
    for(let n=0;n<wait+210;n++) {
      const t=time+(n+1)*DT, input=neutral();
      if(n>=wait) {
        const aim=M.platformX(ps[target],t)+ps[target].w*.52;
        input.right=r.x<aim-3;input.left=r.x>aim+3;
        if(!jumped && r.ground===current && r.x>M.platformX(p,t)+p.w-margin) {
          input.pressed=true;jumped=true;jumpAt=n;
        }
        input.held=jumped && n-jumpAt<hold;
      } else {
        // Move toward the middle of the current ledge to dodge a shower.
        const center=M.platformX(p,t)+p.w*.5;
        input.right=r.x<center-3;input.left=r.x>center+3;
      }
      inputs.push(input);
      r.step(DT,input,ps,t,i=>active(i,t));
      if(r.y>300 || level.hazards.some(h=>M.hitHazard(r,h,t,M.physics.C))) break;
      if(jumped && r.ground>=0 && r.ground!==current && ps[r.ground].x>p.x+5) {
        // Reject landings that immediately put the pilot under a falling rock.
        const check=new M.physics.Runner();Object.assign(check,r);
        const landed=ps[r.ground];let safe=true;
        for(let k=1;k<=48;k++) {
          const at=t+k*DT, center=M.platformX(landed,at)+landed.w*.5;
          const steer=neutral();steer.right=check.x<center-3;steer.left=check.x>center+3;
          check.step(DT,steer,ps,at,i=>active(i,at));
          if(check.y>300||level.hazards.some(h=>M.hitHazard(check,h,at,M.physics.C))) {safe=false;break;}
        }
        if(safe) return inputs;
        break;
      }
    }
  }
  return null;
}
module.exports={plan,DT,neutral};
