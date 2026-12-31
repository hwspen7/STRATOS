&lt;p align=&quot;center&quot;&gt;
  &lt;img src=&quot;.github/assets/stratos-banner.svg&quot; width=&quot;420&quot; alt=&quot;STRATOS&quot; /&gt;
&lt;/p&gt;

&lt;p align=&quot;center&quot;&gt;
  &lt;a href=&quot;https://github.com/hwspen7/XMC-FlightOps/actions/workflows/checks.yml&quot;&gt;&lt;img alt=&quot;CI Checks&quot; src=&quot;https://img.shields.io/github/actions/workflow/status/hwspen7/XMC-FlightOps/checks.yml?branch=redesign/workspace-ui&amp;style=flat-square&amp;label=CI&amp;color=0284c7&quot; /&gt;&lt;/a&gt;
  &lt;img alt=&quot;Simulator: X-Plane 12&quot; src=&quot;https://img.shields.io/badge/X--Plane%2012-XPLM4%20Protocol%20v7-075985?style=flat-square&quot; /&gt;
  &lt;img alt=&quot;Core Stack&quot; src=&quot;https://img.shields.io/badge/Stack-C%2B%2B20%20%7C%20TypeScript%205%20%7C%20React%2019-1d4e89?style=flat-square&quot; /&gt;
  &lt;img alt=&quot;Verification&quot; src=&quot;https://img.shields.io/badge/Qualification-18%20Conjunctive%20Gates-0f766e?style=flat-square&quot; /&gt;
  &lt;a href=&quot;LICENSE&quot;&gt;&lt;img alt=&quot;PolyForm Noncommercial 1.0.0&quot; src=&quot;https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-475569?style=flat-square&quot; /&gt;&lt;/a&gt;
&lt;/p&gt;

**STRATOS** is a closed-loop flight autonomy, avionics systems engineering, and flight-data analysis platform for **X-Plane 12**. You can fly manually using a phone as a wireless quaternion yoke or execute full origin-to-destination autonomous missions on the Laminar Research Boeing 737-800, while the desktop workstation monitors telemetry, systems readback, and flight-envelope health in real time.

Rather than wrapping passive simulator gauges or open-loop joystick scripts, STRATOS closes the full loop across four layers: a **C++20 XPLM4** flight-loop plugin with fail-closed UDP telemetry and ownership guards, a **NestJS 11** autonomy and system-identification hub, a **React 19 + Three.js** desktop and mobile glass cockpit, and an **18-gate conjunctive qualification suite** that audits measured simulator evidence before any runtime release is accepted.

```mermaid
flowchart LR
  M["Mobile Cockpit<br/>Quaternion Yoke · B787 PFD"] <-->|"WSS · 23 Channels"| S["NestJS 11 Control Hub<br/>RoutePilot · 6-State ID · FTC · FDR"]
  D["Desktop Workstation<br/>Flight Deck · Avionics · 76-Ch FOQA"] <-->|"WebSocket"| S
  S <-->|"Auth UDP v7 · ~40 Hz"| N["C++20 XPLM4 Plugin<br/>Guards · 4D Risk · 200+ Signals"]
  S -->|"CRC-32 .xmc.jsonl.gz"| V["Qualification & Debrief<br/>18-Gate Audit · Python PDF/HTML"]

  style S fill:#0f172a,stroke:#38bdf8,color:#f1f5f9
  style N fill:#0f172a,stroke:#7dd3fc,color:#f1f5f9
```

---

## Autonomous Flight Control, Identification & Recovery

Autonomous execution is anchored by `RoutePilot`, `RouteExecution`, and `LiveSession` (`apps/server/src/live-flight/`). A deterministic flight-phase state machine coordinates lateral track guidance, vertical profile capture, and speed/thrust energy management, interfacing directly with native autopilot modes and FMS leg sequencing while arbitrating control authority and verifying independent release before returning manual control to the pilot.

