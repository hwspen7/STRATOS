import type { IncidentReport } from '../incidents';
import type { AirDataState, AircraftHealth, AuthorityAxis, AxisAuthority, ControlAuthority, FaultControlEvidence, HealthContinuityEvidence, SensorIntegrityEvidence } from './health';
import type { FuelMissionEvidence, FuelPlan, GainTrialEvidence, PerformanceTrace, ResponseIdentification } from './identification';
import type { ContactPredictionCalibration, GroundMotionEvidence, LandingQualification, LandingRolloutEvidence, LandingTransitionEvidence, RecoveryFlightEvidence } from './landing';
import type { FlareControllerEvidence, MissionPlanEvidence, RouteRunway, SurfacePoint } from './navigation';
import type { PhysicsFeedbackDiagnostics } from './telemetry';
import type { FlightLeg } from './traffic';

export interface FlightQualityPhase {
  samples:number; seconds:number; maxPitchRate:number; maxRollRate:number; maxYawRate:number;
  maxAngularAcceleration:number; maxNormalG:number|null; maxNormalJerkGPerSec:number|null;
  maxPitchTrackingError:number; maxBankTrackingError:number; maxIasError:number;
  maxGlideErrorM:number|null; maxLateralM:number|null; controlReversals:number; continuityBreaks:number;
}

export interface ControlReadbackChannel {
 requested:number; matched:number; mismatched:number; unavailable:number;
}

export interface ControlReadbackEvidence {
 samples:number; missingSamples:number; invalidSamples:number;
 firstClock:number|null; lastClock:number|null;
 channels:Record<string,ControlReadbackChannel>;
}

export interface HandlingEvidence {
  samples:number; continuousSeconds:number; continuityBreaks:number; invalidSamples:number;
  phases:Record<string,{samples:number;seconds:number;maxRate:number;maxAcceleration:number;maxAttitudeStep:number;maxCommandSlew:number;maxJerk:number;transitions:number;measuredSamples:number;missingReadback:number;maxMeasuredSlew:number;ownershipTransitions:number;violations:string[]}>;
  verdict:LandingQualification;
}

export interface RunwayMeasurement {
  runway:string; runwayLengthM:number; massKg:number|null; density:number|null;
  regionFrictionCode:number|null; headwindKt:number|null; startSpeedMps:number; endSpeedMps:number;
  distanceM:number; elapsedSeconds:number; startClock:number; endClock:number;
}

export interface RunwayEvidence {
 takeoff?:RunwayMeasurement; landing?:RunwayMeasurement; continuityBreaks:number; rejected:number;
}

export interface WeatherQuality {
 samples:number; seconds:number; invalidSamples:number; continuityBreaks:number;
 minHeadwindKt:number|null; maxHeadwindKt:number|null; minCrosswindKt:number|null; maxCrosswindKt:number|null;
 maxWindVectorRateKtS:number; maxIasErrorKt:number; maxSinkFpm:number;
 disturbance?:{triggerClock:number;minAglFt:number;positiveClimbSeconds:number;rejoined:boolean;continuousSeconds:number;gaps:number};
 verdict:LandingQualification;
}

export interface SubsystemEvidence {
 samples:number; unavailableSamples:number; invalidSamples:number; inhibitedSamples:number;
 channels:Record<string,ControlReadbackChannel>;
}

export interface RuntimeFileIdentity {sourceCommit:string;manifestSha256:string;installedPluginSha256:string;protocol:7}

