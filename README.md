<div align="center">

# STRATOS

**Autonomous Flight Systems & Aerospace Engineering**

Closed-loop flight simulation, guidance and control, aircraft systems engineering, and evidence-driven qualification for X-Plane 12.

[![Quality Checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
[![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-24566c)](https://www.x-plane.com/)
[![License](https://img.shields.io/badge/License-PolyForm%20NC%201.0-64748b)](LICENSE)

[Architecture](#system-architecture) · [Flight Control](#flight-autonomy) · [Engineering](#engineering-capabilities) · [Workstation](#operations-workstation) · [Verification](#verification) · [Setup](#getting-started)

</div>

STRATOS integrates autonomous mission execution, flight-control laws, fault-tolerant control, aircraft performance modeling, and real-time simulator integration. Its physics-flight controller acts on the simulated aircraft through control inputs and measured feedback; X-Plane supplies the aircraft dynamics, propulsion and wheel contact.

| Native telemetry | Live analytics | Fault catalog | Qualification |
| :---: | :---: | :---: | :---: |
| Up to **40 Hz** | **76** channels / **32** lanes | **409** candidate selectors | **19** engineering gates |

## System Architecture

```mermaid
flowchart TB
    subgraph INPUT["OPERATOR AND DATA"]
        direction LR
        DESK["Desktop workstation"]
        MOBILE["Mobile cockpit"]
        NAV["Local navdata / scenery / DEM"]
        ADSB["Live / historical ADS-B"]
    end

    subgraph APP["FLIGHT AUTONOMY · TYPESCRIPT"]
        direction TB
        GATE["Control gateway · paired sessions"]
        PLAN["Mission & profile planner"]
        SESSION["LiveSession · mode and mission lifecycle"]
        EXEC["RouteExecution · phases, FMS and authority"]
        PILOT["RoutePilot · lateral / vertical / energy control"]
        HEALTH["Air-data voter · health · residual authority"]
        REC["Recovery monitor · go-around / diversion"]
        MANUAL["Manual input controller"]
        GATE --> SESSION
        GATE --> MANUAL
        PLAN --> SESSION --> EXEC --> PILOT
        HEALTH --> PILOT
        HEALTH --> REC --> EXEC
    end

    subgraph NATIVE["SIMULATOR INTERFACE · C++20 / XPLM"]
        direction LR
        BRIDGE["Native bridge · sequence / clock / ACK"]
        GUARD["Native ownership · watchdog · readback"]
        XP["X-Plane 12 · physics / DataRefs"]
        BRIDGE -->|UDP requests| GUARD -->|Authorized inputs| XP
        XP -->|Measured state| GUARD -->|Telemetry / ACK| BRIDGE
    end

    subgraph DATA["FLIGHT DATA AND INDEPENDENT REVIEW"]
        direction LR
        ARCH["Flight packages / native route reports"]
        REVIEW["Landing · handling · systems · performance"]
        QUAL["Integrated qualification"]
        ARCH --> REVIEW --> QUAL
    end

    DESK <-->|WebSocket| GATE
    MOBILE <-->|Paired WebSocket| GATE
    NAV --> PLAN
    ADSB -->|External-path mode| SESSION
    SESSION -->|Sync / replay commands| BRIDGE
    PILOT -->|Closed-loop control requests| BRIDGE
    MANUAL -->|Paired control requests| BRIDGE
    BRIDGE -->|Observed state| HEALTH
    BRIDGE -->|Feedback / ACK| SESSION
    BRIDGE -->|Observed packets| ARCH
    SESSION -->|Route evidence| ARCH
    BRIDGE -->|Live telemetry| GATE

    classDef operator fill:#edf3f7,stroke:#52758b,color:#172b3a
    classDef core fill:#15394a,stroke:#5593b2,color:#f1f7fa
    classDef native fill:#1e293b,stroke:#94a3b8,color:#f1f5f9
    classDef evidence fill:#ecf4ee,stroke:#638c73,color:#193829
    class DESK,MOBILE,NAV,ADSB,GATE operator
    class PLAN,SESSION,EXEC,PILOT,HEALTH,REC,MANUAL core
    class BRIDGE,GUARD,XP native
    class ARCH,REVIEW,QUAL evidence
```

Deterministic mission orchestration and native control ownership remain separate from telemetry acquisition and independent review. ADS-B synchronization is distinct from physics flight.

## Flight Autonomy

### Closed-loop execution

```mermaid
sequenceDiagram
    autonumber
    participant XP as X-Plane / flight loop
    participant N as Native C++ plugin
    participant B as Native bridge
    participant S as LiveSession / execution
    participant C as RoutePilot / monitors
    participant E as Flight evidence

    loop Accepted native observations
        XP->>N: Measured aircraft state
        N->>B: Sequenced snapshot, source clock, applied control ACK
        B->>E: Record observed packet and coverage
        B->>S: Telemetry and control acknowledgement
        S->>S: Check session, freshness, clock and authority
        alt Verified advancing feedback
            S->>C: State, route progress and control interval
            C->>C: Health, guidance, envelope and recovery assessment
            C-->>S: Bounded control requests
            S->>B: Sequenced command
            B->>N: Authenticated UDP request
            N->>N: Validate ownership, interlocks and watchdog
            N->>XP: Apply authorized control inputs
            S->>E: Record mission and control evidence
        else Eligible temporary feedback interruption
            Note over S,C: Observe-only or bounded stationary hold<br/>Do not integrate missing physics intervals
        else Invalid or exhausted protection conditions
            S->>B: Stop / release request
            B->>N: Native terminal command
            S->>E: Retain interruption evidence
        end
    end
    N-->>B: Independent terminal acknowledgement
    B-->>S: Observed release status
```

### Mission lifecycle

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Preparing
    Preparing --> Active: Route / aircraft readiness

    state "Physics mission" as Active {
        direction TB
        [*] --> Takeoff
        Takeoff --> Airborne: Measured liftoff
        Airborne --> Approach: Arrival guidance
        Approach --> Flare: Terminal entry gate
        Flare --> Contact: Verified touchdown
        Contact --> Rollout: Sustained wheel support
        Rollout --> [*]: Terminal conditions satisfied
        Approach --> Recovery: Recoverable instability
        Flare --> Recovery: Eligible near-ground abort
        Recovery --> Approach: Verified recovery and new approach
    }

    Active --> Terminal: Mission reaches terminal state
    Terminal --> Handover: Eligible normal mission
    Terminal --> Stop: Runway-stop scenario
    Handover --> Complete: Native release confirmed
    Stop --> Complete: Native stop confirmed
    Preparing --> Protected: Readiness failure
    Active --> Protected: Hard protection / exhausted recovery
    Terminal --> Protected: Terminal evidence failure
    Protected --> Interrupted: Release / stop assessment
    Complete --> [*]
    Interrupted --> [*]
```

Normal missions may transition through bounded go-around attempts (up to four in eligible direct-feedback missions), recovery-route selection and verified pilot handover. Landing quality is independently assessed from measured observations, rather than inferred from successful mission termination.

## Engineering Capabilities

| Domain | Core implementation |
| --- | --- |
| **Mission & navigation** | Archive-free runway-to-runway planning; directed airway graph, AIRAC consistency, supported SID/STAR/approach legs, altitude and speed constraints, FMS integration, bounded HGT terrain corridors. [Source](apps/server/src/live-flight/mission.ts) |
| **Guidance & flight control** | Route-progress projection, lateral/vertical tracking, energy regulation, mass/configuration-dependent gain scheduling, command shaping, control authority and feedback continuity. [Source](apps/server/src/live-flight/route.ts) |
| **Precision landing** | Adaptive flare, predicted touchdown geometry, sink-rate regulation, runway reserve, independent wheel-contact sequencing, bounce recovery, derotation and coordinated reverse/spoiler/brake control. [Source](apps/server/src/live-flight/landing-precision.ts) |
| **Recovery & diversion** | Instability detection, bounded go-around circuits, runway/alternate screening, fuel and terrain checks, recovery guidance and eligible FMS restaging. [Source](apps/server/src/live-flight/recovery.ts) |
| **Fault-tolerant control** | Temporal three-source airspeed/altitude voting, common-mode veto, fault isolation, residual-authority identification, bounded control reconfiguration and degraded-mode protection. [Source](apps/server/src/live-flight/fault-control.ts) |
| **Aircraft systems** | 20 subsystem switch channels and 15 control-request registers with independent readback; aircraft health monitoring, latched faults, trim and configuration feedback. [Source](native/xplane-plugin/include/xmc/subsystem_manager.hpp) |
| **System identification** | Coupled six-state response estimation, linear/nonlinear model candidates, independent validation, gain screening, bounded simulator trials and baseline fallback. [Source](apps/server/src/live-flight/coupled-identification.ts) |
| **Performance engineering** | Mass and CG/trim continuity, thrust response, mission fuel budgeting, runway performance models and independent holdout calibration. [Source](apps/server/src/live-flight/performance-calibration.ts) |
| **Native real-time integration** | C++20 XPLM flight-loop interface, sequenced authenticated UDP, command/readback tracking, ownership interlocks, watchdogs and bounded interruption handling. [Source](native/xplane-plugin) |
| **Flight data engineering** | ADS-B trajectory reconstruction with shape-preserving Hermite interpolation; source-timed JSONL/GZIP archives, CRC-32 validation, telemetry gaps, provenance and engineering exports. [Source](apps/server/src/live-flight/trajectory.ts) |

Published procedures, terrain coverage, simulator fault availability and aircraft-system support are subject to the implemented data and model constraints. Fitted controller gains are not automatically activated.

### Flight operation modes

| Live | Plan | Replay |
| --- | --- | --- |
| Live airborne B738 ADS-B tracking with optional player-aircraft synchronization. | Independently generated mission flown against X-Plane's physics using measured feedback. | Historical ADS-B trajectory inspection, reconstruction and synchronized replay. |

External-path replay does not represent measured original aircraft controls or physical system behavior.

## Operations Workstation

| Workspace | Engineering function |
| --- | --- |
| **Flight Deck** | PFD/FMA, systems and engine indications, 2D navigation and 3D flight path. |
| **Dispatch** | Mission planning, physics execution, synchronization, replay and recovery monitoring. |
| **Avionics** | Propulsion, electrical, hydraulic, environmental, controls, gear and crew-alert synoptics. |
| **Analytics** | 76 live trend channels, common cursor, gap-preserving reduction, six envelope/performance panels. |
| **Recorder** | Flight recording, event markers, archive playback and JSON/CSV export. |
| **Telemetry** | Link health, command timing, native packet counters and raw observations. |

**Mobile Cockpit:** quaternion-relative device orientation, calibrated pitch/roll inputs, throttle, configuration controls and authority feedback through a paired session.

**Flight instrumentation:** trajectory, navigation, attitude, rates, aerodynamic forces and moments, propulsion, control readback, atmosphere and aircraft systems; V–n reference envelope, speed/altitude, AoA, engine symmetry, EGT, wind, energy height and lift-to-drag analysis.

## Verification

```mermaid
flowchart TB
    subgraph INPUT["INDEPENDENT EVIDENCE"]
        direction LR
        SRC["Source + runtime identity"]
        CI["CI and native regression records"]
        SIM["Same-build native flight reports"]
        SET["Independent training / holdout sessions"]
    end

    subgraph GATES["19-GATE ENGINEERING QUALIFICATION"]
        direction LR
        FC["FC · Flight control"]
        SYS["SYS · Aircraft systems"]
        FTC["FTC · Fault tolerance"]
        PERF["PERF · Performance"]
        MIS["MIS · Mission execution"]
        LD["QA · Landing quality"]
    end

    SRC --> VALID["Identity and evidence validation"]
    CI --> VALID
    SIM --> VALID
    SET --> VALID
    VALID --> GATES
    GATES --> QA["QA-02 · Integrated review"]
    QA --> FAIL{"Measured violation?"}
    FAIL -->|Yes| REJECT["FAIL"]
    FAIL -->|No| MISSING{"Missing required evidence?"}
    MISSING -->|Yes| UNKNOWN["UNVERIFIED"]
    MISSING -->|No| PASS["PASS"]

    classDef process fill:#15394a,stroke:#5593b2,color:#f1f7fa
    classDef pass fill:#e5f4eb,stroke:#55866b,color:#20482f
    classDef fail fill:#fbe9e9,stroke:#b96262,color:#641e1e
    classDef unknown fill:#fff2df,stroke:#b18a4a,color:#694712
    class VALID,FC,SYS,FTC,PERF,MIS,LD,QA process
    class PASS pass
    class REJECT fail
    class UNKNOWN unknown
```

Qualification requires independent, same-build simulator evidence; mission completion or automated test success alone cannot establish flight quality.

[Integrated qualification](scripts/qualify-integrated.cjs) · [Release integrity](scripts/check-maturity-release.cjs) · [Controller calibration](scripts/calibrate-controller.cjs) · [Performance calibration](scripts/calibrate-performance.cjs) · [Quality Checks](.github/workflows/checks.yml)

## Getting Started

**Requirements:** X-Plane 12, Node.js 24, pnpm 12. Supported physics flight requires the stock Laminar Research Boeing 737-800 and matching native plugin.

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps
pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open [localhost:3000/?view=desktop](http://127.0.0.1:3000/?view=desktop). For development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

### Native plugin

Windows native compilation requires CMake 3.20+, Visual Studio C++ tools and the separately downloaded X-Plane SDK.

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install `win.xpl` in `<X-Plane 12>/Resources/plugins/XPlaneMotionController/64/`. Configure [controller.conf](native/xplane-plugin/config/controller.conf.example) alongside the directory. Use matching shared tokens and `XPLANE_TRANSPORT=native` in [`.env`](.env.example). Set `XMC_SIM_ROOT` for local navigation data and optionally `XMC_TERRAIN_ROOT` for local HGT terrain tiles.

Output is disabled by default. Begin with monitoring and enable simulator controls explicitly in a separate supervised session. For phone motion sensors, configure trusted LAN HTTPS with [setup-iphone-https.ps1](scripts/setup-iphone-https.ps1).

### Build & test

```powershell
pnpm typecheck
pnpm build
pnpm test

cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

GitHub Actions runs application checks on Linux and native core tests on Linux, Windows and macOS. Native core tests do not require the official SDK.

### Offline debrief

Export a JSON recording from Recorder, then generate PDF/HTML reports:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

## Codebase

| Layer | Implementation |
| --- | --- |
| [apps/server](apps/server) | Node.js 24 · NestJS 11 · TypeScript · WebSocket/UDP · autonomy and evidence |
| [native/xplane-plugin](native/xplane-plugin) | C++20 · XPLM SDK · native control and telemetry · CMake |
| [apps/web](apps/web) | React 19 · TypeScript · Vite 7 · desktop and mobile workstation |
| [packages/shared](packages/shared) | Shared protocol, telemetry and mission contracts |
| [scripts](scripts) · [analysis](analysis) | Calibration, qualification, integrity checks and Python reports |

## License

Copyright © 2026 Spencer Qin. [PolyForm Noncommercial License 1.0.0](LICENSE).

**Simulation use only.** STRATOS is not certified avionics, dispatch, flight-training or real-world flight-control software. X-Plane is a trademark of Laminar Research; this project is independent and not endorsed by Laminar Research.
