import {PlaneTakeoff, PlaneLanding, Route, ArrowRight} from 'lucide-react';
import type {FlightLeg} from '@xplane/shared';

export const emptyPlan = {
  origin:'', departureRunway:'', destination:'', arrivalRunway:'', alternate:'', alternateRunway:'',
  navigationMode:'auto' as 'auto'|'procedure'|'airway'|'geometry', cruiseAltitude:'18000', terrain:false,
  procedures:{sid:'',sidTransition:'',star:'',starTransition:'',approach:'',approachTransition:'',enroute:''},
};
export type PlanDraft=typeof emptyPlan;
const modes={
  auto:['Auto (Real → Geometry)', 'Auto'],
  geometry:['Synthetic geometry', 'Geometry'],
};
export function planIssue(d:PlanDraft){
  const airport=/^[A-Z0-9]{4}$/,runway=/^(0[1-9]|[12][0-9]|3[0-6])[LCR]?$/;
  if(!airport.test(d.origin)||!airport.test(d.destination))return 'Enter both four-character ICAO codes.';
  if(d.origin===d.destination)return 'Choose different departure and arrival airports.';
  if(!runway.test(d.departureRunway)||!runway.test(d.arrivalRunway))return 'Use runway 01–36 with an optional L, C or R.';
  if((d.alternate||d.alternateRunway)&&(!airport.test(d.alternate)||!runway.test(d.alternateRunway)||d.alternate===d.destination))
    return 'Enter a different alternate airport and its runway, or clear both.';
  if(d.navigationMode!=='geometry'&&(!/^\d+$/.test(d.cruiseAltitude)||Number(d.cruiseAltitude)<8000||Number(d.cruiseAltitude)>34000))
    return 'Enter a cruise altitude from 8,000 to 34,000 ft.';
  return '';
}
export function missionRequest({navigationMode,cruiseAltitude,terrain,procedures,...fields}:PlanDraft){
  return {...fields,navigationMode,terrainMode:terrain?'required':'preview',
    ...(navigationMode==='geometry'?{}:{cruiseAltitudeFt:Number(cruiseAltitude)}),
    ...(navigationMode==='procedure'||navigationMode==='auto'?{procedures:{...procedures,enroute:procedures.enroute.trim()}}:{})};
}
export function matchesPlan(d:PlanDraft,leg?:FlightLeg){
  const p=leg?.plan, nav=p?.navigation;
  return !!(leg?.plannedMission&&p&&p.departure.name===d.origin+' '+d.departureRunway&&
    p.arrival.name===d.destination+' '+d.arrivalRunway&&
    (leg.missionAlternate?.runway??'')===(d.alternate?d.alternate+' '+d.alternateRunway:'')&&
    (d.navigationMode==='auto'||(nav?.procedures?'procedure':nav?'airway':'geometry')===d.navigationMode)&&
    (!nav||nav.cruiseAltitudeFt===Number(d.cruiseAltitude))&&(!d.terrain||p.terrain));
}
type Props={draft:PlanDraft;change:(next:PlanDraft)=>void;generate:()=>void;busy:boolean;pending:boolean;
  paired:boolean;connected:boolean;error:string;ready:boolean;leg?:FlightLeg};
