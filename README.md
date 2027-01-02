<p align="center">
  <img src=".github/assets/stratos-banner.svg" width="320" alt="STRATOS" />
</p>

**STRATOS** is a flight engineering platform for **X-Plane 12**, built around autonomous flight control, fault-tolerant guidance and aircraft dynamics analysis. It supports autonomous missions with the stock Laminar Research Boeing 737-800 and motion-based manual flight from a smartphone.

The flight agents receive aircraft measurements and control feedback through a native X-Plane plugin. Those same observations drive the avionics displays, flight dynamics analysis and post-flight evaluation in the desktop workstation.

![STRATOS Flight Deck with primary flight instruments, engine indications and a live IFR navigation chart](.github/assets/screenshots/flight-deck.webp)

```mermaid
flowchart LR
    M(Mobile Cockpit) <-->|Control and telemetry| S[Control server]
    D(Desktop workstation) <-->|Mission and status| S
    A[Deterministic flight agents] <-->|Guidance loop| S
    S <-->|UDP v7| N[Native plugin]
    N <-->|DataRefs| X(X-Plane 12)
    S --> R[(Flight archive)]
    R --> V[Engineering review]
    style S fill:#163755,stroke:#426d92,color:#fff
```

## Autonomous Flight & Guidance

Three deterministic flight agents govern autonomous operations. **LiveSession** manages simulator control ownership and feedback integrity. **RouteExecution** sequences the mission and manages the flight management system (FMS), verifying autopilot mode capture against native readback. **RoutePilot** translates guidance targets into flight control and thrust commands, with gains scheduled for airspeed, aircraft mass and flap configuration.

Mission planning draws on AIRAC navigation data, runway geometry and a directed airway graph with altitude constraints and minimum off-route altitudes. Supported departure and arrival procedures (SIDs and STARs) and approaches retain their published altitude and speed restrictions. Route simplification preserves required fixes and significant changes in the lateral and vertical profiles within the FMS capacity. Optional digital elevation model screening evaluates terrain along the planned corridor, and mission review checks the aircraft's actual track against the planned route.

Dispatch brings route planning, vertical profiles and live guidance into the same workspace.

![Dispatch workspace showing a planned route, vertical profile, FMS leg and autonomous flight guidance](.github/assets/screenshots/dispatch.webp)

```mermaid
flowchart LR
    G[Route guidance] --> A{"Stable approach?"}
    A -->|Yes| L[Flare & contact]
    L --> B[Rollout control]
    B --> H(Pilot handover)
    A -->|No| R[Go-around]
    R -->|Rejoin| G
    R -->|Divert| D[Screen runways]
    D --> F[Confirm FMS]
    F --> G
    style G fill:#163755,stroke:#426d92,color:#fff
```

Flight control spans takeoff through runway handover. The agents track the active route leg and coordinate pitch and thrust to follow the altitude and speed profile. On approach, crosswind compensation and predictive landing guidance account for the developing descent, expected touchdown position and available stopping distance. Wheel contact and strut-load measurements distinguish touchdown from bounce and guide nose-wheel lowering. During rollout, measured deceleration informs the coordination of reverse thrust, spoilers and braking.

An unstable approach can trigger a go-around, with circuit re-entry or diversion subject to aircraft health, wind and landing performance. Recovery routes are loaded into the FMS and verified against native readback before guidance resumes. Handover is conditional on confirmed wheel support, runway position and low ground speed.

## Fault-Tolerant Flight Control

Redundant air-data voting compares airspeed and barometric altitude from the pilot, copilot and standby instruments to isolate faulty sources. Confirmed faults remain latched across telemetry interruptions, and an independent simulator physics reference can invalidate a misleading instrument consensus.

Surface deflection and angular acceleration reveal how much control authority remains after actuator degradation. When both measurements support a loss of effectiveness, the controller adapts its gains within bounded limits and tightens the flight envelope. Degraded modes freeze integrators and request autopilot release. Loss of essential feedback or control authority can trigger a protective stop of the autonomous session.

Fault injection is driven by a shared simulator failure catalog, with scenarios triggered by flight phase, measured conditions, geographic position or observed effects of earlier faults. Subsystem audits distinguish a command acknowledged by the simulator from a verified change in the aircraft's physical state.

## Aircraft Dynamics & Performance

STRATOS models aircraft behavior from observed control inputs and flight response. Its six-state coupled dynamics estimator uses air-relative body velocities and angular rates, fitting time-weighted local models across airspeed, weight and configuration regimes. Identification rejects insufficiently excited data and ill-conditioned fits. Held-out observations determine whether nonlinear interactions between control inputs improve on the linear model.

Control gains are screened on training flights and validated against independent holdout flights within the observed operating envelope. Selected profiles can progress to explicitly enabled simulator trials, with baseline gains restored on abort.

Separate training and validation flights support performance calibration for thrust response, center-of-gravity and trim relationships, takeoff acceleration and landing deceleration. Fuel estimates integrate consumption across flight phases and are checked against measured tank quantities, with separate allowances for diversion and reserve.

Landing assessment also compares constant-rate and trend-based contact forecasts with independently recorded main-wheel contact. These residuals quantify touchdown position and timing error, complementing the landing quality assessment.

## Mobile Flight Controller

The **Mobile Cockpit** turns a smartphone into a wireless flight controller in the phone's browser over HTTPS. A calibrated quaternion-based yoke translates device orientation into pitch and roll, with a soft-center response for precise input around neutral and no time-based smoothing.

