// Entry for rubiks-cube-solver-01: Herbert Kociemba's two-phase algorithm on the kit's cubejs-derived engine (see
// NOTICE), driven much deeper than the house baseline's one first-solution view: for every instance it searches the
// cube and its inverse with a node budget, each search iterating deeper toward the shortest solution it can prove
// inside that budget, and the shorter of the two (inverted back) is the answer. All budgeting is by search nodes,
// never the clock, so two runs answer identically byte for byte.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic budget: search nodes per solve call, chosen so the whole set fits well inside the 60 s wall.
const NODES = 1_200_000;
// A solution this short ends the instance's budget early: still deterministic (it turns on search results only).
const GOOD_ENOUGH = 16;

/** The inverse of a move list: reversed order, quarter turns flipped. */
const invert = (mv) => mv.slice().reverse().map((m) => (m % 3 === 1 ? m : m % 3 === 0 ? m + 2 : m - 2));

initTables();

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  // The inverse cube c^-1 as a cubie state: a solution of it inverts to a solution of c.
  const ic = new Cube();
  for (let i = 0; i < 8; i++) {
    ic.cp[cube.cp[i]] = i;
    ic.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ic.ep[cube.ep[i]] = i;
    ic.eo[cube.ep[i]] = cube.eo[i];
  }

  let best = null;
  let bestLen = 99;
  const consider = (moves, flip) => {
    const mv = flip ? invert(moves) : moves;
    if (mv !== null && mv.length < bestLen) {
      best = mv;
      bestLen = mv.length;
    }
  };

  // The cheap guaranteed fallback: the baseline's own first solution of at most 22 moves.
  const base = solve(cube, { maxLength: 22, first: true });
  if (base.moves !== null) consider(base.moves, false);
  const fwd = solve(cube, { maxLength: 21, nodes: NODES, first: false });
  if (fwd.moves !== null) consider(fwd.moves, false);
  if (bestLen > GOOD_ENOUGH) {
    const inv = solve(ic, { maxLength: 21, nodes: NODES, first: false });
    if (inv.moves !== null) consider(inv.moves, true);
  }

  mkdirSync(join(O, id), { recursive: true });
  // Safety: the answer must really solve the cube; replay it before writing anything else.
  const replay = cube.clone().apply(best);
  if (!replay.isSolved()) throw new Error(`${id}: the chosen move list does not solve the cube`);
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
