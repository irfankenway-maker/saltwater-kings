#!/bin/sh
# the usual set of pictures, four browsers side by side
cd "$(dirname "$0")/.." || exit 1
S='const s=G.sim,go=(x,z,car)=>{const p=s.me;if(car){const k=s.cars.find(c=>c.own)||s.cars[0];k.x=x;k.z=z;k.vx=k.vz=k.w=0;k.yaw=car.yaw||0;k.y=0;k.sink=0;p.st="foot";p.car=null;s.sit(p,k);}p.x=x;p.z=z;G.cam.x=x;G.cam.z=z;G.cam.wide=car?56:42;G.cam.drop=0;s.arrive(x,z);G.run.moved=true;},sim=(n)=>{for(let i=0;i<n*60;i++)s.step(1/60);s.ev.length=0;},hour=(h)=>{G.save.set.clock=h;G.setHour({day:13.4,sunset:18.85,night:22}[h]);};G.hud.stack.length||0;if(G.mode!=="play")G.play();'
node scripts/shots.mjs ${1:-phone} "a1=$S go(-60,-3);hour('day');sim(6);await wait(2.5);return [G.gfx.stats,G.run.js,s.peds.length,s.cars.filter(c=>c.ai).length]" "a2=$S hour('night');sim(3);await wait(2.5)" &
node scripts/shots.mjs ${1:-phone} "b1=$S go(60,140);hour('day');sim(3);await wait(2.5)" "b2=$S go(60,132);hour('sunset');sim(3);await wait(2.5)" &
node scripts/shots.mjs ${1:-phone} "c1=$S go(40,-6,{yaw:1.6});hour('night');sim(2);await wait(2.5);return [G.gfx.stats,G.run.js]" "c2=$S hour('day');sim(.2);await wait(2.5)" &
wait
