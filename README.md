<p align="center">
  <img src=".github/assets/stratos-banner.svg" width="560" alt="STRATOS · Flight Autonomy, Avionics and X-Plane 12">
</p>

<p align="center">
  <img alt="Simulator: X-Plane 12" src="https://img.shields.io/badge/Simulator-X--Plane%2012-075985?style=flat-square">
  <img alt="Native plugin: C++20" src="https://img.shields.io/badge/Native-C%2B%2B20-155e75?style=flat-square">
  <img alt="Application: TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-1d4e89?style=flat-square">
  <img alt="Native protocol: v7" src="https://img.shields.io/badge/Protocol-v7-0f766e?style=flat-square">
  <a href="LICENSE"><img alt="PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-475569?style=flat-square"></a>
</p>

**STRATOS** plans, flies and evaluates autonomous Boeing 737-800 missions in X-Plane 12. Its flight agents guide the stock Laminar Research aircraft from takeoff to runway handover. X-Plane computes the aircraft’s response to each control input, and STRATOS uses that response to correct the flight path and assess the result.

A go-around illustrates how the system works. The controller detects an unstable approach, the route manager verifies the replacement flight plan, and the recorder preserves the sequence of decisions. After landing, an independent review reconstructs each approach attempt from simulator measurements. A completed mission can still fail its landing review.

## Flight Architecture

The React workstation sends mission requests over WebSocket to a NestJS server. Flight control runs independently of the browser's rendering rate. Inside X-Plane, a C++20 plugin reads and writes DataRefs through the XPLM SDK, checks control ownership and reports which inputs it applied.

```mermaid
flowchart LR
    D(Dispatch) --> A[Flight agents]
    P[Route planner] --> A
    A <--> B[Native bridge]
    B <-->|UDP v7| N[XPLM plugin]
    N <--> X(X-Plane 12)
    B --> W(Flight Deck)
    B --> R[(Recorder)]
    style A fill:#163755,stroke:#426d92,color:#fff
```

In **physics flight**, the agents follow a computed reference and correct deviations using measured aircraft response. The native bridge exchanges sequenced commands and telemetry over UDP with shared-secret authentication. Manual input from a paired device follows a separate arming and ownership path.

**Track synchronization** follows live or historical ADS-B positions. STRATOS converts geometric heights to mean sea level using EGM96, limits dead reckoning when live updates stop and uses shape-preserving Hermite interpolation between irregular fixes. Archived flights are indexed in SQLite. Historical replay can reconstruct weather along the track, including winds at four levels. These tracks describe motion alone and cannot establish control effectiveness.

## Autonomous Flight Agents

Three deterministic components divide responsibility for each control decision. `LiveSession` manages ownership and decides whether a native observation can advance the mission. `RouteExecution` coordinates flight phases, route loading and transfers of guidance authority. `RoutePilot` computes pitch, roll, yaw and thrust demands from the active route, aircraft state and available control authority.

### From runway geometry to a flight plan

Dispatch resolves runway endpoints and displaced thresholds from installed scenery. For airway routes, the planner checks AIRAC cycle consistency and searches a directed graph by distance. It excludes segments outside their altitude bands or without minimum off-route altitude (MORA) coverage. Supported SID, STAR and approach procedures retain named fixes, transitions, altitude constraints and speed restrictions.

An explicitly selected procedure must resolve. In automatic mode the planner can fall back from published procedures to airways and then to generated geometry, recording the reason. A selected alternate receives its own route from the missed destination, including distances by flight phase.

Terrain screening divides each route into segments of at most 500 m. For each segment, it scans every elevation grid point in the surrounding corridor and checks the lowest planned altitude against the highest terrain. This catches ridges between waypoints. Missing or invalid HGT elevations block screening for the affected route.

The native flight management system (FMS) interface accepts **up to 96 fixes**. STRATOS reserves endpoints and mandatory procedure fixes, then splits the segment with the largest normalized horizontal or vertical error. This preserves features such as the top of descent even along a straight airway. The mission record binds the resulting geometry, navigation data, terrain checks and alternate plan to a common identifier.

### Recovery and diversion

The approach monitor accumulates time outside the flight envelope. A single good sample cannot erase a sustained deviation. Severe excursions trigger an immediate go-around, and the tolerance for smaller deviations tightens near the runway.

