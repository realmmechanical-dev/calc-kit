/**
 * Fiber laser power selector.
 *
 * Clean-cut limits for single-pass fiber laser cutting, in millimetres of
 * material for each power step. "Clean cut" means the edge still passes
 * inspection, not that the beam gets through: you lose edge quality before you
 * lose the cut.
 */

export const POWERS_KW = [1.5, 3, 6, 12, 20];

export const CLEAN_CUT_LIMITS_MM = {
  carbon: [[1.5, 3], [3, 8], [6, 12], [12, 20], [20, 25]],
  stainless: [[1.5, 2], [3, 5], [6, 10], [12, 16], [20, 20]],
  aluminium: [[1.5, 2], [3, 4], [6, 8], [12, 12], [20, 16]],
};

/**
 * @param {object} input
 * @param {'carbon'|'stainless'|'aluminium'} [input.material]
 * @param {number} input.thicknessMm
 * @param {'reach'|'speed'} [input.priority] reach = smallest power that holds a
 *   clean cut; speed = step up when the thickness sits in the top half of the
 *   smaller machine's range
 * @returns {{powerKw: number|null, cleanCutMm: number, utilisationPct: number,
 *            upgradedForSpeed: boolean, aboveRange: boolean, note: string}}
 */
export function selectPower({ material = 'carbon', thicknessMm, priority = 'reach' }) {
  const table = CLEAN_CUT_LIMITS_MM[material];
  if (!table) throw new RangeError(`unknown material: ${material}`);
  if (!(thicknessMm > 0)) throw new RangeError('thicknessMm must be > 0');

  let index = -1;
  for (let i = 0; i < table.length; i += 1) {
    if (thicknessMm <= table[i][1] + 1e-9) {
      index = i;
      break;
    }
  }

  if (index === -1) {
    const cap = table[table.length - 1][1];
    return {
      powerKw: 20,
      cleanCutMm: cap,
      utilisationPct: (thicknessMm / cap) * 100,
      upgradedForSpeed: false,
      aboveRange: true,
      note: `Above ${cap} mm in ${material} a single-pass fiber laser stops being the cheap answer. Plasma or oxy-fuel cut slower but cheaper per metre.`,
    };
  }

  let [powerKw, cleanCutMm] = table[index];
  let upgradedForSpeed = false;
  if (priority === 'speed' && index < table.length - 1 && thicknessMm >= table[index][1] * 0.5) {
    [powerKw, cleanCutMm] = table[index + 1];
    upgradedForSpeed = true;
  }

  const utilisationPct = (thicknessMm / cleanCutMm) * 100;
  let note = `The ${powerKw} kW covers ${cleanCutMm} mm in ${material}. Buying more power only pays if the extra metres per minute are metres you can load.`;
  if (upgradedForSpeed) {
    note = `At ${thicknessMm} mm you would use ${Math.round((thicknessMm / table[index][1]) * 100)}% of the ${table[index][0]} kW limit, so that machine spends its life at the edge of its range. The ${powerKw} kW is bought for speed, not reach.`;
  }
  if (thicknessMm < 1) {
    note += ' Under 1 mm, acceleration and piercing decide the cycle time, not the kW badge.';
  }

  return {
    powerKw,
    cleanCutMm,
    utilisationPct,
    upgradedForSpeed,
    aboveRange: false,
    note,
  };
}
