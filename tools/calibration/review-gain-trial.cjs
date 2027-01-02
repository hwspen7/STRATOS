'use strict';
const {loadRuntimeFlightModule} = require('../common/runtime-flight-module.cjs');
const fs=require('node:fs');
const {reviewGainTrial}=loadRuntimeFlightModule('gain-trial');
try{
 const [baseline,trial]=process.argv.slice(2);if(!baseline||!trial)throw Error('Usage: node tools/calibration/review-gain-trial.cjs baseline-flight.json candidate-flight.json');
 const read=p=>{if(fs.statSync(p).size>32*1024*1024)throw Error('Report exceeds limit');return JSON.parse(fs.readFileSync(p,'utf8'));};
 const result=reviewGainTrial(read(baseline),read(trial));console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='pass'?0:2;
}catch(e){console.error(e.message);process.exitCode=2;}
