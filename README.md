<div align="center">

# STRATOS

**Flight Autonomy & Aerospace Engineering**

[![Quality Checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-24566c)
[![License](https://img.shields.io/badge/License-PolyForm%20NC%201.0-64748b)](LICENSE)

</div>

STRATOS is an integrated flight autonomy and aerospace engineering platform for X-Plane 12. It combines independent mission planning, autonomous flight execution, closed-loop guidance and control, fault-tolerant aircraft management, system identification, and evidence-driven engineering validation.

The platform's central principle is **physics-driven autonomy**: STRATOS determines mission decisions and aircraft control demands, while X-Plane determines the physical response of the aircraft. Observed flight dynamics, propulsion, system state and ground contact close the control loop and provide the evidence against which mission execution and aircraft performance are evaluated.

## System Architecture

The architecture separates mission intelligence, real-time control, native simulator integration and engineering verification. A TypeScript application executes flight logic and exposes operational services; a C++20 XPLM plugin provides aircraft-level control arbitration, instrumentation and independently acknowledged state transitions. The workstation and mobile cockpit share the application protocol without owning the autonomous control loop.

```mermaid
flowchart TB
    subgraph OPS["Operational interfaces"]
        D["Desktop workstation"]
        M["Mobile cockpit"]
        G["Session gateway"]
        D <-->|WebSocket| G
        M <-->|Paired session| G
    end

    subgraph AUTO["Flight autonomy"]
        P["Mission & profile planner"]
        S["LiveSession"]
        E["RouteExecution"]
        C["RoutePilot"]
        H["Air data, aircraft health & residual authority"]
        R["Recovery & protection"]
        P --> S --> E --> C
        H --> C
        H --> R --> E
    end

    NAV["Local navigation, scenery & elevation"] --> P
    ADSB["ADS-B & historical archives"] --> S
    G <--> S

    subgraph NATIVE["Native simulator interface"]
        B["Native transport & feedback validation"]
        X["C++20 / XPLM plugin"]
        F["X-Plane aircraft dynamics"]
        B -->|Sequenced commands| X
        X -->|State & applied acknowledgements| B
        X -->|Authorized controls| F
        F -->|Physical response| X
    end

    C -->|Physics-flight demands| B
    S -->|Synchronization / terminal requests| B
    G -->|Manual input| B
    B --> S
    B --> H
    B --> G

    subgraph VERIFY["Engineering evidence"]
        REC["Flight evidence & recorder"]
        V["Independent engineering review"]
        Q["Integrated qualification"]
        REC --> V --> Q
    end

    B --> REC
    S --> REC
    E --> REC
```

The control path is independent of the presentation layer. Autonomous physics flight, manually commanded inputs and external-path synchronization use distinct control-ownership mechanisms. Recorded observations retain source identity, timing and execution context so that the resulting behavior can be reviewed independently.

## Autonomous Flight Agents

### Mission Planning & Flight Management

The planning subsystem resolves runway geometry from installed scenery and constructs a flight profile independently of recorded aircraft trajectories. For published routes, it searches a directed airway graph with distance-weighted costs, AIRAC consistency, altitude restrictions and minimum off-route altitude (MORA) coverage. Supported SID, STAR and approach legs preserve typed fix identities, procedure transitions, and altitude and speed constraints. Missing or incompatible navigation coverage prevents route acceptance rather than silently substituting an unsupported segment.

The resulting mission includes runway-relative departure and arrival geometry, climb and descent profiles, speed references and primary/alternate route identity. Optional HGT elevation tiles support terrain-corridor screening, including diversion routes. Native FMS staging reduces route geometry while preserving mandatory procedure fixes and vertical-profile fidelity; loaded waypoints and active-leg readback establish agreement between the planned mission and simulator guidance. Terrain screening and published-procedure support are limited to the implemented local-data coverage, not certified navigation or obstacle clearance.

### Autonomous Mission Execution

The Flight Agents are cooperating deterministic execution components. `LiveSession` governs mission lifecycle, ownership and feedback acceptance; `RouteExecution` coordinates phase transitions, surface operations, FMS staging and guidance authority; `RoutePilot` generates closed-loop control demands and manages terminal flight. Aircraft health, sensor integrity, remaining fuel and control authority inform execution and recovery decisions.

```mermaid
stateDiagram-v2
    [*] --> Preparation
    Preparation --> Departure: Readiness verified
    Departure --> Enroute: Liftoff and climb
    Enroute --> Approach: Arrival guidance
    Approach --> Flare: Terminal entry
    Flare --> Contact: Main-wheel contact observed
    Contact --> Rollout: Wheel support and derotation verified
    Rollout --> Terminal: Terminal criteria satisfied

    Approach --> Recovery: Eligible instability
    Flare --> Recovery: Eligible missed approach
    Recovery --> Approach: Verified recovery guidance
    Recovery --> Interrupted: Recovery unavailable

    Preparation --> Interrupted: Readiness failure
    Terminal --> Handover: Normal mission
    Terminal --> RunwayStop: Specialist scenario
    Handover --> Completed: Release acknowledged
    RunwayStop --> Completed: Stop acknowledged
    Terminal --> Interrupted: Terminal evidence failure
    Completed --> [*]
    Interrupted --> [*]
```

An eligible unstable approach may trigger autonomous go-around, alternate-runway selection or diversion. Normal direct-feedback missions support up to four bounded recovery circuits, subject to fuel, runway geometry, wind, terrain, aircraft health and valid feedback. Recovery preserves attempt identity and requires renewed FMS staging and native readback where applicable. A hard protection failure can interrupt execution at any phase; the state diagram shows the principal mission progression, not every protective transition.

## Guidance, Navigation & Control

### Closed-Loop Control

Guidance computes references from route progress, cross-track error, runway alignment, vertical profile and measured aircraft energy. Lateral, vertical and speed-control laws adapt to indicated airspeed, mass and configuration through gain scheduling. Rate-bounded command shaping and actuator limits constrain the resulting pitch, roll, rudder and thrust demands; native autopilot/FMS authority is accepted only after verified mode capture.

The controller integrates against advancing simulator time rather than network-arrival time. Source-clock continuity, frame sequence, freshness, command acknowledgement and ownership determine whether an observation is eligible to advance control. Bounded observation-only intervals and stationary holds do not manufacture unobserved aircraft motion or contact dwell; unrecoverable feedback loss requests protective termination.

```mermaid
sequenceDiagram
    participant F as X-Plane flight model
    participant N as Native plugin
    participant B as Native bridge
    participant A as Flight Agent execution
    participant C as Guidance and control
    participant R as Evidence recorder

    loop Observed simulator intervals
        F->>N: Aircraft state and applied controls
        N->>B: Source-clocked telemetry and command ACK
        B->>A: Native observation
        B->>R: Record observed state
        alt Advancing and valid feedback
            A->>C: Route reference, health, state and measured dt
            C->>C: Guidance, gain scheduling and protection
            C-->>A: Bounded control demand
            A->>B: Sequenced request
            B->>N: Authenticated command
            N->>F: Apply authorized inputs
            A->>R: Record decision and control evidence
        else Eligible interruption
            A->>A: Bounded observation or stationary hold
        else Feedback or authority failure
            A->>B: Protective stop or release request
            B->>N: Terminate native control
            N-->>B: Terminal readback
            B-->>A: Acknowledged or unverified outcome
        end
    end
```

### Approach, Landing & Ground Dynamics

Terminal control combines runway-relative approach correction, adaptive flare initiation, touchdown-point prediction, measured sink-rate feedback and near-ground energy compensation. Independent main-wheel and nose-wheel observations determine contact order, bounce assessment and rate-damped derotation. Ground control coordinates reverse thrust, spoilers and brakes using stopping margin, measured deceleration and deployment readback, including reverse-stow protection.

Normal missions complete at a verified low-speed condition on the arrival runway and return authority to the pilot before manual runway exit. Specialist fault and gain-trial missions apply separate runway-stop criteria. Successful execution requires independent terminal acknowledgement; landing qualification additionally evaluates contact dynamics, runway use and rollout evidence.

## Flight Dynamics & Aircraft Engineering

### Fault-Tolerant Control

The fault-management subsystem combines temporal three-source IAS and barometric-altitude voting with attitude-disagreement checks, a common-mode veto and latched aircraft-health monitoring. Isolation and recovery require sustained observations; confirmed faults are not cleared simply because telemetry becomes unavailable.

Residual-authority identification estimates local aircraft response to measured control inputs, validating excitation and held-out response before treating a control axis as degraded. The fault controller selects sensor-degraded or limited-control operation using the available observations, constrains guidance envelopes, adjusts gains within bounds, inhibits integrators and releases incompatible autopilot modes. Loss of trustworthy air data or sufficient control authority can require termination. Failure-selector state alone never establishes that an aircraft remains controllable.

The simulator fault catalog defines **409 candidate selectors**, subject to runtime availability, explicit ownership and injection/readback checks. Native system integration exposes 20 subsystem switch channels and 15 control-request registers across supported electrical, hydraulic, fuel, environmental, anti-ice and aircraft-configuration functions. The evidence model distinguishes issued commands, register readback and physical subsystem response.

### System Identification & Control-Law Calibration

STRATOS identifies local flight-response models from measured inputs and aircraft motion. Scalar angular-response fits estimate local input effectiveness, rate damping and angular response; a coupled model estimates the derivatives of six air-relative body-velocity and angular-rate states:

$$
\mathbf{x}=[u,v,w,p,q,r]^{\mathsf T},\qquad
\dot{\mathbf{x}}\approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi).
$$

Here, the feature vector incorporates scaled state, control inputs and attitude. Nonlinear candidates extend the baseline with aileron-rudder and elevator-throttle interaction terms. Observations are partitioned by airspeed, mass and aircraft configuration; time-weighted regression uses centered and scaled predictors, with temporal blocks reserved for validation. Ill-conditioned, insufficiently excited or inaccurate fits are rejected. These are conditional observational models, not identified open-loop aerodynamic derivatives or a replacement for X-Plane's flight model.

```mermaid
flowchart TD
    A["Measured simulator response"] --> B["Continuity, excitation & operating-regime checks"]
    B --> C["Local scalar and coupled response models"]
    C --> D{"Blocked holdout validation"}
    D -->|Reject| X["Retain baseline"]
    D -->|Accept| E["Baseline comparison & candidate screening"]
    E --> F{"Eligible candidate"}
    F -->|No| X
    F -->|Explicit opt-in| G["Source-bound simulator gain trial"]
    G -->|Abort| X
    G --> H["Independent trial comparison"]
    H -->|Incomplete or unacceptable| X
    H -->|Accepted evidence| I["Reviewed calibration result"]
```

Gain screening compares bounded candidates against the current baseline across local surrogate-response scenarios. Explicitly opted-in simulator trials apply source-bound candidate profiles with bounded gain ramps, latched abort criteria and baseline fallback. Independent training and validation sessions are evaluated separately from trial results. Fitted gains are never automatically promoted.

### Aircraft Performance Modeling

Performance estimation integrates mass continuity, CG/trim balance, propulsion response, atmospheric conditions, airspeed and runway observations. Mass and fuel estimates retain measured, last-valid or nominal provenance; fitted thrust, CG/trim and runway models are evaluated against separate held-out observations and reject out-of-domain estimates.

Phase-based fuel planning accounts for mission consumption, contingency, alternate profiles and reserves, with whole-mission tank changes and fuel-flow observations supporting calibration. Takeoff roll and landing deceleration are evaluated using condition-specific runway models. Handling and weather audits include signed wind disturbances, attitude and angular-rate continuity, actuator slew and normal load. These experimental performance estimates are not approved aircraft performance limits.

## Native Integration & Flight Data

The C++20 XPLM integration executes against X-Plane's flight loop and DataRefs. Authenticated UDP, sequenced requests, independent ownership checks, latest-input coalescing, watchdogs and applied-control readback protect the boundary between the application and simulator. Native telemetry targets a nominal 25 ms interval (**up to 40 Hz**, dependent on simulator cadence and accepted packets). Source time, network timing and command acknowledgement remain independently observable.

STRATOS also supports external-path synchronization through live ADS-B feeds and historical archives. Streaming ingestion and a local SQLite catalog support flight selection and playback. Bounded prediction handles live position updates; shape-preserving Hermite interpolation reconstructs irregular historical track samples. This trajectory-synchronization mode is distinct from physics-driven autonomy and does not reconstruct the original aircraft's control inputs or subsystem state.

Flight acquisition records streaming `.xmc.jsonl` or `.xmc.jsonl.gz` packages with source identity, timing, gaps, provenance and CRC-32 integrity checks. Recorded sessions support synchronized playback, event review, JSON/CSV export and offline Python-generated PDF/HTML engineering debriefs.

## Engineering Workstation

The STRATOS workstation unifies mission operations, aircraft instrumentation and post-flight analysis around a persistent flight session. **Flight Deck** and **Dispatch** provide primary flight instruments, navigation, aircraft configuration and mission management. **Avionics** exposes subsystem synoptics, air-data disagreement and alert history; **Recorder** and **Telemetry** retain acquisition, replay and transport-level diagnostics.

The **Analytics** workspace organizes 76 trend channels into 32 unit-specific plot lanes with synchronized inspection, extrema-preserving reduction and explicit gaps. Six performance panels cover V-n reference, altitude-airspeed, angle-of-attack/airspeed, engine symmetry, EGT-N1 and wind/propulsion assessment, alongside energy-height and lift-to-drag metrics.

The paired **Mobile Cockpit** maps quaternion-relative device orientation to calibrated pitch/roll input, with throttle, configuration and flight instrumentation. Pairing, explicit arming and control ownership remain separate.

## Verification & Validation

Engineering verification is independent of the flight controller's completion flag. The integrated qualification framework evaluates 19 evidence gates covering guidance and landing, gain trials, handling and weather, system readback, fault isolation and residual authority, performance-model validation, mission execution and evidence integrity. Source/runtime identity, CI results, native report coverage and independent calibration/validation sessions must satisfy the relevant prerequisites.

```mermaid
flowchart TD
    A["Source & runtime identity"] --> V["Same-build evidence validation"]
    B["Software & native test records"] --> V
    C["Native flight reports"] --> V
    D["Independent calibration & validation sessions"] --> V

    V --> FC["Flight control & landing"]
    V --> FTC["Systems & fault-tolerant control"]
    V --> PERF["Aircraft performance"]
    V --> MIS["Mission & evidence integrity"]

    FC --> Q["19-gate integrated review"]
    FTC --> Q
    PERF --> Q
    MIS --> Q

    Q --> X{"Measured violation?"}
    X -->|Yes| FAIL["FAIL"]
    X -->|No| Y{"Required evidence missing?"}
    Y -->|Yes| U["UNVERIFIED"]
    Y -->|No| PASS["PASS"]
```

A measured violation yields `FAIL`; insufficient evidence remains `UNVERIFIED`. `PASS` requires all applicable evidence to qualify. Software regression, mission completion and flight qualification are distinct results.

**Software regression baseline.** On December 30, 2026, the application source at `1a4e5d9` completed `pnpm build` successfully and passed **853 tests across 84 test files** (163 web, 690 server). The suite covers route execution, simulated fault scenarios, landing and contact transitions, response-model validation, telemetry continuity, control ownership and recording. GitHub Actions also defines native-core checks for Linux, macOS and Windows. The reported application regression does not constitute a measured X-Plane qualification campaign.

## Getting Started

**Requirements:** X-Plane 12, Node.js 24, pnpm 12 and a modern browser. Physics-driven autonomous player-aircraft control targets the stock Laminar Research Boeing 737-800 and requires the compatible native plugin.

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps

pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open **http://127.0.0.1:3000/?view=desktop**. For frontend development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

### Native Simulator Integration

On Windows, building the native plugin requires CMake 3.20+, Visual Studio C++ tools and the official X-Plane SDK, obtained separately.

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install `win.xpl` in X-Plane's `Resources/plugins/XPlaneMotionController/64/` directory and configure `controller.conf` alongside `64/`, using the included example. Select `XPLANE_TRANSPORT=native` and matching `NATIVE_SHARED_TOKEN` values. The application defaults to local standard UDP with control output disabled; enable `XPLANE_OUTPUT_ENABLED` only for a supervised simulator session. Set `XMC_SIM_ROOT` to the local simulator installation and, if required, `XMC_TERRAIN_ROOT` to local HGT tiles.

For mobile access, configure trusted LAN HTTPS using `scripts/setup-iphone-https.ps1`. Restrict native traffic and credentials to trusted hosts and update the application and plugin together.

### Local Verification & Reporting

```powershell
pnpm typecheck
pnpm build
pnpm test

cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

Native core tests do not require the official SDK. To create a standalone engineering debrief from a Recorder JSON export:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

## Technology

C++20 · XPLM SDK · TypeScript · Node.js 24 · NestJS 11 · React 19 · Vite 7 · WebSocket · UDP · SQLite · Python · CMake · CTest · pnpm · Vitest

## License & Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental simulation software, not certified avionics, dispatch, flight-training or real-world flight-control software. Its control and analytical outputs must not be used for real-world aviation decisions. X-Plane is a trademark of Laminar Research. STRATOS is independent and not endorsed by Laminar Research.
