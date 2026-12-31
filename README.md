<p align="center">
  <img src=".github/assets/stratos-banner.svg" width="320" alt="STRATOS" />
</p>

<p align="center">
  <img alt="X-Plane 12" src="https://img.shields.io/badge/Simulator-X--Plane%2012-075985?style=flat-square" />
  <img alt="Native C++20" src="https://img.shields.io/badge/Native-C%2B%2B20-155e75?style=flat-square" />
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-1d4e89?style=flat-square" />
  <img alt="Native protocol v7" src="https://img.shields.io/badge/Protocol-v7-0f766e?style=flat-square" />
  <a href="LICENSE"><img alt="PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-475569?style=flat-square" /></a>
</p>

**STRATOS** is a flight engineering platform for **X-Plane 12**. It flies autonomous missions with the stock Laminar Research Boeing 737-800 and supports manual flight through a smartphone. The desktop workstation provides mission planning, live avionics and engineering analysis.

A native plugin reports aircraft state and control readback. The flight agents use this feedback to guide the aircraft and adapt to measured faults. The same observations support coupled aircraft dynamics identification, performance calibration and independent flight qualification.

![STRATOS Flight Deck with primary flight instruments, engine indications and a live IFR navigation chart](.github/assets/screenshots/flight-deck.webp)

```mermaid
flowchart LR
    M(Mobile Cockpit) <-->|Control and telemetry| S[Control server]
    D(Desktop workstation) <-->|Mission and status| S
    A[Flight agents] <-->|Guidance loop| S
    S <-->|UDP v7| N[Native plugin]
    N <-->|DataRefs| X(X-Plane 12)
    S --> R[(Flight archive)]
    R --> V[Engineering review]
    style S fill:#163755,stroke:#426d92,color:#fff
```

## Autonomous Flight & Guidance

Three flight agents share responsibility for the autonomous mission. **LiveSession** manages simulator ownership and validates feedback. **RouteExecution** sequences flight phases, loads the flight management system (FMS) and verifies autopilot mode capture. **RoutePilot** computes pitch, roll, yaw and thrust demands, with gain scheduling by airspeed, mass and flap configuration and rate-limited commands.

The mission planner uses AIRAC-consistent data and runway geometry to resolve supported departure, arrival and approach procedures. Airway graph search respects altitude limits and minimum off-route altitudes (MORA). Published fixes retain their altitude and speed constraints, with optional digital elevation model (DEM) screening along the planned corridor. To fit the native 96-fix FMS capacity, route simplification preserves required waypoints and prioritizes large horizontal and vertical deviations. Mission review checks actual corridor traversal and waypoint passage against the plan.

Dispatch shows the planned route and altitude profile alongside live guidance deviations and FMS progress.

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

The agents fly the route from takeoff through runway handover. Lateral guidance tracks the active leg, while vertical guidance coordinates pitch and thrust to follow the altitude and speed profile. On final, the controller applies crosswind corrections and uses descent rate and acceleration to predict touchdown time, position and stopping margin. Independent wheel-contact and strut-load measurements distinguish touchdown from bounce and guide nose-wheel lowering. During rollout, reverse thrust, spoilers and braking are coordinated using measured deceleration.

If the approach becomes unstable, the controller initiates a go-around and can rejoin the circuit or divert. The recovery planner screens alternate runways for wind, aircraft health, fuel and stopping margin, then stages the new route in the FMS. Guidance switches only when native readback confirms the replacement route and active leg. Pilot handover requires verified wheel support, runway position and low ground speed.

## Fault-Tolerant Flight Control

Triple-redundant air-data voting compares pilot, copilot and standby readings of airspeed and barometric altitude to isolate a disagreeing instrument. Persistent faults remain latched across interruptions in telemetry. If the instruments share a bias, the simulator’s independent physics reference can invalidate the consensus.

The controller estimates residual control authority from surface deflection and angular acceleration. When both measurements confirm a partial loss, the control law adjusts gains within limits and restricts bank and climb. Degraded modes freeze integrators and request autopilot release. Loss of a required axis or trusted airspeed can force a protective stop.

Fault scenarios use a shared catalog of **409 candidate simulator failure selectors**. Injection can occur at a flight phase, a measured threshold, a geographic location or after an earlier fault is confirmed or its effect is observed. System audits cover 20 subsystem switches and 15 control registers, separating command readback from the physical response of the aircraft.

## Aircraft Dynamics & Performance

