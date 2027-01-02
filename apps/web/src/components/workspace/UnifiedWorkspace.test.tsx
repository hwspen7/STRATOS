import { expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ServerStatus } from '@xplane/shared';
import type { useControlSocket } from '../../network/useControlSocket';
import { EMPTY_FLIGHT_TELEMETRY } from '../../telemetry/common/format';
import { FlightAnalytics } from '../analytics/FlightAnalytics';
import { HistoricalFlight } from '../dispatch/HistoricalFlight';
import { LiveFlight } from '../dispatch/LiveFlight';
import { ProfessionalDashboard } from '../flight-deck/ProfessionalDashboard';
import { SystemTopology } from '../avionics/SystemTopology';
import { SpatialMonitor } from '../flight-deck/SpatialMonitor';

const status={simulator:{telemetry:EMPTY_FLIGHT_TELEMETRY,reachable:false,telemetryFresh:false},liveFlight:{paired:true,phase:'idle'}} as unknown as ServerStatus;
const socket={serverStatus:status,connected:true} as unknown as ReturnType<typeof useControlSocket>;
it('keeps planning and archive controls visible without disclosure elements or top header',()=>{
 for(const props of [{planning:true},{planning:false}]){
  const html=renderToStaticMarkup(<HistoricalFlight {...props} initialHex="" tabs={null} checks={[]} socket={socket}/>);
  expect(html).not.toMatch(/<details|<summary|<header/);
  if(props.planning){expect(html).toContain('Alternate ICAO');expect(html).toContain('Enroute flight plan');}
  else {expect(html).toContain('Search online');expect(html).toContain('Flight archive');}
 }
});
it('renders unified Flight operations with LIVE, PLAN, REPLAY modes and no Investigation tab or header',()=>{
 const html=renderToStaticMarkup(<LiveFlight socket={socket} visible={true}/>);
 expect(html).not.toContain('<header');
 expect(html).toContain('LIVE');
 expect(html).toContain('PLAN');
 expect(html).toContain('REPLAY');
 expect(html).not.toContain('Investigation');
});
it('compares both engines and fuel in one matrix instead of three cards',()=>{
 const html=renderToStaticMarkup(<SystemTopology status={status} connected={false}/>);
 expect(html.match(/<table/g)).toHaveLength(1);
 expect(html).toContain('Engine 1');expect(html).toContain('Engine 2');expect(html).toContain('Fuel mass');
 expect(html).not.toContain('xmc-systems-grid');
});
it('renders one spatial canvas without range sliders',()=>{
 const html=renderToStaticMarkup(<SpatialMonitor status={status} connected={false} history={[]}/>);
 expect(html.match(/<svg/g)).toHaveLength(1);
 expect(html).toContain('Awaiting position data');
 expect(html).not.toContain('3D CONTROL VECTOR');
 expect(html).not.toContain('type="range"');
 expect(html).toContain('Vertical scale');
});
it('renders overview without top page toolbar and embeds 2D/3D navigation switch',()=>{
 const html=renderToStaticMarkup(<ProfessionalDashboard status={status} connected={false} history={[]}/>);
 expect(html).not.toContain('xmc-page-toolbar');
 expect(html).toContain('CHART');
 expect(html).toContain('3D PATH');
 expect(html).not.toContain('type="range"');
});
it('renders live analytics with QAR disciplines, zero toolbar/footer, and deduplicated 3x2 FTI/FOQA matrix',()=>{
 const html=renderToStaticMarkup(<FlightAnalytics status={status} connected={false} history={[]}/>);
 expect(html).not.toContain('xmc-page-toolbar');
 expect(html).not.toContain('xmc-trend-footer');
 expect(html).toContain('TRAJECTORY');
 expect(html).toContain('NAV · ILS');
 expect(html).toContain('AERO · DYN');
 expect(html).toContain('FORCES · WT');
 expect(html).toContain('PROPULSION');
 expect(html).toContain('FCS · SURF');
 expect(html).toContain('ATMOS');
 expect(html).toContain('SYSTEMS');
 expect(html).toContain('ENVELOPE');
 expect(html).toContain('LIFT · kN');
 expect(html).toContain('DRAG · kN');
 expect(html).toContain('V–N ENVELOPE');
 expect(html).toContain('ALT – IAS');
 expect(html).toContain('AOA – IAS');
 expect(html).toContain('EGT – N1');
 expect(html).toContain('Aircraft-relative wind vector');
});
