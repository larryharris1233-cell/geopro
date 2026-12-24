// Build #113 (item 19, Austin, Dec 24, 2026): VEHICLE
// LIBRARY EXPANSION — STAGING ONLY.
//
// The state-of-the-art design proposal (§4) grows the rig
// library to the current makes and models × all the trailer
// types, photo-driven, most-driven combos first, in the
// priority order Austin calls. This module is the DATA
// STRUCTURE that expansion will fill: the makes × models
// grid, the trailer list, and the pairing rule. It carries
// NO art and NO picker wiring yet — deliberately:
//
//   - New rig art is drawn from real photos Austin
//     supplies (his own shots or shots he picks), re-drawn
//     and disclosed as re-draws, exactly like the current
//     16 rigs. No art is fabricated ahead of his photos.
//   - Each finished rig still needs its own measured
//     bottom extent, bobtail chip (where it applies),
//     headlight anchors and night dimming before it can
//     join the live lineup in constants/navOptions'
//     TruckMake union and the More-tab picker.
//
// When a combo's photo lands and its art is finished, its
// row flips from 'awaiting-photo' to 'art-ready' here and
// the make joins the live picker in the same build. Until
// then this file is capacity, not content: the picker can
// grow into it two taps at a time (pick your truck, pick
// your trailer) without another redesign.

export type ExpansionMake113 = {
  make: string;
  // Current models first (the proposal's order), then the
  // classics drivers still run — Austin's calls break ties
  // and set the real build order.
  models: string[];
};

export const EXPANSION_MAKES_113: ExpansionMake113[] = [
  { make: 'Peterbilt', models: ['389', '579', '589'] },
  { make: 'Kenworth', models: ['W900', 'T680'] },
  { make: 'Freightliner', models: ['Cascadia'] },
  { make: 'Volvo', models: ['VNL'] },
  { make: 'International', models: ['LT', 'LoneStar'] },
  { make: 'Mack', models: ['Anthem', 'Pinnacle'] },
  { make: 'Western Star', models: ['49X', '57X'] },
];

export type ExpansionTrailer113 = {
  key: string;
  label: string;
};

// The trailer list from the proposal (§4) — each one drawn
// behind each cab it honestly pairs with.
export const EXPANSION_TRAILERS_113: ExpansionTrailer113[] = [
  { key: 'dry-van', label: 'Dry van' },
  { key: 'reefer', label: 'Reefer' },
  { key: 'tanker', label: 'Tanker' },
  { key: 'livestock', label: 'Livestock (cattle pot)' },
  { key: 'flatbed', label: 'Flatbed' },
  { key: 'step-deck', label: 'Step-deck' },
  { key: 'lowboy', label: 'Lowboy' },
  { key: 'car-hauler', label: 'Car hauler' },
  { key: 'grain-hopper', label: 'Grain hopper' },
  { key: 'dump', label: 'Dump' },
  { key: 'container', label: 'Container chassis' },
  { key: 'curtain-side', label: 'Curtain-side' },
  { key: 'doubles', label: 'Doubles' },
];

export type ExpansionComboStatus113 =
  | 'awaiting-photo' // no photo from Austin yet — no art exists
  | 'art-ready'; // photo in, re-draw finished, ready to wire live

export type ExpansionCombo113 = {
  make: string;
  model: string;
  trailerKey: string;
  status: ExpansionComboStatus113;
};

// The full grid, most-driven first by construction (the
// makes/models/trailers above are already in that order).
// Every combo starts 'awaiting-photo': the grid is the
// picker's capacity, and Austin's photos + priority order
// decide which cells fill first.
export function expansionGrid113(): ExpansionCombo113[] {
  const combos: ExpansionCombo113[] = [];
  for (const m of EXPANSION_MAKES_113) {
    for (const model of m.models) {
      for (const t of EXPANSION_TRAILERS_113) {
        combos.push({
          make: m.make,
          model,
          trailerKey: t.key,
          status: 'awaiting-photo',
        });
      }
    }
  }
  return combos;
}
