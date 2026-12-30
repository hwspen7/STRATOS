<div align="center">

# S T R A T O S

**FLIGHT OPERATIONS · TELEMETRY · NATIVE CONTROL SUITE FOR X-PLANE 12**

Full-stack flight-simulation workstation uniting a Quiet Dark glass-cockpit desktop console, a 76-channel flight-test analytics suite, motion-based mobile flight control, and an authenticated C++20 native X-Plane plugin.

<p>
  <a href="https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml"><img alt="CI Status" src="https://img.shields.io/github/actions/workflow/status/hwspen7/XMC-FlightOps/checks.yml?branch=redesign%2Fworkspace-ui&style=for-the-badge&label=CI&labelColor=090a0c&color=0284c7&logo=githubactions&logoColor=7dd3fc"></a>
  <img alt="X-Plane 12" src="https://img.shields.io/badge/X--PLANE_12-NATIVE_XPLM-0c4a6e?style=for-the-badge&labelColor=090a0c">
  <img alt="C++20" src="https://img.shields.io/badge/C%2B%2B20-40Hz_BRIDGE-1e293b?style=for-the-badge&labelColor=090a0c&logo=cplusplus&logoColor=7dd3fc">
  <img alt="React 19 & TypeScript 5" src="https://img.shields.io/badge/REACT_19-TYPESCRIPT_5-1e293b?style=for-the-badge&labelColor=090a0c&logo=typescript&logoColor=7dd3fc">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/LICENSE-POLYFORM_NC_1.0-334155?style=for-the-badge&labelColor=090a0c"></a>
</p>

</div>

## Overview

**STRATOS** connects X-Plane 12 to a fixed-viewport desktop operations console and a motion-aware mobile cockpit over low-latency WebSocket and authenticated UDP links. Built around the Boeing 787 **Quiet Dark** cockpit philosophy—pure obsidian surfaces, calm monochrome telemetry, a single Avionics Ice Blue functional accent, and strict ICAO amber/red alerting—it delivers live flight instrumentation, real-world ADS-B synchronization, physics-driven route execution, 76-channel QAR/FOQA analytics, and offline engineering debriefs.

## Architecture

```mermaid
flowchart LR
    WEB["STRATOS Desktop & Mobile (React 19 / Vite 7)"] <-->|"WebSocket / HTTPS"| API["NestJS 11 Gateway (Control, Routing & Archive)"]
    API <-->|"Authenticated UDP · 40 Hz (Recommended)"| PLUGIN["C++20 Native Plugin (XPLM SDK)"]
    API <-->|"Standard X-Plane UDP (Read-Only Fallback)"| XP["X-Plane 12 Simulator"]
    PLUGIN <-->|"Flight Loop & Datarefs"| XP
    API -->|"CRC-32 .xmc.jsonl.gz"| ARCHIVE["Local Flight Archives"]
    ARCHIVE -->|"Export / Replay"| PY["Python Offline Debrief (PDF / HTML)"]
```

## Workspace Modules

| Module | Scope |
| :--- | :--- |
| **Flight Deck** | Primary Flight Display (PFD), FMA strip, EICAS engine/configuration indicators, 2D aeronautical navigation chart, and 3D attitude/spatial view. |
| **Dispatch** | Unified `LIVE` (real-world ADS-B tracking), `PLAN` (X-Plane 12 navdata route planning & physics-driven flight), and `REPLAY` (historical ADS-B playback) with B738 failure scenario arming and post-flight telemetry readout. |
| **Avionics** | Synoptic panels for Propulsion & Fuel, Electrical & Hydraulics, ECS & Anti-Ice, Flight Controls & Landing Gear, ADIRU cross-compare, AFCS FMA/limits, and Crew Alerting System (CAS) lifecycle timeline. |
| **Analytics** | Real-time 76-channel time-series board across 8 pure-unit disciplines (`30S` to `15M` synchronized cursor) plus a 6-panel flight-envelope and propulsion performance matrix. |
| **Recorder** | Live session recording, multi-channel synchronized playback cursor, event markers, `.xmc.jsonl` / `.xmc.jsonl.gz` archive import, and JSON/CSV/Python debrief export. |
| **Telemetry** | Transport link health, control loop latency/jitter diagnostics, native packet counters, and raw telemetry frame inspector. |
| **Mobile Cockpit** | Motion-sensor yoke/sidestick flight control over HTTPS with throttle, flaps, landing gear, spoilers, trim, and live visual authority feedback. |

