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

**STRATOS** is a flight control and analysis platform for **X-Plane 12**. Fly by hand with your phone as a wireless controller, or plan an autonomous mission for the stock Boeing 737-800. The desktop workstation tracks the flight in real time and lets you review control inputs alongside the aircraft’s response.

```mermaid
flowchart LR
    T[Phone motion] --> M(Mobile Cockpit)
    C[Touch controls] --> M
    D(Dispatch) --> A[Flight agents]
    M <-->|Manual| B[Control bridge]
    A <-->|Autonomous| B
    B <-->|Plugin| X(X-Plane 12)
    B -->|Telemetry| F(Flight Deck)
    B -->|Samples| R[(Recorder)]
    style B fill:#163755,stroke:#426d92,color:#fff
```

## Mobile flight controller

**Mobile Cockpit** runs in your phone’s browser. Hold the phone in landscape and tilt it like a yoke to control pitch and roll. Quaternion-based motion tracking measures rotation from your chosen neutral position, with reduced sensitivity near center for fine corrections.

A live primary flight display sits between the throttle lever and the touch controls. The throttle has an idle detent and a reverse range. Rudder, pitch trim, flaps, landing gear, speedbrake and wheel brakes stay within thumb reach. You can record the flight and export it as CSV directly from the phone.

## Autonomous flight

**Dispatch** builds a flight plan from runway geometry, published procedures and airways. The planner respects altitude and speed constraints and estimates fuel for the trip, diversion and reserve. With local elevation data, it also checks terrain clearance along the route.

The **flight agents** fly the route from takeoff through rollout. They use feedback from X-Plane to track the active leg, coordinate pitch and thrust, and compensate for crosswinds. Control gains adapt to airspeed, mass and flap configuration.

```mermaid
flowchart LR
    A(Approach) -->|Stable| F[Flare]
    F --> L[Touchdown]
    L --> R[Rollout]
    R --> H(Pilot handover)
    A -->|Unstable| G[Go-around]
    G -->|Retry| A
    G -->|Divert| D[Select runway]
    D --> V[Verify FMS route]
    V --> A
    style G fill:#163755,stroke:#426d92,color:#fff
```

On final, the controller predicts touchdown position and stopping margin from sink rate, speed and runway conditions. It can initiate a go-around, rejoin the approach or divert to another runway. After touchdown, wheel loads and measured deceleration guide nose lowering, reverse thrust and braking until the pilot takes over for runway exit.

## Flight deck and avionics

**Flight Deck** combines primary instruments, engine indications and 2D or 3D navigation views. **Avionics** shows how electrical, hydraulic, fuel and pneumatic systems respond to crew commands and simulated failures.

Fault injection can be scheduled by flight phase, location or aircraft state. The controller cross-checks three air data sources and estimates remaining control authority from surface deflection and angular acceleration. It can isolate a faulty source, limit bank and climb, and adapt control gains to a partial loss of authority.

## Flight data and replay

The native C++20 plugin captures flight data at up to **40 Hz**. **Analytics** aligns 76 telemetry channels on a shared timeline, preserving short peaks and gaps as you zoom out. **Recorder** lets you replay a selected interval, inspect events and export flight data as JSON or CSV.

Step response and frequency analysis reveal how quickly the aircraft responds to control inputs. Six-state system identification models the coupling between linear and angular motion across flight regimes. Landing review separates successive approaches and measures touchdown loads, wheel contact sequence and rollout performance.

**Dispatch** also supports live ADS-B tracking and historical replay. It reconstructs flight paths between position reports and can replay weather along the route, including winds at multiple altitudes.

## Getting started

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

## License and scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates or terrain checks for real-world flight operations, dispatch or training. X-Plane is a trademark of Laminar Research. STRATOS is independent of Laminar Research.
