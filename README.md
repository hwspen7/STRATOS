<p align="center">
  <img src=".github/assets/stratos-banner.svg" width="232" alt="STRATOS">
</p>

<p align="center">
  <img alt="Simulator: X-Plane 12" src="https://img.shields.io/badge/Simulator-X--Plane%2012-075985?style=flat-square">
  <img alt="Native plugin: C++20" src="https://img.shields.io/badge/Native-C%2B%2B20-155e75?style=flat-square">
  <img alt="Application: TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-1d4e89?style=flat-square">
  <img alt="Native protocol: v7" src="https://img.shields.io/badge/Protocol-v7-0f766e?style=flat-square">
  <a href="LICENSE"><img alt="PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-475569?style=flat-square"></a>
</p>

**STRATOS** plans, flies and evaluates autonomous missions in X-Plane 12. Its flight agents guide the stock Laminar Research Boeing 737-800 from the takeoff roll through landing, then return control to the pilot for runway exit.

For each control input, STRATOS records what the controller requested, what X-Plane applied and how the aircraft responded. An engineer can use that record to investigate a loss of roll authority, reconstruct a diversion or explain why a touchdown at −180 ft/min failed the landing review.

## The flight control loop

The React workstation submits a mission over WebSocket. The NestJS server runs the guidance and control logic independently of the display refresh rate. Inside X-Plane, a C++20 plugin reads and writes DataRefs in the XPLM flight loop. The plugin exchanges sequenced commands and telemetry with the server over UDP using protocol v7 and a shared secret.

```mermaid
flowchart LR
    D(Dispatch) --> A[Flight agents]
    A <-->|Control loop| B[Native bridge]
    M(Mobile cockpit) -->|Armed input| B
    B <-->|UDP v7| P[XPLM plugin]
    P <-->|DataRefs| X(X-Plane 12)
    B -->|Telemetry| W(Flight Deck)
    B -->|Samples| R[(Recorder)]
    style B fill:#163755,stroke:#426d92,color:#fff
```

### Flight agents

Three deterministic components share the work. **LiveSession** owns the simulator connection for the mission and decides whether a new observation can advance the flight. **RouteExecution** sequences the flight phases, loads the flight management system (FMS) and coordinates transfers to the native autopilot. **RoutePilot** computes pitch, roll, yaw and thrust commands from the active leg and the measured aircraft state.

During the takeoff roll, measured engine response and a mass-dependent rotation reference inform the decision to reject the takeoff or continue under asymmetric thrust. In flight, lateral guidance converts cross-track error into an intercept course. Vertical guidance coordinates pitch and thrust to track the altitude profile and airspeed. As the aircraft loses airspeed, the controller limits climb demand and raises the minimum throttle command.

Gains vary with indicated airspeed, mass and flap position. The controller limits the rate and acceleration of target changes. Separate flap extension and retraction thresholds prevent small airspeed fluctuations from reversing flap commands on approach. The native autopilot takes over only after the requested mode captures.

### Feedback timing and command acknowledgement

The plugin publishes at most one sample every 25 ms (**40 Hz**). Simulator time drives control integration and phase timers. A monotonic timestamp in microseconds identifies when the plugin took each sample. The server uses arrival time to detect stale feedback.

A timing regression test illustrates the difference. Two packets arrive 130 ms apart, but the plugin recorded the observations only 25 ms apart. Counting the network delay as time on the wheels would overstate contact duration by 105 ms.

```mermaid
flowchart LR
    S[Sample sequence] --> V{"Valid frame?"}
    C[Command history] --> V
    T[Clock and age] --> V
    V -->|Yes| A[Advance control]
    V -->|Gap| G{"Flight state"}
    G -->|Moving| O[Observe only]
    G -->|Stationary| H[Brake hold]
    G -->|Unsafe| R[Stop and release]
    style V fill:#163755,stroke:#426d92,color:#fff
```

Under normal operation, the server flags a heartbeat older than 300 ms or a command acknowledgement older than 450 ms. It also checks that the acknowledgement refers to a command it actually sent. Only specific flight states permit a brief wait. Once that window closes, the session stops if it still cannot establish control authority.

