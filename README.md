<div align="center">

# STRATOS

### Autonomous Flight Control & Aerospace Engineering

An autonomous flight-control, aircraft-systems and engineering-analysis environment for X-Plane 12.

[![Quality checks](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml/badge.svg?branch=redesign%2Fworkspace-ui)](https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml)
![X-Plane 12](https://img.shields.io/badge/Simulator-X--Plane%2012-18324e)
[![PolyForm Noncommercial](https://img.shields.io/badge/License-PolyForm%20NC%201.0-64748b)](LICENSE)

</div>

**STRATOS** is the flight engineering environment of XMC-FlightOps, built around an independent mission planner, deterministic Flight Agents, closed-loop aircraft control and native simulator instrumentation. It executes and evaluates physics-driven missions rather than merely displaying flight telemetry or reproducing recorded trajectories.

STRATOS determines guidance, control demands and mission decisions. X-Plane determines the aircraft's motion, propulsion, aerodynamics and ground contact. Measured simulator response closes the control loop and supplies an independent record for engineering analysis.

## System Architecture

![STRATOS system architecture](.github/assets/stratos-architecture.svg)

The TypeScript application owns mission decisions, aircraft-state evaluation and control-law execution; a C++20 XPLM plugin mediates native simulator commands and feedback. The Flight Agents are deterministic, cooperating flight-execution components: `LiveSession` manages mission lifecycle and session authority, `RouteExecution` coordinates flight phases, FMS guidance and recovery, and `RoutePilot` computes bounded lateral, vertical and longitudinal control demands. Air-data integrity, aircraft health and residual authority constrain their decisions.

Physics-driven autonomous flight, externally synchronized trajectories and manually commanded inputs have distinct ownership paths. The evidence pipeline retains observations and execution records independently of control decisions, so a mission's reported completion is not itself proof of correct aircraft behavior.

## Flight Autonomy

### Mission Planning and Flight Management

An independent mission begins with runway geometry resolved from installed scenery. The planner synthesizes a route or searches a directed local airway network with AIRAC consistency, altitude bands and enroute MORA constraints. Supported SID, STAR and approach legs retain typed waypoint identities, procedure transitions and altitude/speed restrictions. The resulting mission profile includes climb and descent references, speed schedules, runway geometry and primary/alternate route identity.

Optional local HGT elevation data screens primary and alternate terrain corridors for coverage and elevation conflicts. Native FMS staging and leg readback validate the loaded guidance plan and detect divergence. Procedure support is bounded by the implemented local-data subset; elevation screening is not certified obstacle clearance.

### Guidance, Navigation and Control

![Native feedback and closed-loop flight control](.github/assets/stratos-feedback.svg)

Guidance follows measured route progress, runway alignment, altitude and flight-path error. Control laws coordinate lateral tracking, vertical response, thrust, measured airspeed and energy; gain schedules adapt to IAS, aircraft mass and configuration, while command shaping bounds actuator demand. Supported native autopilot/FMS modes require verified capture and ownership before taking authority.

Each control update is tied to advancing native observations, source-clock continuity and applied acknowledgements. Freshness, sequence and ownership checks precede integration. Temporary eligible interruptions can enter bounded hold or recovery; invalid state or lost authority triggers protective termination rather than synthetic feedback.

### Terminal Flight and Recovery

![Autonomous mission lifecycle and recovery branches](.github/assets/stratos-mission.svg)

Approach control combines runway-relative guidance, adaptive flare initiation, measured sink-rate correction, touchdown prediction and near-ground energy compensation. Independent main- and nose-wheel observations govern touchdown detection, bounce handling and rate-damped derotation. Coordinated reverse thrust, spoilers and brakes use measured deceleration, stopping margin and deployment readback, including reverse-stow protection.

Eligible unstable approaches can initiate autonomous go-arounds and re-routing. Normal direct-feedback missions support up to four bounded recovery circuits subject to measured fuel, aircraft health and flight conditions. Candidate runways and alternate routes are screened against geometry, wind, fuel and terrain; FMS restaging and attempt-specific evidence preserve recovery traceability.

Normal missions return control to the pilot at a verified low-speed state on the arrival runway, before manual runway exit. Specialist fault and gain-trial scenarios use dedicated runway-stop criteria. Both require an independently acknowledged terminal state. Landing review evaluates contact order, touchdown dynamics, rollout and runway use separately from the execution outcome.

## Aircraft Systems & Flight Engineering

### Fault-Tolerant Flight Control

Temporal three-source IAS and barometric-altitude voting, attitude disagreement checks and a common-mode veto distinguish trustworthy observations from inconsistent air data. Fault isolation and recovery require sustained evidence, and confirmed health state is preserved across telemetry loss.

Residual-authority identification estimates local aircraft response to measured controls. The fault controller selects bounded gain adjustments and degraded command limits according to validated authority; inadequate authority can inhibit integrators, release autopilot control or terminate the mission. Fault handling is therefore based on observed controllability rather than a fixed fault-to-action lookup.

The failure catalog defines **409 candidate simulator fault selectors**, subject to runtime availability and explicit ownership. Scheduled injection, independent readback and scenario-specific monitoring support fault isolation and response evaluation; catalog membership is not a claim of recoverability.

The native interface also exposes 20 subsystem switch channels and 15 control-request registers across aircraft configuration and supported electrical, hydraulic, fuel, environmental and anti-ice functions. Request/readback matching is distinguished from measured physical subsystem response.

### Flight Dynamics Identification & Control-Law Calibration

STRATOS identifies local aircraft-response models directly from measured flight data. Its coupled six-state observational model uses body-axis velocities and angular rates,

$$
\mathbf{x}=[u,v,w,p,q,r]^{\mathsf T},\qquad
\dot{\mathbf{x}}\approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi).
$$

The feature vector incorporates state, measured controls and attitude; nonlinear candidates add aileron-rudder and elevator-throttle interactions. The model estimates local response and does not replace X-Plane's underlying dynamics.

![Flight response identification and gain calibration](.github/assets/stratos-calibration.svg)

Excitation, source continuity, operating-domain and independent held-out accuracy checks gate identification. Gain candidates must be screened against the current baseline before an explicitly opted-in, source-bound simulator trial. Bounded gain ramps, latched abort criteria and baseline fallback protect trial execution. A fitted candidate is never automatically promoted to an operational control law.

### Aircraft Performance Modeling

Performance estimation integrates mass continuity, CG/trim balance, measured thrust response, atmospheric conditions, airspeed and runway observations. Mass and fuel retain measured, last-valid or nominal provenance. CG/trim and thrust fits are evaluated against independent observations, rejecting inaccurate or out-of-domain estimates.

Phase-based fuel modeling accounts for mission consumption, contingency, alternate profiles and reserves. Recorded fuel flow and tank changes support whole-mission calibration; runway models estimate measured takeoff roll and deceleration with condition-specific fits. Handling and weather audits retain signed wind disturbances, attitude/rate continuity, actuator slew and normal-load response. Performance models remain experimental estimates, not approved aircraft performance limits.

## Native Integration & Flight Data

The C++20 XPLM plugin runs against the simulator flight loop and DataRefs, with authenticated UDP, sequenced requests, independent ownership checks, latest-input coalescing, watchdogs and applied-control readback. Native snapshots operate at a nominal 25 ms interval (**up to 40 Hz**, subject to simulator cadence and packet acceptance). Source timing, network arrival, gaps and acknowledgements remain distinct throughout acquisition and execution.

In external-path mode, ADS-B feeds and historical archives feed a streaming ingestion pipeline and local SQLite catalog. Live synchronization uses bounded prediction; historical playback reconstructs irregular position fixes with shape-preserving Hermite interpolation and supported altitude/heading processing. The synchronized path does not reconstruct the original aircraft's controls or systems state.

Flight acquisition streams `.xmc.jsonl` or `.xmc.jsonl.gz` records with source identity, timing, provenance, gaps and CRC-32 integrity checks. The workstation supports synchronized archive playback, event review and JSON/CSV export; offline Python analysis generates standalone PDF and HTML flight debriefs.

## Engineering Workstation

The desktop workstation brings flight operation and engineering analysis into a shared, persistent session. **Flight Deck** presents primary instrumentation, flight-mode and engine indications, configuration and 2D/3D navigation. **Dispatch** manages autonomous missions, live synchronization and archive replay. **Avionics** exposes subsystem synoptics, air-data comparisons and alert history; **Recorder** and **Telemetry** provide session acquisition, replay, raw measurements and transport diagnostics.

**Analytics** groups 76 live trend channels into 32 unit-specific plot lanes while retaining source gaps and extrema through reduction. Common cursors support cross-channel inspection. Six performance panels cover V-n reference, altitude-airspeed, AoA-airspeed, engine symmetry, EGT-N1 and wind/propulsion assessment, alongside energy-height and lift-to-drag metrics.

A paired **Mobile Cockpit** converts quaternion-relative device orientation into calibrated pitch/roll input, with throttle, configuration and flight instrumentation. Pairing, explicit arming and control ownership stay separate; a paired device is not automatically authorized to command the aircraft.

## Engineering Verification

![Independent engineering evidence and integrated qualification](.github/assets/stratos-qualification.svg)

The 19-gate integrated qualification framework evaluates flight control and landing performance, gain trials, handling and weather response, subsystem readback, fault isolation and residual authority, aircraft-performance fits, mission execution and evidence integrity. It verifies matching source/runtime identity, CI records, native report coverage and independent calibration and validation sessions before evaluating applicable gate criteria.

A measured violation produces `FAIL`; missing required evidence remains `UNVERIFIED`. `PASS` requires all applicable evidence to qualify. Automated software regression is separate from simulator qualification.

**Verified software regression (2026-12-30).** The application source at `1a4e5d9` built successfully using `pnpm build`; `pnpm test` passed **853 tests across 84 test files** (163 web, 690 server). Coverage includes deterministic route execution, simulated fault scenarios, landing/contact regression, identification and holdout checks, native telemetry integrity, control ownership and recording. These are software results, not measured flight-campaign or aircraft-certification results. GitHub Actions additionally defines native-core checks for Linux, macOS and Windows.

## Getting Started

Requires X-Plane 12, Node.js 24, pnpm 12 and a modern browser. Autonomous player-aircraft control targets the stock Laminar Research Boeing 737-800 with a compatible native plugin.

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

Install `win.xpl` in X-Plane's `Resources/plugins/XPlaneMotionController/64/` directory and configure `controller.conf` alongside `64/`, using the included example. Select `XPLANE_TRANSPORT=native` and matching `NATIVE_SHARED_TOKEN` values. The application defaults to local standard UDP with control output disabled; enable `XPLANE_OUTPUT_ENABLED` only for a supervised simulator session. Set `XMC_SIM_ROOT` to the simulator installation and `XMC_TERRAIN_ROOT` to local HGT tiles if terrain screening is required.

For mobile access, configure trusted LAN HTTPS with `scripts/setup-iphone-https.ps1`. Keep native traffic and credentials restricted to trusted hosts, and update the plugin and application together.

### Verification & Analysis

```powershell
pnpm typecheck
pnpm build
pnpm test

cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure
```

Native core tests do not require the official SDK. Export a Recorder JSON file to generate a standalone debrief:

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

## Implementation

C++20 / XPLM · TypeScript · Node.js 24 / NestJS 11 · React 19 / Vite 7 · WebSocket / UDP · SQLite · Python · CMake / CTest · pnpm / Vitest

## License & Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental simulation software. It is not certified avionics, dispatch, flight-training or real-world flight-control software; its analytical and control outputs must not be used for actual aviation decisions. X-Plane is a trademark of Laminar Research. This project is independent and not endorsed by Laminar Research.
