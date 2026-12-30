<div align="center">

# STRATOS

**Flight Operations & Engineering Workstation**

X-Plane 12 · Real-time flight instrumentation · Simulator mission execution · Flight-data analysis

[![Quality Checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
[![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-24566c)](https://www.x-plane.com/)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0-64748b)](LICENSE)

[Workspace](#workspace) · [Flight operations](#flight-operations) · [Architecture](#system-architecture) · [Getting started](#getting-started) · [Verification](#verification)

</div>

STRATOS is the desktop and mobile flight-operations environment of **XMC-FlightOps**, a source-available simulation platform for X-Plane 12. It integrates cockpit instrumentation, aircraft-system observability, mission planning and execution, and recorded-flight analysis through a TypeScript application stack and a native C++20 simulator interface.

The desktop uses a fixed-viewport layout with six workspaces, persistent telemetry history across navigation, and consolidated instrument panels with explicit data-availability states.

## Workspace

| Workspace | Operational scope |
| --- | --- |
| **Flight Deck** | Primary Flight Display (PFD), flight-mode annunciation (FMA), engine and configuration indications, and a switchable 2D navigation chart / 3D flight-path view. |
| **Dispatch** | Live ADS-B flight selection, independent runway-to-runway mission planning, historical flight replay, simulator synchronization, and mission-status monitoring. |
| **Avionics** | Engine and fuel comparison, electrical and hydraulic systems, environmental control and anti-ice, flight controls and gear, air-data comparison, AFCS indications, and crew-alert history. |
| **Analytics** | Synchronized live telemetry trends, flight-envelope and propulsion crossplots, aircraft-relative wind, and derived engineering metrics. |
| **Recorder** | Session capture and event markers, synchronized playback, archive import and management, and JSON/CSV export for post-flight analysis. |
| **Telemetry** | Connection status, transport and control-link diagnostics, native packet statistics, and inspection of individual telemetry fields. |

The companion **Mobile Cockpit** provides motion-based pitch and roll inputs, throttle, flaps, gear, spoilers, trim, aircraft instrumentation, and control-authority feedback over a paired connection. Switching to the desktop view disarms mobile control.

### Flight-test instrumentation

The Analytics workspace defines **76 distinct trend channels**, organized into **32 unit-specific plot lanes** across eight disciplines: trajectory, navigation, aerodynamics and dynamics, forces and mass, propulsion, flight controls, atmosphere, and aircraft systems. A synchronized cursor supports windows from 30 seconds to 15 minutes.

The **Envelope** view adds a six-panel performance matrix: V–n reference envelope, altitude–airspeed profile, angle of attack–airspeed relationship, engine symmetry, EGT–N1 operating line, and wind/propulsion assessment. Derived metrics include energy height and lift-to-drag ratio.

The trend renderer preserves extrema and discontinuities during reduction and breaks traces at data gaps. Channel availability depends on the aircraft and transport; live physics analysis is suspended during external-path synchronization. Reference envelopes and advisory scores are exploratory, not certified aircraft limits or an approved FOQA system.

## Flight operations

Dispatch separates three modes with different data and control semantics.

| Mode | Data & execution |
| --- | --- |
| **LIVE** | Select live airborne B738 traffic from [adsb.lol](https://www.adsb.lol/); optionally synchronize the simulator player aircraft to the external trajectory. |
| **PLAN** | Generate an independent route between selected runways using installed X-Plane scenery and, when available, supported local navigation data. Execute an experimental feedback-controlled simulator mission. |
| **REPLAY** | Search or import supported historical ADS-B trajectories, inspect flight profiles and runway estimates, and replay eligible tracks in the simulator. |

**Physics flight** and **path replay** are fundamentally different. Physics flight uses X-Plane's own aircraft dynamics, propulsion and wheel contact, with a controller acting on measured simulator feedback. Path replay follows an observed external trajectory and can include modeled cockpit indications; it is not a reconstruction of the original aircraft's control inputs or systems state.

Physics missions are currently runway-to-runway. Planning supports synthetic geometry and supported local navigation-data routing; published procedures and terrain screening are subject to the documented data and implementation limits. Optional scheduled simulator faults and return/diversion guidance are experimental and require a supervised session. See the [flight operations guide](docs/live-flight.md) and [independent mission qualification](docs/independent-mission-qualification.md) for eligibility, supported aircraft, and operating constraints.

### Flight recording and debrief

Two recording paths serve different purposes:

- **Desktop Recorder** — interactive session recording with event markers, local archive management, a shared playback cursor, and JSON/CSV export.
- **Server flight packages** — automatic capture of observed simulator sessions as `.xmc.jsonl` or `.xmc.jsonl.gz` archives, with source timing information where available and CRC-32 integrity checks. Native bridge capture can reach 40 Hz, subject to the simulator flight loop and accepted packets.

Import a supported package in Recorder for timeline review. To generate a standalone PDF and optional HTML report from the Recorder's **JSON** export:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

Server flight packages are retained locally under `flight-archives/` by default. Interrupted archives may retain a `.partial` suffix. Configure retention and disk capacity for long-running sessions.

## System architecture

```mermaid
flowchart LR
    subgraph Clients["Presentation"]
        DESK["Desktop workstation"]
        MOB["Mobile cockpit"]
    end
    subgraph Gateway["Application services"]
        API["NestJS gateway"]
        OPS["Mission planning & control"]
        REC["Flight recording"]
    end
    subgraph Simulator["X-Plane 12"]
        NATIVE["C++20 native plugin"]
        XP["Flight model & datarefs"]
    end
    DATA["ADS-B / local navigation data"]
    ARCH["Local flight archives"]
    PY["Python debrief"]
    DESK <-->|WebSocket| API
    MOB <-->|Paired WebSocket| API
    API <--> OPS
    API --> REC
    DATA --> OPS
    API <-->|Authenticated UDP| NATIVE
    API <-->|Standard X-Plane UDP| XP
    NATIVE <-->|XPLM SDK| XP
    REC --> ARCH
    ARCH -->|File import| DESK
    DESK -->|JSON export| PY
```

| Layer | Implementation |
| --- | --- |
| Presentation | React 19, TypeScript 5, Vite 7 |
| Application services | NestJS 11, Node.js 24, WebSocket, UDP |
| Shared contracts | TypeScript telemetry, mission, and protocol schemas |
| Simulator integration | C++20, X-Plane SDK (XPLM), CMake |
| Data and verification | Local flight archives, Python reports, Vitest, CTest, GitHub Actions |

The application supports the default standard X-Plane UDP transport and an optional authenticated native bridge. Native-specific measurements, command readback, simulator synchronization and physics flight require a compatible plugin. Control output is disabled by default, irrespective of the transport.

## Getting started

### Requirements

- X-Plane 12 and a modern desktop browser.
- Node.js 24 and pnpm 12.
- For a Windows native build: CMake 3.20 or later, Visual Studio C++ build tools, and the official X-Plane SDK (obtained separately).
- The stock Laminar Research Boeing 737-800 is required for supported player-aircraft synchronization and physics flight. Other aircraft can be monitored and analyzed subject to their telemetry availability.

### Build from source

Use this branch to run the redesigned workspace. From PowerShell:

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps

pnpm install
Copy-Item .env.example .env

pnpm build
pnpm start:server
```

Open [http://127.0.0.1:3000/?view=desktop](http://127.0.0.1:3000/?view=desktop).

For frontend development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals. Start the backend first: the Vite WebSocket proxy forwards `/control` to `127.0.0.1:3000`.

The source-build procedure is preferred for this branch. The tracked Windows runtime should only be used when its server, web build, shared schemas and native plugin match the intended source revision.

### Configuration

The default `.env` binds the application to localhost on port 3000 and uses standard UDP. Key settings:

| Setting | Purpose |
| --- | --- |
| `XPLANE_TRANSPORT` | `udp` (default) or authenticated `native` bridge. |
| `XPLANE_OUTPUT_ENABLED` | `false` by default; explicitly allows control output. |
| `NATIVE_SHARED_TOKEN` | Secret shared with the native plugin. |
| `XMC_SIM_ROOT` | Local X-Plane installation path for scenery and navigation data. |
| `XMC_TERRAIN_ROOT` | Optional local terrain tiles for supported screening. |
| `XMC_FLIGHT_ARCHIVE_DIR` | Server recordings; defaults to `flight-archives`. |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | HTTPS certificate and private key. |

See [`.env.example`](.env.example) for connection settings. Keep credentials out of source control and restrict the control server to trusted hosts.

### Native simulator integration

Build the plugin against the separately downloaded official SDK:

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install the resulting `win.xpl` under `<X-Plane 12>/Resources/plugins/XPlaneMotionController/64/`. Place `controller.conf` alongside the `64` directory using the [configuration example](native/xplane-plugin/config/controller.conf.example). Set the same cryptographically random secret in the plugin and `NATIVE_SHARED_TOKEN`, then select `XPLANE_TRANSPORT=native` in the server environment.

Update the native plugin and application together. Begin with read-only observation before explicitly enabling outputs in a separate, supervised simulator flight. Consult the [native and live-flight setup guide](docs/live-flight.md) for installation and acceptance procedures.

### Mobile access

Motion-sensor access on iOS requires a secure browser context. On a trusted local network, configure and trust a LAN certificate:

```powershell
.\scripts\setup-iphone-https.ps1 -LanIp 192.168.1.10
```

Replace the example IP address with the server's private LAN address, follow the certificate-trust instructions, then open the displayed HTTPS URL on the phone.

## Repository layout

```text
XMC-FlightOps/
├── apps/
│   ├── web/                 # STRATOS desktop and mobile interfaces
│   └── server/              # Gateway, planning, feedback control, recording
├── packages/shared/         # Shared telemetry and protocol contracts
├── native/xplane-plugin/    # Native XPLM integration and core tests
├── analysis/                # Offline flight-report generation
├── docs/                    # Engineering and operational documentation
├── runtime/                 # Tracked Windows runtime
└── scripts/                 # Setup, integrity and qualification tools
```

## Verification

Run the TypeScript workspace checks:

```powershell
pnpm typecheck
pnpm build
pnpm test
```

Native core verification does not require the official SDK. On Windows:

```powershell
cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

The [Quality Checks workflow](.github/workflows/checks.yml) runs workspace checks on Linux and native core tests on Linux, Windows and macOS. The [flight maturity gates](docs/flight-maturity-gates.md) and [integrated simulator qualification](docs/integrated-simulator-qualification.md) define the evidence required for actual simulator outcomes, separate from automated test results.

Integrated in-simulator qualification is not established by this workspace redesign.

## Documentation

- [Flight operations and integration](docs/live-flight.md)
- [Flight engineering and reconstruction concepts](docs/flight-engineering.md)
- [Independent mission and fuel qualification](docs/independent-mission-qualification.md)
- [Flight maturity gates](docs/flight-maturity-gates.md)
- [Integrated simulator qualification](docs/integrated-simulator-qualification.md)
- [Windows runtime](runtime/README.md)

Some engineering guides describe workflows from other branches; the workspace names and Recorder controls above reflect this branch.

## License

Copyright © 2026 Spencer Qin. Distributed under the [PolyForm Noncommercial License 1.0.0](LICENSE). This is a source-available, noncommercial project; commercial use requires separate authorization where applicable.

**Simulation use only.** STRATOS is not certified avionics, dispatch, flight-training, or real-world flight-control software. Its estimates, displays and advisories must not be used for actual aviation decisions. X-Plane is a trademark of Laminar Research; this project is independent and not affiliated with or endorsed by Laminar Research.