const upper=(v:string)=>v.trim().toUpperCase();
const n=(v?:number|null,d=0)=>v==null?'—':v.toFixed(d);
export function FlightPlanner({draft:d,change,generate,busy,pending,paired,connected,error,ready,leg}:Props){
  const issue=!connected?'Server offline':!paired?'Pairing required':planIssue(d);
  const pair=(label:string,airport:'origin'|'destination'|'alternate',rwy:'departureRunway'|'arrivalRunway'|'alternateRunway')=>
    <div className="xplan-pair xmc-compact-pair">
      <label><small>{label} ICAO</small><input aria-label={label+' ICAO'} value={d[airport]} maxLength={4} placeholder={airport==='origin'?'RJTT':airport==='destination'?'RJBB':'OPT'}
        onChange={e=>change({...d,[airport]:upper(e.target.value)})}/></label>
      <label><small>RWY</small><input aria-label={label+' runway'} value={d[rwy]} maxLength={3} placeholder={airport==='origin'?'34R':airport==='destination'?'24L':'—'}
        onChange={e=>change({...d,[rwy]:upper(e.target.value)})}/></label>
    </div>;
  const sc=leg?.sceneryCoverage;
  const scPresent=sc?sc.checked-sc.missing.length:0;
  return <form className="xplan-form xmc-fixed-form" onSubmit={e=>{e.preventDefault();if(!issue&&!busy)generate();}}>
    <fieldset disabled={busy} className="xmc-fixed-fieldset">
      {pair('Departure','origin','departureRunway')}
      {pair('Arrival','destination','arrivalRunway')}
      {pair('Alternate','alternate','alternateRunway')}
      <div className="xplan-pair xmc-nav-row">
        <label className="xmc-select-field"><small>Navigation mode</small><div className="xmc-select-wrap">
          <span className="xmc-select-val" aria-hidden="true">{modes[d.navigationMode as keyof typeof modes]?.[1] ?? 'Auto'}</span>
          <select aria-label="Navigation mode" value={d.navigationMode} onChange={e=>change({...d,navigationMode:e.target.value as PlanDraft['navigationMode']})}>
            {Object.entries(modes).map(([value,[name]])=><option key={value} value={value}>{name}</option>)}
          </select>
        </div></label>
        {d.navigationMode!=='geometry'&&<label><small>CRUISE (FT)</small><input aria-label="Cruise altitude (ft)" type="number" min={8000} max={34000} step={1} value={d.cruiseAltitude}
          onChange={e=>change({...d,cruiseAltitude:e.target.value})}/></label>}
      </div>
      {(d.navigationMode==='procedure'||d.navigationMode==='auto')&&<div className="xmc-proc-block">
        {(['sid','star','approach'] as const).map(key=>{
          const transition=(key+'Transition') as 'sidTransition'|'starTransition'|'approachTransition';
          const name=key==='approach'?'APP':key.toUpperCase();
          return <div key={key} className="xplan-pair xmc-compact-pair">
            <label><small>{name}</small><input aria-label={name} placeholder="AUTO" maxLength={8} value={d.procedures[key]}
              onChange={e=>change({...d,procedures:{...d.procedures,[key]:upper(e.target.value)}})}/></label>
            <label><small>TRANS</small><input aria-label={name+' transition'} placeholder="AUTO" maxLength={8} value={d.procedures[transition]}
              onChange={e=>change({...d,procedures:{...d.procedures,[transition]:upper(e.target.value)}})}/></label>
          </div>;
        })}
        <label className="xmc-enroute-field"><small>Enroute flight plan</small><input aria-label="Enroute flight plan" maxLength={16384} placeholder=".fms 1100 or FIX AWY FIX" value={d.procedures.enroute}
          onChange={e=>change({...d,procedures:{...d.procedures,enroute:e.target.value}})}/></label>
      </div>}
      {d.navigationMode==='geometry'&&<p className="xmc-geo-note">DIRECT RWY-TO-RWY GEOMETRY</p>}
      <label className="xplan-check"><input type="checkbox" checked={d.terrain} onChange={e=>change({...d,terrain:e.target.checked})}/>Require local DEM terrain check</label>
    </fieldset>
    {leg?.plan&&<div className="xmc-plan-summary">
      <div className="xmc-plan-chips">
        <span className={`xmc-plan-chip${leg.plan.fallbackReason?' is-warn':' is-ok'}`} title={leg.plan.fallbackReason || undefined}>
          {leg.plan.resolvedMode==='procedure'?'PROC + AWY':leg.plan.resolvedMode==='airway'?'AWY + SYNTH':'SYNTHETIC'}
        </span>
        {sc&&<span className={`xmc-plan-chip${sc.missing.length?' is-warn':' is-ok'}`} title={sc.scope}>
          DSF {scPresent}/{sc.checked}
        </span>}
        {leg.fms&&<span className="xmc-plan-chip">{leg.fms.length} FIXES</span>}
      </div>
      {leg.fms&&<ol className="xmc-plan-fixes">
        {leg.fms.map((fix,i)=><li key={i}>
          <span>{i+1}. {fix.ident?fix.ident+' · ':''}{n(fix.lat,3)}°, {n(fix.lon,3)}°</span>
          <b>{fix.altitude} ft</b>
        </li>)}
      </ol>}
    </div>}
    <div className="xmc-form-foot">
      {error?<p role="alert">{error}</p>:issue&&!busy?<p role="status">{issue}</p>:null}
      <button type="submit" className="xlf-start" disabled={busy||!!issue}><Route size={15}/>{pending?'Generating…':ready?'Regenerate route':'Generate route'}</button>
    </div>
  </form>;
}
export function PlanPreview({draft:d,pending,error}:{draft:PlanDraft;pending:boolean;error:string}){
  return <div className="xlf-empty xplan-preview" role="status">
    <div><span><PlaneTakeoff size={20}/><b>{d.origin||'••••'}</b>{d.departureRunway||'DEP'}</span>
      <ArrowRight size={20}/><span><PlaneLanding size={20}/><b>{d.destination||'••••'}</b>{d.arrivalRunway||'ARR'}</span></div>
    <b>{pending?'GENERATING ROUTE…':error?'ROUTE UNAVAILABLE':'ENTER DEP / ARR TO GENERATE'}</b>
  </div>;
}
