import { useEffect, useState } from 'react';
import { Activity, Box, ChartNoAxesCombined, Database, LayoutDashboard, Plane, PlaneTakeoff, Radio, Smartphone, Workflow } from 'lucide-react';
import { LiveFlight } from './components/monitor/LiveFlight';
import { MobileCockpit } from './views/MobileCockpit';
import { useFlightController } from './hooks/useFlightController';
import { useViewMode } from './hooks/useViewMode';
import { useTelemetryHistory } from './hooks/useTelemetryHistory';
import { FlightReconstruction } from './components/monitor/FlightReconstruction';
import { OperationsSuite, type OperationsPage } from './components/monitor/OperationsSuite';
import { ProfessionalDashboard } from './components/monitor/ProfessionalDashboard';
import { workspaceFromSearch, workspaceUrl, type Workspace } from './workspaceNavigation';
import './styles/systems-health.css';
import './styles/monitor-layout-refinement.css';
import './styles/professional-dashboard.css';

const navigation = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'live', label: 'Flight operations', Icon: PlaneTakeoff },
  { id: 'systems', label: 'Aircraft systems', Icon: Workflow },
  { id: 'live-analytics', label: 'Live analytics', Icon: Activity },
  { id: 'analytics', label: 'Flight analytics', Icon: ChartNoAxesCombined },
  { id: 'reconstruction', label: 'Reconstruction', Icon: Box },
  { id: 'recordings', label: 'Flight records', Icon: Database },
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
      <div className="xmc-brand"><Plane aria-hidden="true" size={20} strokeWidth={2.1}/><strong>XMC FlightOps</strong></div>
      <nav className="xmc-nav" aria-label="Desktop workspaces">
        {navigation.map(({id, label, Icon}) => {
          const syncing = id === 'live' && syncOwned;
          const hint = syncing ? label + ' · ' + serverStatus.liveFlight?.phase : label;
          return <button type="button" key={id} aria-label={hint} title={hint}
            aria-current={page === id ? 'page' : undefined} className={page === id ? 'active' : ''}
            onClick={() => changePage(id)}>
            <Icon size={18} strokeWidth={1.75} aria-hidden="true"/><span>{label}</span>
            {syncing && <i className="xmc-nav-dot" aria-hidden="true"/>}
          </button>;
        })}
      </nav>
      <div className="xmc-sidebar-end">
        <button type="button" className="xmc-mobile-link" title={syncOwned ? 'Open active flight' : 'Mobile cockpit'}
          aria-label={syncOwned ? 'Open active flight' : 'Mobile cockpit'} onClick={openMobile}>
          <Smartphone size={18} strokeWidth={1.75} aria-hidden="true"/><span>{syncOwned ? 'Active flight' : 'Mobile cockpit'}</span>
        </button>
        <small className="xmc-sim-note">Simulation only</small>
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
      <div hidden={page !== 'reconstruction' && page !== 'analytics'} className="xpd-workspace-page">
        <FlightReconstruction analytics={page==='analytics'} showReplay={()=>changePage('reconstruction')}/>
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