### Mobile flight controls

The **Mobile Cockpit** measures device rotation relative to a calibrated neutral orientation using quaternions. A soft center reduces sensitivity around neutral. Changing landscape orientation invalidates the calibration. Pairing, arming and control ownership are separate checks. Within each 95 ms throttle interval, the server keeps the newest request. Idle bypasses the queue, disarming clears it and a native watchdog can request a simulator pause if armed inputs stop arriving.

## Route planning and recovery

**Dispatch** builds a mission from the departure and destination runways, cruise altitude and optional alternate. The planner resolves runway endpoints and displaced thresholds from installed scenery. It checks that the navigation data share an AIRAC cycle, then searches a directed airway graph by distance. Each leg must satisfy the airway altitude limits and minimum off-route altitude (MORA).

Supported departures, arrivals and approaches retain their named fixes, transitions, speed restrictions and altitude constraints. An explicit procedure selection must resolve. In automatic mode, Dispatch shows how the planner resolved the route. `PROC + AWY` combines published procedures and airways, `AWY + SYNTH` uses generated terminal segments, and `SYNTHETIC` uses generated geometry. The plan records why a fallback was necessary.

### Preserving a descent profile in 96 fixes

A straight airway can contain a significant change in vertical profile. A simplifier that considers only lateral error could discard the top of descent. To fit the native **96-fix** limit, STRATOS reserves the endpoints and mandatory procedure fixes, then repeatedly splits the segment with the largest normalized horizontal or vertical error.

Terrain screening works at a finer scale. It divides the route into segments no longer than 500 m and scans the elevation grid across the width of each corridor. The lowest planned altitude must clear the highest terrain in that area by the required margin. A ridge between fixes can therefore invalidate a route. Missing or invalid HGT elevations prevent a successful terrain check. The alternate has its own route and distance budget from the destination.

The mission record ties the geometry, navigation data, terrain results and alternate to a common identifier. During flight, the execution audit records position, altitude and indicated airspeed as the aircraft crosses each required fix. It leaves a crossing unverified if feedback drops out or the route changes at that point.

### Go-arounds and diversion

The approach monitor accumulates time outside the tracking limits. A single good sample cannot erase a sustained deviation. The tolerance for moderate excursions tightens near the runway, and severe deviations trigger an immediate go-around.

In normal direct-control missions, the aircraft can fly up to four recovery circuits if fuel and aircraft condition permit. The recovery monitor weighs wind, runway geometry, stopping margin and remaining fuel when screening other runways and diversion airports. It excludes previously visited runways from the search and checks terrain when configured.

```mermaid
flowchart LR
    G(Go-around) -->|Rejoin| C[Same runway]
    G -->|Divert| S[Runway selection]
    S --> F[Upload fixes]
    F --> V{FMS check}
    C --> A(Next approach)
    V -->|ID and leg match| A
    V -->|Conflict| X(Abort transfer)
    V -->|Next fix| F
    style V fill:#163755,stroke:#426d92,color:#fff
```

In one regression test, a three-fix arrival replaces another three-fix arrival. Dispatch can show `3/3` before the first replacement fix arrives. STRATOS keeps the original plan active during upload, checks each acknowledgement in sequence and verifies the new attempt identifier and active leg before accepting the switch. The transfer times out after 20 seconds. If the FMS reports a conflicting altitude constraint, Dispatch shows **VNAV INHIBITED**.

## Approach, touchdown and rollout

On final, the controller tracks the runway centerline and the three-degree approach path. It uses runway elevation as the vertical reference so a rise in terrain beneath the aircraft cannot pull the commanded path upward. During decrab, a bounded crosswind correction supplements ground-track feedback.

The flare controller estimates when and where the main wheels will touch. One projection holds the current descent rate constant. The other uses the observed acceleration trend for up to one second, then continues at the resulting descent rate. STRATOS computes the stopping margin at each projected touchdown point and uses the smaller available margin.

