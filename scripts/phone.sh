#!/bin/sh
# The phone screen: walking, running, driving with help, and settings.
cd "$(dirname "$0")/.." || exit 1
S='const s=G.sim,me=s.me;document.body.dataset.how="touch";G.input.how="touch";const go=(x,z,w=44)=>{me.x=x;me.z=z;G.cam.x=x;G.cam.z=z;G.cam.wide=w;G.cam.drop=0;s.arrive(x,z);G.run.moved=true;};if(G.mode!=="play")G.play();'
node scripts/shots.mjs phone "p-foot=$S G.save.set.clock='day';G.setHour(13.4);await wait(3)" "p-drive=$S const t=s.map.tracks.find(q=>q.e&&q.e.name==='BEACH ROAD'),q=t.path.at(30),k=s.cars.find(c=>c.own);k.x=q.x;k.z=q.z;k.yaw=Math.atan2(q.dx,q.dz);s.sit(me,k);go(q.x,q.z,60);const T=(type,x,y)=>document.getElementById('pad').dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true}));document.getElementById('pad').setPointerCapture=()=>{};T('pointerdown',130,250);T('pointermove',130+50*q.dx,250+50*q.dz);await wait(4);return [me.st,k.vf]" "p-set=$S G.hud.set('pause','settings');await wait(.5)"