export interface FlightQuality {
 contactPredictionCalibration?:ContactPredictionCalibration;
 recoveryFlightEvidence?:RecoveryFlightEvidence;
 recoveryFlightQualification?:LandingQualification;
 abandonedLandingSummaries?:{attempt:number;phases:Record<string,FlightQualityPhase>;touchdown?:FlightQuality['touchdown'];gearEvidence?:FlightQuality['gearEvidence'];routeTouchdown?:FlightEvidence['touchdown'];derotationSeconds?:number;derotationSource?:FlightQuality['derotationSource']}[];
 landingAttemptAudit?:{attempts:{attempt:number;samples:number;firstClock:number|null;lastClock:number|null;outcome:'abandoned'|'terminal'}[];goArounds:number};
 cockpitIntegration?:{samples:number;axisMask:number|null;linkedYokeSamples:number;maxLinkedYokeRoll:number;maxLinkedYokePitch:number;landingArraySamples:number;landingArrayMatchedSamples:number;brightnessSamples:number;maxLandingBrightness:number;tillerOwnedSamples:number;tillerConflictSamples:number;maxTillerDemandDeg:number;actualTillerSamples?:number;maxActualTillerDeg?:number};
 healthContinuity?:HealthContinuityEvidence;
 fuelMission?:FuelMissionEvidence;
 sensorIntegrity?:SensorIntegrityEvidence;
 ftcRevision?:'observed-ftc-1';
 faultControl?:FaultControlEvidence;
 controlAuthority?:{latest:ControlAuthority;samples:number;events:{clock:number;axis:AuthorityAxis;status:AxisAuthority['status'];ratio:number|null;confidence?:AxisAuthority['confidence'];surfaceRatio?:number|null;angularRatio?:number|null;baselineSamples?:number;samples?:number}[]};
 subsystemManagement?:SubsystemEvidence;
 weatherQuality?:WeatherQuality;
 runwayPerformance?:RunwayEvidence;
 performanceTrace?:PerformanceTrace;
 fuelPlan?:{initial:FuelPlan;latest:FuelPlan;observedBurnKg:number|null};
  handling?:HandlingEvidence;
  airData?:{samples:number;armedSamples:number;isolatedSamples:number;ambiguousSamples:number;latest:AirDataState;events:{clock:number;state:AirDataState['state'];isolated:string[]}[]};
 controlReadback?:ControlReadbackEvidence;
  landingControlRevision?:'flare-response-3'|'flare-response-4'|'flare-response-5'|'flare-response-6'|'flare-response-7'|'flare-response-8'|'flare-response-9'|'flare-response-10'|'flare-response-11'|'flare-response-12'|'flare-response-13'|'flare-response-14'|'flare-response-15'|'flare-response-16'|'flare-response-17'|'flare-response-18'|'flare-response-19'|'flare-response-20'|'flare-response-21'|'flare-response-22'|'flare-response-23'|'flare-response-24'|'flare-response-25'|'flare-response-26'|'flare-response-27'|'flare-response-28'|'flare-response-29';
  groundMotionEvidence?:GroundMotionEvidence;
  groundMotionQualification?:LandingQualification;
  groundMotionMetrics?:Record<string,{samples:number;seconds:number;maxPitchRate:number;maxRollRate:number;maxYawRate:number;maxNormalJerk:number;maxSpeedAcceleration:number;maxFilteredLongitudinalJerk:number;maxYawCommandSlew:number;maxBrakeCommandSlew:number;maxThrottleCommandSlew:number;maxCrossTrackM:number}>;
  reverseThrustEvidence?:{samples:number;observedSeconds:number;peakDifferenceN:number;peakRelativeDifference:number;source:string};
  wheelContactLoads?:Partial<Record<'left'|'right'|'nose',{clock:number;bracketMs:number;forceN:number;normalG:number;pitchRateDegS:number;peakAbsForceN:number;peakNormalG:number;peakAbsPitchRateDegS:number;samples:number;observedSeconds:number}>>;
  landingRolloutEvidence?:LandingRolloutEvidence;
  landingTransitionEvidence?:LandingTransitionEvidence;
  landingRolloutQualification?:LandingQualification;
  motionCoverage?:{frames:number;verifiedFrames:number;activeFrames:number;sdkFrames:number;
    activeFraction:number;longestFallbackSeconds:number;required:boolean;contradictions:number;preContactMps:number|null};
  landingPrecision?:{
    rawLocalFpm?:number|null;
    verticalFpm?:number|null;mainPitchDeg?:number;peakImpactG?:number;levelSeconds?:number|null;
    stationM:number;zoneEndM:number;aimM:number;offsetM:number;inTargetBand:boolean;
    maxNoseDownDegS:number;maxPitchDropHalfSec:number;noseContactRateDegS:number;peakTrackingErrorDeg:number;saturatedSeconds:number;
  };
  rolloutAudit?:{samples:number;reverseRequestedSamples:number;bothDeployedSamples:number;reverseInhibitedSamples:number;minStopMarginM:number|null;peakDecelMps2:number;stationaryVerified:boolean;lastReverseState:number|null;lastReverseStowed:number|null};
  landingTrace?:{clock:number;stage:string;aglFt:number|null;sinkFpm:number|null;iasKt:number|null;pitchDeg:number|null;pitchRate:number|null;angleOfAttack:number|null;targetPitch:number|null;targetSinkFpm:number|null;pitchCommand:number|null;pitchReadback:number|null;throttleCommand:number|null;throttleReadback:number|null;normalG:number|null;ground:boolean;flareController?:FlareControllerEvidence}[];
 aircraftHealth?:{latest:AircraftHealth;samples:number;observedSamples:number;events:{clock:number;flags:string[]}[]};
  controllerEvidenceVersion?:string;
  disturbanceRecovery?:{triggerClock:number;triggerAglFt:number|null;minAglFt:number|null;minIasKt:number|null;maxClimbFpm:number|null;positiveClimbSeconds:number;continuousSeconds:number;continuityBreaks:number;rejoined:boolean};
  observedEnvironment?:{finalSamples:number;minCrosswindKt:number;maxCrosswindKt:number;minHeadwindKt:number;maxHeadwindKt:number;minWeightKg:number|null;maxWeightKg:number|null};
  bounceRecovery?:boolean;
  landingQualification?:LandingQualification;
  responseIdentification?:ResponseIdentification;
  phases:Record<string,FlightQualityPhase>;
  touchdown?:{pitchDeg:number;bankDeg:number;headingErrorDeg:number;sinkFpm:number;normalG:number|null};
  derotationSeconds?:number;
  derotationSource?:'pitch proxy'|'wheel contact';
  gearEvidence?: { layout:{nose:number;left:number;right:number}; mainContactSeconds?:number; bothMainContactSeconds?:number; noseContactSeconds?:number; bracketMs?:number; noseRecontacts?:number; bounces:number; continuityBreaks:number; noseFirst:boolean };
  trim?:{samples:number;minRatio:number;maxRatio:number;verifiedWrites:number;fault:boolean};
  warnings:string[];
}