```mermaid
flowchart LR
    D[Height and sink] --> C[Constant rate]
    D --> T[Trend model]
    A[Acceleration] --> T
    C --> P[Touchdown points]
    T --> P
    L[Runway length] --> B[Braking budget]
    F[Surface and mass] --> B
    P --> M[Minimum margin]
    B --> M
    style M fill:#163755,stroke:#426d92,color:#fff
```

The stopping calculation reserves two seconds of travel and 180 m beyond the modeled braking distance. A wet or unknown surface reduces assumed deceleration by 25%. The predictor gives no credit for future deceleration before contact.

Consider the landing model at 76,960 kg and 84 m/s on a 2,100 m runway. The nominal touchdown zone ends 700 m from the threshold. On a dry runway, the stopping calculation puts the latest touchdown **445 m** beyond the threshold. Changing only the surface to wet moves that limit to **10 m**, leaving almost no margin beyond the threshold. Both figures are rounded outputs of the simulator model.

Wheel contact and strut loads distinguish an initial impact from sustained support. Once the mains carry the aircraft, the controller regulates pitch rate as the nose comes down. It monitors for a bounce and uses measured deceleration and remaining runway to coordinate reverse thrust, spoilers and wheel braking.

For normal **pilot handover**, all three gear assemblies must support the aircraft, ground speed must be at or below 15 kt and the reversers must be stowed. Position, motion and control checks must remain satisfied for half a second. The plugin then confirms release before the pilot takes over for runway exit. Fault scenarios and gain trials have separate stopping criteria.

## Fault detection and control authority

A pitot fault and a loss of roll authority call for different responses. In the first case the controller needs a trustworthy airspeed estimate. In the second it needs to know how much of the commanded roll acceleration the aircraft can still produce.

**Air data.** STRATOS compares pilot, copilot and standby readings for indicated airspeed and barometric altitude. With three agreeing sources it uses the median. With one clear outlier it averages the agreeing pair. One second of persistent disagreement excludes the suspect source until all three agree for five continuous seconds. A data gap resets the timers and preserves confirmed faults. If all three instruments share a bias, the simulator’s independent physics reference can invalidate the consensus. It never supplies a replacement reading.

**Control effectiveness.** The estimator fits two responses to measured inputs, one for surface deflection and one for angular acceleration. After accounting for damping and attitude, it checks each fit on held-out samples and compares it with a local baseline. If the aileron moves normally but roll acceleration collapses, the estimates disagree. The controller permits a bounded gain increase only when both estimates repeatedly indicate a partial loss.

```mermaid
flowchart LR
    I[Air data] --> V[Vote and isolate]
    A[Surface travel] --> E[Axis response]
    R[Body rates] --> E
    V --> L{Control law}
    E --> L
    H[System health] --> L
    L --> N[Normal]
    L --> D[Sensor degraded]
    L --> B[Limited authority]
    L --> S[Stop required]
    style L fill:#163755,stroke:#426d92,color:#fff
```

Degraded modes restrict bank and climb, freeze integrators and request autopilot release. Restrictions take effect immediately. The controller restores the envelope gradually after sustained recovery. Loss of a required control axis or of reliable airspeed consensus in flight can latch a stop request.

### From a fault request to an observed effect

The server and plugin check that they share the same catalog of **409 candidate X-Plane failure selectors**. Actual availability depends on the aircraft and simulator. A scenario can trigger on one of 11 flight stages, a measured threshold, entry into a geographic region or the confirmed effect of an earlier failure.

The **12-case fault-tolerance review** covers a normal flight, six pitot and static faults, partial losses on three axes and two cases involving loss of consensus or authority. For a pilot-side pitot fault, the reviewer looks for simulator confirmation, an independent change in the signal, isolation of the correct source, a transition to degraded control and a qualified landing. Isolating a second, healthy source fails the case.

STRATOS also audits **20 subsystem switches** and **15 control registers**. For example, a generator switch can close while the bus remains unpowered. The audit records switch position and bus voltage separately. Hydraulic pressure, fuel pumps, bleed air, packs and ice protection have corresponding indications. The audit distinguishes an inhibited request from an unavailable control.

## Identifying aircraft dynamics from flight data

