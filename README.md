# STRATOS

**STRATOS** is a flight autonomy and aerospace engineering platform for X-Plane 12. It plans and flies missions with the stock Laminar Research Boeing 737-800, from takeoff to low-speed handover on the arrival runway. The flight agents command the aircraft's controls. X-Plane computes the motion, engine response and wheel loads that drive the next control update.

A single flight may include several approaches. When a go-around leads to a runway change, STRATOS must establish a climb, verify that the flight management system (FMS) has accepted the new arrival, and keep the two approaches separate during landing review. An attempt identifier connects those decisions to the recorded aircraft response.

## Flight Architecture

The React workstation sends mission requests over WebSocket to a NestJS server. The server runs the flight agents independently of the browser's display rate. Inside X-Plane, a C++20 plugin reads simulator DataRefs through the XPLM SDK, arbitrates control ownership and reports which commands it applied.

```mermaid
flowchart LR
    D(Dispatch) --> A[Flight agents]
    P[Route planner] --> A
    A <--> B[Native bridge]
    B <-->|UDP| N[XPLM plugin]
    N <--> X(X-Plane 12)
    B --> W(Flight Deck)
    B --> R[(Recorder)]
    style A fill:#163755,stroke:#426d92,color:#fff
```

In **physics flight**, the server and plugin exchange sequenced commands and measured state over authenticated UDP. The aircraft can deviate from the plan, and the controller corrects the error.

**Track synchronization** follows live or archived ADS-B positions. A local SQLite catalog indexes historical flights. STRATOS predicts live positions over a bounded interval and interpolates irregular historical fixes with shape-preserving Hermite curves. A reconstructed track can show where an aircraft flew, but cannot establish which control inputs produced that motion.

## Autonomous Flight Agents

Three deterministic components share responsibility for a flight. `LiveSession` accepts native observations and manages control ownership. `RouteExecution` advances the mission and coordinates the FMS. `RoutePilot` turns the active route and measured aircraft state into commands for pitch, roll, yaw and thrust.

### From runway geometry to an executable route

Dispatch resolves runway endpoints from installed scenery. For airway routes, the planner checks the AIRAC cycle and searches a directed graph by distance. It excludes segments that violate altitude restrictions or lack minimum off-route altitude (MORA) coverage. Supported SID, STAR and approach procedures retain their named fixes, transitions and crossing restrictions.

An explicitly requested procedure must resolve. In automatic mode the planner can fall back from published procedures to airways and then to generated geometry, recording the reason. The planner builds a separate route and fuel estimate for the alternate airport. When terrain screening is required, it checks both corridors against local HGT elevation tiles and rejects missing coverage.

The native interface accepts **up to 96 FMS fixes**. STRATOS reserves the endpoints and mandatory procedure fixes, then repeatedly splits the segment with the largest normalized lateral or altitude error. This preserves vertical features such as the top of descent even along a straight airway.

### Changing the arrival after a go-around

If an approach becomes unstable, the agents evaluate aircraft health, wind, fuel, geometry and terrain before selecting a recovery path. Normal direct-feedback missions allow up to four recovery circuits when conditions permit. For missions with a loaded FMS plan, the original plan stays active while the plugin stages a replacement.

```mermaid
flowchart LR
    A(Go-around) -->|Same runway| B[Rejoin circuit]
    A -->|New route| C[Stage fixes]
    B --> D(Approach)
    C --> E{Readback}
    E -->|Match| D
    E -->|Conflict| F(Stop transfer)
    style E fill:#163755,stroke:#426d92,color:#fff
```

In one regression test, a three-fix arrival replaces another of the same length. The loaded count stays at three, so it cannot distinguish the new plan from a stale acknowledgement. STRATOS checks each transfer step, then verifies the attempt identifier and active leg before accepting the replacement. A separate check blocks managed vertical guidance if the simulator reports a conflicting altitude constraint.

## Guidance, Navigation and Control

The lateral loop tracks route progress, cross-track error and runway alignment. Vertical guidance coordinates pitch and thrust against altitude, flight-path and airspeed errors. The controller schedules gains by indicated airspeed, mass and flap configuration, then limits how quickly demands can change. Before transferring control to the native autopilot, STRATOS verifies that the requested mode has engaged.

```mermaid
flowchart LR
    S(Native frame) --> V[Verify feedback]
    V -->|Valid| C[Update controls]
    C --> X[X-Plane]
    X -->|Measured response| S
    V -->|Eligible gap| H[Observe or hold]
    V -->|Authority lost| T[Stop and release]
    style V fill:#163755,stroke:#426d92,color:#fff
```

