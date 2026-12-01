import { Cube, FACES } from '/root/work/rubiks/repo/cube.mjs';

const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// facelet geometry: for each face, picture-up and picture-right directions, the first facelet's centre, the normal.
const FGEOM = [
  { up: [0, 0, -1], right: [1, 0, 0], base: [-1, 1, -1], n: [0, 1, 0] },   // U: rows toward F, cols toward R
  { up: [0, 1, 0],  right: [0, 0, -1], base: [1, 1, 1],   n: [1, 0, 0] },  // R: rows toward U, cols toward F
  { up: [0, 1, 0],  right: [1, 0, 0],  base: [-1, 1, 1],  n: [0, 0, 1] },  // F
  { up: [0, 0, 1],  right: [1, 0, 0],  base: [-1, -1, 1], n: [0, -1, 0] }, // D: rows toward B, cols toward R
  { up: [0, 1, 0],  right: [0, 0, 1],  base: [-1, 1, -1], n: [-1, 0, 0] }, // L: rows toward U, cols toward B
  { up: [0, 1, 0],  right: [-1, 0, 0], base: [1, 1, -1],  n: [0, 0, -1] }, // B: rows toward U, cols toward L
];
const SLOTS = [];
for (let fi = 0; fi < 6; fi++) {
  const G = FGEOM[fi];
  for (let i = 0; i < 9; i++) {
    const p = [-1, -1, -1];
    for (let k = 0; k < 3; k++) p[k] = G.base[k] + G.right[k] * (i % 3) - G.up[k] * ((i / 3) | 0);
    SLOTS.push({ face: fi, p, n: G.n });
  }
}
const SLOT = new Map();
SLOTS.forEach((g, j) => SLOT.set(g.p.join() + '|' + g.n.join(), j));
const normalOf = (facelet) => SLOTS[facelet].n;
const faceOfNormal = (n) => FGEOM.findIndex((G) => G.n[0] === n[0] && G.n[1] === n[1] && G.n[2] === n[2]);

/**
 * The relabeling sigma of a whole-cube rotation r ([x,y,z] -> [x',y',z'], rounded ints): sigma maps each face letter
 * to the letter of the face its centre moves to. { cornerPos[p]: p', cornerMap[p]: cubie, sigmaLetter, sigmaOfFace, r }.
 */
