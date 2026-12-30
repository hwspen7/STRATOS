<div align="center">

# STRATOS

**Autonomous Flight Control & Aerospace Engineering**

An integrated flight-autonomy, aircraft systems, and engineering platform for X-Plane 12.

[![Quality Checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
[![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-24566c)](https://www.x-plane.com/)
[![License](https://img.shields.io/badge/License-PolyForm%20NC%201.0-64748b)](LICENSE)

</div>

STRATOS is the flight engineering environment of **XMC-FlightOps**, integrating independent mission planning, deterministic guidance and control, fault-tolerant aircraft management, native simulator integration and engineering verification.

In **physics-driven flight**, STRATOS computes control inputs and manages the mission while X-Plane determines aircraft motion, propulsion response and ground contact. Unlike external trajectory synchronization, this mode produces measured aircraft response that can be evaluated for control performance, landing quality and mission outcome.

## System Architecture

The application coordinates missions and control decisions; a C++20 XPLM plugin mediates native aircraft inputs and returns observed simulator state. Evidence acquisition and review are separate from control execution.

```mermaid
flowchart TB
    subgraph I["OPERATOR INTERFACE"]
        direction LR
        D["Desktop workstation"]
        M["Mobile cockpit"]
    end
    subgraph A["MISSION AND FLIGHT AUTONOMY"]
        direction TB
        G["WebSocket gateway · paired sessions"]
        P["Mission planner · route and profile"]
        S["LiveSession · mission lifecycle"]
        E["RouteExecution · flight phases and FMS"]
        C["RoutePilot · guidance and control"]
        H["State monitoring · air data and authority"]
        R["Recovery decisions"]
        G --> S
        P --> S --> E --> C
        H --> C
        H --> R --> E
    end
    subgraph N["NATIVE SIMULATOR INTEGRATION"]
        direction LR
        B["Native bridge · protocol and timing"]
        X["C++20 plugin · ownership and readback"]
        F["X-Plane 12 · flight dynamics"]
        B -->|Control requests| X -->|Authorized inputs| F
        F -->|Measured response| X -->|Telemetry and ACK| B
    end
    subgraph V["FLIGHT DATA AND EVIDENCE"]
        direction LR
        T["Flight packages and route reports"]
        Q["Independent engineering review"]
        W["Integrated qualification"]
        T --> Q --> W
    end
    D <-->|WebSocket| G
    M <-->|Paired session| G
    NAV["Local navdata / scenery / elevation"] --> P
    ADSB["Live and historical ADS-B"] -->|External path| S
    C -->|Physics-flight requests| B
    S -->|Synchronization or terminal request| B
    G -->|Manual control requests| B
    B -->|Simulator observations| H
    B -->|Timing and acknowledgement| S
    B -->|Live observations| G
    B -->|Recorded packets| T
    S -->|Mission evidence| T

    classDef interface fill:#edf3f7,stroke:#66859a,color:#1c3040
    classDef control fill:#15394a,stroke:#5593b2,color:#f0f6fa
    classDef native fill:#26384a,stroke:#8297aa,color:#f1f5f9
    classDef evidence fill:#eaf3ec,stroke:#729581,color:#244432
    class D,M,G,NAV,ADSB interface
    class P,S,E,C,H,R control
    class B,X,F native
    class T,Q,W evidence
```

`LiveSession` manages mission lifecycle, `RouteExecution` coordinates flight phases and FMS guidance, and `RoutePilot` computes closed-loop controls. Sensor voting, aircraft health, residual authority and recovery monitors inform these decisions. Manual input, autonomous physics flight and external-path playback have distinct control-ownership paths.

## Flight Autonomy

### Mission planning and flight management

An independent mission starts with runways resolved from installed scenery. The planner generates synthetic geometry or searches a directed local airway network with AIRAC consistency, altitude bands and enroute MORA constraints. Supported published SID, STAR and approach legs use typed waypoint identities, procedure transitions, altitude and speed constraints. The resulting flight profile contains runway-relative geometry, climb and descent references, speed schedules and primary/alternate route identity.

Optional local HGT elevation tiles provide bounded primary/alternate terrain-corridor checks, rejecting missing or void coverage. Native FMS loading and leg readback confirm the guidance plan and detect diverged profiles. Published procedures are limited to the supported local-data subset; elevation screening does not certify obstacle clearance.

### Closed-loop guidance and control

The controller commands simulated aircraft inputs rather than positions. Lateral guidance follows route progress and runway alignment, vertical guidance tracks climb/descent and approach profiles, and energy management coordinates measured airspeed, altitude, flight-path error, sink and thrust. Airspeed, mass and configuration drive gain scheduling and envelope targets; bounded shaping limits abrupt actuator commands.

Native feedback must pass sequence, source-clock, acknowledgement and ownership checks before the controller integrates a new interval. Supported native autopilot/FMS modes require verified capture before taking authority. Invalid observations lead to bounded recovery where eligible or a protective stop, not extrapolated physics.

```mermaid
sequenceDiagram
    autonumber
    participant X as X-Plane flight model
    participant N as Native plugin
    participant B as Native bridge
    participant S as Mission execution
    participant C as Flight controller
    participant V as Evidence recorder

    loop Native feedback observations
        X->>N: Aircraft state and control readback
        N->>B: Timestamped snapshot, sequence, applied ACK
        B->>V: Capture observed sample
        B->>S: Deliver state and acknowledgement
        S->>S: Validate clock, freshness and ownership
        alt Valid advancing feedback
            S->>C: State, route reference, measured interval
            C->>C: Guidance, health, envelope and recovery
            C-->>S: Bounded control demand
            S->>B: Send sequenced request
            B->>N: Authenticated command
            N->>X: Apply authorized inputs
            S->>V: Record control and mission evidence
        else Temporary eligible interruption
            Note over S,C: Bounded observation or stationary hold
        else Invalid state or protection failure
            S->>B: Request protective termination
            B->>N: Stop / release
            S->>V: Record interrupted outcome
        end
    end
    N-->>B: Independent terminal acknowledgement
    B-->>S: Observed release status
```

### Approach, landing and recovery

Terminal guidance combines runway-referenced approach correction, adaptive flare entry, measured sink-rate feedback, touchdown prediction and near-ground energy compensation. Independent main- and nose-wheel observations govern touchdown, bounce assessment and rate-damped derotation. Stopping-margin estimates and measured deceleration guide coordinated reverse thrust, spoilers and brakes, with deployment readback and reverse-stow protection.

Eligible unstable approaches can initiate autonomous go-around and recovery. Normal direct-feedback missions support up to four bounded circuits, subject to measured fuel and flight conditions. Candidate runways and alternate routes are screened against available wind, aircraft health, fuel, geometry and terrain; recovery FMS staging and attempt-specific evidence preserve the integrity of rerouting.

Normal missions reach a verified low-speed arrival-runway state and return control to the pilot. Specialist fault and gain-trial missions use distinct runway-stop criteria. Either terminal outcome requires independent native acknowledgement.

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Preparing
    Preparing --> Mission: Readiness verified

    state "Closed-loop physics mission" as Mission {
        [*] --> Takeoff
        Takeoff --> Enroute: Observed liftoff
        Enroute --> Approach: Arrival guidance
        Approach --> Flare: Terminal entry
        Flare --> Contact: Measured touchdown
        Contact --> Rollout: Verified wheel support
        Rollout --> [*]: Terminal readiness
        Approach --> Recovery: Eligible instability
        Flare --> Recovery: Eligible go-around
        Recovery --> Approach: Verified airborne recovery
    }

    Mission --> Terminal: Execution complete
    Terminal --> Handover: Normal mission
    Terminal --> RunwayStop: Specialist scenario
    Handover --> Completed: Release acknowledged
    RunwayStop --> Completed: Stop acknowledged
    Preparing --> Protected: Readiness failure
    Mission --> Protected: Hard protection or exhausted recovery
    Terminal --> Protected: Terminal evidence failure
    Protected --> Interrupted: Release assessed
    Completed --> [*]
    Interrupted --> [*]
```

The landing reviewer derives touchdown dynamics, contact order, rollout performance, runway use and terminal acknowledgement from raw observations. A completed mission is not automatically a qualified landing.

## Aircraft Systems and Flight Engineering

### Fault-tolerant control

Temporal three-source airspeed and barometric-altitude voting, attitude-disagreement monitoring and common-mode veto distinguish inconsistent sensors from usable observations. Isolation and recovery require sustained evidence; confirmed system faults are retained across unavailable telemetry.

The residual-authority estimator identifies local control-surface and angular response from measured inputs, with excitation and independent validation checks. The fault controller uses observed authority to select bounded gain adjustments, degraded guidance limits, integrator inhibition, autopilot release or protective termination.

The failure catalog defines **409 candidate simulator fault selectors**, with runtime availability, explicit selector ownership, scheduled fault injection and independent readback. Representative scenarios exercise isolation, degradation and recovery without assuming universal fault tolerance.

### Aircraft subsystem engineering

The native interface supports **20 subsystem switch channels** and **15 control-request registers**, distinguishing matched, mismatched, unavailable and inhibited observations. Supported normal startup and configuration requests span electrical, hydraulic, fuel, environmental and anti-ice systems; trim and flight controls remain subject to ownership and response checks. Engine behavior, aircraft health, surface response, gear, wheel support and reverse deployment are observed separately from requests. Register readback is not treated as proof of physical subsystem output.

### Flight dynamics identification and control-law calibration

Passive response identification includes a coupled six-state local model of body-axis velocities and angular rates:

$$
\mathbf{x}=[u,v,w,p,q,r]^{\mathsf T},
\qquad \dot{\mathbf{x}}\approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi),
$$

The feature vector incorporates measured control inputs and attitude; nonlinear candidates add aileron–rudder and elevator–throttle interaction terms. The local observational fit does not replace X-Plane’s flight dynamics.

Candidate models must pass excitation, continuity, domain and held-out accuracy checks. Gain candidates are screened against the baseline before any explicitly opted-in, source-bound simulator trial.

```mermaid
flowchart LR
    A["Measured response"] --> B["Local regime / feature extraction"]
    B --> C["Linear & nonlinear fits"]
    C --> D{"Independent validation"}
    D -->|Reject| X["No candidate promotion"]
    D -->|Accept| E["Baseline / candidate screening"]
    E --> F["Bounded simulator gain trial"]
    F --> G{"Independent trial review"}
    F -->|Abort| H["Baseline fallback"]
    G -->|Evidence accepted| J["Reviewed calibration result"]
    G -->|Failed / incomplete| X
```

Trial gains use bounded ramps with latched abort and baseline fallback. Fitted gains are never promoted automatically.

### Aircraft performance modeling

Performance estimation uses mass, CG/trim, measured thrust response, density, airspeed and runway observations. Mass continuity distinguishes measured, last-valid and nominal values; CG/trim and thrust fits are checked against independent observations, with inaccurate or out-of-domain estimates rejected.

The fuel model accounts for phase consumption, contingency, alternate profiles and reserves; recorded fuel flow and tank changes support whole-mission calibration. Runway models evaluate measured takeoff roll, deceleration and surface-condition-specific fits. Weather and handling audits retain signed wind disturbances, attitude/rate continuity, actuator slew and normal-load response. These models and criteria are experimental, not approved aircraft performance limits.

## Native Integration and Flight Data

The C++20 XPLM plugin integrates with the simulator flight loop and DataRefs through authenticated UDP. Independent ownership checks, latest-input coalescing, sequenced commands, watchdogs and applied-control readback support a bounded feedback loop. Telemetry capture reaches **up to 40 Hz**, subject to flight-loop cadence and accepted packets, with source clocks kept distinct from network arrival time.

Real-world flight data is sourced from ADS-B feeds and historical archives, with streaming ingestion and a local SQLite catalog. Live synchronization uses bounded prediction; historical playback reconstructs irregular fixes with shape-preserving Hermite interpolation and supported altitude/heading processing. External-path synchronization does not recover the original aircraft’s controls or systems state.

Flight acquisition records streaming `.xmc.jsonl` or `.xmc.jsonl.gz` packages with source timing, sequence identity, provenance, gaps and CRC-32 integrity checks. Recorder supports archive import, synchronized replay, event review and JSON/CSV export. The Python reporting tool produces standalone PDF/HTML debriefs.

## Operations Workstation

The desktop workspace provides a **Flight Deck** with primary instrumentation, FMA, engine/configuration indications and 2D/3D navigation views; **Dispatch** for physics missions, live synchronization and replay; and **Avionics** for subsystem synoptics, air-data comparison and alert history. **Recorder** handles session capture and playback, while **Telemetry** exposes packet counters, timing and raw values.

**Analytics** organizes **76 live trend channels** into **32 unit-specific lanes** across trajectory, navigation, aerodynamics, forces, propulsion, flight controls, atmosphere and systems. Common cursors and extrema-preserving reduction retain gaps. Six performance panels cover V–n reference, altitude–airspeed, AoA–airspeed, engine symmetry, EGT–N1 and wind/propulsion assessment, supplemented by energy-height and lift-to-drag metrics.

The paired **Mobile Cockpit** maps quaternion-relative orientation to calibrated pitch/roll input, with throttle and configuration controls, instrumentation and authority feedback. Pairing and explicit arming remain separate from permission to control the aircraft.

## Engineering Verification

The **19-gate integrated qualification framework** independently reviews flight-control and landing quality, gain trials, weather and handling, system readback, fault isolation and authority, aircraft-performance fits, mission execution and evidence integrity.

```mermaid
flowchart TB
    subgraph E["EVIDENCE INPUTS"]
        direction LR
        S["Source / runtime identity"]
        C["CI and native test records"]
        F["Native flight reports"]
        H["Independent training and holdout"]
    end
    S --> V["Same-build evidence validation"]
    C --> V
    F --> V
    H --> V
    V --> FC["FC · Guidance and landing"]
    V --> SYS["SYS / FTC · Systems and fault response"]
    V --> PERF["PERF · Aircraft performance"]
    V --> MIS["MIS · Mission execution"]
    V --> QA1["QA-01 · Landing review"]
    FC --> QA2["QA-02 · Integrated review"]
    SYS --> QA2
    PERF --> QA2
    MIS --> QA2
    QA1 --> QA2
    QA2 --> D{"Measured violations?"}
    D -->|Yes| FAIL["FAIL"]
    D -->|No| A{"Required evidence missing?"}
    A -->|Yes| UNVERIFIED["UNVERIFIED"]
    A -->|No| PASS["PASS"]

    classDef result fill:#e7f3eb,stroke:#658c72,color:#214532
    classDef reject fill:#fae9e9,stroke:#b46767,color:#691f1f
    classDef pending fill:#fff2df,stroke:#ba965e,color:#694712
    class PASS result
    class FAIL reject
    class UNVERIFIED pending
```

The reviewer checks release identity, CI records, report coverage and independent calibration/validation sessions before evaluating the prerequisite gates. A measured violation produces `FAIL`; missing evidence remains `UNVERIFIED`. `PASS` requires all applicable gate evidence to qualify. Automated regression or mission completion alone cannot establish simulator qualification. GitHub Actions runs application checks on Linux and native core tests on Linux, macOS and Windows.

## Getting Started

**Requirements:** X-Plane 12, Node.js 24, pnpm 12 and a modern browser. Supported autonomous player-aircraft control requires the stock Laminar Research Boeing 737-800 and a compatible native plugin.

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps

pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open **http://127.0.0.1:3000/?view=desktop**. For frontend development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals, with the backend on port 3000.

### Native simulator interface

The Windows native build requires CMake 3.20+, Visual Studio C++ tools and the official X-Plane SDK, obtained separately.

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install `win.xpl` under the simulator's `Resources/plugins/XPlaneMotionController/64/` directory and configure `controller.conf` alongside `64/`, using the included example. Set `XPLANE_TRANSPORT=native` and matching `NATIVE_SHARED_TOKEN` values. The application defaults to local standard UDP with control output disabled; enable `XPLANE_OUTPUT_ENABLED` only for a separate supervised simulator session. Set `XMC_SIM_ROOT` to the local X-Plane installation and, where required, `XMC_TERRAIN_ROOT` to local HGT tiles.

For mobile access, configure trusted LAN HTTPS using `scripts/setup-iphone-https.ps1`. Keep native traffic and credentials restricted to trusted hosts; update the application and plugin together.

### Local verification and reporting

```powershell
pnpm typecheck
pnpm build
pnpm test

cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

Native core tests do not require the official SDK. To generate a standalone debrief, export the Recorder's JSON file:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

## Technology & Repository

```text
XMC-FlightOps/
├── apps/server/             # Autonomy, mission planning, control and evidence
├── apps/web/                # STRATOS desktop and mobile cockpit
├── packages/shared/         # Shared protocol and telemetry contracts
├── native/xplane-plugin/    # C++20 XPLM simulator integration
├── analysis/                # Offline engineering reports
├── scripts/                 # Calibration, qualification and deployment tooling
└── runtime/                 # Tracked Windows runtime
```

**Core stack:** C++20 · XPLM SDK · TypeScript · Node.js 24 · NestJS 11 · WebSocket · UDP · React 19 · Vite 7 · Python · CMake · pnpm · Vitest · CTest.

## License & Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

**Simulation use only.** STRATOS is not certified avionics, dispatch, flight-training or real-world flight-control software. Its analytical and control outputs must not be used for actual aviation decisions. X-Plane is a trademark of Laminar Research; this project is independent and not endorsed by Laminar Research.