Normal direct-feedback missions allow up to four recovery circuits when aircraft state and fuel permit. The recovery monitor considers other runways at the destination, the planned alternate and additional candidates. It screens for wind, runway geometry, stopping margin and fuel, excludes previously visited runways and checks terrain where configured.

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

A regression test replaces one three-fix arrival with another. The fix count alone cannot tell the two routes apart. STRATOS keeps the original plan active while it checks each replacement fix. Only a matching attempt identifier, completed transfer and expected active leg confirm the switch. A conflicting altitude constraint blocks managed vertical guidance.

## Guidance, Navigation and Control

The lateral loop regulates cross-track error, course intercept and runway alignment. Vertical guidance coordinates pitch and thrust against altitude, flight-path and airspeed errors. The controller schedules gains by indicated airspeed, aircraft mass and flap configuration, then limits the rate of change of its demands. The native autopilot must confirm mode capture before it takes authority.

### Timing and feedback integrity

Three clocks serve different purposes. Simulator time sets the integration interval. The plugin's monotonic microsecond timestamp identifies when it sampled the aircraft. Server arrival time measures freshness. Keeping them separate prevents network delay from advancing phase timers or adding fictitious wheel-contact time.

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

The plugin publishes snapshots at least 25 ms apart, reaching **up to 40 Hz** when the simulator keeps pace. The server checks sequence continuity and matches acknowledgements to commands it sent. During an eligible gap it can observe a moving aircraft without issuing new commands or maintain a stationary brake hold. Unrecoverable feedback loss triggers protective termination. A native watchdog can request a simulator pause if armed manual input stops arriving.

### Takeoff, flare and rollout

During the takeoff roll, STRATOS uses measured engine response and a mass-adjusted rotation reference to distinguish a rejected takeoff from continued flight under asymmetric thrust. On approach it blends runway-relative corrections with crosswind compensation. The flare controller adjusts pitch and thrust using measured sink rate, predicted contact time and estimated touchdown position.

STRATOS projects touchdown twice, once at the current descent rate and once using a short history of measured acceleration. It takes the smaller available stopping margin. The calculation reserves two seconds of travel and 180 m beyond the modeled braking distance. A wet or unknown surface reduces assumed deceleration by 25%.

```mermaid
flowchart LR
    L[Left main] --> M[Main gear support]
    R[Right main] --> M
    M -->|Stable| D[Derotation]
    M -->|Unloaded| B[Bounce review]
    D -->|Nose contact| G[Rollout control]
    B -.->|Recontact| M
    style M fill:#163755,stroke:#426d92,color:#fff
```

Independent wheel contact and strut-force samples distinguish first impact, sustained support, bounce and nose-wheel loading. After a qualified rollout, the offline reviewer compares earlier contact predictions with the observed touchdown and reports position and timing errors for that attempt.

Measured deceleration and remaining runway guide reverse thrust, spoilers and wheel braking. Normal pilot handover requires at least half a second of continuous readiness, with the aircraft on the runway at 15 kt or less, all three gear assemblies supporting the aircraft and the reversers stowed. Once the plugin confirms release, the pilot takes over for runway exit. Fault scenarios and gain trials use separate runway-stop criteria.

## Aircraft Systems and Fault Tolerance

### Sensor isolation and residual authority

The air-data voter compares pilot, copilot and standby readings for indicated airspeed and barometric altitude. It uses the median when all three agree and the agreeing pair when one source diverges. A one-second persistent disagreement latches the isolated source out of the vote. Reinstatement requires five seconds of continuous agreement. A data gap resets the timers while preserving confirmed faults. The simulator reference can veto a common-mode error without acting as a fourth instrument.

An aileron can still move as commanded while the aircraft loses much of its roll response. STRATOS fits surface displacement and angular acceleration separately against measured inputs, accounting for damping and attitude. It checks the fit on held-out samples and compares both responses with a local baseline. Only an observed partial loss can increase the corresponding gain, with a bounded rate and magnitude.

```mermaid
flowchart LR
    A[Air data] --> V[Sensor voting]
    V --> F[Fault controller]
    H[Aircraft health] --> F
    R[Axis response] --> F
    F --> N[Normal control]
    F --> S[Sensor degraded]
    F --> L[Limited control]
    F --> X[Stop required]
    style F fill:#163755,stroke:#426d92,color:#fff
```

Degraded operation narrows bank and climb limits, freezes integrators and requests autopilot release. Envelope reductions take effect immediately. Expansion is gradual after sustained recovery. Loss of a required axis or of trusted airspeed consensus in flight can latch a stop request.

