const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { resolveRuntimeFlightModule } = require('./runtime-flight-module.cjs');

test('keeps the published flat runtime compatible with the reorganized tools', () => {
  const root = mkdtempSync(join(tmpdir(), 'stratos-runtime-layout-'));
  try {
    assert.equal(resolveRuntimeFlightModule(root, 'feedback'), join(root, 'feedback.js'));
    mkdirSync(join(root, 'orchestration'));
    writeFileSync(join(root, 'orchestration', 'session.js'), '');
    assert.equal(resolveRuntimeFlightModule(root, 'feedback'), join(root, 'feedback', 'feedback.js'));
    assert.equal(resolveRuntimeFlightModule(root, 'coupled-identification'), join(root, 'identification', 'coupled-identification.js'));
    assert.throws(() => resolveRuntimeFlightModule(root, '../unknown'), /Unknown flight module/);
    // No fallback to legacy modules even if a reorganized target is missing.
    writeFileSync(join(root, 'feedback.js'), '');
    assert.equal(resolveRuntimeFlightModule(root, 'feedback'), join(root, 'feedback', 'feedback.js'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
