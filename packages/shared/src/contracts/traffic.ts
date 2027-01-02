import type { FuelPhaseDistances } from './identification';
import type { RouteFix, RoutePlan, RouteProgress, RouteRunway, RunwayExitPlan, SurfaceLeg, SurfacePlan } from './navigation';

// Live Flight always uses SI units and UTC milliseconds at the bridge boundary.
export interface HistoricalWeather {
  at: number;
  qnh: number;
  seaC: number;
  cloud: number;
  rain: number;
  // Meteorological wind from true north, at surface and pressure levels.
  winds: {speed:number; direction:number}[];
}

export interface FlightLeg {
  plannedMission?:boolean;
  missionAlternate?:{runway:string;distanceM:number;phaseDistances?:FuelPhaseDistances};
  recoveryRunways?:RouteRunway[];
  recorder?:{samples:number;maxGapSec:number;columns:string[]};
  scenarioId?:string;
  surface?:SurfacePlan;
  runwayExit?:RunwayExitPlan;
  runwayExitError?:string;
  surfaceOptions?: { outbound?: SurfaceLeg; inbound?: SurfaceLeg; alternatives?: SurfaceLeg[]; departureError?: string; arrivalError?: string };
  sceneryCoverage?: { checked: number; missing: string[]; scope: string };
  surfaceError?:string;
  fms?:RouteFix[];
  plan?:RoutePlan;
  planError?:string;
  route?:FlightRoute;
  landing?:LandingReview;
  id: string;
  callsign: string;
  registration: string;
  hex: string;
  start: number;
  end: number;
  count: number;
  ground: boolean;
  barometric: boolean;
  preview: LivePoint[];
}

export interface FlightHistory { planRequestId?:string; legs: FlightLeg[]; error?: string }

export interface ReplayStatus {
  plannedMission?:boolean;
  physics?:boolean;
  progress?:RouteProgress;
  id: string;
  start: number;
  end: number;
  rate: number;
  paused: boolean;
  weather: boolean;
}

export interface LivePoint {
  recorded?:Record<string,number>;
  systems?:AircraftSystems;
  ground?: boolean;
  terrain?: number;
  heading?: number;
  pitch?: number;
  roll?: number;
  rate?: number;
  weather?: HistoricalWeather;
  at: number;
  lat: number;
  lon: number;
  mslM: number;
  speedMps: number;
  climbMps: number;
  track: number;
}

export interface LiveAircraft extends LivePoint {
  hex: string;
  callsign: string;
  registration: string;
}

export interface AircraftSystems {
  stage:string; guidance:string; n1:number; n2:number; thrustKN:number; throttle:number;
  gear:number; flap:number; brake:number; spoiler:number; lights:number;
  flowKgS:number; burnedKg:number; fuelKg:number; massKg:number; iasKt:number;
}

export interface FlightRoute {
  origin:string; destination:string; departure:boolean; arrival:boolean;
  departureGap?:number; arrivalGap?:number; maxGap:number; aircraft:string; airline:string; number:string;
}

export interface LandingReview {
  at:number; bracket:number; lat:number; lon:number; runway?:string; bearing?:number;
  station?:number; lateral?:number; spread?:number; sink?:number; flareSeconds?:number;
  flareHeight?:number; rollSeconds?:number; deceleration?:number; crosswind?:number; energyLoss?:number;
  gates:{height:number;at:number;vertical:number;lateral:number;angle:number;sink:number;speed:number;trackError:number;flags:string[]}[];
}

export interface CatalogItem extends FlightRoute {
  key:string; callsign:string; registration:string; start:number; end:number;
}

export interface IndexProgress {
  day:string; state:'running'|'stopped'|'finished'|'failed'; bytes:number; total:number;
  traces:number; segments:number; skipped:number; error?:string;
}

export interface FlightCatalog {
  online?:boolean; rows:CatalogItem[]; offset:number; count:number; days:string[];
  job?:IndexProgress; error?:string;
}