### Fault injection and subsystem readback

The shared catalog defines **409 candidate simulator failure selectors**. The TypeScript server and C++ plugin check catalog identity before extended writes. Scenarios can trigger at one of 11 flight stages, on measured thresholds, inside a geographic region or after another failure has been confirmed or produced a response. Runtime availability and recovery capability depend on the aircraft and scenario.

The native interface audits **20 subsystem switch channels** across electrical power, hydraulics, fuel pumps, bleed air, packs and ice protection. Another **15 control registers** cover flight controls, thrust, braking, configuration and exterior lights. A generator switch can match its request while the bus voltage remains low. STRATOS records both observations. Unavailable or inhibited requests receive separate status.

## Flight Dynamics and Performance

### Local system identification

STRATOS groups observations by airspeed, mass and configuration. It excludes gear and flap transitions, discontinuous samples and intervals under native autopilot control. Scalar fits estimate angular response on each axis. A coupled model estimates the derivatives of three air-relative body velocities and three angular rates.

$$
\mathbf{x} = [u,v,w,p,q,r]^{\mathsf T}, \qquad
\dot{\mathbf{x}} \approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi)
$$

The feature vector combines scaled state, measured controls and attitude. Time-weighted regression fits a linear baseline and a second model with aileron-rudder and elevator-throttle interactions. The coefficients describe local closed-loop behavior within the sampled regime.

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

The estimator rejects poorly conditioned fits and holds out every fourth five-second block. For each output it divides the interaction model's root mean square error by the linear baseline's error. STRATOS selects the interaction model only if the mean ratio is below 0.90 and no individual ratio exceeds 1.05.

### Control-law calibration

Gain screening adds a separate test across flights. The coupled screening process selects candidates on at least three training sessions, freezes the choice, then compares it with the baseline on at least two independent holdout sessions. A failed holdout ends that evaluation.

A simulator trial requires explicit enablement and a profile matching the runtime build. The aircraft must spend ten continuous seconds in the selected clean configuration and flight regime before the controller gradually applies the trial gains. An abort restores the baseline and prevents reactivation during that trial. Independent review compares the baseline and trial flights before any decision to adopt a change.

### Performance, fuel and runway margins

The performance model distinguishes measured mass, last-valid readings and nominal assumptions. Separate calibration and validation flights test thrust response, center-of-gravity and trim relationships, takeoff roll and landing deceleration under different runway conditions. Handling review checks wind disturbances against angular rates, normal load and actuator slew.

Fuel planning integrates measured flow during taxi, climb, cruise, descent and approach. It records which phases still rely on assumed rates and budgets contingency, diversion and reserve separately. Missing alternate distance leaves the total requirement unverified. Recorded tank changes provide an independent check on integrated fuel flow.

## Avionics and Flight Data

### Operations workstation

Start a mission in **Dispatch** and follow it on **Flight Deck** through the primary instruments, flight-mode annunciations, engine indications and 2D or 3D navigation views. If an airspeed discrepancy develops, **Avionics** shows the instrument sources and system topology. **Telemetry** exposes packet timing and raw measurements so an operator can check for a simultaneous data gap.

The plugin evaluates handling, propulsion, aircraft systems and approach conditions on the simulator side. It tracks the flight phase, filters transient alerts and reports event counts, airspeed and altitude trends, and RMS bank angle. **Analytics** aligns 76 trend channels across 32 plot lanes grouped by unit. A shared cursor links pitch command, sink rate, engine N1 and normal load at the same instant. Downsampling preserves extrema and gaps. Six performance views cover the flight envelope, airspeed relationships, engine symmetry, exhaust temperature and wind effects.

### Mobile flight controls

The **Mobile Cockpit** uses quaternions to measure device rotation from a calibrated neutral position. A soft-center curve maps rotation into pitch and roll, and changing landscape orientation invalidates the calibration. The server retains the latest throttle request within each 95 ms command interval. Idle bypasses the queue, and disarming clears pending requests. Pairing, arming and control ownership are separate checks.

### Recording, replay and response analysis

The acquisition service streams `.xmc.jsonl` or `.xmc.jsonl.gz` packages with a manifest, timestamped samples and a closing record. It distinguishes lost packets from samples skipped during a pause and closes the current recording if the native clock regresses. **Recorder** validates the schema, sample count and available CRC-32 checksum during import. It supports interval playback, event review, local storage and JSON or CSV export.

