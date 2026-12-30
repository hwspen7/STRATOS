<div align="center">

# STRATOS

**Autonomous Flight Control & Aerospace Engineering Platform**

A closed-loop flight simulation, aircraft systems engineering, and flight-data platform for X-Plane 12.

[![Quality Checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
[![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-24566c)](https://www.x-plane.com/)
[![C++20](https://img.shields.io/badge/Native-C%2B%2B20-00599c?logo=cplusplus)](native/xplane-plugin)
[![TypeScript](https://img.shields.io/badge/Application-TypeScript-3178c6?logo=typescript&logoColor=white)](apps)
[![License](https://img.shields.io/badge/License-PolyForm%20NC%201.0-64748b)](LICENSE)

[Architecture](#system-architecture) · [Flight Autonomy](#flight-autonomy) · [Engineering](#aircraft-systems-and-flight-engineering) · [Workstation](#operations-workstation) · [Getting Started](#getting-started) · [Verification](#verification)

</div>

STRATOS is the engineering and operations environment of **XMC-FlightOps**. It integrates autonomous mission execution, closed-loop flight control, fault-tolerant control, performance modeling, native simulator integration, high-rate telemetry, and evidence-based flight qualification in a single system.

Unlike trajectory playback, its physics-flight controller operates on the simulated aircraft through control inputs and measured feedback. X-Plane supplies the flight dynamics, propulsion, aircraft response, and ground contact. STRATOS plans the mission, computes guidance, manages control authority, observes the response, and independently evaluates the recorded outcome.

<div align="center">

| **76** | **32** | **409** | **19** |
| :---: | :---: | :---: | :---: |
| Live trend channels | Unit-specific plot lanes | Candidate simulator fault selectors | Qualification gates |

</div>

## System Architecture

```mermaid
flowchart TD
    subgraph OPS["Operations & Mission Input"]
        DESK["STRATOS Desktop"]
        MOBILE["Mobile Cockpit"]
        DATA["Installed navdata / ADS-B"]
    end

    subgraph AUTONOMY["Flight Autonomy · TypeScript"]
        API["NestJS Gateway"]
        PLAN["Mission Planning & Flight Profile"]
        SESSION["LiveSession · Mission Lifecycle"]
        EXEC["RouteExecution · Flight Phase & FMS"]
        PILOT["RoutePilot · Guidance & Flight Control"]
        HEALTH["Sensor Voting / Aircraft Health / Control Authority"]
        RECOVERY["Recovery & Diversion"]
    end

    subgraph NATIVE["Native Integration · C++20 / XPLM"]
        LINK["Native Bridge · Command & Feedback"]
        AUTH["Ownership / Watchdog / Readback"]
        XP["X-Plane 12 Flight Model"]
    end

    subgraph EVIDENCE["Flight Data & Engineering"]
        RECORD["Telemetry & Flight Evidence"]
        REVIEW["Independent Engineering Review"]
        QUAL["Integrated Qualification"]
    end

    DESK <-->|WebSocket| API
    MOBILE <-->|Paired session| API
    DATA --> PLAN --> SESSION
    DATA -->|External trajectory| SESSION
    API <--> SESSION
    API -->|Manual inputs| LINK
    SESSION --> EXEC --> PILOT
    HEALTH --> PILOT
    RECOVERY --> EXEC
    PILOT -->|Control requests| LINK
    LINK <-->|UDP| AUTH
    AUTH --> XP
    XP -->|Measured state| AUTH
    LINK --> HEALTH
    LINK -->|Feedback| PILOT
    HEALTH --> RECOVERY
    LINK --> RECORD
    LINK --> API
    RECORD --> REVIEW --> QUAL
```

Deterministic mission orchestration, flight-control logic, recovery, and health monitoring operate on simulator feedback. The native layer mediates control access and independently observes aircraft behavior, command readback and ownership changes.

## Flight Autonomy

### Mission Planning & Navigation

Independent missions can be generated between selected runways without an archived flight trajectory.

- **Navigation graph:** directed local airway edges, AIRAC consistency, altitude bands and enroute MORA constraints.
- **Published procedures:** supported SID, STAR and approach leg types, typed fixes, transitions, altitude/speed constraints and FMS plan processing.
- **Trajectory planning:** runway-relative geometry, climb/descent profiles, route-progress projection, speed scheduling and primary/alternate identity.
- **Terrain screening:** local HGT elevation tiles, bounded corridors, tile integrity metadata and rejection of missing/void terrain data.
- **Flight management:** FMS loading, leg tracking, guidance-mode readback and verified recovery-route staging.

Synthetic terminal routes and terrain checks are not certified published procedures or obstacle-clearance determinations.

Source: [mission planning](apps/server/src/live-flight/mission.ts) · [navigation](apps/server/src/live-flight/nav-data.ts) · [published routes](apps/server/src/live-flight/published-route.ts) · [terrain](apps/server/src/live-flight/terrain-corridor.ts).

### Closed-Loop Guidance & Flight Control

The flight controller coordinates lateral tracking, vertical guidance, speed, energy, configuration, and propulsion across the mission lifecycle.

| Control subsystem | Engineering implementation |
| --- | --- |
| Lateral guidance | Runway-relative alignment, route-progress projection, heading and bank control, crosswind compensation. |
| Vertical guidance | Climb and descent profile tracking, flight-path and altitude regulation, near-ground vertical-motion feedback. |
| Energy management | Coupled speed, sink-rate and thrust control, flight-envelope constraints, and configuration-aware speed targets. |
| Control-law scheduling | Airspeed-, mass-, and flap-dependent gain scheduling, bounded command shaping, actuator slew limits, and response monitoring. |
| Automatic flight management | Flight-phase transitions, native autopilot/FMS integration, mode capture checks, and verified transitions between control authorities. |
| Protection & continuity | Independent simulator-clock validation, stale or contradictory feedback rejection, bounded observation recovery, and protective termination. |

[RoutePilot](apps/server/src/live-flight/route.ts) provides the physics-flight control logic; [RouteExecution](apps/server/src/live-flight/execution.ts) manages route execution and phase progression; [LiveSession](apps/server/src/live-flight/session.ts) coordinates the mission lifecycle, feedback, recovery, and terminal acknowledgement.

### Precision Approach, Landing & Rollout

- Adaptive flare entry, sink-rate regulation, near-ground energy compensation, touchdown prediction and stopping-margin estimation.
- Runway-relative approach precision, vertical-motion consistency and continuous landing-envelope assessment.
- Independent main/nose-wheel contact observation, contact sequencing, bounce detection, rate-damped derotation and ground-support continuity.
- Coordinated reverse thrust, spoilers and wheel brakes with deployment readback, braking-response monitoring and reverse-stow interlocks.
- Verified low-speed terminal conditions and same-session pilot handover for eligible normal missions; separate runway-stop behavior for specialist test scenarios.

Landing outcomes are independently reviewed against measured touchdown dynamics, wheel order, attitude, deceleration, runway use and release evidence. Mission completion is not automatically a qualified landing.

Source: [landing precision](apps/server/src/live-flight/landing-precision.ts) · [terminal motion](apps/server/src/live-flight/terminal-motion.ts) · [rollout evidence](apps/server/src/live-flight/landing-rollout-evidence.ts).

### Recovery & Diversion

- Automatic unstable-approach detection, go-around decisions and independently observed airborne recovery.
- Up to four bounded go-around circuits in eligible normal direct-feedback missions, subject to measured feedback and fuel constraints.
- Alternate/runway assessment using available wind, fuel, aircraft health, runway geometry and terrain evidence.
- Recovery trajectory generation, eligible FMS restaging, reverse-thrust epochs and independent landing-attempt records.

Source: [recovery logic](apps/server/src/live-flight/recovery.ts) · [FMS recovery](apps/server/src/live-flight/recovery-fms.ts) · [landing attempts](apps/server/src/live-flight/landing-attempts.ts).

## Aircraft Systems and Flight Engineering

### Fault-Tolerant Control

The control architecture separates detected abnormalities, confirmed faults, usable sensor information, observed residual control authority, and permitted control responses.

| Engineering capability | Implementation |
| --- | --- |
| Sensor redundancy | Temporal three-source airspeed and barometric-altitude voting, attitude disagreement checks, common-mode veto, and sustained isolation/recovery. |
| Aircraft health | Measured system and configuration baselines, latched fault states, telemetry-loss continuity, and evidence-based recovery. |
| Authority identification | Passive identification of local surface and angular response, independent validation windows, and explicit unknown, reduced or lost authority states. |
| Control reconfiguration | Bounded response-informed gain adjustments, degraded guidance limits, integrator inhibition, native autopilot release, and protective stop logic. |
| Fault injection | A catalog of 409 candidate simulator fault selectors with runtime availability checks, scheduled scenarios, selector ownership and readback. |

Availability is aircraft- and simulator-dependent. Supported fault responses are assessed through representative scenarios rather than assuming universal recovery.

Source: [air-data voter](apps/server/src/live-flight/air-data.ts) · [aircraft health](apps/server/src/live-flight/aircraft-health.ts) · [control authority](apps/server/src/live-flight/control-authority.ts) · [fault control](apps/server/src/live-flight/fault-control.ts) · [fault catalog](packages/shared/src/failures.ts).

### Aircraft Systems Management

Native management and monitoring span propulsion/fuel, electrical, hydraulic, environmental, anti-ice, flight-control and landing-gear systems.

| Native interface | Engineering scope |
| --- | --- |
| 20 subsystem switch channels | Independent request/readback, availability and inhibition states. |
| 15 control-request registers | Matched, mismatched, unavailable and non-requested states. |
| Trim and flight controls | Ownership checks, bounded trim adjustment, measured response. |
| Physical feedback | Surface response, wheel support, reverser deployment and configuration observations, distinct from requested state. |

Source: [subsystem manager](native/xplane-plugin/include/xmc/subsystem_manager.hpp) · [route controls](native/xplane-plugin/include/xmc/route_controls.hpp) · [readback](apps/server/src/live-flight/control-readback.ts).

### System Identification & Controller Calibration

- Six-state coupled local response estimation from measured velocities, body rates and control inputs.
- Linear and nonlinear response candidates with separate training and validation observations, excitation checks and domain rejection.
- Comparative gain screening, source-bound simulator trial profiles, bounded gain ramps, latched abort and baseline fallback.
- Independent baseline/candidate report review; fitted gains are not automatically promoted.

Source: [coupled identification](apps/server/src/live-flight/coupled-identification.ts) · [candidate screening](apps/server/src/live-flight/coupled-screening.ts) · [gain trials](apps/server/src/live-flight/gain-trial.ts).

### Aircraft Performance Modeling

| Model | Engineering scope |
| --- | --- |
| Mass & balance | Mass validity and continuity, center-of-gravity and trim response, measured/last-valid/nominal provenance. |
| Propulsion | Thrust response as a function of measured throttle, airspeed and atmospheric density. |
| Fuel | Phase-specific mission consumption, contingency and alternate profiles, reserve estimates, and observed fuel-flow/tank reconciliation. |
| Takeoff & landing | Measured runway roll, deceleration, runway-condition-dependent fitting, and out-of-domain rejection. |
| Weather & handling | Wind-vector measurement, disturbance assessment, attitude/rate continuity, command slew, and normal-load response. |

Calibration uses independent observations and holdout validation; estimates are experimental, not approved aircraft performance data.

Source: [performance model](apps/server/src/live-flight/performance-model.ts) · [performance calibration](apps/server/src/live-flight/performance-calibration.ts) · [mission fuel](apps/server/src/live-flight/fuel-mission.ts) · [handling audit](apps/server/src/live-flight/handling-audit.ts).

## Native Integration & Flight Data

### Real-Time Simulator Interface

The native C++20 plugin integrates directly with the X-Plane SDK and flight-loop callback.

- Authenticated UDP commands and telemetry, sequenced control requests, and independent source-clock and acknowledgement tracking.
- Exclusive control-ownership checks, latest-input coalescing, watchdogs, bounded feedback recovery, and verified control release.
- Simulator DataRef observation and supported request registers, native FMS/servo mode integration, and separate commanded versus observed values.
- Native telemetry capture up to **40 Hz**, subject to the actual simulator flight-loop cadence and accepted packets.

Standard X-Plane UDP remains available for baseline telemetry and supported control. Native-dependent physics flight, command readback and synchronization require a compatible native plugin. Simulator output is disabled by default.

Source: [native XPLM plugin](native/xplane-plugin) · [native bridge](apps/server/src/native/native-bridge.service.ts) · [feedback validation](apps/server/src/live-flight/feedback.ts).

### Real-World Flight Data & Recording

STRATOS supports three distinct flight-operation modes.

| Mode | Data & execution model |
| --- | --- |
| **LIVE** | Live airborne B738 data from [adsb.lol](https://www.adsb.lol/), with optional externally driven simulator synchronization. |
| **PLAN** | An independent generated mission flown through closed-loop feedback against X-Plane's flight model. |
| **REPLAY** | Supported historical ADS-B trajectory import, search and time-synchronized replay. |

Trajectory processing uses bounded live prediction and shape-preserving Hermite interpolation. External-path synchronization does not establish original aircraft controls or system state.

Server recording stores streaming `.xmc.jsonl` / `.xmc.jsonl.gz` flight packages with available source timing, sequence identity, gaps, provenance and CRC-32 integrity checks. Recorder supports timeline playback, markers, archive import and JSON/CSV export.

Source: [trajectory processing](apps/server/src/live-flight/trajectory.ts) · [flight package recorder](apps/server/src/flight-recording/flight-package.ts) · [archive processing](apps/web/src/telemetry/flightPackage.ts).

## Operations Workstation

The React/TypeScript workstation exposes flight control, mission execution, aircraft systems, and engineering observability through six task-specific workspaces.

| Workspace | Function |
| --- | --- |
| **Flight Deck** | PFD, FMA, engine and configuration readouts, 2D navigation and 3D flight-path monitoring. |
| **Dispatch** | Mission planning, active flight selection, physics flight, synchronization, historical replay, and recovery monitoring. |
| **Avionics** | Aircraft system synoptics, air-data comparison, AFCS indications, crew alerts, and configuration state. |
| **Analytics** | 76 trend channels in 32 unit-specific plot lanes, synchronized time windows, and six flight-envelope/performance panels. |
| **Recorder** | Session capture, event review, archive import, synchronized playback, and engineering export. |
| **Telemetry** | Native link health, control-loop diagnostics, packet statistics, and raw telemetry inspection. |

Analytics covers trajectory, navigation, aerodynamics, forces, propulsion, control tracking, atmosphere and systems. Performance plots include V–n references, airspeed–altitude, angle-of-attack–airspeed, engine symmetry, EGT–N1, and wind; derived metrics include energy height and lift-to-drag ratio. Trend reduction preserves extrema and discontinuities.

The **Mobile Cockpit** uses quaternion-relative device orientation and calibrated pitch/roll input, auxiliary aircraft controls and control-authority feedback over a paired connection.

### Technology

| Layer | Stack |
| --- | --- |
| Simulator & native integration | X-Plane 12 · XPLM SDK · C++20 · CMake |
| Autonomy, application & transport | TypeScript · Node.js 24 · NestJS 11 · WebSocket · UDP |
| Desktop & mobile workstation | React 19 · Vite 7 |
| Engineering & reports | Python · JSONL/GZIP · CSV |
| Build & verification | pnpm · Vitest · CTest · GitHub Actions |

## Verification

The **19-gate integrated qualification workflow** aggregates independent engineering reviews. Evidence must be tied to the same simulator build and independent training/holdout sessions where applicable.

| Gate family | Evidence reviewed |
| --- | --- |
| FC · Flight Control | Flare and touchdown, control-gain trials, wind cases, attitude and control continuity. |
| SYS · Aircraft Systems | Supported subsystem commands, control-register readback and health continuity. |
| FTC · Fault-Tolerant Control | Sensor isolation, measured residual authority, degraded-control outcomes. |
| PERF · Performance | Mass continuity, CG/trim and thrust fits, whole-mission fuel, runway performance. |
| MIS · Mission | Independent route execution, navigation and terrain evidence. |
| QA · Qualification | Landing-quality verdict, same-source test/publication identity, integrated evidence closure. |

Review outcomes are `PASS`, `FAIL`, or `UNVERIFIED`; missing evidence cannot be treated as a pass. Automated test success alone does not establish simulator flight-quality qualification.

- [Integrated qualification workflow](scripts/qualify-integrated.cjs)
- [Release identity and integrity checks](scripts/check-maturity-release.cjs)
- [Controller qualification](scripts/qualify-controller.cjs) · [Fault-control qualification](scripts/qualify-ftc.cjs) · [Weather qualification](scripts/qualify-weather.cjs)
- [Independent mission qualification](scripts/qualify-independent-mission.cjs) · [Fuel qualification](scripts/qualify-mission-fuel.cjs)
- [Continuous integration](.github/workflows/checks.yml)

## Getting Started

### Requirements

- X-Plane 12, Node.js 24, pnpm 12, and a modern desktop browser.
- Stock Laminar Research Boeing 737-800 for supported autonomous player-aircraft control.
- For native compilation: CMake 3.20+, Visual Studio C++ build tools (Windows), and the separately obtained official X-Plane SDK.

### Source Build

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps

pnpm install
Copy-Item .env.example .env

pnpm build
pnpm start:server
```

Open [http://127.0.0.1:3000/?view=desktop](http://127.0.0.1:3000/?view=desktop).

For development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals. The Vite WebSocket proxy expects the backend on port 3000.

### Simulator Configuration

Use [`.env.example`](.env.example) as the configuration template.

| Setting | Purpose |
| --- | --- |
| `XPLANE_TRANSPORT` | `udp` by default; `native` for the authenticated native plugin. |
| `XPLANE_OUTPUT_ENABLED` | `false` by default; explicitly enables control output. |
| `NATIVE_SHARED_TOKEN` | Random shared secret matching the native plugin configuration. |
| `XMC_SIM_ROOT` | X-Plane installation directory for local scenery and navigation data. |
| `XMC_TERRAIN_ROOT` | Optional local HGT elevation tile directory. |
| `XMC_FLIGHT_ARCHIVE_DIR` | Local flight package directory; default `flight-archives`. |

Build the Windows native plugin:

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install `win.xpl` into `<X-Plane 12>/Resources/plugins/XPlaneMotionController/64/` and place `controller.conf` alongside the `64` directory using the [configuration example](native/xplane-plugin/config/controller.conf.example). Match the shared secret at both ends and update the plugin and application together.

Always begin with read-only monitoring. Enable control outputs only for a separate, supervised simulator session, and keep network access limited to trusted hosts.

To use phone motion sensors, configure trusted LAN HTTPS with [`scripts/setup-iphone-https.ps1`](scripts/setup-iphone-https.ps1).

### Local Verification

```powershell
pnpm typecheck
pnpm build
pnpm test

# Native core tests (Windows; official SDK not required)
cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

CI runs the application suite on Linux and native core tests on Windows, Linux, and macOS.

### Offline Debrief

Export a JSON recording from Recorder and generate a standalone engineering report:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

## Repository Layout

```text
XMC-FlightOps/
├── apps/
│   ├── server/              # Mission logic, control, native gateway, flight evidence
│   └── web/                 # STRATOS workstation and mobile cockpit
├── packages/shared/         # Shared telemetry, mission and protocol contracts
├── native/xplane-plugin/    # XPLM integration and native control
├── analysis/                # Offline engineering reports
├── scripts/                 # Calibration, qualification, setup and integrity tooling
└── runtime/                 # Tracked Windows runtime
```

## License & Scope

Copyright © 2026 Spencer Qin. Distributed under the [PolyForm Noncommercial License 1.0.0](LICENSE), a source-available noncommercial license.

**Simulation use only.** STRATOS is an experimental aerospace-engineering and flight-simulation platform, not certified avionics, real-world dispatch, flight-training or operational flight-control software. Its models, controls and analytical results must not be used to operate actual aircraft. X-Plane is a trademark of Laminar Research; the project is independent and is not endorsed by Laminar Research.
