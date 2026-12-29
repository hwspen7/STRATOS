import { expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ServerStatus } from '@xplane/shared';
import type { useControlSocket } from '../../network/useControlSocket';
import { EMPTY_FLIGHT_TELEMETRY } from '../../telemetry/format';
import { HistoricalFlight } from './HistoricalFlight';
import { SystemTopology } from './SystemTopology';
import { SpatialMonitor } from './SpatialMonitor';

const status={simulator:{telemetry:EMPTY_FLIGHT_TELEMETRY,reachable:false,telemetryFresh:false},liveFlight:{paired:true,phase:'idle'}} as unknown as ServerStatus;
const socket={serverStatus:status,connected:true} as unknown as ReturnType<typeof useControlSocket>;
it('keeps planning, archive and investigation controls visible without disclosure elements',()=>{
 for(const props of [{planning:true},{planning:false},{planning:false,investigation:true}]){
  const html=renderToStaticMarkup(<HistoricalFlight {...props} initialHex="" tabs={null} checks={[]} socket={socket}/>);
  expect(html).not.toMatch(/<details|<summary/);
  if(props.planning){expect(html).toContain('Alternate ICAO');expect(html).toContain('Enroute flight plan');}
  else if(props.investigation){expect(html).toContain('Investigation record');expect(html).toContain('Timeline speed');expect(html).not.toContain('Flight archive');}
  else {expect(html).toContain('Search online');expect(html).not.toContain('Investigation record');}
 }
});
it('compares both engines and fuel in one matrix instead of three cards',()=>{
 const html=renderToStaticMarkup(<SystemTopology status={status} connected={false}/>);
 expect(html.match(/<table/g)).toHaveLength(1);
 expect(html).toContain('Engine 1');expect(html).toContain('Engine 2');expect(html).toContain('Fuel mass');
 expect(html).not.toContain('xmc-systems-grid');
});
it('renders one spatial canvas and no disconnected schematic plots',()=>{
 const html=renderToStaticMarkup(<SpatialMonitor status={status} connected={false} history={[]}/>);
 expect(html.match(/<svg/g)).toHaveLength(1);
 expect(html).toContain('Awaiting position data');
 expect(html).not.toContain('3D CONTROL VECTOR');
 expect(html).toContain('Vertical scale');
});
