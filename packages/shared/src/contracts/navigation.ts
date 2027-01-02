import type { IncidentReport } from '../incidents';
import type { PilotInputs } from './control';
import type { AirDataState, AircraftHealth, ControlAuthority, FaultControlState } from './health';
import type { FuelPhaseDistances, FuelPlan, GainTrialEvidence } from './identification';
import type { DerotationSupport, LandingTransitionDecision } from './landing';
import type { LivePoint } from './traffic';

// Ground-start metadata is only used for flight initialization. Route commands
// carry pilot inputs and never contain a desired aircraft pose or velocity.
export interface RouteRunway {
  name: string;
  lat: number;
  lon: number;
  course: number;
  length: number;
  elevation: number;
  width: number;
}

export interface DepartureGate {
 kind:'CA'|'VA'; magneticDeg:number; altitudeFt:number; nominalDistanceM:number;
}

export interface ProcedureFix {
 climbGate?:DepartureGate;
 interceptFt?:number;
 id:string; key:string; lat:number; lon:number; minFt?:number; maxFt?:number; maxKt?:number;
}

export interface PublishedProcedures {
 sid:string; sidTransition:string; star:string; starTransition:string; approach:string; approachTransition:string;
 finalCaptureM?:number; departure:ProcedureFix[]; arrival:ProcedureFix[]; approachFixes:ProcedureFix[];
 source:'local-cifp'; airportDigests:string[];
}

export interface MissionNavigation {
 excludedData?:{rejected:number;examples:string[];unresolved:number};
 cycle:string; source:'default'|'custom'; cruiseAltitudeFt:number;
 fixes:{id:string;lat:number;lon:number;key?:string}[]; airways:string[]; minAltitudeFt:number; maxAltitudeFt:number; moraMaxFt:number;
 terminalClearance:'unverified'|'terrain-screened-synthetic'|'terrain-screened-procedures';
 procedures?:PublishedProcedures;
 importedRoute?:string;
 waypointStations?:{fix:ProcedureFix;distanceM:number}[];
}

export interface TerrainRoutePlan {
 version:'hgt-corridor-1'; source:'local-hgt'; tiles:{name:string;sha256:string;resolution:number}[];
 segments:{fromM:number;toM:number;lat:number;lon:number;endLat:number;endLon:number;halfWidthM:number;terrainMaxM:number;plannedMinM:number;requiredClearanceM:number}[];
 minMarginM:number; terminalScope:'synthetic-runway-aligned'|'published-procedure-corridor'; obstacleClearance:'unverified';
}

export interface MissionPlanEvidence {
 version:'independent-mission-1'; digest:string; routeDistanceM:number; fixCount:number; source:'local-scenery'; navigation:'geometry'|'airway'; alternateRouteDistanceM:number|null;
 terrain?:TerrainRoutePlan; alternateTerrain?:TerrainRoutePlan;
 alternateDigest?:string; alternateRunway?:string; alternatePhaseDistances?:FuelPhaseDistances;
 airwayPlan?:MissionNavigation; alternateAirwayPlan?:MissionNavigation;
}

export interface RoutePlan {
 terrain?:TerrainRoutePlan;
 missionEvidence?:MissionPlanEvidence;
  navigation?:MissionNavigation;
  resolvedMode?:'procedure'|'airway'|'geometry';
  fallbackReason?:string;
  departure: RouteRunway;
  arrival: RouteRunway;
  first: number;
  last: number;
  distanceM: number;
}

export interface SurfacePoint { lat:number; lon:number }

export interface SurfaceLeg { gate:string; heading:number; nodes:SurfacePoint[]; via:string[] }

export interface RunwayExitPlan { runways:RouteRunway[]; exits:SurfaceLeg[] }

export interface SurfacePlan { outbound:SurfaceLeg; inbound:SurfaceLeg; alternatives?:SurfaceLeg[] }

export interface RouteFix extends SurfacePoint { altitude:number; distance:number; ident?:string }

export interface ExitGuidanceEvidence {revision:'exit-profile-1';phase:'decelerating'|'approach'|'turn-in'|'surface'|'hold'|'vacated'|'protection';name:string;entry:SurfacePoint;gapM:number;stationM:number;remainingM:number;targetMps:number;turnMps:number;brakingMarginM:number|null;measuredDecelMps2:number|null;candidates:number}

