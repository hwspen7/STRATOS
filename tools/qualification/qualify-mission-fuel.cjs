'use strict';
const {loadRuntimeFlightModule} = require('../common/runtime-flight-module.cjs');
const fs=require('node:fs');
const {calibrateMissionFuel}=loadRuntimeFlightModule('fuel-mission');
try{const a=process.argv.slice(2),i=a.indexOf('--validate');if(a[0]!=='--train'||i<2||i===a.length-1)throw Error('Usage: node tools/qualification/qualify-mission-fuel.cjs --train report1.json ... --validate report4.json ...');
const read=p=>{if(fs.statSync(p).size>32*1024*1024)throw Error('Report exceeds limit');return JSON.parse(fs.readFileSync(p,'utf8'));};const r=calibrateMissionFuel(a.slice(1,i).map(read),a.slice(i+1).map(read));console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='validated'?0:2;}catch(e){console.error(e.message);process.exitCode=2;}
