/**
 * Welding positioner tilt torque.
 *
 * T = (m_part + m_fixture) * 9.81 * offset * cos(theta), with theta measured
 * from horizontal, offset in metres, result in kN.m. At 0 degrees the table is
 * flat and the whole weight acts at full lever arm: the worst case, and the one
 * positioners are usually loaded in.
 *
 * A dynamic factor of 1.5-2.0 covers starting, stopping and index
 * accelerations. Nameplate tonnage is table capacity, not torque.
 */

export const G = 9.81;

/**
 * @param {object} input
 * @param {number} input.partKg
 * @param {number} [input.fixtureKg]
 * @param {number} input.cogOffsetMm centre of gravity offset from the tilt axis
 * @param {number} [input.tiltDeg] 0 = table flat
 * @param {number} [input.dynamicFactor] 1.5-2.0 typical
 * @param {number} [input.tiltRpm]
 */
export function positionerTorque({
  partKg,
  fixtureKg = 0,
  cogOffsetMm,
  tiltDeg = 0,
  dynamicFactor = 1.5,
  tiltRpm = 0,
}) {
  if (!(partKg >= 0)) throw new RangeError('partKg must be >= 0');
  if (!(cogOffsetMm >= 0)) throw new RangeError('cogOffsetMm must be >= 0');
  if (!(dynamicFactor > 0)) throw new RangeError('dynamicFactor must be > 0');

  const massKg = partKg + fixtureKg;
  const offsetM = cogOffsetMm / 1000;
  const radians = (tiltDeg * Math.PI) / 180;

  const holdingTorqueKnm = (massKg * G * offsetM * Math.cos(radians)) / 1000;
  const dynamicTorqueKnm = holdingTorqueKnm * dynamicFactor;
  const tiltPowerKw = dynamicTorqueKnm * ((tiltRpm * 2 * Math.PI) / 60);
  const equivalentAtOneMetreKg = (dynamicTorqueKnm / G) * 1000;

  let note = 'Quote the offset with the weight: two 1 t parts at 150 mm and 600 mm need drives that differ by a factor of four.';
  if (cogOffsetMm < 50) {
    note = 'A centre of gravity almost on the axis means the drive does very little work; the table and bearing rating, not torque, is what limits the machine.';
  }

  return {
    massKg,
    holdingTorqueKnm,
    dynamicTorqueKnm,
    tiltPowerKw,
    equivalentAtOneMetreKg,
    note,
  };
}
