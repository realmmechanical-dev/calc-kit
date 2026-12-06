/**
 * Laser cutting cost per part.
 *
 * Speed comes from a production table for mild steel cut with oxygen, in
 * metres per minute. Values between rows are interpolated linearly. Stainless
 * and aluminium are scaled to roughly 55% and 45% of the mild-steel speed for
 * the same power, because the beam is reflected and heat is conducted away.
 *
 * Cycle time = cut length / speed + 0.4 s per pierce.
 * Cost = cycle time x shop rate x (1 + consumables allowance).
 * Material, programming, deburring, handling and nesting are NOT included.
 */
import { interpolate } from './interpolate.js';

/** Clean-cut production speeds on mild steel, oxygen assist (m/min). */
export const SPEED_TABLE = {
  1.5: [[1, 10], [2, 6.5], [3, 3.2], [5, 1.6]],
  3: [[1, 22], [2, 14], [3, 8], [5, 4.5], [8, 2.2], [10, 1.5], [12, 1.1]],
  6: [[1, 30], [2, 24], [3, 15], [5, 9], [8, 5], [10, 3.4], [12, 2], [16, 1.2], [20, 0.8]],
  12: [[1, 35], [2, 30], [3, 22], [5, 14], [8, 9], [10, 6.5], [12, 4.5], [16, 2.8], [20, 1.6], [25, 1.1]],
};

/** Speed multipliers relative to mild steel. */
export const MATERIAL_FACTOR = {
  carbon: 1.0,
  stainless: 0.55,
  aluminium: 0.45,
};

const MIN_SPEED = 0.2;
const PIERCE_SECONDS = 0.4;

/**
 * @param {object} input
 * @param {number} input.thicknessMm
 * @param {1.5|3|6|12|number} input.powerKw
 * @param {'carbon'|'stainless'|'aluminium'} [input.material]
 * @returns {{speedMetresPerMinute: number, atTableEnd: boolean, belowRange: boolean}}
 */
export function cutSpeed({ thicknessMm, powerKw, material = 'carbon' }) {
  const points = SPEED_TABLE[powerKw] || SPEED_TABLE[6];
  const factor = MATERIAL_FACTOR[material] ?? 1.0;
  const tableSpeed = interpolate(thicknessMm, points) * factor;
  const atTableEnd = thicknessMm > points[points.length - 1][0];
  const belowRange = !tableSpeed || tableSpeed <= 0;
  return {
    speedMetresPerMinute: belowRange ? MIN_SPEED : tableSpeed,
    atTableEnd,
    belowRange,
  };
}

/**
 * @param {object} input
 * @param {number} input.cutLengthM cut length per part (perimeter + holes)
 * @param {number} [input.pierces] pierces per part
 * @param {number} [input.batch] parts per batch
 * @param {number} [input.shopRateUsdPerHour] machine + operator + power + gas
 * @param {number} [input.consumablesPct] gas, nozzle, lens allowance, percent
 * @param {number} input.thicknessMm
 * @param {number} input.powerKw
 * @param {'carbon'|'stainless'|'aluminium'} [input.material]
 */
export function laserCutCost({
  thicknessMm,
  powerKw,
  material = 'carbon',
  cutLengthM,
  pierces = 0,
  batch = 1,
  shopRateUsdPerHour = 65,
  consumablesPct = 12,
}) {
  if (!(thicknessMm > 0)) throw new RangeError('thicknessMm must be > 0');
  if (!(cutLengthM > 0)) throw new RangeError('cutLengthM must be > 0');

  const { speedMetresPerMinute, atTableEnd, belowRange } = cutSpeed({
    thicknessMm,
    powerKw,
    material,
  });

  const minutes = cutLengthM / speedMetresPerMinute + (pierces * PIERCE_SECONDS) / 60;
  const rate = shopRateUsdPerHour * (1 + consumablesPct / 100);
  const costPerPart = (minutes / 60) * rate;

  let note = 'Machine time only. Material, programming, deburring and handling are not included.';
  if (belowRange) {
    note = 'This power and thickness combination is outside the practical table; the figure is a floor value, not a production cost.';
  } else if (atTableEnd) {
    note = 'Beyond the thick end of this power range, speed is extrapolated and edge quality falls away. Verify with a cut sample.';
  }

  return {
    speedMetresPerMinute,
    cycleSeconds: minutes * 60,
    costPerPart,
    batchCost: costPerPart * batch,
    metresPerHour: speedMetresPerMinute * 60,
    costPerMetre: costPerPart / cutLengthM,
    note,
  };
}
