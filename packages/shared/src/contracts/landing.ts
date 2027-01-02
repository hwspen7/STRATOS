import type { ExitGuidanceEvidence, FlareControllerEvidence, RouteRunway } from './navigation';

export interface LandingQualification {status:'pass'|'fail'|'unverified';failures:string[];missing:string[];scope:string;}

// Raw simulator observations for independent LD-12 review. Controller
// requests and native sensor readbacks are deliberately separate.
export interface DerotationSupport {add:number;extra:number;ease:number;brakeRelief:number}

export interface LandingRolloutSample {
 derotation?:DerotationSupport;
 localVy?:number|null;mslM?:number|null;mslVelocityMps?:number|null;
 motionControl?:Pick<FlareControllerEvidence,'controllerState'|'verticalSource'|'verifiedVy'|'limitedPitchCommand'|'requestSynchronized'|'runwayRoomSec'>;
 runwayLengthM?:number|null;
 approachPrecision?:{entry?:{height:number;excess:number;travel:number;projectedAlongM:number};courseTrimDeg?:number;verifiedVy?:number|null;correctionMps:number;trimKt:number;projectedM:number|null};
 attempt?:number;
 exitGuidance?:ExitGuidanceEvidence;
 handoverDwellSeconds?:number;
 clock:number|null;sequence:number|null;stage:string;ground:number|null;active:number|null;hold:number|null;checks:number|null;
 wheels:{layout:{nose:number;left:number;right:number};nose:boolean;left:boolean;right:boolean}|null;
 wheelObservation?:{reason:string;source:string|null;raw:{radius:(number|null)[];tireX:(number|null)[];attachX:(number|null)[];deploy:(number|null)[];ground:(number|null)[]}};
 speedKt:number|null;sinkFpm:number|null;pitchDeg:number|null;bankDeg:number|null;pitchRate:number|null;normalG:number|null;
 latitude?:number|null;longitude?:number|null;
 pitchRequest:number|null;pitchReadback:number|null;throttleRequest:number|null;throttleReadback:number|null;
 // Optional for historical reports. Raw measured configuration, never inferred.
 wheelForceN?:(number|null)[];
 flareContext?:{aglFt:number|null;iasKt:number|null;massKg:number|null;cgMac:number|null;flapRatio:number|null;density:number|null;aoaDeg:number|null;targetIasKt:number|null;referenceKt?:number|null};
 forwardThrottleReadback?:number|null;reversePhase?:'waiting'|'deploying'|'deployed'|'stowing'|'stowed'|'blocked';
 brakeRequest:number|null;brakeLeft:number|null;brakeRight:number|null;spoilerRequest:number|null;spoilerReadback:number|null;
 expected:number|null;matched:number|null;mismatch:number|null;
 reverseSource?:{sourceUs:number|null;issuedMs:number|null;attempt:number|null;ackRequest:number|null;ackAttempt:number|null};
 engineThrustN?:[number|null,number|null];
 reverseHandle?:number|null;
 reverseRequest:number|null;reverseDemand:number|null;reverseReady:number|null;reverseState:number|null;reverseStowed:number|null;reverseLeft:number|null;reverseRight:number|null;
 targetSinkFpm:number|null;targetPitch:number|null;decelEstimateMps2:number|null;targetDecelMps2:number|null;predictedStopMarginM:number|null;runwayRemainingM:number|null;
}

export interface LandingTransitionDecision {
 clock:number|null;alongM:number;lateralM:number;runwayLengthM:number;aglM:number;sinkMps:number;speedMps:number;flareSeconds:number;
 projectedContactM:number|null;projectedReserveM:number|null;contactSeconds:number|null;window:'within-window'|'outside-window'|'unverified';
 outcome:'continue'|'go-around'|'recovering'|'recovery-contact'|'recovery-airborne'|'touchdown'|'rejected-contact';reasons:string[];
 attempt?:number;
 performance?:{budgetAssessment?:{status:'unverified'|'feasible'|'constrained'|'infeasible';thresholdReserveM:number|null;referenceFloorKt:number|null;ceilingConflict:boolean};actualReserveM?:number;decel:number;touchdownBudgetM:number;speedBudgetMps:number;short:boolean;degradedSurface:boolean;retryLevel:number;trendContactM:number|null;trendReserveM:number|null;trendSeconds:number|null;sinkAcceleration:number|null;surfaceObserved?:boolean;trendSpeedMps?:number|null;watchdogSeconds?:number|null;limitingReserveM?:number|null;limitingBasis?:'constant'|'trend'|'unverified';trendObserved?:boolean;closure?:{motionRoomSec?:number;rateStation?:number;span:number;terrainDown:number;mslDown:number;sdkDown:number;seconds:number;station:number;spent:number};forecastAssessment?:{mode:'within'|'outside'|'unverified';unsafe:('constant'|'trend')[];uncertain:('constant'|'trend')[];disagreement:boolean;nearGroundConflict:boolean}};
 approachGuard?:{revision:'approach-observation-1';mode:'stable'|'correcting'|'settling'|'go-around';seconds:number;limitSeconds:number;reasons:string[]};
}

