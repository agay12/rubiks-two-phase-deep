// Entry for rubiks-cube-solver-01: Herbert Kociemba's two-phase algorithm on the kit's cubejs-derived engine (see
// NOTICE), driven much deeper than the house baseline's one first-solution view. For every instance it searches six
// views of the problem — the cube and its inverse, each also under the two whole-cube rotations x and z — each with a
// fixed, deterministic node budget, and answers with the shortest solution found, mapped back to the original faces
// and replay-verified before it is written. All budgeting is by search nodes, never the clock, so two runs answer
// identically byte for byte.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotationSigma, rotateCube, convertMoves } from './rotate.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic budget: search nodes per view (chosen so the whole set fits well inside the 60 s wall).
const NODES = 300_000;
// A solution at or under this length ends the instance's search early (deterministic: it turns on results only).
const GOOD_ENOUGH = 16;

/** The inverse of a move list: reversed order, quarter turns flipped. */
const invert = (mv) => mv.slice().reverse().map((m) => (m % 3 === 1 ? m : m % 3 === 0 ? m + 2 : m - 2));

/** The relabeling sigma of a whole-cube quarter turn about the given axis. */
const sigmaOf = (r) => {
  const rinv = (p) => {
    for (const q of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (r(q).join() === p.join()) return q;
    throw new Error('rotation: no inverse');
  };
  return rotationSigma(r, rinv);
};
const SIGMAS = [
  sigmaOf(([x, y, z]) => [x, -z, y]), // x: U -> F
  sigmaOf(([x, y, z]) => [-y, x, z]), // z: U -> R
];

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

  // The six views: base cube and its inverse, each plain and under each rotation. `map` turns a view's solution back
  // into one of the original cube.
  const views = [{ state: cube, map: (mv) => mv }];
  views.push({ state: ic, map: (mv) => invert(mv) });
  for (const sig of SIGMAS) {
    views.push({ state: rotateCube(cube, sig), map: (mv) => convertMoves(mv, sig) });
    views.push({ state: rotateCube(ic, sig), map: (mv) => invert(convertMoves(mv, sig)) });
  }

  let best = null;
  let bestLen = 99;
  const consider = (moves) => {
    if (moves !== null && moves.length < bestLen) {
      // replay before accepting: a mapped-back solution must really solve the cube
      if (!cube.clone().apply(moves).isSolved()) throw new Error(`${id}: a mapped-back solution does not solve the cube`);
      best = moves;
      bestLen = moves.length;
    }
  };

  for (const v of views) {
    // the cheap guaranteed fallback from the baseline: a first solution of at most 22 moves
    const base = solve(v.state, { maxLength: 22, first: true });
    if (base.moves !== null) consider(v.map(base.moves));
    if (bestLen <= GOOD_ENOUGH) break;
    const deep = solve(v.state, { maxLength: 21, nodes: NODES, first: false });
    if (deep.moves !== null) consider(v.map(deep.moves));
    if (bestLen <= GOOD_ENOUGH) break;
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