## Flight-Test Analytics (76 Channels · 9 Disciplines)

| Discipline | Observed Channels |
| :--- | :--- |
| **TRAJECTORY** | `IAS`, `TAS`, `GS` (KT) · `ALT`, `MCP SEL`, Energy Height `He` (FT MSL) · `RA` (FT AGL) · `V/S` (FPM) |
| **NAV · ILS** | `LOC`, `GS` Deviation (DOT) · Flight Path Angle `FPA γ` (DEG) · `MACH` (M) · `HDG`, `TRK`, `MCP HDG` (DEG) |
| **AERO · DYN** | `BANK`, `PITCH` (DEG) · `AOA`, `SLIP` (DEG) · Body Rates `P`, `Q`, `R` (DEG/S) · Load Factor `NZ` (G) |
| **FORCES · WT** | `LIFT`, `DRAG`, `SIDE` (kN) · `ROLL`, `PITCH`, `YAW` Moments (kN·M) · `CG` (%MAC) · `FUEL` (KG) |
| **PROPULSION** | `N1-1/2`, `N2-1/2` (%) · `EGT` (°C) · `FUEL FLOW` (KG/H) · `OIL PRESS` (PSI) |
| **FCS · SURF** | Roll/Pitch Cmd vs. Act (%) · `ELEV L/R`, `AIL L/R`, `RUD` (DEG) · `TRIM`, `FLAP`, `SPDBRK`, `TLA` (%) · `BRK L/R`, `REV`, `GEAR` (%) |
| **ATMOS** | `WIND`, `SHEAR` (KT) · Vertical Wind `W-VERT` (M/S) · `OAT` (°C) · `TURB`, `WING ICE` (%) |
| **SYSTEMS** | `MAIN BUS`, `BATT` (V) · `HYD SYS A/B` (PSI) · `CABIN ALT` (FT) · `FOQA RISK` (`TOTAL`, `HANDL`, `PROP`, `SYS`, `APP`) |
| **ENVELOPE** | V–N Envelope (`CS-25`), `ALT–IAS`, `AOA–IAS`, `N1` Symmetry, `EGT–N1` Operating Line, Wind Vector Rose & Jet Propulsion Table |

## Dispatch & Real-World Operations

- **Live Flight (`LIVE`)**: Streams live airborne B738 traffic from `adsb.lol` and optionally synchronizes the X-Plane 12 player aircraft through the native plugin.
- **Route Planning & Physics Flight (`PLAN`)**: Resolves procedures, airways, and runways directly from local X-Plane 12 navdata (`XMC_SIM_ROOT`), loads the FMS/ND route, and executes closed-loop physics flight in the stock Laminar Research B737-800 with optional failure scenario injection and automatic diversion.
- **Historical Replay (`REPLAY`)**: Searches indexed ADS-B flight archives by callsign, registration, or route, displaying altitude profiles, runway estimates, and synchronized replay.

Detailed operational guides: [Live & Physics Flight Guide](docs/live-flight.md) · [Flight Engineering & Reconstruction](docs/flight-engineering.md) · [Windows x64 Runtime](runtime/README.md).

## Quick Start

### Prerequisites

- **X-Plane 12** (stock Laminar Research 737-800 required for closed-loop physics flight)
- **Node.js 24+** and **pnpm**
- **CMake 3.20+** and the official **X-Plane SDK** (optional; only required to compile the native C++20 plugin from source)

### Install & Run

```powershell
git clone https://github.com/hwspen7/XMC-FlightOps.git stratos
cd stratos
pnpm install
Copy-Item .env.example .env

pnpm build
pnpm start:server
```

