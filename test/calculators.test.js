import test from 'node:test';
import assert from 'node:assert/strict';

import {
  interpolate,
  laserCutCost,
  pressBrakeTonnage,
  positionerTorque,
  selectPower,
} from '../src/index.js';

const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );

test('interpolate clamps outside the table', () => {
  const points = [[1, 10], [3, 3.2]];
  close(interpolate(0.5, points), 10);
  close(interpolate(4, points), 3.2);
  close(interpolate(2, points), 6.6);
});

test('laser cost: 2 m of 3 mm mild steel on 6 kW', () => {
  const r = laserCutCost({
    thicknessMm: 3,
    powerKw: 6,
    material: 'carbon',
    cutLengthM: 2,
    pierces: 6,
    batch: 200,
    shopRateUsdPerHour: 65,
    consumablesPct: 12,
  });
  close(r.speedMetresPerMinute, 15);
  close(r.cycleSeconds, 10.4, 1e-9);
  close(r.costPerPart, 0.210311, 1e-5);
  close(r.batchCost, 42.0622, 1e-3);
  close(r.metresPerHour, 900);
  close(r.costPerMetre, 0.105156, 1e-5);
});

test('laser cost: stainless runs slower than mild steel', () => {
  const mild = laserCutCost({ thicknessMm: 3, powerKw: 6, cutLengthM: 1 });
  const stainless = laserCutCost({
    thicknessMm: 3,
    powerKw: 6,
    material: 'stainless',
    cutLengthM: 1,
  });
  close(stainless.costPerPart / mild.costPerPart, 1 / 0.55, 1e-9);
});

test('press brake: 3 mm mild steel over 1 m in a 24 mm V die', () => {
  const r = pressBrakeTonnage({
    thicknessMm: 3,
    lengthMm: 1000,
    dieOpeningMm: 24,
    tensileMpa: 450,
  });
  close(r.forceKn, 239.625, 1e-3);
  close(r.tonnes, 24.4266, 1e-3);
  close(r.tonnesPerMetre, 24.4266, 1e-3);
  close(r.minFlangeMm, 15);
  close(r.insideRadiusMm, 3.84);
});

test('press brake: die opening under 6x thickness is flagged', () => {
  const r = pressBrakeTonnage({ thicknessMm: 3, lengthMm: 500, dieOpeningMm: 12 });
  assert.equal(r.belowSixTimesThickness, true);
  const ok = pressBrakeTonnage({ thicknessMm: 3, lengthMm: 500, dieOpeningMm: 24 });
  assert.equal(ok.belowSixTimesThickness, false);
});

test('positioner: 1 t part, 300 mm offset, flat, factor 1.5', () => {
  const r = positionerTorque({
    partKg: 1000,
    cogOffsetMm: 300,
    tiltDeg: 0,
    dynamicFactor: 1.5,
    tiltRpm: 0.3,
  });
  close(r.holdingTorqueKnm, 2.943, 1e-9);
  close(r.dynamicTorqueKnm, 4.4145, 1e-9);
  close(r.equivalentAtOneMetreKg, 450, 1e-6);
  close(r.tiltPowerKw, 0.13869, 1e-4);
});

test('positioner: torque falls with the cosine of the tilt', () => {
  const flat = positionerTorque({ partKg: 800, cogOffsetMm: 400, tiltDeg: 0 });
  const tilted = positionerTorque({ partKg: 800, cogOffsetMm: 400, tiltDeg: 60 });
  close(tilted.holdingTorqueKnm / flat.holdingTorqueKnm, 0.5, 1e-9);
});

test('power selector: 6 mm carbon steel needs 3 kW for reach', () => {
  const r = selectPower({ material: 'carbon', thicknessMm: 6 });
  assert.equal(r.powerKw, 3);
  assert.equal(r.cleanCutMm, 8);
  close(r.utilisationPct, 75);
  assert.equal(r.upgradedForSpeed, false);
});

test('power selector: speed priority steps up in the top half of a range', () => {
  const reach = selectPower({ material: 'carbon', thicknessMm: 6 });
  const speed = selectPower({ material: 'carbon', thicknessMm: 6, priority: 'speed' });
  assert.equal(reach.powerKw, 3);
  assert.equal(speed.powerKw, 6);
  assert.equal(speed.upgradedForSpeed, true);
});

test('power selector: above 25 mm is out of single-pass range', () => {
  const r = selectPower({ material: 'carbon', thicknessMm: 30 });
  assert.equal(r.aboveRange, true);
  assert.equal(r.cleanCutMm, 25);
});