STRATOS groups samples by airspeed, mass and configuration. A clean aircraft at 210 kt and 66 tonnes belongs to the `clean/180-250/60-72t` regime. Gear and flap transitions, discontinuities and periods under native autopilot control are excluded. The estimator reconstructs air-relative body velocities from true airspeed, angle of attack and sideslip, then pairs them with roll, pitch and yaw rates.

$$
\mathbf{x} = [u,v,w,p,q,r]^{\mathsf T}, \qquad
\dot{\mathbf{x}} \approx W\,\Phi(\mathbf{x},\boldsymbol{\delta},\theta,\varphi)
$$

The estimator fits all six derivatives by time-weighted least squares. A linear model uses the scaled states, measured controls and attitude. A second model adds aileron–rudder and elevator–throttle interactions. Both describe local closed-loop behavior within the range of data recorded in that regime.

Every fourth five-second block is held out. The estimator rejects poorly conditioned fits and compares the two models on the reserved blocks. For each derivative it divides the interaction model’s root mean square error by the linear model’s error. The interaction model is preferred only when the mean ratio is below 0.90 and no individual ratio exceeds 1.05.

### Selecting and testing control gains

Gain screening uses at least three training flights and two independent holdout flights per regime. Eligible interaction models must achieve a validation $R^2$ of at least 0.80 on every derivative.

```mermaid
flowchart LR
    T[Training flights] --> S{Cost reduction}
    S -->|At least 5%| F[Freeze gains]
    H[Holdout flights] --> V{Validation}
    F --> V
    V -->|Pass| C[Trial candidate]
    V -->|Fail| R[Reject]
    S -->|Below 5%| B[Keep baseline]
    style F fill:#163755,stroke:#426d92,color:#fff
```

For each model, the search evaluates nine pairs of proportional and derivative gain multipliers against 12 pitch and bank disturbance cases. Each simulation lasts 20 seconds. The score penalizes tracking error, angular rates and control effort. A trajectory that leaves the observed range of any predictor disqualifies the candidate.

The selected gains must reduce worst-case cost by at least 5% on the training set and again on the holdout set. No individual holdout may regress by more than 5%. A failed validation ends the evaluation without a second search.

A simulator trial requires explicit enablement and a matching build. After ten continuous seconds in the selected clean-flight regime, the controller gradually applies the trial gains. An abort restores the baseline and locks out further activation for that trial. The final review compares a separate pair of baseline and trial flights.

### Aircraft performance and fuel

The performance model distinguishes current mass measurements, last valid readings and nominal assumptions. Separate calibration and validation flights test thrust response, the relationship between center of gravity and elevator trim, takeoff acceleration and landing deceleration across runway conditions.

The fuel model integrates measured flow through taxi, climb, cruise, descent and approach. It identifies phases that still use assumed rates and budgets contingency, diversion and reserve separately. Missing alternate distance leaves the total requirement unverified. Changes in recorded tank quantity provide an independent check on the integrated flow.

## Flight instruments and data analysis

In **Dispatch**, follow cross-track error, vertical deviation, target airspeed and the active FMS leg alongside the guidance modes. **Flight Deck** combines primary flight instruments, engine indications and 2D or 3D navigation views.

If an airspeed discrepancy appears, inspect the individual sources in **Avionics** and check packet timing in **Telemetry**. In **Analytics**, a shared cursor aligns 76 channels across 32 plot lanes grouped by unit. The operator can compare pitch demand, engine N1, sink rate and normal load at the same instant. Downsampling preserves extrema and gaps, so a short load spike remains visible when viewing the entire approach.

The plugin filters transient alerts and computes phase changes, event counts, airspeed and altitude trends, and RMS bank angle inside X-Plane. Six performance plots cover the flight envelope, airspeed relationships, engine symmetry, exhaust temperature and wind effects.

### Recording and replay

**Recorder** supports interval playback, event review, local storage and JSON or CSV export. The acquisition service writes a manifest, timestamped samples and a closing record to `.xmc.jsonl` or `.xmc.jsonl.gz`. It distinguishes packet loss from a simulator pause and closes the recording if the native clock moves backward. Import checks the schema, sample count and CRC-32 checksum when present.