The plugin publishes telemetry at intervals of at least 25 ms, reaching **up to 40 Hz** when the simulator keeps pace. The server checks frame sequence and freshness, then matches each acknowledgement to a command it sent. Using the simulator clock for integration keeps network delay out of the control interval.

During an eligible interruption the server can observe a moving aircraft without sending new commands, or maintain a brake hold while stationary. The plugin has its own watchdog. A loss of authority or an unrecoverable feedback gap triggers protective termination.

### Touchdown and handover

The flare controller adjusts entry height and thrust using measured sink rate, predicted touchdown position and the aircraft's response near the runway. Separate left-main, right-main and nose-wheel observations distinguish first contact, sustained support, bounce and derotation. A sampling gap cannot count toward continuous wheel contact.

During rollout, measured deceleration and remaining runway guide spoiler, reverse-thrust and brake commands. For a normal handover, the aircraft must remain within the runway limits at 15 kt or less, with both main wheels and the nose wheel on the ground and the reversers stowed. The controller requires half a second of continuous readiness. Once the plugin acknowledges release, the pilot takes over for runway exit. Fault and gain-trial scenarios have separate runway-stop criteria.

## Flight Dynamics and Fault Tolerance

### Sensor voting and residual control authority

The air-data voter compares pilot, copilot and standby instruments for indicated airspeed and barometric altitude. If the same instrument disagrees with the other two for one second, the voter excludes it from subsequent votes. Reinstatement requires five seconds of continuous agreement across all three sources. The simulator's physics reference can veto a common-mode error, but it never casts a fourth vote. A data gap resets the observation timers while preserving confirmed faults.

STRATOS estimates remaining control authority from the relationship between measured inputs, surface motion and angular response. With a partial loss of authority, it can reduce bank and climb demands and adjust gains on axes with a validated response. Degraded modes freeze integrators and request autopilot release. Loss of a required axis or airspeed consensus in flight can force a stop.

The fault catalog contains **409 candidate X-Plane selectors**. Availability depends on the aircraft and runtime. For a scheduled fault, the review distinguishes the requested failure, the simulator's readback and the observed effect on the aircraft. The same distinction applies to the 20 subsystem switch channels and 15 control-request registers.

### Identifying local flight dynamics

STRATOS groups flight samples by airspeed, mass and configuration. It excludes gear and flap transitions, discontinuous samples and intervals under native autopilot control. Scalar fits estimate angular response on each axis. A coupled model estimates how air-relative body velocities and angular rates change together.

$$
\mathbf{x} = [u,v,w,p,q,r]^{\mathsf T}, \qquad
\dot{\mathbf{x}} \approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi)
$$

The regression weights samples by elapsed time and uses scaled state, control and attitude measurements. A second model adds aileron-rudder and elevator-throttle interactions. Both models describe local closed-loop behavior. Their coefficients depend on the observed flight regime and controller.

```mermaid
flowchart LR
    A[(Flight samples)] --> B[Training blocks]
    B --> L[Linear fit]
    B --> N[Interaction fit]
    L --> V[Compare errors]
    N --> V
    A -.-> H[Held-out blocks]
    H --> V
    style V fill:#163755,stroke:#426d92,color:#fff
```

The estimator holds out every fourth five-second block and rejects poorly conditioned fits. It compares the two models using the ratio of their root mean square errors (interaction model divided by linear baseline). STRATOS prefers the interaction model only when the mean ratio across all six outputs is below 0.90 and every individual ratio is at most 1.05.

**Gain selection** uses a separate test across flights. STRATOS selects candidates on at least three training sessions, then compares them against the baseline on at least two independent holdout sessions. A simulator trial requires explicit enablement and a profile matching the runtime build. The controller gradually applies the trial gains only within the selected flight regime. An abort restores the baseline and prevents reactivation during that trial.

### Performance and fuel

Mass estimates distinguish current measurements, the last valid reading and nominal assumptions. STRATOS uses separate calibration and validation flights to evaluate thrust, center-of-gravity and trim relationships, takeoff roll and landing deceleration under different runway conditions.

The fuel model integrates measured flow by flight phase and tracks which phases still use assumed rates. It budgets taxi, trip fuel, contingency, diversion and reserve separately. When alternate distance is unknown, the total requirement remains unverified. Recorded tank changes provide an independent check on integrated fuel flow.

## Engineering Workstation

Start a mission in **Dispatch** and follow its progress on **Flight Deck**, where instruments, active modes and engine indications sit alongside the navigation display. To investigate an airspeed discrepancy, compare the instrument sources and alert history in **Avionics**, then check packet timing in **Telemetry**.

