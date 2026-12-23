#!/bin/sh
# wide pictures without the screen display: wide.sh x z hour width name ...
cd "$(dirname "$0")/.." || exit 1
while [ $# -gt 4 ]; do node scripts/shots.mjs desk "$5=if(G.mode!=='play')G.play();const s=G.sim,p=s.me;p.x=$1;p.z=$2;G.cam.x=$1;G.cam.z=$2;G.cam.wide=$4;G.cam.drop=0;G.save.set.zoom=$4/40;s.arrive($1,$2,$4*.6);G.save.set.clock='$3';G.setHour({day:13.4,sunset:18.85,night:22}['$3']);document.getElementById('hud').style.display='none';for(let i=0;i<360;i++)s.step(1/60);s.ev.length=0;await wait(3)" & shift 5; done; wait
