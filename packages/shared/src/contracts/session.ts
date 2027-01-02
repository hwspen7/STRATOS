import type { ControlMonitor, ControlPhase } from './control';
import type { FlightEvidence } from './qualification';
import type { RecordingStatus } from './recording';
import type { SimulatorStatus } from './telemetry';
import type { LiveAircraft, LivePoint, ReplayStatus } from './traffic';

export interface PathReference {
  mode: 'live' | 'historical' | 'physics';
  session: number;
  issued: number;
  callsign: string;
  hex: string;
  target: LivePoint;
}

export interface ServerStatus {
  liveFlight?: LiveFlightStatus;
  controlPhase: ControlPhase;
  armed: boolean;
  ownedByYou: boolean;
  simulator: SimulatorStatus;
  control: ControlMonitor;
  recording?: RecordingStatus;
}

export interface SocketMessage<T = unknown> {
  event: string;
  data: T;
}

export interface ArmRequest { pairingCode: string }

export interface ServerNotice { message: string; severity: 'info' | 'error' }

export interface LivePlugin {
  replay?: boolean;
  weather?: boolean;
  stockB738: boolean;
  session: number;
  state: 'ready' | 'busy' | 'unsupported' | 'placing' | 'tracking' | 'stopped' | 'failed';
}

export interface LiveFlightStatus {
  /** Reuse only a report delivered to this paired socket for this session. */
  evidenceSession?:number;
  evidence?:FlightEvidence;
  replay?: ReplayStatus;
  phase: 'idle' | 'buffering' | 'positioning' | 'tracking' | 'predicting' | 'stopped';
  owner: boolean;
  paired: boolean;
  source: LiveAircraft | null;
  target: LivePoint | null;
  message: string;
  delayMs: number;
  ageMs: number | null;
}

export interface LiveDirectory {
  aircraft: LiveAircraft[];
  error?: string;
}