Two regression cases illustrate why source timing matters. A synthetic event spans 25 ms on the plugin clock even though its packets arrive 130 ms apart. A separate roll-command test recovers 10% overshoot and a 50 ms rise time from a known input step. The analysis tests also cover command-to-response lag, power spectra, second-order ARX models of angular response and comparisons between flights with matched commands. Irregular sampling can invalidate a spectrum even when the track remains suitable for playback.

## Verification and Validation

### Landing quality

After a go-around, the landing review separates attempts only when the recorded recovery decision falls between them in both simulator time and frame sequence. It then reconstructs wheel contact and checks impact loads, attitude, derotation and rollout.

The **Shenzhen regression case** substitutes a simulated touchdown load of **1.630 g** into a passing test fixture. The fixture’s vertical speed stays at −180 ft/min, within the project’s touchdown band. The normal load exceeds the project’s 1.5 g limit, so the landing fails. The three cases below hold route completion constant and vary the landing evidence.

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

### Flight-test campaign

The weather review derives headwind and crosswind components from measured wind relative to the runway. It requires coverage of calm conditions, crosswinds from both sides, headwind, tailwind and disturbance recovery. A recovery flight must show a continuous record through the return to final, with at least three seconds of positive climb and no ground contact during recovery.

The integrated review assigns evidence to **14 flight-test roles**, keeping calibration data, independent holdouts, baseline flights and gain trials distinct. Release checks compare the source revision and SHA-256 file digests in the build manifest against the application bundles and installed plugin. The mission audit also checks actual position against the screened corridor and verifies passage through required fixes.

The flight-control, systems, fault-tolerance, performance, mission and landing reviews supply **18 prerequisite verdicts**. The final gate, `QA-02`, brings the total to **19**. A measured violation takes precedence over incomplete evidence. Missing reports or mismatched builds block a pass.

### Reproducible software checks

At revision `03101ba`, **853 application tests** passed on Linux across 84 files (163 web and 690 server), along with 12 integrated review tests and nine native C++ test executables. The release preflight self-test, installer test and two Python reporting tests also passed. These results cover software behavior. Simulator qualification requires a separate campaign of recorded X-Plane flights.

After building the application, run the following 25 tests to reproduce the landing, recovery and gain-screening cases without X-Plane.

```powershell
pnpm --filter @xplane/server test src/live-flight/landing-qualification.test.ts src/live-flight/recovery-flight-evidence.test.ts src/live-flight/coupled-screening.test.ts
```

## Getting Started

### Run the workstation locally

CI uses Node.js 24 and pnpm 12. Run the following commands in PowerShell to start the workstation with simulator output disabled.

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

Set `XPLANE_TRANSPORT=native` in `.env`. Use the same random secret of at least 32 characters for `NATIVE_SHARED_TOKEN` and the plugin's `token` setting. Point `XMC_SIM_ROOT` at X-Plane and set `XMC_TERRAIN_ROOT` when using local HGT tiles. By default the plugin receives commands on UDP port `49051` and the server receives telemetry on `49052`, both on loopback. Restart the server and confirm fresh telemetry before enabling `XPLANE_OUTPUT_ENABLED=true` for a supervised simulator session.

For mobile access, configure the server with a trusted certificate and key using `TLS_CERT_FILE` and `TLS_KEY_FILE`. Set `HOST` to the appropriate LAN interface and restart the server.

<details>
<summary>Run the software checks and generate a flight report</summary>

Run from the repository root. The CMake commands below target Windows. The native tests use SDK stubs, so they can run without X-Plane or the official SDK. CI also defines native test jobs for Linux and macOS.

```powershell
pnpm typecheck
pnpm build
pnpm test
node --test tools/qualification/qualify-integrated.test.cjs
node tools/qualification/check-maturity-release.cjs --self-test
node --test tools/ops/install-live-flight.test.cjs

cmake -S native/xplane-plugin -B build/core -A x64
cmake --build build/core --config Debug
ctest --test-dir build/core -C Debug --output-on-failure
```

For a standalone debrief, export the flight as JSON from Recorder and run the following commands with Python.

```powershell
python -m pip install -r analysis/requirements.txt
python -m unittest discover -s analysis
python analysis/flight_report.py xplane-flight-record.json --output flight-report.pdf --html flight-report.html
```

</details>

## License and Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates or terrain checks for real-world flight operations, dispatch or training. X-Plane is a trademark of Laminar Research. STRATOS is independent of Laminar Research.