export interface LandingTransitionFrame {
 mslM?:number|null;mslVelocityMps?:number|null;localVy?:number|null;
 clock:number|null;sequence:number|null;stage:string;reason:string|null;decision:LandingTransitionDecision|null;ground:number|null;aglFt:number|null;sinkFpm:number|null;speedKt:number|null;pitchDeg:number|null;bankDeg:number|null;normalG:number|null;latitude:number|null;longitude:number|null;pitchRate:number|null;pitchReadback:number|null;throttleReadback:number|null;spoilerReadback:number|null;brakeLeft:number|null;brakeRight:number|null;reverseDemand:number|null;reverseStowed:number|null;wheels:LandingRolloutSample['wheels'];
}

export interface LandingTransitionEvidence {revision:'ld-r12-18-1';samples:LandingTransitionFrame[];overflow:boolean;rejected?:LandingTransitionFrame;}

export interface LandingRolloutTerminal {
 session:number|null;fresh:boolean;state:string|null;paused:boolean;active:number|null;checks:number|null;fault:number|null;ground:number|null;speedKt:number|null;
 latitude?:number|null;longitude?:number|null;
 reverseHandle?:number|null;
 ap:number|null;autothrottle:number|null;reverseReady:number|null;reverseStowed:number|null;reverseLeft:number|null;reverseRight:number|null;
 wheels:LandingRolloutSample['wheels'];
}

export interface LandingRolloutEvidence {
 revision:'ld12-1'|'ld12-2';samples:LandingRolloutSample[];overflow:boolean;terminal?:LandingRolloutTerminal;
}

export interface GroundMotionSample {
 sourceUs?:number|null;issuedMs?:number|null;
 clock:number|null;sequence:number|null;stage:string;ground:number|null;active:number|null;hold:number|null;checks:number|null;
 speedKt:number|null;pitch:number|null;roll:number|null;heading:number|null;pitchRate:number|null;rollRate:number|null;yawRate:number|null;normalG:number|null;lateralM:number|null;
 yawRequest:number|null;pitchRequest:number|null;rollRequest:number|null;throttleRequest:number|null;brakeRequest:number|null;reverseRequest:number|null;
 rudder:number|null;pitchReadback:number|null;rollReadback:number|null;throttleReadback:number|null;brakeLeft:number|null;brakeRight:number|null;reverseDemand:number|null;reverseStowed:number|null;reverseLeft:number|null;reverseRight:number|null;reverseHandle:number|null;
 wheels:LandingRolloutSample['wheels'];tow:number|null;moment:number|null;
}

export interface GroundMotionEvidence {revision:'ld-r46-50-1'|'ground-motion-2';samples:GroundMotionSample[];overflow:boolean;}

export interface RecoveryFlightFrame {
 fms?:{epoch:number|null;staging:number|null;received:number|null;loaded:number|null;leg:number|null;director:number|null;servos:number|null;throttle:number|null};
 runway?:RouteRunway;trackTrue?:number|null;mslM?:number|null;
 contactDetails?:{tireX:(number|null)[];attachX:(number|null)[];deploy:(number|null)[];gear:(number|null)[];pitch:number|null;bank:number|null;heading:number|null;ias:number|null;mass:number|null;vso:number|null;friction:number|null;spoiler:number|null;brakeLeft:number|null;brakeRight:number|null;engineLeft:number|null;engineRight:number|null;controlFault:number|null};
 attempt:number;stage:string;clock:number|null;sequence:number|null;sourceUs:number|null;issuedMs:number|null;epoch:number|null;ackEpoch:number|null;ackReverse:number|null;
 active:number|null;hold:number|null;checks:number|null;fault:number|null;ground:number|null;aglFt:number|null;sinkFpm:number|null;speedKt:number|null;lat:number|null;lon:number|null;clearance:number|null;scenery:number|null;
 reverseDemand:number|null;reverseStowed:number|null;reverseLeft:number|null;reverseRight:number|null;wheelRadius:(number|null)[];wheelGround:(number|null)[];
}

export interface RecoveryFlightEvidence {revision:'recovery-flight-1';samples:RecoveryFlightFrame[];overflow:boolean;}

export interface ContactPredictionCalibration {
 status:'measured'|'unavailable';reason:string;attempt:number|null;actualStationM:number|null;actualClock:number|null;contactBracketSeconds:number|null;constant:{samples:number;meanErrorM:number|null;meanAbsoluteErrorM:number|null;maxAbsoluteErrorM:number|null;meanTimeErrorSeconds:number|null};trend:{samples:number;meanErrorM:number|null;meanAbsoluteErrorM:number|null;maxAbsoluteErrorM:number|null;meanTimeErrorSeconds:number|null};
}