Open `http://127.0.0.1:3000/?view=desktop` (or `https://localhost:8443/?view=desktop` when TLS is configured). For active development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

### Environment Configuration

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `XPLANE_TRANSPORT` | `udp` | `udp` for standard X-Plane telemetry, or `native` when using the C++20 plugin. |
| `XPLANE_OUTPUT_ENABLED` | `false` | Master safety gate for control output to X-Plane; keep `false` for read-only monitoring. |
| `NATIVE_SHARED_TOKEN` | — | Shared hex secret matching `token` in the plugin's `controller.conf` (`openssl rand -hex 24`). |
| `XMC_SIM_ROOT` | — | Local X-Plane 12 installation root used by `Dispatch` to read navdata, procedures, and runways. |
| `HOST` / `PORT` | `127.0.0.1` / `3000` | Server bind address and port (use `0.0.0.0` + `8443` with TLS for LAN mobile access). |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | — | Local TLS certificate and private key required by iOS Safari for device-motion sensors. |
| `XMC_FLIGHT_ARCHIVE_DIR` | `flight-archives` | Directory for automatic `.xmc.jsonl.gz` flight packages (`XMC_FLIGHT_ARCHIVE_GZIP=false` for plain JSONL). |

## Native C++20 Plugin & Mobile HTTPS

### Building the Native Plugin

The official X-Plane SDK is not bundled with this repository. Point `XPLANE_SDK_DIR` to your extracted SDK:

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Copy `win.xpl` to `<X-Plane 12>/Resources/plugins/XPlaneMotionController/64/win.xpl`, place `controller.conf` alongside the `64/` folder (using `native/xplane-plugin/config/controller.conf.example`), set matching `NATIVE_SHARED_TOKEN` values, and set `XPLANE_TRANSPORT=native` in `.env`.

### Mobile Cockpit (iPhone HTTPS)

Browser motion APIs require HTTPS on non-localhost origins. Generate a local LAN certificate and trust profile on Windows:

```powershell
.\scripts\setup-iphone-https.ps1 -LanIp 192.168.1.10
```

## Flight Archives & Offline Debrief

The server automatically captures flight sessions as CRC-32-checked `.xmc.jsonl.gz` packages (up to 40 Hz flight-loop cadence with monotonic source timestamps over the native bridge). Export any session from **Recorder** (`EXPORT PYTHON JSON`) to generate standalone PDF/HTML engineering reports:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.python.json --output flight-report.pdf --html flight-report.html
```

## Repository Structure

```text
stratos/
├── apps/
│   ├── web/                # STRATOS React 19 + TypeScript desktop & mobile cockpit
│   └── server/             # NestJS 11 WebSocket gateway, UDP/native bridge, dispatch & archiving
├── packages/
│   └── shared/             # Shared telemetry schemas, failure catalog & protocol contracts
├── native/
│   └── xplane-plugin/      # C++20 XPLM native plugin & CTest core verification suite
├── analysis/               # Python offline flight debrief report generator (PDF / HTML)
├── docs/                   # Operational & flight-engineering documentation
└── scripts/                # Local HTTPS & setup utilities
```

## Verification

```powershell
pnpm typecheck
pnpm test
pnpm build

# Native C++20 core tests (no X-Plane SDK required)
cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Release
ctest --test-dir build/native -C Release --output-on-failure
```

GitHub Actions (`checks.yml`) validates the TypeScript workspace and runs the native core test suite across Windows, Linux, and macOS.

## License & Safety

**Copyright © 2026 Spencer Qin.** Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). Personal, educational, and other permitted noncommercial uses are governed by its terms; commercial use is not licensed without separate authorization.

**Simulation Use Only:** STRATOS is built strictly for desktop flight simulation. All displays, advisories, and analytical outputs are advisory and are not certified for real-world aviation. X-Plane is a trademark of Laminar Research; this project is independent and not affiliated with or endorsed by Laminar Research.