```mermaid
flowchart LR
  P["Mission & Terrain<br/>Airways · Local SID/STAR<br/>DEM Corridor · MORA"] --> G["Control Laws & Guidance<br/>Gain Scheduling · 6-State ID<br/>Lateral · Vertical · Energy"]
  G --> L["Approach, Flare & Rollout<br/>Predictive Touchdown · Sink Rate<br/>Wheel Contact · Derotation · Brakes"]
  L -->|"Verified Release"| H["Pilot Handover"]
  L -.->|"Unstable / Bounce"| R["Autonomous Recovery<br/>Go-Around ≤ 4 · Alternate<br/>Isolated RecoveryFms"] --> G

  style G fill:#0f172a,stroke:#38bdf8,color:#f1f5f9
  style R fill:#172554,stroke:#7dd3fc,color:#f1f5f9
```

**Control Laws & System Identification** (`coupled-identification.ts`, `coupled-screening.ts`, `gain-screening.ts`, `gain-trial.ts`, `response-identification.ts`) — Control gains are scheduled across airspeed, aircraft mass, and flap configuration (`clean/180-250/60-72t`) with command smoothing and actuator rate limiting. Multi-axis coupled dynamics are modeled via a six-state local observational response estimator that tests sparse nonlinear interactions against linear baselines and rejects unobservable quiet segments. Candidate gains are screened on strictly separated training and holdout datasets, exercised through bounded gain trials (`tools/calibration/`), and automatically reverted to the baseline controller if independent validation fails.

**Precision Approach, Flare & Rollout** (`guidance-shaping.ts`, `terminal-longitudinal.ts`, `landing-qualification.ts`, `contact-prediction-calibration.ts`, `gear-evidence.ts`) — Terminal guidance propagates live approach height, runway station, airspeed, and vertical speed into variable-cadence flare blending without resetting to nominal assumptions. The controller regulates pre-touchdown sink rate, predicts touchdown station and stopping margin (with offline residual calibration on contiguous rollout samples), verifies independent per-wheel landing-gear contact order, detects bounces, controls post-touchdown derotation pitch rate, and coordinates reverse thrust, spoilers, and closed-loop braking from measured ground deceleration.

**Autonomous Recovery & Diversion** (`RecoveryMonitor`, `NormalRecoveryMonitor`, `RecoveryFms`) — Unstable approaches trigger autonomous go-around execution with dedicated flap and thrust schedules, supporting up to **four bounded go-arounds** in a normal simulated mission before escalating to diversion. Alternate runways are screened against remaining fuel, wind components, aircraft health, and runway geometry. Recovery trajectories are isolated from nominal route state, loaded into the native FMS with independent readback verification, and audited by separate recovery-evidence reviewers.

---

## Fault-Tolerant Avionics, Systems & Mission Planning

**Sensor Redundancy & Fault-Tolerant Control** (`air-data.ts`, `fault-control.ts`, `control-authority.ts`, `health-continuity.ts`) — STRATOS cross-checks three independent air-data sources (`pilot`, `copilot`, and `standby` IAS and barometric altitude) through triple-modular-redundancy (TMR) consensus voting (`consistent`, `isolated`, `ambiguous`, `unavailable`), automatically isolating a single disagreeing pitot/static channel and flagging common-mode anomalies. Under actuator degradation, online residual control-authority estimation drives bounded control-law reconfiguration and degraded flight-mode limits, while confirmed fault states persist across transient telemetry dropouts.

**Closed-Loop Aircraft Systems & Failure Injection** (`subsystem-audit.ts`, `control-readback.ts`, `packages/shared/src/failures.ts`) — Electrical, hydraulic, propulsion/fuel, pressurization/ECS, anti-ice, flight-control-surface, and landing-gear health are monitored beyond passive display values. The server audits **20 native subsystem switch channels** and **15 hardware control request registers** (`roll`, `pitch`, `yaw`, `throttle`, brakes, flaps, speedbrake, gear, and exterior lights), explicitly distinguishing `requested`, `matched`, `mismatched`, `unavailable`, and `inhibited` states. A cross-language SHA-digested catalog (`d4ff9fca46cc`) defines **409 candidate simulator failure selectors** triggerable across 11 flight stages and 7 physical thresholds, alongside deterministic power-loss incident case routes (`AO-2024-057`, `AO-2023-007`).

