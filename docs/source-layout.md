# Source layout

STRATOS is a pnpm monorepo with a TypeScript control server, a React workstation, shared protocol contracts and a native X-Plane plugin. The source tree is organized by responsibility. The tracked Windows distribution under `runtime/` is a separate release artifact, not a second source tree.

## Flight control server

| Directory | Responsibility |
| --- | --- |
| `apps/server/src/live-flight/orchestration/` | Simulator session ownership, flight execution and FMS coordination |
| `apps/server/src/live-flight/mission/` | Mission preparation, navigation data, published procedures, terrain and fuel planning |
| `apps/server/src/live-flight/guidance/` | Route tracking, guidance laws and ground motion |
| `apps/server/src/live-flight/landing/` | Approach and touchdown planning, gear and rollout evidence, pilot handover |
| `apps/server/src/live-flight/recovery/` | Go-around, diversion, FMS replacement and recovery evidence |
| `apps/server/src/live-flight/health/` | Sensor consensus, fault scenarios, residual authority and aircraft systems |
| `apps/server/src/live-flight/feedback/` | Feedback continuity, control readback and runtime identity |
| `apps/server/src/live-flight/identification/` | Dynamics models, gain screening, trials and performance calibration |
| `apps/server/src/live-flight/qualification/` | Flight evidence aggregation and independent mission, handling and subsystem reviews |
| `apps/server/src/live-flight/traffic/` | ADS-B ingestion, historical replay, catalog workers and trajectory reconstruction |

Transport, manual control, simulator bridging and flight recording remain distinct server modules. Tests stay beside the source they exercise.

## Workstation

`apps/web/src/components/` contains feature-specific UI components. The parallel `telemetry/` domains contain computation and data handling, while `styles/` groups the stylesheets by workspace responsibility. The existing stylesheet import order is preserved.

## Shared contracts and native plugin

`packages/shared/src/contracts/` holds the public TypeScript contracts by domain. Consumers continue importing the same names from `@xplane/shared`.

`native/xplane-plugin/src/` separates the platform entry points, transport, control, flight analysis and telemetry implementations. Public headers remain in `include/xmc/`; CMake target names and the plugin installation layout are unchanged.

## Build and release boundaries

- Use `pnpm typecheck`, `pnpm build` and `pnpm test` for the source workspace. Run the native CMake/CTest suite from `native/xplane-plugin/` to exercise the C++ core and SDK-stub integration.
- Engineering tools live under `tools/qualification/` (flight evidence and release integrity), `tools/calibration/` (measured performance and controller identification), and `tools/ops/` (installation and reference data). The offline Python debrief report is under `analysis/`. Run these tools from the repository root.
- Run `node --test tools/qualification/qualify-integrated.test.cjs tools/common/runtime-flight-module.test.cjs` after building the source. Run `node tools/qualification/check-maturity-release.cjs --self-test` to check release-verification behavior. Offline checks do not substitute for a supervised X-Plane flight.
- Qualification and calibration tools load the published runtime or freshly staged source-built runtime. The runtime module resolver supports both directory layouts without silently falling back from an incomplete new distribution.
- The repository root README covers setup and operation. Maintain engineering documentation here rather than embedding development histories in the compiled runtime.
- Do not hand-edit generated binaries or change their source-revision labels. The Windows publication workflow is dispatched explicitly from `main` and stages a matched build; the package manifest records the checksums of shipped files. A documentation-only removal changes the package digest, not the original binary revision.
