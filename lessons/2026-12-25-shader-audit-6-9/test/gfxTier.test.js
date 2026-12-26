import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FrameGovernor,
  guessTier,
  installLeanMaterials,
  lowerTier,
  pixelRatioFor,
  setLeanMaterials,
  settingsFor,
} from '../src/gfxTier.js';

test('guessTier reads the graphics chip and the machine', () => {
  const big = { cores: 8, memory: 8 };
  assert.equal(guessTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11)', big), 'high');
  assert.equal(guessTier('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', big), 'low');
  assert.equal(guessTier('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', big), 'mid');
  assert.equal(guessTier('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', big), 'min');
  assert.equal(guessTier('none', big), 'low');
  assert.equal(guessTier('Apple M2', { cores: 4, memory: 8 }), 'mid');
  assert.equal(guessTier('Apple M2', { cores: 2, memory: 8 }), 'low');
});

test('tiers step down to min and stop', () => {
  assert.deepEqual(['high', 'mid', 'low', 'min'].map(lowerTier), ['mid', 'low', 'min', null]);
});

test('pixelRatioFor caps the device ratio and the megapixels', () => {
  assert.equal(pixelRatioFor(settingsFor('high'), 1280, 800, 2), 2);
  assert.equal(pixelRatioFor(settingsFor('mid'), 1000, 700, 2), 1.5);
  // 2560 x 1440 at ratio 2 would be 14.7 megapixels: held to 4.2.
  assert.ok(Math.abs(pixelRatioFor(settingsFor('high'), 2560, 1440, 2) - Math.sqrt(4.2e6 / (2560 * 1440))) < 1e-9);
  assert.equal(pixelRatioFor(settingsFor('min'), 4000, 3000, 1), 0.5);
});

test('FrameGovernor steps down on slow or uneven frames, not on an even 30 a second', () => {
  const run = (frame, work = 2) => {
    const g = new FrameGovernor(25, 90);
    g.reset(0);
    let now = 1000;
    for (let i = 0; i < 200; i++) {
      const ms = typeof frame === 'function' ? frame(i) : frame;
      now += ms;
      if (g.push(now, ms, work)) return true;
    }
    return false;
  };
  assert.equal(run(16.7), false);
  assert.equal(run(33.3), false, 'an even 30 Hz is left alone');
  assert.equal(run(60), true, 'median over 45 ms');
  assert.equal(run((i) => (i % 2 ? 20 : 45)), true, 'uneven frames');
  assert.equal(run(16.7, 20), true, 'heavy main-thread work');
  assert.equal(run(2000), false, 'long hitches are not counted');
});

test('lean materials change the program key and ask for a rebuild', () => {
  installLeanMaterials();
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
  const root = new THREE.Mesh(new THREE.BoxGeometry(), m);
  assert.equal(m.customProgramCacheKey(), 'rich');
  const version = m.version;
  assert.equal(setLeanMaterials(true, root), true);
  assert.equal(m.customProgramCacheKey(), 'lean');
  assert.ok(m.version > version, 'needsUpdate bumps the version');
  assert.equal(setLeanMaterials(true, root), false, 'no change, no rebuild');
  const shader = { fragmentShader: 'void main() {}' };
  m.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /^#undef USE_CLEARCOAT/);
  setLeanMaterials(false, root);
});