**Navigation, Terrain & Performance Modeling** (`mission.ts`, `nav-data.ts`, `terrain-corridor.ts`, `performance-model.ts`, `fuel-mission.ts`) — Independent mission planning routes over directed airways without relying on historical tracks, checks X-Plane navigation data against AIRAC consistency, parses runway geometry and a verified local subset of SID/STAR/APPCH procedures, and screens route corridors against local DEM elevation tiles and MORA constraints. Performance modules enforce mass continuity, CG and elevator-trim response modeling, five-phase (`taxi` through `approach`) trip/alternate/reserve fuel budgeting, takeoff/landing ground-roll analysis, and holdout calibration.

---

## Native C++20 XPLM4 Integration & Mobile Control

**Real-Time Flight-Loop Bridge (`native/xplane-plugin/`)** — The C++20 XPLM4 plugin reads and writes X-Plane DataRefs inside the real-time flight-loop callback at up to **~40 Hz**, communicating over shared-secret authenticated UDP (**Protocol v7**). Its fail-closed wire schema streams 200+ signals—including 16-engine indexed arrays, 10-wheel strut contact and force arrays, and 6-DOF aerodynamic forces and moments—alongside sequence numbers, independent simulator and server clocks, command ACK (`lastAckSequence`), out-of-order and stale packet rejection, and wire-latency metrics (`loopHz`, `maximumInputGapMs`, `maximumApplyUs`, `controlAgeMs`). Dedicated `pause_guard`, `flight_input_guard`, `trim_controller`, and `latest_control` modules enforce watchdog timeouts, conflict detection, and safe release, while `flight_analysis.hpp` computes real-time 4D FOQA risk (handling, propulsion, systems, approach) directly on the plugin. A custom 8-header XPLM4 SDK stub harness (`tests/sdk-stubs/`) compiles and executes **9 native CTest suites** headlessly across Linux, macOS, and Windows CI without X-Plane installed.

**Mobile Quaternion Yoke & Coalescing Transport (`apps/web/src/input/`, `apps/server/src/control/`)** — **Mobile Cockpit** runs in Safari over LAN HTTPS and measures pitch and roll from a user-calibrated neutral attitude via quaternion conjugation ($q_{\text{rel}} = q_0^* \otimes q$), eliminating Euler gimbal lock. Physical phone travel (`60°` roll / `35°` pitch) maps through a monotonic soft-center curve (`0.015` deadzone, `0.85` center gain) alongside a B787-inspired PFD, idle-detent/reverse throttle, and touch controls. On the server, `LatestThrottleQueue` coalesces intervening updates within a `95 ms` cadence window so final lever positions are never dropped and stale commands never queue up, while urgent `idle (0%)` commands bypass immediately and disarming flushes all pending requests.

---

## Flight Data Engineering & 18-Gate Qualification

```mermaid
flowchart LR
  ACQ["~40 Hz Acquisition<br/>Hermite Interpolation<br/>CRC-32 .xmc.jsonl.gz"] --> ANA["Time & Frequency Analysis<br/>76-Ch / 32-Panel Trends<br/>ARX ID · PSD · 3D · PDF/HTML"]
  ACQ --> ROLE["14 Evidence Roles<br/>Normal · Weather · Systems<br/>FTC · Perf · Fuel · Gain · Mission"]
  ROLE --> GATE["18 Conjunctive Gates<br/>FC-01..04 · SYS-01..03 · FTC-01..03<br/>PERF-01..05 · MIS-01..02 · QA-01"]
  GATE --> REL["Cryptographic Preflight<br/>BUILD-MANIFEST.json SHA-256<br/>win.xpl & Git Commit Match"]

  style GATE fill:#0f172a,stroke:#38bdf8,color:#f1f5f9
  style REL fill:#172554,stroke:#7dd3fc,color:#f1f5f9
```