The **six-state coupled dynamics estimator** uses native flight measurements to fit local models of air-relative body velocities and angular rates. Time-weighted regression fits a response model for each airspeed, mass and configuration regime. Held-out observations determine whether nonlinear aileron–rudder and elevator–throttle interactions improve on the linear fit.

Gain screening selects candidates on training flights and tests the fixed selection on independent holdout flights. A candidate must improve response within the observed operating envelope before an explicitly enabled simulator trial. An abort restores the baseline gains.

Performance calibration uses separate training and validation flights to fit models of thrust response, center-of-gravity and trim relationships, takeoff acceleration and landing deceleration. The fuel model integrates flow across taxi, climb, cruise, descent and approach and compares it with measured tank quantities. Mission planning budgets trip fuel, diversion and reserve separately.

## Mobile Flight Controller

The **Mobile Cockpit** runs over HTTPS in the phone's browser. A calibrated quaternion yoke maps device rotation to pitch and roll. A static soft-center response curve provides fine control near neutral without time-based smoothing.

A live primary flight display sits between the throttle, with idle and reverse detents, and the touch controls. Rudder and ground steering share the cockpit with trim, flaps, speedbrake, brakes and landing gear.

During throttle movement, the server retains the latest lever position within each 95 ms command interval. Idle bypasses the interval, and disarming clears pending requests. Pairing and arming are separate from native control ownership. A watchdog can pause the simulator if an armed controller stops sending input.

## Avionics & Flight Data

Flight Deck pairs primary flight and engine instruments with street maps, FAA VFR sectional and IFR en-route charts, or a 3D flight path. Avionics shows the state of electrical, hydraulic, fuel, pneumatic and ice-protection systems alongside instrument comparisons and flight control indications.

Inside X-Plane, the plugin calculates separate risk measures for handling, propulsion, aircraft systems and approach. The crew alerting display tracks raised and cleared advisories, with a chronological event log and CSV export.

![Avionics workspace with system telemetry, redundant air-data readings and the crew alerting lifecycle](.github/assets/screenshots/avionics.webp)

Analytics aligns **76 telemetry channels across 32 trend lanes** and preserves extrema and gaps during downsampling. Its performance views include a velocity–load factor (V–n) envelope, angle-of-attack and airspeed relationships, and engine symmetry and exhaust-temperature plots.

![Analytics workspace showing synchronized airspeed, altitude, radio altitude and vertical-speed trends](.github/assets/screenshots/analytics.webp)

Recorder stores flight data in compressed archives with CRC-32 integrity checks for synchronized playback, event review and JSON/CSV export. The offline reporting tool produces PDF and HTML flight debriefs.

Dispatch also supports live ADS-B synchronization and historical replay. EGM96 converts geometric altitude to mean sea level, while bounded dead reckoning and shape-preserving Hermite interpolation reconstruct the track from irregular reports. Historical weather replay includes wind at multiple altitude levels.

## Native Integration & Flight Qualification

The React workspace exchanges commands and telemetry with a NestJS server over WebSocket. The server's connection to the native C++20 XPLM4 plugin uses shared-secret authenticated UDP v7. The plugin publishes aircraft state at up to **40 Hz**. Simulator time drives control integration, the plugin's monotonic timestamp locates each observation in time, and server arrival time measures link freshness.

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

Sequence checks and command acknowledgements establish feedback integrity. A bounded gap may permit observation without new commands or a stationary brake hold. Loss of authority requires a protective stop. The server waits for native release confirmation before reporting that pilot control has been restored.

```mermaid
flowchart LR
    R[(Native flight evidence)] --> S[14 flight-test roles]
    S --> G[18 prerequisite gates]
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

The qualification suite assigns recorded measurements to 14 flight-test roles and evaluates 18 prerequisite gates covering guidance, weather, aircraft systems, fault tolerance, performance and mission execution. Landing review separates successive attempts and checks impact loads, wheel sequence and rollout against the project's criteria. A pass requires all gates, matching source revision and SHA-256 build digests, and corresponding CI evidence. A measured violation results in failure, while incomplete evidence leaves qualification unverified.

## Getting Started

<details>
<summary>Run the desktop workstation</summary>

Use Node.js 24 and pnpm 12. In PowerShell, run the following commands to start with simulator output disabled.

```powershell
git clone --branch redesign/workspace-ui https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps
pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open the [desktop workstation](http://127.0.0.1:3000/?view=desktop). For development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

</details>

<details>
<summary>Connect X-Plane 12 on Windows</summary>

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