export interface MissionExecutionEvidence {
 plan:MissionPlanEvidence; samples:number; airborneSamples:number; coveredM:number; maxDistanceM:number; continuityBreaks:number; missingProbeSamples:number; offCorridorSamples:number; lowTerrainSamples:number; replanDetected:boolean; stages:string[];
 publishedFixPassages?:{key:string;clock:number;distanceM:number;lat:number;lon:number;altFt:number;iasKt:number}[];
 verdict:LandingQualification;
}

export interface FlightEvidence {
 recoveryInterruption?:{leg:number;attempt:number;fuelKg:number|null;flowKgS:number|null;limitSeconds:number;epoch:number|null;fmsEpoch:number|null;fmsStaging:number|null;fmsReceived:number|null;cause:string};
 terminalInterruption?:{category:'recovery-unavailable'|'rejected-contact'|'feedback-loss'|'control-fault'|'other';stage:string;attempt:number;reason:string};
 runtimeIdentity?:{start:RuntimeFileIdentity|null;end?:RuntimeFileIdentity|null};
 missionExecution?:MissionExecutionEvidence;
 sourceCommit?:string;
 gainTrial?:GainTrialEvidence;
  plannedMission?:boolean;
  missionProfile?:'geometry-based'|'published-procedures'|'historical-reference';
  incident?:IncidentReport;
  flightQuality?:FlightQuality;
  feedbackDiagnostics?: PhysicsFeedbackDiagnostics;
  playerModel?: string;
  session:number;
  callsign:string;
  departure:string;
  arrival:string;
  started:number;
  ended:number;
  message:string;
  completed:boolean;
  samples:number;
  maxAckMs:number;
  ground:boolean;
  parking:boolean;
  originalArrival?:string;
  recoveryFms?:{attempt:number;count:number;started:number;confirmed?:number;leg?:number}[];
  normalRecovery?:{revision:'normal-recovery-1';attempts:number;decisions:{attempt:number;at:number;action:'Retry'|'Runway change'|'Divert';reason:string;from:string;selected:string;candidates:import('../incidents').RecoveryDecision['candidates']}[];fmsOriginalOnly:boolean};
  surfaceMode?: 'runway-to-runway' | 'runway-to-gate' | 'gate-to-runway' | 'gate-to-gate' | 'runway-to-exit' | 'runway-to-pilot';
  manualHandover?:{runway:RouteRunway;position?:SurfacePoint;speedKt?:number;handoverRequested?:boolean;handoverAttempts?:number;handoverLastIssuedMs?:number;handoverDispatchErrors?:number;terminalPosition?:SurfacePoint};
  runwayExit?:{guidanceRevision?:'exit-profile-1';runways:RouteRunway[];position?:SurfacePoint;path?:SurfacePoint[];exit?:string;handoverRequested?:boolean;handoverAttempts?:number;handoverLastIssuedMs?:number;handoverDispatchErrors?:number;terminalPosition?:SurfacePoint};
  pilotHandoverConfirmed?:boolean;
  arrivalGate?: string;
  taxiSamples?: number;
  maxTaxiSpeedKt?: number;
  sceneryCoverage?: FlightLeg['sceneryCoverage'];
  weatherSource?: 'historical' | 'simulator';
  historicalClock?: { day: number; seconds: number };
  environmentVerified?: boolean;
  sceneryDrySamples?: number;
  sceneryWetSamples?: number;
  sceneryMissingSamples?: number;
  fmsExpected:number;
  verified:boolean;
  nativeRequested:boolean;
  nativeSeconds:number;
  nativeRelease?:string;
  approachCount:number;
  touchdown?:{along:number; lateral:number; intervalMs:number; sinkFpm:number};
  terrainSamples:number;
  minProjectedM?:number;
  stages:{name:string; time:number}[];
  gaps:string[];
  /** Composite controller termination/release acknowledgement; does not imply stationary aircraft. */
  stopConfirmed:boolean;
  terminalMotion?:{state:'stationary-on-ground'|'moving-on-ground'|'airborne'|'unverified';groundSpeedKt:number|null;paused:boolean|null};
  /** Independent observations; the composite stop gate remains mandatory. */
  pauseReleaseConfirmed?:boolean;
  reverseStowConfirmed?:boolean;
}