**Data Acquisition, Trends & Reconstruction** (`apps/server/src/flight-recording/`, `apps/web/src/telemetry/`, `analysis/flight_report.py`) — Live ADS-B tracking and historical replay reconstruct irregularly sampled trajectories via shape-preserving Hermite interpolation and optional multi-altitude weather playback. Continuous ~40 Hz telemetry streams into CRC-32-verified `.xmc.jsonl.gz` archives. **Analytics** renders **76 telemetry channels across 32 plot partitions** using min-max extrema-preserving downsampling so touchdown G-loads, bank spikes, and EGT excursions remain visible across long flights. Offline, `analysis/flight_report.py` validates the `xmc.flight-record.v1` schema (bounds, monotonic timestamps, finite values) and generates standalone Matplotlib **PDF and HTML** debrief reports.

**Conjunctive Verification & Release Integrity** (`tools/qualification/`, `tools/calibration/`) — `tools/qualification/qualify-integrated.cjs` evaluates **18 conjunctive engineering gates** across **14 independent flight-test roles**; any single missing, malformed, or failed reviewer verdict yields `UNVERIFIED` or `FAIL`. `check-maturity-release.cjs` verifies `runtime/BUILD-MANIFEST.json` SHA-256 and CRC-32 digests across `win.xpl`, server/web bundles, and the exact Git commit revision.

> **Engineering Boundaries & Current UI Scope**
> - **Workspace navigation**: All 23 server WebSocket channels (manual control, live ADS-B sync, dispatch/route/go-around, historical replay, and FDR recording/export) are wired into the active desktop and mobile UI. Advanced offline-archive modules (`FlightReconstruction`, `EngineeringReview`, `FlightStudies` for step response/PSD/in-browser 2nd-order ARX ID, and `AnalysisTools` in `apps/web/src/components/recorder/`) remain complete and unit-tested in source, pending re-attachment to the redesigned `OperationsSuite` navigation bar.
> - **Qualification boundaries**: Actual injectability of the 409 candidate failure selectors depends on X-Plane 12 and the loaded aircraft model (autonomous recovery is not claimed for all 409). Published SID/STAR/APPCH support covers a verified local subset rather than real-world obstacle clearance certification, and calibrated performance/gain coefficients require qualified simulator measurement reports.

---

## Repository Structure

```text
XMC-FlightOps/
├── apps/
│   ├── web/src/                    # React 19 + Three.js STRATOS cockpit
│   │   ├── components/             # flight-deck · dispatch · avionics · analytics · recorder · workspace · mobile
│   │   ├── input/                  # Quaternion orientation & soft-center yoke kinematics
│   │   ├── hooks/ & network/       # Telemetry history, IMU hooks & 23-channel WebSocket client
│   │   └── telemetry/              # 76-ch trends, Hermite/ARX/PSD analysis & archive store
│   └── server/src/                 # NestJS 11 telemetry hub & flight-autonomy engine
│       ├── settings.ts             # Environment & runtime configuration
│       ├── control/                # LatestThrottleQueue & auxiliary control services
│       ├── flight-recording/       # Streaming CRC-32 .xmc.jsonl.gz FDR packager
│       ├── live-flight/            # RoutePilot, 6-state ID, flare, TMR voting, FTC, recovery & audit
│       ├── native/ & xplane/       # Protocol v7 native bridge & UDP adapters
│       └── transport/              # Socket.IO gateway, session rejoin & local pairing
├── packages/shared/src/            # Canonical telemetry schemas, 409-selector failure catalog & incidents
├── native/xplane-plugin/           # C++20 XPLM4 plugin, 4D FOQA kernel, 8 SDK stubs & 9 CTest suites
├── analysis/                       # Offline Python PDF/HTML flight debrief generator
├── runtime/                        # Packaged Windows runtime & SHA-256 verified win.xpl
└── tools/
    ├── qualification/              # 18-gate qualification, physics feedback & release preflight checks
    ├── calibration/                # Coupled gain screening, performance calibration & trial review
    └── ops/                        # iPhone LAN HTTPS setup, airfield DB builder & plugin installer
```

---

## Getting Started & Verification

