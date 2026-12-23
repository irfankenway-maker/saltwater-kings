#!/bin/sh
# pictures of things happening
cd "$(dirname "$0")/.." || exit 1
S='const s=G.sim,me=s.me;const go=(x,z,w=44)=>{me.x=x;me.z=z;G.cam.x=x;G.cam.z=z;G.cam.wide=w;G.cam.drop=0;s.arrive(x,z);G.run.moved=true;},hour=(h)=>{G.save.set.clock=h;G.setHour({day:13.4,sunset:18.85,night:22}[h]);};if(G.mode!=="play")G.play();'
node scripts/shots.mjs phone "e1=$S go(-60,14);hour('day');for(let i=0;i<200;i++)s.step(1/60);s.ev.length=0;await wait(1);const k=s.cars.filter(c=>c.ai).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];const d=s.doorAt(k);me.x=d.x;me.z=d.z;k.vx=k.vz=0;s.action();await wait(1.6);return [me.st,me.phase]" "e2=$S await wait(1.2);return [me.st,me.phase]" "e3=$S const k=me.car;if(k){for(let i=0;i<40;i++){G.input.x=1;s.in.x=1;s.in.z=0;s.step(1/60);}k.hand=1;k.w=2.4;}await wait(.4)" &
node scripts/shots.mjs phone "f1=$S go(60,140);hour('sunset');for(let i=0;i<200;i++)s.step(1/60);s.ev.length=0;const o=s.peds.sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];o.st='fight';o.mad=true;o.spot=null;o.foe=me;o.t=.2;o.x=me.x+1;o.z=me.z;me.yaw=1.57;await wait(.5);s.punch();await wait(.9)" "f2=$S s.punch();await wait(.5);s.punch();await wait(.9)" &
node scripts/shots.mjs phone "g1=$S go(20,-12,60);hour('night');for(let i=0;i<200;i++)s.step(1/60);s.ev.length=0;const k=s.cars.filter(c=>!c.gone).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];s.explode(k);await wait(1.2)" "g2=$S await wait(2.5)" &
wait