A live flight display sits alongside the throttle, with idle and reverse detents, and touch controls for rudder, ground steering, trim and aircraft configuration. Throttle updates are coalesced to keep commands current without a queue backlog. Idle bypasses the delay, and disarming cancels pending input. Native control ownership is verified independently of pairing and arming. A watchdog can pause the simulator if the armed input stream is lost.

## Avionics & Flight Data

Flight Deck combines primary flight and engine instruments with FAA sectional and en-route charts or a three-dimensional flight path. Avionics provides a consolidated view of onboard systems, redundant instrument readings and flight control indications. Risk assessment runs inside the native plugin, with crew alerts tracing the onset and clearance of handling, propulsion, system and approach advisories.

![Avionics workspace with system telemetry, redundant air-data readings and the crew alerting lifecycle](.github/assets/screenshots/avionics.webp)

The Analytics workspace aligns flight parameters on a common time axis, preserving peaks and gaps during downsampling. Its engineering views cover aircraft motion, aerodynamic forces, propulsion and control surface response, with velocity–load factor envelopes, angle-of-attack relationships and engine performance plots.

![Analytics workspace showing synchronized airspeed, altitude, radio altitude and vertical-speed trends](.github/assets/screenshots/analytics.webp)

Recorded flights support synchronized playback, event review and data export. Native flight archives carry timestamped samples and CRC-32 integrity checks, distinguishing packet loss from simulator pauses and detecting clock discontinuities. Offline reporting produces PDF and HTML flight debriefs.

Dispatch also supports live ADS-B tracking and historical flight replay. Geometric altitude is corrected to mean sea level using EGM96, while bounded dead reckoning and shape-preserving Hermite interpolation reconstruct irregularly sampled tracks. Historical weather provides wind information at multiple altitude levels.

## Native Integration & Flight Validation

A React workstation communicates with the NestJS control server over WebSocket. The server exchanges commands and aircraft measurements with a native C++20 XPLM4 plugin over shared-secret authenticated UDP. Simulator time governs control integration, native monotonic timestamps establish observation order, and server arrival times measure link freshness.

```mermaid
flowchart LR
    C[Command history] --> V{"Accept frame?"}
    T[Native sample] --> V
    V -->|Valid| U[Update controls]
    U --> X(X-Plane)
    X --> T
    V -->|Eligible gap| H[Observe or hold]
    V -->|Unsafe| R[Stop & release]
    style V fill:#163755,stroke:#426d92,color:#fff
```

Telemetry diagnostics expose the health of the control loop, including feedback latency, command application timing, sequence gaps and native control tracking. Sequence validation and native command acknowledgements establish whether control feedback is current and commands have been applied. During eligible interruptions, guidance can observe without issuing new commands or maintain a stationary brake hold. A loss of authority requires a protective stop, with restoration of pilot control confirmed by native readback.

```mermaid
flowchart LR
    R[(Recorded aircraft state)] --> S[Flight-test evidence]
    S --> G[Qualification gates]
    G --> Q{Integrated decision}
    B[Build identity & CI] --> Q
    Q --> P[PASS]
    Q --> F[FAIL]
    Q --> U[UNVERIFIED]
    style Q fill:#163755,stroke:#426d92,color:#fff
    style P fill:#135c4d,stroke:#40937e,color:#fff
    style F fill:#8e343c,stroke:#bc6670,color:#fff
    style U fill:#725017,stroke:#b08337,color:#fff
```

Simulator flight qualification evaluates mission execution, aircraft handling and performance under normal and degraded conditions. Landing review separates successive approach attempts and verifies touchdown loads, wheel contact sequence and rollout. The integrated verdict depends on measured flight evidence, verified build provenance and corresponding CI evidence. A demonstrated violation fails qualification, while incomplete evidence remains unverified.

## Getting Started

<details>
<summary>Run the desktop workstation</summary>

Use Node.js 24 and pnpm 12. In PowerShell, run the following commands to start with simulator output disabled.

```powershell
git clone https://github.com/hwspen7/STRATOS.git
cd STRATOS
pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open the [desktop workstation](http://127.0.0.1:3000/?view=desktop). For development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

</details>

<details>
<summary>Install the published Windows runtime</summary>

With Node.js 24 installed, close X-Plane and any running STRATOS server. From the repository root, run:

```powershell
.\Install.cmd "G:\Steam\steamapps\common\X-Plane 12"
.\Start.cmd
```

Replace the simulator path as needed. The installer restores dependencies, backs up the existing configuration and installs the matched native plugin with local simulator output enabled. Keep X-Plane supervised. The tracked runtime is published separately from the source tree; its build revision is recorded in `runtime/BUILD-MANIFEST.json`. Reinstall after runtime updates.

</details>

<details>
<summary>Connect X-Plane 12 on Windows from source</summary>

Autonomous flight requires the stock Laminar Research 737-800 and a matching native plugin. Build the plugin with CMake 3.20 or later, Visual Studio C++ tools and the official X-Plane SDK. Replace the SDK path with your local installation.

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

</details>

<details>
<summary>Pair a phone as a wireless controller</summary>

Connect the phone and workstation to the same trusted network. Set `HOST` to the workstation’s LAN address and configure `TLS_CERT_FILE` and `TLS_KEY_FILE` with a certificate the phone trusts and its matching private key. Restart the server.

Open the workstation’s HTTPS address on the phone with `?view=mobile`. In **Settings**, enter the six-digit pairing code from the server. Hold the phone in landscape, select **Enable Motion**, grant sensor access and tap **Recenter**. Check the pitch and roll indicators before selecting **Arm Control**. Disarm before recalibrating.

</details>

## License & Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates or terrain checks for real-world flight operations, dispatch or training. X-Plane is a trademark of Laminar Research. STRATOS is independent of Laminar Research.