&lt;details&gt;
&lt;summary&gt;&lt;strong&gt;Run the desktop workstation (Node.js 24 · pnpm 12)&lt;/strong&gt;&lt;/summary&gt;

```powershell
git clone https://github.com/hwspen7/XMC-FlightOps.git
cd XMC-FlightOps
pnpm install
Copy-Item .env.example .env
pnpm build
pnpm start:server
```

Open the workstation at `http://127.0.0.1:3000/?view=desktop`. For active development, run `pnpm dev:server` and `pnpm dev:web` in separate terminals.

&lt;/details&gt;

&lt;details&gt;
&lt;summary&gt;&lt;strong&gt;Connect X-Plane 12 on Windows (Native C++20 Plugin)&lt;/strong&gt;&lt;/summary&gt;

Autonomous flight requires the stock Laminar Research 737-800 and a matching native plugin built with CMake 3.20+, Visual Studio C++ tools, and the official X-Plane SDK:

```powershell
cmake -S native/xplane-plugin -B build/native -A x64 -DXPLANE_SDK_DIR="C:/path/to/XPlaneSDK"
cmake --build build/native --config Release
```

Install `win.xpl` and copy `native/xplane-plugin/config/controller.conf.example` under your X-Plane 12 directory:

```text
Resources/plugins/XPlaneMotionController/
├── 64/
│   └── win.xpl
└── controller.conf
```

In `.env`, set `XPLANE_TRANSPORT=native`, configure the same ≥ 32-character random secret for `NATIVE_SHARED_TOKEN` and the plugin's `token` setting, point `XMC_SIM_ROOT` at X-Plane, and set `XMC_TERRAIN_ROOT` if using local HGT DEM tiles. By default, commands flow on loopback UDP `49051` and telemetry returns on `49052`. Confirm fresh telemetry before enabling `XPLANE_OUTPUT_ENABLED=true`.

&lt;/details&gt;

&lt;details&gt;
&lt;summary&gt;&lt;strong&gt;Pair a phone as a wireless controller (LAN HTTPS)&lt;/strong&gt;&lt;/summary&gt;

Connect the phone and workstation to the same trusted LAN. Generate a local TLS certificate and iOS trust profile with `.\tools\ops\setup-iphone-https.ps1 -LanIp <LAN_IP>` (or configure `HOST`, `TLS_CERT_FILE`, and `TLS_KEY_FILE` manually in `.env`) and restart the server.

Open the workstation's HTTPS URL on the phone with `?view=mobile`, enter the six-digit pairing code in **Settings**, hold the phone in landscape, tap **Enable Motion** and **Recenter**, verify pitch/roll readouts, and select **Arm Control**. Disarm before recalibrating.

&lt;/details&gt;

&lt;details&gt;
&lt;summary&gt;&lt;strong&gt;Run full verification, CTest &amp; offline Python debrief&lt;/strong&gt;&lt;/summary&gt;

```powershell
# TypeScript strict typecheck, full monorepo build & unit/regression tests
pnpm typecheck
pnpm build
pnpm test

# Integrated 18-gate qualification, release integrity & installer tests
node --test tools/qualification/qualify-integrated.test.cjs
node tools/qualification/check-maturity-release.cjs --self-test
node --test tools/ops/install-live-flight.test.cjs

# Headless C++20 native CTest suite (9 suites via XPLM4 SDK stubs)
cmake -S native/xplane-plugin -B build/native -A x64
cmake --build build/native --config Debug
ctest --test-dir build/native -C Debug --output-on-failure

# Offline Python PDF / HTML debrief from exported Recorder JSON
python -m pip install -r analysis/requirements.txt
python analysis/flight_report.py xplane-flight-record.python.json --output report.pdf --html report.html
```

&lt;/details&gt;

---

## License and Scope

Copyright © 2026 Spencer Qin. Licensed under the [PolyForm Noncommercial License 1.0.0](https://www.google.com/search?q=LICENSE).

STRATOS is experimental software for simulation only. Do not use its control outputs, performance estimates, or terrain checks for real-world flight operations, dispatch, or training. X-Plane is a trademark of Laminar Research; STRATOS is independent of Laminar Research.