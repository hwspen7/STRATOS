import { Network, Shield, Smartphone, Wifi } from 'lucide-react';
import type { NativeArmError, ServerStatus } from '@xplane/shared';
import { displayValue, percentDeflection } from '../../telemetry/common/format';
import { controlTracking, signedPercent } from '../../telemetry/control/controlTracking';

interface Props { connected: boolean; status: ServerStatus; }

function formatArmError(error: NativeArmError | null | undefined): string | null {
  if (!error || error === 'none') return null;
  return error.replace(/-/g, ' ').toUpperCase();
}

function LinkRow({
  title,
  online,
  detail,
  icon: Icon,
  stateLabel,
  tone,
}: {
  title: string;
  online: boolean;
  detail: string;
  icon: typeof Wifi;
  stateLabel?: string;
  tone?: 'ok' | 'warn' | 'crit';
}) {
  const effectiveTone = tone ?? (online ? 'ok' : undefined);
  const toneClass = effectiveTone === 'ok' ? ' is-on' : effectiveTone === 'warn' ? ' is-warn' : effectiveTone === 'crit' ? ' is-crit' : '';
  return (
    <div className="xmc-link-row">
      <span className={`xmc-link-ico${toneClass}`}><Icon size={13} /></span>
      <span className="xmc-link-name">{title}</span>
      <span className={`xmc-link-detail${effectiveTone === 'warn' || effectiveTone === 'crit' ? toneClass : ''}`} title={detail}>{detail}</span>
      <strong className={`xmc-link-state${toneClass}`}>{stateLabel ?? (online ? 'ONLINE' : 'OFFLINE')}</strong>
    </div>
  );
}

