import type { LandingQualification } from './landing';

export interface ResponseFit {
  status:'insufficient'|'low-excitation'|'ill-conditioned'|'rejected'|'observed-fit';
  trainSamples:number;validationSamples:number;trainSeconds:number;validationSeconds:number;
  validationRmse?:number;validationR2?:number;minPivot?:number;
  coefficients?:{bias:number;input:number;rate:number;angle:number};
}

export interface CoupledFit {
 status:'insufficient'|'ill-conditioned'|'rejected'|'observed-fit';
 trainSamples:number;validationSamples:number;trainSeconds:number;validationSeconds:number;
 minPivot?:number;validation?:{axis:string;rmse:number;r2:number|null}[];coefficients?:number[][];
 reference?:number[]; predictorMin?:number[]; predictorMax?:number[];
 nonlinear?:CoupledFit & {predictors:string[]};preferred?:'linear'|'nonlinear'|'unverified';
}

export interface CoupledResponse {
 method:string;predictors:string[];outputs:string[];acceptedPairs:number;rejectedSamples:number;continuityBreaks:number;regimes:Record<string,CoupledFit>;
}

export interface GainScreen {
 status:'unverified'|'no-robust-candidate'|'retain-baseline'|'candidate';
 baseline:{p:number;d:number};candidate?:{p:number;d:number};cases:number;scope:string;
 baselineScore?:{cost:number;peakRate:number;tailError:number;passed:boolean};candidateScore?:{cost:number;peakRate:number;tailError:number;passed:boolean};
}

export interface ResponseIdentification {
 gainScreening?:Record<string,{pitch:GainScreen;roll:GainScreen}>;
 coupled?:CoupledResponse;
  method:string;acceptedPairs:number;rejectedSamples:number;continuityBreaks:number;
  regimes:Record<string,{pitch:ResponseFit;roll:ResponseFit;yaw:ResponseFit}>;
}

export interface PerformanceObservation {
 clock:number; stage:string; massKg:number; cgMac:number|null; iasKt:number; altitudeFt:number; density:number|null;
 flap:number; throttle:number|null; thrustN:number|null; trim:number|null; fuelFlowKgS:number|null;
 groundSpeedMps:number; ground:boolean; distanceM:number;
 pitchRateDegS?:number|null; rollRateDegS?:number|null; verticalSpeedFpm?:number|null; bothEnginesRunning?:boolean;
}

export interface PerformanceTrace {
 version:1; samples:PerformanceObservation[]; rejected:number; gaps:number; truncated:boolean;
}

export type FuelPhase='taxi'|'climb'|'cruise'|'descent'|'approach';

export type FuelPhaseDistances=Record<Exclude<FuelPhase,'taxi'>,number>;

export interface FuelMissionEvidence {
 initial:FuelPlan; final:FuelPlan; initialTankKg:number|null; finalTankKg:number|null;
 flowBurnKg:number; tankBurnKg:number|null; phaseBurnKg:Record<FuelPhase,number>;
 phaseSeconds:Record<FuelPhase,number>; samples:number; gaps:number; invalid:number; refuel:boolean;
 verdict:LandingQualification;
}

export interface FuelPlan {
 scope:string; status:'unverified'|'adequate'|'below-plan';
 taxiKg:number; tripKg:number; contingencyKg:number; alternateKg:number|null; reserveKg:number; requiredKg:number|null;
 phaseKg?:Record<FuelPhase,number>; alternatePhaseKg?:Record<Exclude<FuelPhase,'taxi'>,number>; modelCoverage?:FuelPhase[];
 inputCoverage?:{mass:boolean;wind:boolean};
 availableKg:number|null; estimatedArrivalKg:number|null; model:'experimental-default'|'observed-phase';
}

export interface GainTrialRatio {pitchP:number;pitchD:number;rollP:number;rollD:number}

export interface GainTrialProfile {
 kind:'xplane12-gain-trial-v1'; sourceCommit:string; regime:string; ratio:GainTrialRatio;
 trainingSessions:number[]; validationSessions:number[];
}

export interface GainTrialEvidence {
 profile:GainTrialProfile; activeSeconds:number; eligibleSeconds:number; transitions:number;
 status:'not-exercised'|'exercised'|'aborted'; abortReason?:string;
 maxPitchError:number; maxBankError:number; maxIasError:number; maxBodyRate:number;
}