export function rotationSigma(r, rinv) {
  const sigmaLetter = (l) => String.fromCharCode(85, 82, 70, 68, 76, 66)[faceOfNormal(r(FGEOM[FACES.indexOf(l)].n))];
  const cornerPos = new Int8Array(8);
  const cornerMap = new Int8Array(8);
  const cornerUD = new Int8Array(8);
  for (let p = 0; p < 8; p++) {
    const pNew = SLOT.get(r(SLOTS[CORNER_FACELET[p][0]].p).map(Math.round).join() + '|' + r(normalOf(CORNER_FACELET[p][0])).map(Math.round).join());
    if (pNew === undefined) { const k=r(SLOTS[CORNER_FACELET[p][0]].p).map(Math.round).join()+'|'+r(normalOf(CORNER_FACELET[p][0])).map(Math.round).join(); throw new Error('miss key='+k+' has='+SLOT.has(k)+' sample='+[...SLOT.keys()].find(x=>x.startsWith('1,1,-1'))); }
    cornerPos[p] = CORNER_COLOR.findIndex((_, q) => CORNER_FACELET[q].some((fl) => SLOTS[fl].p.join() === r(SLOTS[CORNER_FACELET[p][0]].p).map(Math.round).join()));
    if (cornerPos[p] < 0) throw new Error('rot: corner position');
    // new name slot k holds the sigma-letter of the old sticker landing on slot k of p2
    const p2 = cornerPos[p];
    let newName = '';
    for (let k = 0; k < 3; k++) {
      const nOld = rinv(normalOf(CORNER_FACELET[p2][k])).map(Math.round).join();
      const sOld = [0, 1, 2].find((s) => normalOf(CORNER_FACELET[p][s]).join() === nOld);
      if (sOld === undefined) throw new Error('rot: corner slot back');
      newName += sigmaLetter(CORNER_COLOR[p][sOld]);
    }
    cornerMap[p] = CORNER_COLOR.indexOf(newName);
    if (cornerMap[p] < 0) throw new Error('rot: corner name ' + newName);
    // the old slot whose sticker carries the new name's first letter (the new U/D sticker)
    let uds = -1;
    for (let s2 = 0; s2 < 3; s2++) if (sigmaLetter(CORNER_COLOR[p][s2]) === newName[0]) uds = s2;
    cornerUD[p] = uds;
  }
  const edgePos = new Int8Array(12);
  const edgeMap = new Int8Array(12);
  for (let p = 0; p < 12; p++) {
    edgePos[p] = EDGE_COLOR.findIndex((_, q) => EDGE_FACELET[q].some((fl) => SLOTS[fl].p.join() === r(SLOTS[EDGE_FACELET[p][0]].p).map(Math.round).join()));
    if (edgePos[p] < 0) throw new Error('rot: edge position');
    const e2 = edgePos[p];
    let newEName = '';
    for (let k = 0; k < 2; k++) {
      const nOld = rinv(normalOf(EDGE_FACELET[e2][k])).map(Math.round).join();
      const sOld = [0, 1].find((s) => normalOf(EDGE_FACELET[p][s]).join() === nOld);
      if (sOld === undefined) throw new Error('rot: edge slot back');
      newEName += sigmaLetter(EDGE_COLOR[p][sOld]);
    }
    edgeMap[p] = EDGE_COLOR.indexOf(newEName);
    if (edgeMap[p] < 0) throw new Error("rot: edge name " + newEName);
  }
  return { cornerPos, cornerMap, cornerUD, edgePos, edgeMap, sigmaLetter, r, sigmaOfFace: (fi) => faceOfNormal(r(FGEOM[fi].n)) };
}

/** The state c under rotation sigma: c' = phi_sigma(c); then sigma^-1(solution of c') solves c. */
export function rotateCube(c, sig) {
  const out = new Cube();
  for (let p = 0; p < 8; p++) {
    const p2 = sig.cornerPos[p];
    // the sticker carrying the new cubie's first letter lands on the slot of p2 with rotated normal
    const nUD = sig.r(normalOf(CORNER_FACELET[p][(sig.cornerUD[c.cp[p]] + c.co[p]) % 3])).map(Math.round).join();
    let co2 = -1;
    for (let s = 0; s < 3; s++) if (normalOf(CORNER_FACELET[p2][s]).join() === nUD) co2 = s;
    if (co2 < 0) throw new Error('rot: corner orientation');
    out.cp[p2] = sig.cornerMap[c.cp[p]];
    out.co[p2] = co2;
  }
  for (let p = 0; p < 12; p++) {
    const p2 = sig.edgePos[p];
    out.ep[p2] = sig.edgeMap[c.ep[p]];
    // the sticker carrying the new cubie's first-name letter: the old sticker whose sigma-letter equals it
    const want = EDGE_COLOR[out.ep[p2]][0];
    let oldSlot = -1;
    for (let s = 0; s < 2; s++) if (sig.sigmaLetter(EDGE_COLOR[c.ep[p]][(s + c.eo[p]) % 2]) === want) oldSlot = s;
    if (oldSlot < 0) throw new Error('rot: edge letter');
    const nW = sig.r(normalOf(EDGE_FACELET[p][oldSlot])).map(Math.round).join();
    let sW = -1;
    for (let s = 0; s < 2; s++) if (normalOf(EDGE_FACELET[p2][s]).join() === nW) sW = s;
    if (sW < 0) throw new Error('rot: edge placement');
    out.eo[p2] = sW;
  }
  return out;
}

/** A move list of the rotated cube as one of the original: face fi -> sigma^-1(fi). */
export function convertMoves(moves, sig) {
  const invFace = new Array(6);
  for (let fi = 0; fi < 6; fi++) invFace[sig.sigmaOfFace(fi)] = fi;
  return moves.map((m) => invFace[(m / 3) | 0] * 3 + (m % 3));
}