export function SignalPanel({ connected, status }: Props) {
  const sim = status.simulator;
  const ctl = status.control;
  const live = connected && sim.reachable && sim.telemetryFresh;
  const tracking = controlTracking(sim.telemetry, live, sim.nativeArmed);
  const diag = sim.nativeDiagnostics;
  const linkDiag = sim.nativeLinkDiagnostics;
  const armError = connected ? formatArmError(sim.nativeArmError) : null;

  const mobileDetail = !status.armed
    ? 'Awaiting pair'
    : status.controlPhase === 'active'
      ? 'Active feed'
      : status.controlPhase === 'preview'
        ? 'Preview feed'
        : status.controlPhase === 'pending'
          ? 'Handshake'
          : 'Unverified';

  const overrideOnline = connected && sim.nativeArmed === true;
  const overrideDetail = armError ?? (sim.nativeArmed === null ? 'Awaiting plugin' : 'Plugin control');
  const overrideState = armError ? 'FAULT' : overrideOnline ? 'ARMED' : 'DISARMED';
  const overrideTone: 'ok' | 'warn' | 'crit' | undefined = armError
    ? (sim.nativeArmError === 'autopilot-active' ? 'warn' : 'crit')
    : overrideOnline
      ? 'ok'
      : undefined;

  const linkCritical = Boolean(connected && linkDiag && linkDiag.sendErrors > 0);
  const linkWarn = Boolean(
    connected && linkDiag && (linkDiag.rejected > 0 || linkDiag.outOfOrder > 0 || linkDiag.sequenceGaps > 0),
  );
  const loopStatusLabel = !connected ? 'IDLE' : linkCritical ? 'FAULT' : linkWarn ? 'DEGRADED' : 'NOMINAL';
  const loopStatusTone = !connected ? '' : linkCritical ? 'is-crit' : linkWarn ? 'is-warn' : 'is-ok';

  const syncStateLabel =
    tracking.state === 'matched'
      ? 'VERIFIED'
      : tracking.state === 'mismatch'
        ? 'DIFFERS'
        : tracking.state === 'override-lost'
          ? 'OVERRIDE LOST'
          : 'STANDBY';
  const syncTone =
    tracking.state === 'matched'
      ? 'is-ok'
      : tracking.state === 'mismatch'
        ? 'is-warn'
        : tracking.state === 'override-lost'
          ? 'is-crit'
          : '';

  const loopMetrics: [string, string, ('warn' | 'crit')?][] = [
    ['LOOP RATE', connected && diag?.loopHz != null ? `${displayValue(diag.loopHz)} HZ` : '—'],
    ['FEEDBACK RTT', connected && diag?.feedbackRoundTripMs != null ? `${displayValue(diag.feedbackRoundTripMs)} MS` : '—'],
    ['HEARTBEAT AGE', connected && sim.lastHeartbeatAgeMs != null ? `${displayValue(sim.lastHeartbeatAgeMs)} MS` : '—'],
    ['MAX APPLY', connected && diag?.maximumApplyUs != null ? `${displayValue(diag.maximumApplyUs)} µS` : '—'],
    ['MAX INPUT GAP', connected && diag?.maximumInputGapMs != null ? `${displayValue(diag.maximumInputGapMs)} MS` : '—'],
    ['CONTROL AGE', connected && diag?.controlAgeMs != null ? `${displayValue(diag.controlAgeMs)} MS` : '—'],
    ['FIELDS RX', connected ? `${sim.receivedFields} / ${sim.subscribedFields}` : '—'],
    ['APPLIED FRAMES', connected && diag?.appliedFrames != null ? displayValue(diag.appliedFrames) : '—'],
    ['SKIPPED SEQ', connected && diag?.skippedSequences != null ? displayValue(diag.skippedSequences) : '—'],
    [
      'PKT RX / ACC / REJ',
      connected && linkDiag ? `${linkDiag.received} / ${linkDiag.accepted} / ${linkDiag.rejected}` : '—',
      connected && linkDiag && linkDiag.rejected > 0 ? 'warn' : undefined,
    ],
    [
      'OOO / SEQ GAPS',
      connected && linkDiag ? `${linkDiag.outOfOrder} / ${linkDiag.sequenceGaps}` : '—',
      connected && linkDiag && (linkDiag.outOfOrder > 0 || linkDiag.sequenceGaps > 0) ? 'warn' : undefined,
    ],
    [
      'SEND ERR / MAX GAP',
      connected && linkDiag ? `${linkDiag.sendErrors} · ${displayValue(linkDiag.maxArrivalGapMs)} MS` : '—',
      connected && linkDiag && linkDiag.sendErrors > 0 ? 'crit' : undefined,
    ],
    ['SENSOR RATE', status.armed && ctl.sensorRateHz != null ? `${displayValue(ctl.sensorRateHz)} HZ` : '—'],
    ['INPUT STREAM', status.armed ? `${ctl.inputRateHz} FPS` : '—'],
    ['DEAD-MAN / SIM', `${ctl.timeoutMs} MS · ${sim.simPaused == null ? '—' : sim.simPaused ? 'PAUSED' : 'RUN'}`],
  ];

  const syncRows: [string, string][] = [
    ['NATIVE CMD', live ? `${signedPercent(sim.telemetry.nativeCommandRollRatio)} / ${signedPercent(sim.telemetry.nativeCommandPitchRatio)}` : '— / —'],
    ['SIM JOYSTICK', live ? `${signedPercent(sim.telemetry.simJoystickRollRatio)} / ${signedPercent(sim.telemetry.simJoystickPitchRatio)}` : '— / —'],
    ['COCKPIT YOKE', live ? `${signedPercent(sim.telemetry.cockpitYokeRollRatio)} / ${signedPercent(sim.telemetry.cockpitYokePitchRatio)}` : '— / —'],
    ['MERGED OUT', live ? `${signedPercent(sim.telemetry.effectiveRollRatio)} / ${signedPercent(sim.telemetry.effectivePitchRatio)}` : '— / —'],
    ['INPUT DELTA', tracking.rollError == null ? '— / —' : `${signedPercent(tracking.rollError)} / ${signedPercent(tracking.pitchError)}`],
    ['RUDDER · AUX', `${sim.telemetry.rudderRatio == null ? '—' : percentDeflection(sim.telemetry.rudderRatio)} · ${ctl.lastAction ?? 'NONE'}`],
  ];

  const lastRejectReason = connected ? linkDiag?.lastRejectReason : null;

  return (
    <div className="xmc-link-col">
      <article className="xmc-syn-card xmc-link-card">
        <div className="xmc-syn-head">
          <h3>DATA LINK</h3>
          <small className={live ? 'is-ok' : ''}>{live ? 'LIVE' : 'STANDBY'}</small>
        </div>
        <div className="xmc-link-list">
          <LinkRow title="GATEWAY" online={connected} detail="WebSocket" icon={Network} />
          <LinkRow
            title="X-PLANE"
            online={connected && sim.reachable}
            detail={`${sim.transport === 'native' ? 'Native' : 'UDP'} · ${sim.host}:${sim.port}`}
            icon={Wifi}
          />
          {sim.transport === 'native' && (
            <LinkRow
              title="NATIVE OVERRIDE"
              online={overrideOnline}
              detail={overrideDetail}
              stateLabel={overrideState}
              tone={overrideTone}
              icon={Shield}
            />
          )}
          <LinkRow title="MOBILE CTRL" online={connected && status.armed} detail={mobileDetail} icon={Smartphone} />
          <LinkRow
            title="CTRL OUTPUT"
            online={sim.outputEnabled}
            detail="Write gate"
            stateLabel={sim.outputEnabled ? 'ENABLED' : 'LOCKED'}
            icon={Shield}
          />
        </div>
      </article>

      <article className="xmc-syn-card xmc-loop-card">
        <div className="xmc-syn-head">
          <h3>FLIGHT LOOP · TIMING</h3>
          <small className={loopStatusTone}>{loopStatusLabel}</small>
        </div>
        <div className="xmc-loop-grid">
          {loopMetrics.map(([k, v, tone]) => (
            <div key={k}>
              <small>{k}</small>
              <strong className={tone === 'warn' ? 'is-warn' : tone === 'crit' ? 'is-crit' : undefined}>{v}</strong>
            </div>
          ))}
        </div>
        {lastRejectReason && (
          <div className="xmc-loop-reject" title={lastRejectReason}>
            <span>LAST REJECT</span>
            <strong>{lastRejectReason}</strong>
          </div>
        )}
      </article>

      <article className="xmc-syn-card xmc-sync-card">
        <div className="xmc-syn-head">
          <h3>CONTROL SYNC (R / P)</h3>
          <small className={syncTone}>{syncStateLabel}</small>
        </div>
        <div className="xmc-sync-rows">
          {syncRows.map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="xmc-yoke-gauges">
          <div>
            <div className="xmc-yoke-head">
              <span>PHONE ROLL</span>
              <strong>{ctl.inputRoll === null ? '—' : percentDeflection(ctl.inputRoll)}</strong>
            </div>
            <div className="xmc-yoke-track">
              <i style={{ left: `${50 + 46 * (ctl.inputRoll ?? 0)}%` }} />
            </div>
          </div>
          <div>
            <div className="xmc-yoke-head">
              <span>PHONE PITCH</span>
              <strong>{ctl.inputPitch === null ? '—' : percentDeflection(ctl.inputPitch)}</strong>
            </div>
            <div className="xmc-yoke-track">
              <i style={{ left: `${50 + 46 * (ctl.inputPitch ?? 0)}%` }} />
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
