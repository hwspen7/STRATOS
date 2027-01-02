import { useEffect, useState } from 'react';
import { Activity, Database, LayoutDashboard, PlaneTakeoff, Radio, Smartphone, Workflow } from 'lucide-react';
import { LiveFlight } from './components/dispatch/LiveFlight';
import { MobileCockpit } from './views/MobileCockpit';
import { useFlightController } from './hooks/useFlightController';
import { useViewMode } from './hooks/useViewMode';
import { useTelemetryHistory } from './hooks/useTelemetryHistory';
import { OperationsSuite, type OperationsPage } from './components/workspace/OperationsSuite';
import { ProfessionalDashboard } from './components/flight-deck/ProfessionalDashboard';
import { workspaceFromSearch, workspaceUrl, type Workspace } from './workspaceNavigation';
import './styles/avionics/systems-health.css';
import './styles/workspace/monitor-layout-refinement.css';
import './styles/flight-deck/professional-dashboard.css';

const navigation = [
  { id: 'overview', label: 'Flight Deck', Icon: LayoutDashboard },
  { id: 'live', label: 'Dispatch', Icon: PlaneTakeoff },
  { id: 'systems', label: 'Avionics', Icon: Workflow },
  { id: 'live-analytics', label: 'Analytics', Icon: Activity },
  { id: 'recordings', label: 'Recorder', Icon: Database },
  { id: 'telemetry', label: 'Telemetry', Icon: Radio },
] as const;

const operationsPages: Partial<Record<Workspace, OperationsPage>> = {
  systems: 'systems', 'live-analytics': 'analysis', recordings: 'debrief', telemetry: 'telemetry',
};

function DesktopWorkspace({ flight, onMobile }: { flight: ReturnType<typeof useFlightController>; onMobile: () => void }) {
  const [page, setPage] = useState<Workspace>(() => workspaceFromSearch(window.location.search));
  const { serverStatus, connected } = flight.socket;
  const history = useTelemetryHistory(serverStatus, connected);
  const operation = operationsPages[page];
  const [lastOperation, setLastOperation] = useState<OperationsPage>(() => operation ?? 'systems');
  const syncOwned = !!serverStatus.liveFlight?.owner;
  const changePage = (next: Workspace) => {
    if (next === page) return;
    window.history.pushState(null, '', workspaceUrl(window.location.href, next));
    setPage(next);
  };
  useEffect(() => {
    const onPop = () => setPage(workspaceFromSearch(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { if (operation) setLastOperation(operation); }, [operation]);

  const openMobile = () => syncOwned ? changePage('live') : onMobile();

  return <div className="xpd-workspace xmc-workbench">
    <aside className="xmc-sidebar">
      <div className="xmc-brand">
        <span className="xmc-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 36" width="38" height="34" fill="none">
            <defs>
              <linearGradient id="stratos-f117-l" x1="20" y1="2" x2="6" y2="30" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff"/>
                <stop offset="100%" stopColor="#94a3b8"/>
              </linearGradient>
              <linearGradient id="stratos-f117-r" x1="20" y1="2" x2="34" y2="30" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#64748b"/>
                <stop offset="100%" stopColor="#1e2430"/>
              </linearGradient>
              <linearGradient id="stratos-f117-tail" x1="20" y1="22" x2="20" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#e2e8f0"/>
                <stop offset="100%" stopColor="#64748b"/>
              </linearGradient>
              <linearGradient id="stratos-f117-arc" x1="3" y1="26" x2="37" y2="9" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0"/>
                <stop offset="32%" stopColor="#38bdf8" stopOpacity="0.95"/>
                <stop offset="62%" stopColor="#38bdf8" stopOpacity="0.98"/>
                <stop offset="86%" stopColor="#bae6fd" stopOpacity="0.88"/>
                <stop offset="100%" stopColor="#bae6fd" stopOpacity="0"/>
              </linearGradient>
            </defs>
            <path d="M19.1 2.2L4.5 29.8L17.9 23.6L19.1 2.2Z" fill="url(#stratos-f117-l)"/>
            <path d="M20.9 2.2L35.5 29.8L22.1 23.6L20.9 2.2Z" fill="url(#stratos-f117-r)"/>
            <path d="M20 23.2L15.2 33.4L20 29.8L24.8 33.4L20 23.2Z" fill="url(#stratos-f117-tail)"/>
            <path d="M3.5 24.8C11.2 18.6 22.4 13.0 36.2 9.4" stroke="url(#stratos-f117-arc)" strokeWidth="2.0" strokeLinecap="round"/>
            <circle cx="26.8" cy="12.6" r="2.2" fill="#7dd3fc"/>
          </svg>
        </span>
        <strong>STRATOS</strong>
      </div>
      <nav className="xmc-nav" aria-label="Desktop workspaces">
        {navigation.map(({id, label, Icon}) => {
          const syncing = id === 'live' && syncOwned;
          const hint = syncing ? label + ' · ' + serverStatus.liveFlight?.phase : label;
          return <button type="button" key={id} aria-label={hint} title={hint}
            aria-current={page === id ? 'page' : undefined} className={page === id ? 'active' : ''}
            onClick={() => changePage(id)}>
            <Icon size={20} strokeWidth={1.85} aria-hidden="true"/><span>{label}</span>
            {syncing && <i className="xmc-nav-dot" aria-hidden="true"/>}
          </button>;
        })}
      </nav>
      <div className="xmc-sidebar-end">
        <button type="button" className="xmc-mobile-link" title={syncOwned ? 'Open active flight' : 'Mobile cockpit'}
          aria-label={syncOwned ? 'Open active flight' : 'Mobile cockpit'} onClick={openMobile}>
          <Smartphone size={20} strokeWidth={1.85} aria-hidden="true"/><span>{syncOwned ? 'Active flight' : 'Mobile cockpit'}</span>
        </button>
      </div>
    </aside>
    <div className="xmc-workspace-content">
      <div hidden={page !== 'live'} className="xpd-workspace-page"><LiveFlight socket={flight.socket} visible={page === 'live'}/></div>
      {/* Retain telemetry, recording and archive history when navigating. */}
      <div hidden={page !== 'overview'} className="xpd-workspace-page">
        <ProfessionalDashboard status={serverStatus} connected={connected} history={history}/>
      </div>
      <div hidden={!operation} className="xpd-workspace-page">
        <OperationsSuite page={operation ?? lastOperation} status={serverStatus} connected={connected} history={history}/>
      </div>
    </div>
  </div>;
}

export function App() {
  const { mode, changeMode } = useViewMode();
  const flight = useFlightController();

  useEffect(() => {
    if (mode === 'desktop') flight.disarm();
  }, [mode, flight.disarm]);

  return mode === 'mobile'
    ? <MobileCockpit flight={flight} onDesktop={() => { flight.disarm(); changeMode('desktop'); }} />
    : <DesktopWorkspace flight={flight} onMobile={() => changeMode('mobile')}/>;
}
