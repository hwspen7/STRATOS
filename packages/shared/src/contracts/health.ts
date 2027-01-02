export interface AirDataState {
  state:'unavailable'|'consistent'|'isolated'|'ambiguous';
  armed:boolean; selectedKt:number|null; isolated:string[]; unavailable:string[];
  readings:Record<string,number|null>; physicsReferenceKt:number|null;
  confirmed?:string[]; commonMode?:boolean; instrumented?:boolean; fresh?:boolean; continuityBreaks?:number;
  altitude?:InstrumentConsensus; attitude?:{state:'consistent'|'ambiguous'|'unavailable';pitchDifference:number|null;rollDifference:number|null};
}

export interface InstrumentConsensus {
 state:'unavailable'|'consistent'|'isolated'|'ambiguous';
 selected:number|null; isolated:string[]; unavailable:string[]; confirmed:string[]; commonMode:boolean;
}

export type AuthorityAxis='pitch'|'roll'|'yaw';

export interface AxisAuthority {
 status:'unknown'|'nominal'|'reduced'|'lost';
 regime:string|null; ratio:number|null; surfaceRatio:number|null; angularRatio:number|null;
 baselineSamples:number; samples:number; confidence:'unverified'|'observed';
 reason:string;
}

export interface ControlAuthority {
 axes:Record<AuthorityAxis,AxisAuthority>; acceptedSamples:number; rejectedSamples:number; gaps:number;
}

export interface FaultControlState {
 mode:'normal'|'sensor-degraded'|'limited-control'|'stop-required';
 reasons:string[]; bankScale:number; climbScale:number; pitchGain:number; rollGain:number; yawGain:number;
 freezeIntegrators:boolean; releaseAP:boolean; transitions:number;
}

export interface FaultControlEvidence {
 terminalClock?:number;
 latest:FaultControlState; samples:number; modeSeconds:Record<string,number>; events:{clock:number;mode:FaultControlState['mode'];reasons:string[]}[];
}

export interface SensorIntegrityEvidence {
 samples:number; airborneSamples:number; armedSamples:number; events:{clock:number;ias:AirDataState['state'];isolated:string[];confirmed:string[];commonMode:boolean;altitude:InstrumentConsensus['state'];altitudeConfirmed:string[];altitudeIsolated:string[];attitude:'consistent'|'ambiguous'|'unavailable'}[];
}

export interface HealthContinuityEvidence {
 samples:number; gaps:number; massMeasured:number; massFallback:number; massRejected:number; massViolations:number;
 channels:Record<string,{confirmed:number;missingWhileConfirmed:number;lostLatch:number;recoveredAfterMissing:number}>;
}

export type AircraftHealthStatus='unknown'|'normal'|'suspect'|'degraded';

export interface AircraftPerformance {
 massDiscontinuity?:boolean;
 flowIntegratedKg?:number;flowObservedSeconds?:number;flowGapSamples?:number;
 massKg:number;massSource:'measured'|'last-valid'|'nominal';
 fuelKg:number|null;fuelFlowKgS:number|null;fuelUsedKg:number|null;instantEnduranceMin:number|null;
}

export interface AircraftHealth {
 gear?:AircraftHealthStatus;flap?:AircraftHealthStatus;
 electrical:AircraftHealthStatus;hydraulic1:AircraftHealthStatus;hydraulic2:AircraftHealthStatus;pressurization:AircraftHealthStatus;
 coverage:number;flags:string[];performance:AircraftPerformance;
}
