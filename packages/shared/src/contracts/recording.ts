export type RecordingMode = 'simulator' | 'live' | 'historical' | 'physics' | 'external';

export interface RecordingStatus {
  active: boolean;
  samples: number;
  elapsedSeconds: number;
  maxBankDegrees: number | null;
  maxAbsoluteVerticalSpeedFpm: number | null;
  maxIasKnots: number | null;
  approachSamples: number;
  approachStabilityPercent: number | null;
  meanFeedbackRoundTripMs: number | null;
}