A recording can support playback even when its timing rules out spectral analysis. The analysis checks sample spacing before computing a spectrum. It measures command lag and step response, fits second-order ARX models to angular rates and compares flights with matched commands. In a regression test with a known roll input, the analysis recovers 10% overshoot and a 50 ms rise time.

**ADS-B replay** reconstructs a trajectory from position reports. STRATOS converts geometric heights to mean sea level using EGM96, bounds dead reckoning for live tracks and uses shape-preserving Hermite interpolation between irregular fixes. A SQLite catalog indexes historical flights. Replay can reconstruct weather along the route, including wind at four levels. Estimated aircraft systems are labeled separately because a position track alone cannot identify control inputs.

## Flight-test review

### Touchdown load and landing quality

The last-flight report shows **TD SINK** and **TD LOAD** side by side. In the Shenzhen regression test, the only change to a passing test flight is a touchdown load of 1.630 g taken from a simulator recording. The vertical speed stays at −180 ft/min. The aircraft completes the route, but the impact exceeds the project’s 1.5 g limit.

| Change to the test flight | Landing verdict | Decisive observation |
| --- | --- | --- |
| None | **PASS** | −180 ft/min, 1.200 g and a valid wheel sequence |
| Substitute the Shenzhen impact | **FAIL** | 1.630 g at touchdown |
| Record one main-wheel bounce | **FAIL** | Main gear loses contact after touchdown |
| Remove the phase history | **UNVERIFIED** | Final approach, flare and rollout coverage cannot be established |

After a go-around, the reviewer separates attempts only when the recorded decision falls between observations in both simulator time and frame sequence. It checks the aircraft’s actual path through the recovery circuit, then reconstructs wheel contact, impact loads, attitude, nose lowering and rollout for the final approach.

After a qualified rollout, the reviewer compares each model’s forecasts from the final eight seconds with the time and position of main-wheel contact.

### Qualification across flights

The weather review uses runway-relative wind measurements to verify coverage of calm conditions, crosswinds from both sides, headwind, tailwind and recovery from a disturbance. For the recovery to count, the record must show at least three seconds of positive climb, no ground contact and continuous observations through the return to final.

```mermaid
flowchart LR
    F[(Flight reports)] --> R[14 test roles]
    R --> G[18 verdicts]
    M[Build manifest] --> I[Release checks]
    P[Installed files] --> I
    I --> Q{QA-02}
    G --> Q
    C[CI records] --> Q
    Q --> A[PASS]
    Q --> B[FAIL]
    Q --> U[UNVERIFIED]
    style A fill:#135c4d,stroke:#40937e,color:#fff
    style B fill:#8e343c,stroke:#bc6670,color:#fff
    style U fill:#725017,stroke:#b08337,color:#fff
    style Q fill:#163755,stroke:#426d92,color:#fff
```

The review checks that training and holdout sessions are independent and that the gain trial matches the screened candidate. It verifies the source revision and SHA-256 file digests against the application bundles and installed plugin, then checks CI and publication records for that revision.

Flight control, aircraft systems, fault tolerance, performance, mission execution and landing quality supply 18 prerequisite verdicts. **QA-02** is the nineteenth and final decision. Any measured failure takes precedence. A pass requires every prerequisite and a complete, consistent set of records.

### Software verification

At revision `03101ba`, the Linux test run passed **853 application tests** (163 web and 690 server), 12 integrated review tests and nine native C++ test executables. The release preflight, installer test and two Python reporting tests also passed. Simulator qualification requires a separate campaign of recorded X-Plane flights.

After building the application, run the following 25 tests to reproduce the landing, recovery and gain-screening cases without X-Plane.

```powershell
pnpm --filter @xplane/server test src/live-flight/landing-qualification.test.ts src/live-flight/recovery-flight-evidence.test.ts src/live-flight/coupled-screening.test.ts
```

## Getting started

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

## License and scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates or terrain checks for real-world flight operations, dispatch or training. X-Plane is a trademark of Laminar Research. STRATOS is independent of Laminar Research.
