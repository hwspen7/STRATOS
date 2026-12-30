import type { ServerStatus } from '@xplane/shared';
import { TelemetryGrid } from '../components/monitor/TelemetryGrid';
import { SignalPanel } from '../components/monitor/SignalPanel';

export function DesktopMonitor({ status, connected }: { status: ServerStatus; connected: boolean }) {
  const sim = status.simulator;
  const live = connected && sim.reachable && sim.telemetryFresh;
  return (
    <section className="xmc-telem-deck" aria-label="Telemetry diagnostics and raw channels">
      <SignalPanel status={status} connected={connected} />
      <TelemetryGrid telemetry={sim.telemetry} live={live} />
    </section>
  );
}
