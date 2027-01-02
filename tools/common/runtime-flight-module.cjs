const { existsSync } = require('node:fs');
const { join, resolve } = require('node:path');

// The tracked Windows distribution predates the source layout. Choose the
// layout by its orchestration directory; never mask a missing dependency or
// fall back from an incomplete new distribution to stale legacy modules.
const paths = Object.freeze({
  'aircraft-health': 'health/aircraft-health',
  'control-readback': 'feedback/control-readback',
  'coupled-identification': 'identification/coupled-identification',
  'coupled-screening': 'identification/coupled-screening',
  'feedback': 'feedback/feedback',
  'ftc-qualification': 'qualification/ftc-qualification',
  'fuel-mission': 'mission/fuel-mission',
  'gain-screening': 'identification/gain-screening',
  'gain-trial': 'identification/gain-trial',
  'gear-evidence': 'landing/gear-evidence',
  'guidance-shaping': 'guidance/guidance-shaping',
  'health-continuity': 'health/health-continuity',
  'landing-qualification': 'landing/landing-qualification',
  'landing-rollout-evidence': 'landing/landing-rollout-evidence',
  'mission-execution': 'qualification/mission-execution',
  'performance-calibration': 'identification/performance-calibration',
  'recovery-terrain-evidence': 'recovery/recovery-terrain-evidence',
  'response-identification': 'identification/response-identification',
  'route': 'guidance/route',
  'subsystem-audit': 'qualification/subsystem-audit',
  'weather-audit': 'qualification/weather-audit',
});

function resolveRuntimeFlightModule(root, name) {
  if (!Object.hasOwn(paths, name)) throw new Error('Unknown flight module: ' + name);
  const organized = existsSync(join(root, 'orchestration'));
  return resolve(root, (organized ? paths[name] : name) + '.js');
}

function loadRuntimeFlightModule(name) {
  const root = resolve(__dirname, '../../runtime/apps/server/dist/live-flight');
  return require(resolveRuntimeFlightModule(root, name));
}

module.exports = { resolveRuntimeFlightModule, loadRuntimeFlightModule };