export interface FlareControllerEvidence {
 revision:'terminal-response-2'|'terminal-response-3'|'terminal-response-4'|'terminal-response-5'|'terminal-response-6'|'terminal-response-7'|'terminal-response-8'|'terminal-response-9'|'terminal-response-10'|'terminal-response-11'|'terminal-response-12'|'terminal-response-13';
 controllerState?:'active'|'constrained'|'acquiring'|'unverified'|'reserve'|'envelope';
 verticalSource?:'sdk'|'altitude';verticalReason?:string;verticalCorrectionMps?:number;
 mslVelocityMps?:number|null;fallbackSeconds?:number;
 localVy?:number|null;verifiedVy?:number|null;courseTrimDeg?:number;
 motion?:{profile?:boolean;entryExcessM?:number;profileWeight?:number;scheduledDownMps?:number;accelerationResidual?:number;active?:boolean;equilibrium?:number;projectedM?:number;rateGoal?:number;accelerationGoal?:number;stationBias?:number;arrestLead?:number};
 runwayRoomSec?:number|null;landingDemand?:number;unloadAssist?:number;precisionAllowance?:number;stationAdjustmentMps?:number;requiredAccelMps2?:number|null;observedAccelMps2?:number|null;
 requestSynchronized:boolean;targetRateMps2:number|null;projectedErrorMps:number|null;verticalAccelMps2:number;sinkBias:number;terminalSupport:number;reserve:number;desiredPitchCommand:number|null;limitedPitchCommand:number;desiredPower:number|null;limitedPower:number;entryThrustN:number|null;measuredThrustN:number|null;
}

export interface RouteProgress {
 approachPrecision?:{entry?:{height:number;excess:number;travel:number;projectedAlongM:number};courseTrimDeg?:number;verifiedVy?:number|null;correctionMps:number;trimKt:number;projectedM:number|null};
  exitGuidance?:ExitGuidanceEvidence;
 controlAuthority?:ControlAuthority;
 faultControl?:FaultControlState;
 gainTrial?:GainTrialEvidence;
 fuelPlan?:FuelPlan;
 airData?:AirDataState;
 aircraftHealth?:AircraftHealth;
  missionProfile?:'geometry-based'|'published-procedures'|'historical-reference';
  propulsion?:string;
  incident?: IncidentReport;
  speedCeilingKt?:number;
  energyPriority?:'normal'|'low'|'high';
  landingReserveM?:number;
  landingSpeedBudgetKt?:number;
  landingSpeedBudgetFeasible?:boolean;
  releaseReason?:string;
  approachChecks?:string[];
  clearanceM?:number;
  nextTaxi?:string;
  brakingMargin?:number;
  targetGroundKt?:number;
  handoverDwellSeconds?:number;
  exitChange?:string;
  circuitLeg?:number;
  guidance?:string;
  attempts?:number;
  recovery?:string;
  recoveryAdaptation?:{categories:('runway'|'high-speed'|'low-speed'|'unknown-speed'|'vertical'|'configuration'|'alignment'|'disturbance'|'bounce'|'manual'|'other')[];action:'retain'|'constrain';iasKt:number|null;referenceKt:number|null};
  landingDecision?:LandingTransitionDecision;
  flareReferenceKt?:number;
  flareController?:FlareControllerEvidence;
  maxThrust?:number;
  response?:number;
  gate?:string;
  fmsCount?:number;
  fmsOriginalOnly?:boolean;
  apRequested?:boolean;
  surfaceRemaining?:number;
  stage: string;
  distanceM: number;
  remainingM: number;
  lateralM: number;
  verticalM: number;
  targetKt: number;
  targetCourseTrue?: number;
  targetAltitudeFt?: number;
  targetVerticalFpm?: number;
  targetBank: number;
  targetPitch: number;
  actual: LivePoint;
  inputs: PilotInputs;
  elapsed: number;
  fuelUsed?: number;
  rolloutControl?: {derotation?:DerotationSupport;brakeRelief?:number;decelMps2:number;targetDecelMps2:number;stopMarginM:number|null;reverse:number;brake:number;spoiler:number;stopped:boolean;reversePhase?:'waiting'|'deploying'|'deployed'|'stowing'|'stowed'|'blocked';forwardReadback?:number|null;urgent?:boolean;noseStable?:boolean};
}
