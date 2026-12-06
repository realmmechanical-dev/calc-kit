# calc-kit

[![test](https://github.com/realmmechanical-dev/calc-kit/actions/workflows/test.yml/badge.svg)](https://github.com/realmmechanical-dev/calc-kit/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)

Zero-dependency calculators for sheet-metal and welding work, written as plain ES modules. No build step, no framework, no network calls — drop them into a browser page, a Node script, or an edge function.

Four calculators, each derived from a production table or a standard formula rather than a black box:

| Calculator | Question it answers | Source of the numbers |
|---|---|---|
| `laserCutCost` | What does one part cost in machine time on a fiber laser? | Clean-cut speed table for mild steel (oxygen assist), 1.5–12 kW |
| `pressBrakeTonnage` | How much force does this air bend need, and does the machine have it? | `F = 1.42 · σb · t² · L / (1000 · V)` |
| `positionerTorque` | What tilt torque does this part need on a welding positioner? | `T = m · g · offset · cos θ`, with a dynamic factor |
| `selectPower` | What laser power holds a clean cut at this thickness? | Published clean-cut limits, 1.5–20 kW, three materials |

## Install

```bash
npm install calc-kit
```

Or copy `src/` into your project — every file is standalone and there are no dependencies.

## Usage

```js
import { laserCutCost, pressBrakeTonnage, positionerTorque, selectPower } from 'calc-kit';

// 2 m of cut in 3 mm mild steel on a 6 kW, 6 pierces, 200-part batch, 65 USD/h shop rate
const cut = laserCutCost({
  thicknessMm: 3,
  powerKw: 6,
  material: 'carbon',      // 'carbon' | 'stainless' | 'aluminium'
  cutLengthM: 2,
  pierces: 6,
  batch: 200,
  shopRateUsdPerHour: 65,
  consumablesPct: 12,
});
// cut.speedMetresPerMinute = 15
// cut.cycleSeconds         = 10.4
// cut.costPerPart          = 0.2103...
// cut.batchCost            = 42.06...
```

```js
// 3 mm mild steel, 1 m bend length, 24 mm V die, 450 MPa
const bend = pressBrakeTonnage({
  thicknessMm: 3,
  lengthMm: 1000,
  dieOpeningMm: 24,
  tensileMpa: 450,
  machineTonnes: 100,       // optional: returns machineLoadPct
});
// bend.forceKn       = 239.6
// bend.tonnes        = 24.43
// bend.tonnesPerMetre= 24.43
// bend.minFlangeMm   = 15
// bend.insideRadiusMm= 3.84
```

```js
// 1 t part, centre of mass 300 mm from the tilt axis, table flat, factor 1.5
const tq = positionerTorque({
  partKg: 1000,
  fixtureKg: 0,
  cogOffsetMm: 300,
  tiltDeg: 0,
  dynamicFactor: 1.5,
  tiltRpm: 0.3,
});
// tq.holdingTorqueKnm = 2.943
// tq.dynamicTorqueKnm = 4.4145
// tq.tiltPowerKw      = 0.1387
// tq.equivalentAtOneMetreKg = 450
```

```js
const pick = selectPower({ material: 'carbon', thicknessMm: 6, priority: 'reach' });
// pick.powerKw = 3, pick.cleanCutMm = 8, pick.utilisationPct = 75

const faster = selectPower({ material: 'carbon', thicknessMm: 6, priority: 'speed' });
// faster.powerKw = 6 — bought for speed at your working thickness, not for reach
```

## Formulas

**Laser cutting cost.** Cycle time is cut length divided by cutting speed, plus 0.4 s per pierce. Cost is cycle time × shop rate × (1 + consumables allowance). Speeds come from a production table for mild steel cut with oxygen; thicknesses between rows are interpolated linearly; stainless and aluminium are scaled to 0.55 and 0.45 of the mild-steel speed, because the beam is reflected and heat is conducted away from the kerf.

**Press-brake tonnage.** `F = 1.42 · σb · t² · L / (1000 · V)` with σb in MPa, thickness and bend length in mm, V the die opening in mm, and F in kN. Divide by 9.81 for tonnes. Air bending only. Minimum flange is roughly `0.5 V + t`; inside radius is about `0.16 V`.

**Positioner torque.** `T = (m_part + m_fixture) · 9.81 · offset · cos θ` with the offset in metres and θ measured from horizontal. At θ = 0° the table is flat and the whole weight acts at full lever arm — the worst case, and the one most positioners are loaded in. A dynamic factor of 1.5–2.0 covers starting, stopping and index accelerations.

**Power selection.** Clean-cut limits, millimetres: carbon 3 / 8 / 12 / 20 / 25 at 1.5 / 3 / 6 / 12 / 20 kW; stainless 2 / 5 / 10 / 16 / 20; aluminium 2 / 4 / 8 / 12 / 16. "Clean cut" means the edge still passes inspection, not that the beam gets through.

## Where the numbers stop being right

These are budgeting figures, not quotations. Each module returns a `note` string with the specific boundary that applies, and the limits are worth repeating:

- **Laser cost is machine time**, not a part price. Material, programming, deburring, handling, nesting waste and margin are all outside it. Under 1 mm, acceleration dominates and real cycle time runs 20–40% longer than the formula.
- **Press-brake force here is air bending.** Coining can need three to five times more. Off-centre loads throw the ram well below the tonnage limit; the check assumes a centred, full-length bend.
- **Positioner nameplate tonnage is table capacity, not torque.** A machine rated 1 t at 1 m is a different machine from one rated 1 t at 300 mm. Quote the offset with the weight.
- **Power selection is about edge quality**, not reach. Gas, nozzle and focus move every limit by ±25%. Above roughly 25 mm carbon steel, single-pass fiber laser stops being the economic answer.

## Tests

```bash
npm test
```

`node:test` only — no test framework to install. The cases pin the published examples (2 m of 3 mm on 6 kW, 3 mm over 1 m in a 24 mm die, 1 t at 300 mm offset, 6 mm carbon steel selection) so a refactor cannot quietly change a number.

## Provenance

The tables and formulas are the same ones behind the free tools at [mechanicalrealm.com/tools](https://mechanicalrealm.com/tools/): [laser cutting cost](https://mechanicalrealm.com/tools/laser-cutting-cost.html), [press-brake tonnage](https://mechanicalrealm.com/tools/press-brake-tonnage.html), [positioner torque](https://mechanicalrealm.com/tools/welding-positioner-torque.html), [power selector](https://mechanicalrealm.com/tools/fiber-laser-power-selector.html). The speed and limit tables are shop practice with the assumptions stated in each module — they are not a machine builder's guaranteed performance data.

Mechanical Realm supplies fiber laser cutting machines, press brakes, welding positioners and pipe equipment through partner workshops in Jinan; it does not build every machine itself. Nothing here is a performance guarantee for a specific machine.

## License

MIT — see [LICENSE](LICENSE).
