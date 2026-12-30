<div align="center">

<img src=".github/assets/stratos-banner.svg" alt="STRATOS Flight Autonomy & Avionics Operations" width="540" />

[Quality Checks](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fhwspen7%2Fxplane-motion-controller%2Factions%2Fworkflows%2Fchecks.yml)
[STRATOS Platform](https://www.google.com/search?q=apps%2Fweb%2Fsrc%2FApp.tsx)
[X-Plane 12](https://www.google.com/search?q=native%2Fxplane-plugin%2FCMakeLists.txt)
[C++20 Native](https://www.google.com/search?q=native%2Fxplane-plugin%2Finclude%2Fxmc%2Fprotocol.hpp)
[TypeScript 5](https://www.google.com/search?q=package.json)
[18-Gate Qualification](https://www.google.com/search?q=tools%2Fqualification%2Fqualify-integrated.cjs)
[License](https://www.google.com/search?q=LICENSE)

**Full-Stack Autonomous Flight Control, System Identification, Fault-Tolerant Guidance & Avionics Operations Platform for X-Plane 12**

</div>

## Overview

**STRATOS** is an end-to-end flight autonomy, closed-loop control, avionics systems engineering, and flight-data verification platform for **X-Plane 12**. It unifies four tightly integrated layers:

* **Native C++20 XPLM4 Plugin (`native/xplane-plugin/`)** running inside the simulator flight loop (\~40 Hz native sampling, shared-secret authenticated UDP Protocol v7, watchdog & control-authority guards, and on-plugin 4D FOQA risk analysis).

* **NestJS 11 Autonomy & Telemetry Server (`apps/server/`)** implementing closed-loop lateral/vertical/energy guidance, coupled 6-state system identification, adaptive flare and rollout control, autonomous go-around and diversion, triple-redundant air-data voting, and CRC-32 flight data archiving.

* **React 19 + Three.js Quiet-Dark Glass Cockpit (`apps/web/`)** combining desktop flight operations (76-channel / 32-partition telemetry trends, systems health, dispatch, recorder) with a gimbal-lock-free quaternion iPhone mobile yoke.

* **Conjunctive Engineering Verification Toolchain (`tools/`, `analysis/`)** enforcing 18 conjunctive qualification gates across 14 flight-test roles, cryptographic `BUILD-MANIFEST.json` release verification, and offline Python PDF/HTML engineering debriefs.

## System Architecture

### 1. End-to-End Real-Time Control & Telemetry Topology

```
flowchart LR
  subgraph Mobile["Mobile Cockpit (iPhone / HTTPS)"]
    IMU["DeviceOrientation IMU\nQuaternion Conjugation"]
    YOKE["Soft-Center Yoke\nB787 PFD & Levers"]
    IMU --> YOKE
  end

  subgraph Desktop["STRATOS Desktop Workspace (React 19 + Three.js)"]
    FD["Flight Deck & 3D Attitude"]
    DISP["Dispatch & Route Planner"]
    AV["Avionics & System Topology"]
    ANA["76-Ch / 32-Panel FOQA Analytics"]
    REC["Flight Recorder & Archives"]
  end

  subgraph Server["NestJS 11 Autonomy & Telemetry Hub"]
    GW["WebSocket Gateway\n23 Real-Time Channels"]
    TQ["LatestThrottleQueue\n95ms Coalescing / Urgent Idle"]
    AUTO["RoutePilot · RouteExecution\nLiveSession · RecoveryMonitor"]
    FDR["Streaming JSONL/GZIP\nCRC-32 Archiver (~40 Hz)"]
    DB["SQLite Flight Catalog\nAirfields · DEM · NavData"]
  end

  subgraph Native["X-Plane 12 Native Plugin (C++20 XPLM4 · Protocol v7)"]
    LOOP["Flight-Loop Callback\nWatchdog · Pause · Trim Guards"]
    RISK["On-Plugin 4D FOQA Kernel\nHandling · Prop · Sys · Approach"]
    IO["200+ DataRefs · 6-DOF Forces\n20 Subsystem & 15 Control Readbacks"]
    LOOP --> IO
    LOOP --> RISK
  end

  YOKE <-->|WSS / Socket.IO| GW
  Desktop <-->|WebSocket| GW
  GW --> TQ --> LOOP
  AUTO <-->|Shared-Secret UDP v7| LOOP
  IO -->|Monotonic us Frames| GW
  IO --> FDR
  AUTO <--> DB

```

### 2. Closed-Loop Autonomy, Fault-Tolerant Control & Recovery Flow

```
flowchart LR
  PLAN["Independent Mission Planning\nAirways · Local SID/STAR/APPCH\nDEM Terrain Corridor & MORA"]
  VOTE["TMR Air-Data Voting\nPilot · Copilot · Standby\nFault Isolation & Common-Mode"]
  SYSID["6-State Coupled System ID\nGain Scheduling · Rate Limits\nTrain/Holdout Gain Screening"]
  GUIDE["Closed-Loop Guidance\nLateral · Vertical · Energy\nNative AP & FMS Readback"]
  LAND["Precision Approach & Flare\nPredictive Touchdown · Sink Rate\nWheel Contact · Derotation · Brakes"]
  REC["Autonomous Recovery\nUnstable Approach · Go-Around <= 4\nAlternate Screening · RecoveryFms"]
  HAND["Verified Pilot Handover\nControl Authority Release\nIndependent Readback Check"]

  PLAN --> GUIDE
  VOTE --> SYSID --> GUIDE --> LAND --> HAND
  VOTE -.->|Degraded Mode / FTC| GUIDE
  LAND -.->|Unstable / Bounce| REC --> GUIDE

```

### 3. Conjunctive 18-Gate Qualification & Release Integrity Pipeline

```
flowchart LR
  ARCH["CRC-32 Flight Archives\n.xmc.jsonl.gz + Sim Reports"]
  ROLES["14 Flight-Test Evidence Roles\nNormal · Weather · Systems · Health\nFTC · Perf · Fuel · Gain · Mission"]
  GATES["18 Conjunctive Gates\nFC-01..04 · SYS-01..03 · FTC-01..03\nPERF-01..05 · MIS-01..02 · QA-01"]
  HASH["Cryptographic Preflight\nBUILD-MANIFEST.json SHA-256\nwin.xpl & Exact Git Commit"]
  OUT["Qualified Runtime Release\n+ Standalone PDF / HTML Debrief"]

  ARCH --> ROLES --> GATES --> HASH --> OUT

```

## Core Engineering Capabilities (11 Technical Domains)

### 01. Autonomous Flight Control

Core modules: `RoutePilot`, `RouteExecution`, `LiveSession` (`apps/server/src/live-flight/`).

| Capability | Engineering Implementation | 
| ----- | ----- | 
| **Closed-Loop Flight Control** | Real-time simulator feedback control driven by live aerodynamic, inertial, and actuator telemetry | 
| **Flight Phase Management** | Deterministic flight-phase recognition and phase transition state machine | 
| **Lateral Guidance** | Cross-track error regulation, course intercept, and runway-aligned lateral tracking | 
| **Vertical Guidance** | Altitude capture, climb/descent scheduling, and vertical path tracking | 
| **Energy Management** | Coordinated airspeed, altitude, sink-rate, and thrust allocation | 
| **Native Autopilot Integration** | Direct native autopilot mode interfacing, capture verification, and ownership enforcement | 
| **FMS Integration** | Route loading, active leg sequencing, altitude constraint tracking, and flight-plan management | 
| **Flight Control Authority** | Explicit control-authority arbitration, engagement gating, and safe release | 
| **Pilot Handover** | Independent verification before returning full manual control authority to the pilot | 

### 02. Flight Control Laws & System Identification

Core modules: `coupled-identification.ts`, `coupled-screening.ts`, `gain-screening.ts`, `gain-trial.ts`, `response-identification.ts`.

* **Gain Scheduling**: Dynamic gain scheduling across airspeed, aircraft mass, and flap configuration regimes (e.g., `clean/180-250/60-72t`).

* **Command Shaping**: Control command smoothing and actuator rate limiting to suppress structural/control-surface excitation.

* **Multi-Axis Coupled Dynamics ID**: Six-state local observational response model fitting across longitudinal and lateral axes.

* **Linear & Nonlinear Candidate Fitting**: Validates sparse nonlinear interaction candidates against linear baselines while rejecting unobservable quiet data.

* **Bounded Gain Trials & Fallback**: Strict train vs. holdout dataset separation (`tools/calibration/calibrate-controller.cjs`, `create-gain-trial.cjs`, `review-gain-trial.cjs`), bounded candidate gain trials, and automatic fallback to the baseline controller if independent validation fails.

### 03. Precision Approach, Landing & Rollout

Core modules: `guidance-shaping.ts`, `terminal-longitudinal.ts`, `terminal-motion.ts`, `landing-precision.ts`, `landing-qualification.ts`, `landing-rollout-evidence.ts`, `gear-evidence.ts`, `exit-guidance.ts`.

| Capability | Engineering Implementation | 
| ----- | ----- | 
| **Adaptive Flare Control** | Variable-cadence flare blending propagating live approach height, station, speed, and VSI without resetting to nominal | 
| **Predictive Touchdown** | Continuous touchdown station and contact-time prediction with offline residual calibration (`contact-prediction-calibration.ts`) | 
| **Sink-Rate Regulation** | Closed-loop vertical-speed regulation prior to main-gear touchdown | 
| **Precision Approach** | Runway-relative longitudinal/lateral positioning, crosswind blend, and vertical path correction | 
| **Runway Reserve Estimation** | Real-time remaining runway length and stopping-distance margin prediction | 
| **Wheel Contact Verification** | Independent per-wheel landing-gear contact sequence and strut-force evidence verification | 
| **Bounce Detection** | Post-contact bounce detection with bounded recovery vs. go-around decision logic | 
| **Derotation Control** | Controlled nose-gear lowering pitch-rate regulation after main-wheel touchdown | 
| **Reverse-Thrust Coordination** | Coordinated thrust-reverser deployment, speedbrake/spoiler actuation, and wheel braking | 
| **Deceleration Feedback** | Closed-loop rollout braking driven by measured ground deceleration | 
| **Landing Qualification** | Independent post-landing quality audit with measured touchdown evidence and structured failure reporting | 

### 04. Autonomous Recovery & Diversion

Core modules: `RecoveryMonitor`, `NormalRecoveryMonitor`, `RecoveryFms` (`recovery.ts`, `recovery-fms.ts`, `recovery-flight-evidence.ts`, `recovery-terrain-evidence.ts`).

* **Unstable Approach Detection & Auto Go-Around**: Continuous approach-gate monitoring triggering autonomous go-around execution with dedicated flap/thrust scheduling.

* **Bounded Multi-Go-Around Management**: Normal simulated missions support up to **four bounded go-around cycles** before escalating to diversion.

* **Alternate Runway Screening**: Selects alternate airports/runways based on remaining fuel, wind components, aircraft health status, and runway geometry.

* **Isolated Recovery FMS & Evidence Audit**: Generates dedicated recovery trajectories, loads and independently reads back updated FMS legs, isolates nominal vs. recovery route state, and enforces independent recovery-evidence review.

### 05. Fault-Tolerant Flight Control

Core modules: `air-data.ts`, `fault-control.ts`, `control-authority.ts`, `aircraft-health.ts`, `health-continuity.ts`, `ftc-qualification.ts`, `packages/shared/src/failures.ts`.

| Capability | Engineering Implementation | 
| ----- | ----- | 
| **Sensor Redundancy** | Multi-source indicated airspeed and barometric altitude observation (`pilot`, `copilot`, `standby`) | 
| **Sensor Voting** | Triple-modular-redundancy (TMR) median/pair consensus (`consistent` / `isolated` / `ambiguous` / `unavailable`) | 
| **Fault Isolation** | Automatic identification and isolation of single disagreeing pitot/static instruments | 
| **Common-Mode Detection** | Detection of correlated multi-channel air-data anomalies | 
| **Residual Control Authority** | Online identification of remaining effective control authority under degraded actuators | 
| **Control-Law Reconfiguration** | Bounded control-law adaptation based on measured aircraft response | 
| **Degraded Flight Modes** | Structured capability degradation management and envelope tightening | 
| **Fault Persistence** | Retains confirmed fault state across transient telemetry dropouts | 
| **Failure Injection** | Cross-language SHA-digested catalog (`d4ff9fca46cc`) with **409 candidate simulator failure selectors** across 11 flight stages and 7 trigger conditions | 

> **Scope Note**: The source tree defines 409 candidate simulator failure selectors. Actual injectability depends on the X-Plane 12 runtime and specific aircraft model, and does not imply autonomous recovery across all 409 failure modes.

### 06. Aircraft Systems Engineering

Core modules: `subsystem-audit.ts`, `control-readback.ts`, `native/xplane-plugin/include/xmc/subsystem_manager.hpp`, `route_controls.hpp`.

* **Full-Aircraft Subsystem Coverage**: Electrical buses & dual generators, dual hydraulic pumps/PTU/fluid/pressure, engines & fuel, cabin pressurization/ECS, pitot/wing anti-ice, primary/secondary flight control surfaces, landing gear, and continuous aircraft health monitoring.

* **Closed-Loop Request vs. Readback Distinction**: Tracks **20 native subsystem switch request/readback channels** and **15 hardware control request registers** (`roll`, `pitch`, `yaw`, `throttle`, `leftBrake`, `rightBrake`, `parkingBrake`, `flapHandle`, `speedbrake`, `gearHandle`, and 5 exterior lighting circuits), explicitly distinguishing **`requested`**, **`matched`**, **`mismatched`**, **`unavailable`**, and **`inhibited`** states rather than merely displaying passive gauges.

### 07. Navigation, Mission Planning & Terrain Analysis

Core modules: `mission.ts`, `mission-preparation.ts`, `mission-execution.ts`, `published-route.ts`, `nav-data.ts`, `terrain-corridor.ts`, `scenery-coverage.ts`, `apps/server/data/`.

| Capability | Engineering Implementation | 
| ----- | ----- | 
| **Independent Mission Planning** | Full origin-to-destination mission generation without relying on historical ADS-B tracks | 
| **Airway Network Routing** | Directed airway-graph pathfinding across bundled navigation data | 
| **Published Procedures** | Parsing and execution of a validated local subset of SID, STAR, and APPCH procedures | 
| **Navigation Data Parsing** | X-Plane nav-data ingestion with AIRAC cycle consistency verification | 
| **Runway Geometry** | Runway threshold coordinates, true/magnetic bearings, length, and slope parsing | 
| **Terrain Corridor Analysis** | Local DEM-based route terrain-corridor screening and clearance evaluation | 
| **MORA Constraints** | Minimum Off-Route Altitude constraint enforcement along planned legs | 
| **Alternate Planning** | Enroute and destination alternate airport/runway screening | 
| **FMS Plan Processing** | Native route-file generation, FMS leg upload, and readback verification | 

> **Scope Note**: Published procedure support covers an explicitly bounded and verified local subset of SID, STAR, and approach procedures; it does not claim arbitrary global procedure coverage or certified real-world obstacle clearance.

### 08. Aircraft Performance Modeling

Core modules: `performance-model.ts`, `performance-calibration.ts`, `fuel-mission.ts`, `climb-profile.ts`, `ground-motion.ts`, `runway-audit.ts`.

* **Mass & Balance**: Continuous aircraft mass verification alongside center-of-gravity (% MAC) and elevator-trim response modeling.

* **Propulsion & Fuel Budget**: Thrust and fuel-burn models with 5-phase (`taxi`, `climb`, `cruise`, `descent`, `approach`) remaining-distance and fuel-budget accounting, including alternate and reserve fuel.

* **Ground & Runway Performance**: Takeoff roll acceleration analysis, landing deceleration physics, and runway surface friction/braking evaluation.

* **Independent Calibration**: Model fitting and holdout validation via `tools/calibration/calibrate-performance.cjs` and `tools/qualification/qualify-mission-fuel.cjs` (calibrated coefficients require qualified simulator measurement reports).

### 09. Native Simulator Integration & Real-Time Control

Core modules: `native/xplane-plugin/` (20 C++20 headers, 13 sources, 8 XPLM SDK stubs, 9 CTest suites), `apps/server/src/native/`, `apps/server/src/control/latestThrottleQueue.ts`, `apps/web/src/input/`.

* **C++20 Native XPLM4 Plugin**: Direct X-Plane DataRef read/write inside the real-time flight-loop callback supporting up to **\~40 Hz** native sampling.

* **Authenticated Protocol v7**: Shared-secret authenticated UDP wire protocol with strict key allow-listing (fail-closed), command sequence numbers, independent simulator vs. server clocks, command ACK (`lastAckSequence`), and out-of-order/stale packet detection.

* **Safety Watchdog & Ownership Guards**: `pause_guard`, `flight_input_guard`, `trim_controller`, and `latest_control` enforce watchdog timeouts, control-ownership conflict detection, and safe abort/release.

* **Low-Latency Input Pipeline**: Gimbal-lock-free quaternion mobile yoke ($q_{\text{rel}} = q_0^* \otimes q$, `60°` roll / `35°` pitch soft-center curve) paired with `LatestThrottleQueue` (`95 ms` coalescing with urgent `idle 0%` bypass) and wire-level latency diagnostics (`loopHz`, `maximumInputGapMs`, `maximumApplyUs`, `controlAgeMs`).

* **Headless Cross-Platform CTest**: Custom 8-header XPLM4 SDK stubs allow all 9 C++ unit test suites to build and run on Linux, macOS, and Windows CI without X-Plane installed.

### 10. Flight Data Engineering & Reconstruction

Core modules: `apps/server/src/flight-recording/`, `apps/web/src/telemetry/`, `apps/web/src/components/{analytics,recorder}/`, `analysis/flight_report.py`.

| Capability | Engineering Implementation | 
| ----- | ----- | 
| **ADS-B Integration** | Live ADS-B directory synchronization (with multi-console lock) and historical ADS-B replay | 
| **Trajectory Reconstruction** | Shape-preserving Hermite interpolation for irregularly sampled flight tracks | 
| **Data Acquisition & Archiving** | Continuous \~40 Hz native telemetry capture streamed into `.xmc.jsonl.gz` archives | 
| **Data Integrity** | CRC-32 checksum verification across flight packages and strict schema validation | 
| **Time-Series Analysis** | **76 telemetry trend channels** across **32 plot partitions** with min-max extrema-preserving downsampling | 
| **3D Reconstruction** | Three.js WebGL 3D attitude model and 3D flight-path reconstruction (`FlightScene3D.tsx`) | 
| **Frequency-Domain Analysis** | Input power spectral density (PSD) and frequency-response analysis | 
| **Control Response Analysis** | Step response, overshoot, settling time, and command-to-response lag diagnostics | 
| **In-Browser System ID** | Discrete 2nd-order ARX model fitting ($y[k] = c + a y[k-1] + b y[k-2] + d u[k-1]$) on Roll/Pitch/Yaw (`identification.ts`) | 
| **Comparative Flight Analysis** | Multi-flight metric, runway-relative rollout, and matched-command trajectory comparison (`routeComparison.ts`, `navigationStudy.ts`) | 
| **Engineering Reports** | JSON/CSV export plus schema-validated offline Python Matplotlib **PDF / HTML** reports (`analysis/flight_report.py`) | 

> **Workspace Navigation Status**: All 23 server WebSocket channels (flight control, live ADS-B sync, dispatch/route/go-around, replay, and FDR recording/export) are wired into the current desktop and mobile UI. Advanced offline-archive analysis views (`FlightReconstruction.tsx`, `EngineeringReview.tsx`, `FlightStudies.tsx`, `AnalysisTools.tsx` in `apps/web/src/components/recorder/`) remain complete and tested in source, but are not yet re-mounted into the redesigned `OperationsSuite` navigation bar and are therefore documented as source-level engineering modules pending UI re-attachment.

### 11. Flight Qualification & Engineering Verification

Core modules: `tools/qualification/`, `tools/calibration/`, `.github/workflows/checks.yml`, `.github/workflows/publish-windows-native.yml`.

* **18 Conjunctive Qualification Gates (`tools/qualification/qualify-integrated.cjs`)**: Evaluates `FC-01..04`, `SYS-01..03`, `FTC-01..03`, `PERF-01..05`, `MIS-01..02`, and `QA-01` across **14 independent flight-test evidence roles** (`normal`, `weather`, `systems`, `health`, `ftc`, `performanceTrain/Holdout`, `fuelTrain/Holdout`, `gainTrain/Holdout/Baseline/Trial`, `mission`). All gates are conjunctive—any missing, malformed, or failed independent reviewer verdict blocks promotion (`UNVERIFIED` / `FAIL`).

* **Cryptographic Release Preflight (`tools/qualification/check-maturity-release.cjs`)**: Validates `runtime/BUILD-MANIFEST.json` SHA-256 and CRC-32 digests across the installed `win.xpl` plugin binary, server/web bundles, and exact Git source revision.

* **Automated Multi-OS CI**: Enforces strict TypeScript typecheck, full monorepo builds, 770+ Vitest/Node unit and regression tests, integrated qualification self-tests, and CMake/CTest native C++ verification across Ubuntu, macOS, and Windows.

## Repository Structure

```
xplane-motion-controller/
├── apps/
│   ├── web/                        # STRATOS React 19 + TypeScript desktop & mobile cockpit
│   │   └── src/
│   │       ├── components/         # Feature domains: flight-deck, dispatch, avionics, analytics, recorder, workspace, mobile
│   │       ├── input/              # Quaternion orientation & virtual yoke kinematics
│   │       ├── hooks/              # Telemetry history, device orientation & controller hooks
│   │       ├── network/            # WebSocket session & 23-channel control transport
│   │       ├── telemetry/          # Downsampling, 76-ch trends, ARX ID, engineering lab & archive store
│   │       ├── styles/             # Quiet-Dark obsidian + Avionics Ice Blue stylesheets
│   │       └── views/              # Top-level DesktopMonitor & MobileCockpit views
│   └── server/                     # NestJS 11 WebSocket gateway, UDP/native bridge & autonomy engine
│       ├── data/                   # Compressed worldwide airfields & airlines datasets
│       └── src/
│           ├── settings.ts         # Runtime configuration & environment parsing
│           ├── control/            # LatestThrottleQueue & auxiliary control services
│           ├── flight-recording/   # CRC-32 .xmc.jsonl.gz FDR packager & recorder
│           ├── live-flight/        # RoutePilot, 6-state ID, adaptive flare, TMR voting, FTC, recovery & qualification
│           ├── native/             # C++20 XPLM4 native bridge & Protocol v7 parser/encoder
│           ├── transport/          # Socket.IO gateway, session rejoin & local auto-pairing
│           └── xplane/             # X-Plane UDP packet & telemetry adapters
├── packages/
│   └── shared/                     # Canonical telemetry schemas, 409-selector failure catalog & incident contracts
├── native/
│   └── xplane-plugin/              # C++20 XPLM4 native plugin, 4D FOQA kernel, SDK stubs & 9 CTest suites
├── analysis/                       # Offline Python PDF/HTML flight debrief report generator
├── runtime/                        # Packaged Windows runtime & SHA-256 verified win.xpl plugin
└── tools/                          # Engineering verification, calibration & ops toolchain
    ├── qualification/              # 18-gate integrated qualification, physics feedback & release checks
    ├── calibration/                # Coupled gain screening, aerodynamic calibration & trial review
    └── ops/                        # iPhone LAN HTTPS setup, airfield DB builder & plugin installer

```

## Quick Start & Verification

### Prerequisites

* **Node.js 24+** (`node:sqlite` support) and **pnpm 10+**

* **X-Plane 12** (for live simulator operations)

* **CMake + C++20 compiler** (for building the native XPLM4 plugin)

* **Python 3.10+** (for offline PDF/HTML debrief reports)

### Run Development Stack

```
pnpm install
pnpm build
pnpm dev:server
# In a second terminal:
pnpm dev:web

```

### Mobile Cockpit (iPhone LAN HTTPS)

```
.\tools\ops\setup-iphone-https.ps1 -LanIp 192.168.1.10

```

### Full Verification & Qualification Suite

```
# TypeScript strict typecheck, full monorepo build & unit/regression tests
pnpm typecheck
pnpm build
pnpm test

# Integrated 18-gate qualification, release preflight & installer tests
node --test tools/qualification/qualify-integrated.test.cjs
node tools/qualification/check-maturity-release.cjs --self-test
node --test tools/ops/install-live-flight.test.cjs

# Native C++20 XPLM4 CTest suite
cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure

```

### Offline Engineering Debrief (Python)

```
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.python.json --output flight-report.pdf --html flight-report.html

```

## Configuration

| Variable | Default | Purpose | 
| ----- | ----- | ----- | 
| `PORT` | `3000` | NestJS WebSocket & HTTP server port | 
| `XPLANE_HOST` | `127.0.0.1` | X-Plane 12 simulator host address | 
| `XPLANE_UDP_PORT` | `49000` | X-Plane standard UDP command port | 
| `NATIVE_BRIDGE_HOST` | `127.0.0.1` | Native XPLM4 plugin loopback bind address | 
| `NATIVE_BRIDGE_PORT` | `49010` | Protocol v7 UDP telemetry & control port | 
| `XMC_HISTORY_DIR` | `./flight-history` | SQLite worldwide flight index directory | 
| `XMC_ARCHIVE_DIR` | `./flight-archives` | CRC-32 `.xmc.jsonl.gz` FDR package directory | 

## License

Released under the [MIT License](https://www.google.com/search?q=LICENSE).