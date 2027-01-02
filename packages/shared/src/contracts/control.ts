import type { RouteFix, RouteRunway } from './navigation';

export type ControlMode = 'yoke' | 'sidestick';

export interface ControlFrame {
  sequence: number;
  roll: number;
  pitch: number;
  sensorRateHz?: number;
  tiltRollDegrees?: number;
  tiltPitchDegrees?: number;
}

export type AuxiliaryAction = 'trim-up' | 'trim-down' | 'flaps-up' | 'flaps-down' | 'gear-toggle' | 'spoilers-toggle'
  | 'view-left' | 'view-right' | 'view-up' | 'view-down'
  | 'view-center' | 'view-zoom-in' | 'view-zoom-out';

export interface ControlMonitor {
  framesAccepted: number;
  lastFrameAgeMs: number | null;
  timeoutMs: number;
  inputRoll: number | null;
  inputPitch: number | null;
  tiltRollDegrees: number | null;
  tiltPitchDegrees: number | null;
  sensorRateHz: number | null;
  inputRateHz: number;
  lastAction: string | null;
  lastActionAt: number | null;
  throttleCommand: number | null;
  rudderCommand?: number | null;
  brakeCommand?: number | null;
  reverseCommand?: number | null;
}

export type ControlPhase = 'idle' | 'preview' | 'pending' | 'active' | 'unverified';

export interface PilotInputs {
  roll: number;
  pitch: number;
  yaw: number;
  throttle: number;
  brakes: number;
  gear: number;
  flap: number;
  spoiler: number;
  lights: number;
  /** Simulator-only reverse request; zero/absent means no reverse. */
  reverse?: number;
  /** Simulator-only attempt index; 1 follows a verified recovery departure. */
  reverseAttempt?: number;
}

export interface RouteOperations {
 replan?:number;
 count:number; index:number; fix?:RouteFix; engage:boolean; knots:number; selected:number;
 tow:number; moment:number; park:boolean; ground:boolean;
 mcp?: boolean; headingTrue?: number; verticalFpm?: number;
}

export interface RouteCommand {
  incident?:{allowed:number;mask:number;slots?:number[]};
  ops?:RouteOperations;
  historicalClock?: { day: number; seconds: number };
  start: RouteRunway;
  initialize: boolean;
  inputs: PilotInputs;
}
