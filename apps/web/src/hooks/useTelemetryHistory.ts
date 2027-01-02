import { useEffect, useState } from 'react';
import type { ServerStatus } from '@xplane/shared';
import { pathDriven } from '../telemetry/analytics/flightAnalytics';

const finite = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n);
const scaled = (n: number | null | undefined, factor: number): number | null => (finite(n) ? n * factor : null);

// Bounded in-memory history. Samples are readbacks, never synthetic data.
export interface HistoryPoint {
  at: number;
  ias: number | null;
  gs: number | null;
  tas: number | null;
  altitude: number | null;
  agl: number | null;
  selectedAltitude: number | null;
  roll: number | null;
  pitch: number | null;
  verticalSpeed: number | null;
  inputRoll: number | null;
  inputPitch: number | null;
  actualRoll: number | null;
  actualPitch: number | null;
  rollRate: number | null;
  pitchRate: number | null;
  yawRate: number | null;
  alpha: number | null;
  beta: number | null;
  gload: number | null;
  n1L: number | null;
  n1R: number | null;
  n2L: number | null;
  n2R: number | null;
  egtL: number | null;
  egtR: number | null;
  fuelFlowL: number | null;
  fuelFlowR: number | null;
  oilL: number | null;
  oilR: number | null;
  throttle: number | null;
  flapSelected: number | null;
  flapActual: number | null;
  spoiler: number | null;
  gear0: number | null;
  gear1: number | null;
  gear2: number | null;
  latitude: number | null;
  longitude: number | null;
  risk: number | null;
  riskHandling: number | null;
  riskProp: number | null;
  riskSys: number | null;
  riskApp: number | null;
  // Navigation & ILS tracking
  mach: number | null;
  fpa: number | null;
  heading: number | null;
  track: number | null;
  selectedHeading: number | null;
  locDev: number | null;
  gsDev: number | null;
  // Aerodynamic forces (kN), moments (kN*m), weight & balance
  liftKn: number | null;
  dragKn: number | null;
  sideKn: number | null;
  rollMom: number | null;
  pitchMom: number | null;
  yawMom: number | null;
  cgMac: number | null;
  fuelKg: number | null;
  // Control surface deflections, trim & ground deceleration
  elevL: number | null;
  elevR: number | null;
  ailL: number | null;
  ailR: number | null;
  rudderDeg: number | null;
  elevTrim: number | null;
  brakeL: number | null;
  brakeR: number | null;
  reverse: number | null;
  // Atmosphere & aircraft systems trends
  windKt: number | null;
  windShear: number | null;
  windVert: number | null;
  oat: number | null;
  turbulence: number | null;
  wingIce: number | null;
  busV: number | null;
  battV: number | null;
  hyd1: number | null;
  hyd2: number | null;
  cabinAlt: number | null;
}

const MAX_POINTS = 9000;
const MAX_AGE_MS = 900_000;

