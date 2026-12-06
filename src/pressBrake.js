/**
 * Press-brake air-bending force.
 *
 * F = 1.42 * sigma_b * t^2 * L / (1000 * V)
 *   sigma_b in MPa, t and L in millimetres, V = die opening in millimetres,
 *   F in kilonewtons. Divide by 9.81 for tonnes.
 *
 * The 1.42 constant comes from the V-die geometry and matches the constant used
 * in most European press-brake charts. Air bending only: coining can need three
 * to five times this force.
 */

/** Common tensile strengths, MPa. Use the mill certificate where you have it. */
export const TENSILE_MPA = {
  mildSteel: 450,
  stainless: 650,
  aluminium: 280,
};

export const BEND_CONSTANT = 1.42;
export const KN_PER_TONNE = 9.81;

/**
 * @param {object} input
 * @param {number} input.thicknessMm
 * @param {number} input.lengthMm bend length
 * @param {number} input.dieOpeningMm V width
 * @param {number} [input.tensileMpa]
 */
export function airBendForceKn({ thicknessMm, lengthMm, dieOpeningMm, tensileMpa = 450 }) {
  if (!(thicknessMm > 0)) throw new RangeError('thicknessMm must be > 0');
  if (!(lengthMm > 0)) throw new RangeError('lengthMm must be > 0');
  if (!(dieOpeningMm > 0)) throw new RangeError('dieOpeningMm must be > 0');
  if (!(tensileMpa > 0)) throw new RangeError('tensileMpa must be > 0');
  return (BEND_CONSTANT * tensileMpa * thicknessMm ** 2 * lengthMm) / (1000 * dieOpeningMm);
}

/**
 * @param {object} input
 * @param {number} input.thicknessMm
 * @param {number} input.lengthMm
 * @param {number} input.dieOpeningMm
 * @param {number} [input.tensileMpa]
 * @param {number} [input.machineTonnes] nameplate rating, tonnes
 * @returns {{forceKn: number, tonnes: number, tonnesPerMetre: number,
 *            minFlangeMm: number, insideRadiusMm: number,
 *            machineLoadPct: number|null, belowSixTimesThickness: boolean}}
 */
export function pressBrakeTonnage({
  thicknessMm,
  lengthMm,
  dieOpeningMm,
  tensileMpa = 450,
  machineTonnes = 0,
}) {
  const forceKn = airBendForceKn({ thicknessMm, lengthMm, dieOpeningMm, tensileMpa });
  const tonnes = forceKn / KN_PER_TONNE;
  const metres = lengthMm / 1000;
  return {
    forceKn,
    tonnes,
    tonnesPerMetre: metres > 0 ? tonnes / metres : 0,
    minFlangeMm: dieOpeningMm * 0.5 + thicknessMm,
    insideRadiusMm: dieOpeningMm * 0.16,
    machineLoadPct: machineTonnes > 0 ? (tonnes / machineTonnes) * 100 : null,
    belowSixTimesThickness: dieOpeningMm < thicknessMm * 6,
  };
}
