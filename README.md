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

**STRATOS** is a flight autonomy, avionics and engineering analysis platform for **X-Plane 12**. It combines autonomous mission execution with the stock Laminar Research Boeing 737-800, motion-based mobile flight control and a native interface for measuring aircraft response.

Closed-loop guidance, fault-tolerant control and coupled aircraft dynamics identification operate on the same native telemetry that supports performance calibration and independent flight qualification.

```mermaid
flowchart LR
    M(Mobile Cockpit) <-->|Manual control| S[Control server]
    D(Desktop workspace) <-->|Mission and telemetry| S
    A[Flight agents] <-->|Guidance & feedback| S
    S <-->|Authenticated UDP| N[Native C++ plugin]
    N <-->|DataRefs| X(X-Plane 12)
    S --> R[(Flight records)]
    R --> V[Engineering review]
    style S fill:#163755,stroke:#426d92,color:#fff
```

## Autonomous Flight & Guidance

Deterministic flight agents coordinate mission execution from takeoff through runway handover. The mission planner uses runway geometry, supported published procedures and a directed airway graph, with altitude constraints, minimum off-route altitude checks and optional terrain screening against a digital elevation model (DEM). Aircraft performance models inform fuel budgets and alternate routing.

The guidance system integrates lateral path tracking, vertical profile following and coordinated pitch/thrust control. Gain scheduling adapts control response to airspeed, aircraft mass and flap configuration. Verified flight management system (FMS) leg sequencing and autopilot mode capture govern transfers of control authority.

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

**Predictive landing control** estimates touchdown time, position and remaining stopping margin from measured descent dynamics and runway conditions. Independent wheel-contact and load observations distinguish touchdown, bounce and nose-wheel lowering. The rollout controller coordinates reverse thrust, spoilers and braking using measured ground deceleration. When an approach becomes unstable, autonomous recovery can initiate a go-around, rejoin the circuit or divert to an alternate runway screened for wind, fuel, aircraft health and stopping margin. Replacement routes require native FMS confirmation.

## Fault-Tolerant Flight Control

STRATOS combines **fault detection, isolation and control-law reconfiguration**. Triple-redundant air-data voting isolates a disagreeing airspeed or altitude source and detects common-mode anomalies. Online estimation of residual control authority compares actuator displacement and angular response against a local baseline. Confirmed degradation drives bounded gain adjustments, tighter flight-envelope limits or protective termination when required.

A shared catalog defines **409 candidate simulator failure selectors**, with injection based on flight phase, measured thresholds, geographic conditions or the confirmed effect of another failure. The systems interface audits 20 subsystem switch channels and 15 control registers, separating command readback from physical response across electrical, hydraulic, propulsion, fuel, pneumatic and ice-protection systems.

## Aircraft Dynamics & Performance

A **six-state coupled dynamics estimator** identifies the relationship between air-relative body velocities, angular rates and control inputs from native flight measurements. Time-weighted regression fits local dynamics across airspeed, mass and configuration regimes. Held-out observations evaluate whether nonlinear aileron–rudder and elevator–throttle interactions improve on the linear baseline.

The calibration framework screens control gains across independent flight datasets and stress-tests candidate responses within the observed operating envelope. Simulator gain trials require explicit enablement and restore baseline gains on abort. Performance modeling extends to mass and center-of-gravity effects, propulsion response, phase-specific fuel consumption and runway acceleration and deceleration.

## Mobile Flight Controller

The browser-based **Mobile Cockpit** turns a smartphone into a wireless flight controller with a calibrated quaternion-based yoke. Landscape motion sensing provides continuous pitch and roll input, with soft-center response shaping for precise control.

The touch cockpit integrates a live primary flight display, forward and reverse thrust, rudder and ground steering, pitch trim, flaps, landing gear, speedbrake and wheel braking. HTTPS-based LAN pairing, native control-ownership checks and an interruption watchdog govern engagement and release.

## Avionics & Flight Data

The desktop workspace combines **Flight Deck, Dispatch, Avionics, Analytics, Recorder and Telemetry** in a shared operating environment. Primary instruments, flight-mode annunciations, engine indications, aircraft system topology and 2D/3D navigation views keep aircraft state and mission progress visible throughout flight.

Analytics aligns **76 telemetry channels across 32 trend lanes** with extrema-preserving downsampling. The integrated recorder supports flight archives with CRC-32 integrity checks, synchronized event review, interval replay and JSON/CSV export. The Python reporting tool produces PDF and HTML engineering debriefs. Live ADS-B tracking and historical replay reconstruct irregular trajectories with shape-preserving Hermite interpolation and optional multi-altitude weather playback.

## Native Integration & Flight Qualification

A NestJS server connects the React desktop and mobile workspaces to a native C++20 XPLM4 plugin. The plugin acquires aircraft state at up to **40 Hz**, using shared-secret authenticated UDP with sequence validation, command acknowledgements and independent sampling timestamps. Separate simulator, native and server clocks preserve feedback timing, while ownership guards and watchdogs govern control engagement, command delivery and release.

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

The qualification framework independently evaluates guidance, landing quality, aircraft systems, fault tolerance, performance and mission execution. It separates calibration, holdout and simulator trial datasets, reconstructs landing attempts from recorded measurements and verifies source revision and SHA-256 build digests. A positive integrated qualification requires all 18 prerequisite gates to pass. Missing evidence yields an unverified result, while measured violations take precedence and produce a failure.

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