export function useTelemetryHistory(status: ServerStatus, connected: boolean): HistoryPoint[] {
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const t = status.simulator.telemetry;
  const sampleAt = t.receivedAt;
  const rollInput = status.control.inputRoll;
  const pitchInput = status.control.inputPitch;
  const icao = t.aircraftIcao;
  const driven = pathDriven(status);
  const paused = status.simulator.simPaused === true;
  const reachable = status.simulator.reachable;
  const fresh = status.simulator.telemetryFresh;
  // Clear when switching aircraft or transitioning to/from external positioning.
  useEffect(() => { setHistory([]); }, [icao, driven]);
  useEffect(() => {
    if (!connected || !reachable || !fresh || paused || sampleAt === null) return;
    const point: HistoryPoint = {
      at: sampleAt,
      ias: t.indicatedAirspeedKnots, gs: t.groundSpeedKnots, tas: t.trueAirspeedKnots,
      altitude: t.altitudeFeet, agl: t.aglFeet, selectedAltitude: t.selectedAltitudeFeet,
      roll: t.rollDegrees, pitch: t.pitchDegrees, verticalSpeed: t.verticalSpeedFpm,
      inputRoll: rollInput, inputPitch: pitchInput,
      actualRoll: t.effectiveRollRatio, actualPitch: t.effectivePitchRatio,
      rollRate: t.rollRateDegreesPerSecond, pitchRate: t.pitchRateDegreesPerSecond, yawRate: t.yawRateDegreesPerSecond,
      alpha: t.angleOfAttackDegrees, beta: t.sideslipDegrees, gload: t.normalLoadG,
      n1L: t.n1LeftPercent, n1R: t.n1RightPercent, n2L: t.n2LeftPercent, n2R: t.n2RightPercent,
      egtL: t.egtLeftC, egtR: t.egtRightC, fuelFlowL: t.fuelFlowLeftKgS, fuelFlowR: t.fuelFlowRightKgS,
      oilL: t.oilPressureLeftPsi, oilR: t.oilPressureRightPsi,
      throttle: t.throttleRatio, flapSelected: t.flapHandleRatio, flapActual: t.flapDeployRatio,
      spoiler: t.speedbrakeRatio, gear0: t.gearDeploy0Ratio, gear1: t.gearDeploy1Ratio, gear2: t.gearDeploy2Ratio,
      latitude: t.latitudeDegrees, longitude: t.longitudeDegrees,
      risk: t.nativeRiskScore,
      riskHandling: t.nativeHandlingRisk ?? null,
      riskProp: t.nativePropulsionRisk ?? null,
      riskSys: t.nativeSystemsRisk ?? null,
      riskApp: t.nativeApproachRisk ?? null,
      mach: t.machNumber,
      fpa: t.flightPathDegrees,
      heading: t.headingDegrees,
      track: t.groundTrackTrue ?? null,
      selectedHeading: t.selectedHeadingDegrees,
      locDev: t.navDeviationDots,
      gsDev: t.glideslopeDeviationDots,
      liftKn: scaled(t.liftN, 0.001),
      dragKn: scaled(t.dragN, 0.001),
      sideKn: scaled(t.sideN, 0.001),
      rollMom: scaled(t.rollMomentNm, 0.001),
      pitchMom: scaled(t.pitchMomentNm, 0.001),
      yawMom: scaled(t.yawMomentNm, 0.001),
      cgMac: t.cgPercentMac ?? null,
      fuelKg: t.fuelWeightKg,
      elevL: t.elevatorLeftDeg ?? null,
      elevR: t.elevatorRightDeg ?? null,
      ailL: t.aileronLeftDeg ?? null,
      ailR: t.aileronRightDeg ?? null,
      rudderDeg: t.rudderDeflectionDeg ?? null,
      elevTrim: t.elevatorTrimRatio,
      brakeL: t.leftBrakeRatio,
      brakeR: t.rightBrakeRatio,
      reverse: t.reverseHandleRatio,
      windKt: t.windSpeedKnots ?? null,
      windShear: t.layerShearKt ?? null,
      windVert: t.windVerticalMs ?? null,
      oat: t.outsideAirTempC,
      turbulence: t.layerTurbulence ?? null,
      wingIce: t.wingIceRatio,
      busV: t.electricalBusVolts,
      battV: t.batteryVolts,
      hyd1: t.hydraulicPressure1Raw,
      hyd2: t.hydraulicPressure2Raw,
      cabinAlt: t.cabinAltitudeFeet,
    };
    setHistory(previous => {
      const last = previous[previous.length-1];
      if (last && point.at === last.at) return previous;
      // A source clock reset or long link interruption begins a new trace.
      const base = last && (point.at < last.at || point.at-last.at > 25_000) ? [] : previous;
      return [...base, point].filter(p => point.at-p.at <= MAX_AGE_MS).slice(-MAX_POINTS);
    });
  }, [connected, reachable, fresh, sampleAt, paused, driven, icao, rollInput, pitchInput]);
  return history;
}