**Analytics** aligns 76 channels across 32 plot lanes grouped by unit. A shared cursor lets an engineer compare pitch demand, sink rate, engine N1 and normal load at the same instant. Downsampling preserves extrema and gaps. Six performance views cover the flight envelope, airspeed relationships, engine symmetry, exhaust temperature and wind effects.

**Recorder** imports and replays timestamped `.xmc.jsonl` and `.xmc.jsonl.gz` packages with sequence numbers, source metadata and CRC-32 checks. Export a session as JSON or CSV for offline analysis. The Python reporting tool produces PDF and HTML debriefs.

The **Mobile Cockpit** uses quaternions to measure device rotation from a calibrated neutral position and translates it into pitch and roll commands. Pairing establishes a session. Manual control additionally requires arming and ownership.

## Verification and Validation

### Landing quality after a completed flight

After a go-around, the reviewer separates attempts only when a recorded recovery decision falls between them in both simulator time and frame sequence. It then reconstructs wheel contact and checks touchdown dynamics, rollout loads and sampling continuity. The following three regression cases all set the route's completion flag to true. Only the landing evidence changes.

```mermaid
flowchart LR
    R(Route complete) --> A[All criteria met]
    R --> B[Main gear bounces]
    R --> C[Phase data missing]
    A --> P[PASS]
    B --> F[FAIL]
    C --> U[UNVERIFIED]
    style P fill:#135c4d,stroke:#40937e,color:#fff
    style F fill:#8e343c,stroke:#bc6670,color:#fff
    style U fill:#725017,stroke:#b08337,color:#fff
```

Reproduce these synthetic cases without X-Plane after completing the local build.

```powershell
pnpm --filter @xplane/server test src/live-flight/landing-qualification.test.ts
```

### Integrated qualification

Landing quality is one of 18 prerequisites for the final verdict in the **19-gate review**. The reviewer checks that software tests, simulator reports and independent validation flights refer to the same build. It evaluates control performance, weather response, aircraft systems, fault handling and mission execution. A measured violation takes precedence over missing evidence. Every prerequisite must pass for the integrated result to pass.

### Software regression

On Linux, revision `bea5aab` built successfully and passed **853 application tests** across 84 files (163 web and 690 server). All 12 integrated review tests and nine native C++ test executables passed. Simulator qualification requires a separate campaign of recorded X-Plane flights.

## Getting Started

### Run the workstation locally

Use Node.js 24 and pnpm 12 to match CI. Run the following commands in PowerShell to start the workstation with simulator output disabled.

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps
pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open [the desktop workstation](http://127.0.0.1:3000/?view=desktop). For development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals. The Vite proxy expects the server on port 3000.

### Connect X-Plane 12 on Windows

Autonomous physics flight requires the stock Laminar Research 737-800 and a matching native plugin. Build the plugin with CMake 3.20 or later, Visual Studio C++ tools and the official X-Plane SDK. Replace the SDK path with your local installation.

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install the plugin and copy `native/xplane-plugin/config/controller.conf.example` into the following layout under the X-Plane installation.

```text
Resources/plugins/XPlaneMotionController/
├── 64/
│   └── win.xpl
└── controller.conf
```

Set `XPLANE_TRANSPORT=native` in `.env`. Use the same random secret of at least 32 characters for `NATIVE_SHARED_TOKEN` and the plugin's `token` setting. Point `XMC_SIM_ROOT` at X-Plane and set `XMC_TERRAIN_ROOT` when using local HGT tiles. Keep native UDP on trusted hosts. Restart the server and confirm fresh telemetry before enabling `XPLANE_OUTPUT_ENABLED=true` for a supervised simulator session.

For mobile access, configure trusted LAN HTTPS with `scripts/setup-iphone-https.ps1`.

<details>
<summary>Run the software checks and generate a flight report</summary>

Run these commands from the repository root. Native core tests use SDK stubs and can run without X-Plane or the official SDK.

```powershell
pnpm typecheck
pnpm build
pnpm test
node --test scripts/qualify-integrated.test.cjs

cmake -S native/xplane-plugin -B build/core -A x64
cmake --build build/core --config Debug
ctest --test-dir build/core -C Debug --output-on-failure
```

For a standalone debrief, export the flight as JSON from Recorder and run the following commands with Python.

```powershell
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

</details>

## License and Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates or terrain checks for real-world flight operations, dispatch or training. X-Plane is a trademark of Laminar Research. STRATOS is independent of Laminar Research.
