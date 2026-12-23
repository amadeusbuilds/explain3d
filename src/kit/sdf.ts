import * as THREE from 'three';
import * as tables from 'three/examples/jsm/objects/MarchingCubes.js';
import {clamp01, lerp} from './motion';
import type {V3} from './types';

// The library's types say these are nested lists. They are flat.
const edgeTable = tables.edgeTable as unknown as Int32Array;
const triTable = tables.triTable as unknown as Int32Array;

/** Distance shapes: negative inside, positive outside. Blend them with `smin`, then turn them into a mesh with `polygonize`. */
export const smin = (a: number, b: number, k: number) => {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};

export const capsule = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number) => {
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const h = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h);
};

export const roundBox = (x: number, y: number, z: number, c: V3, half: V3, r: number) => {
  const q = [Math.abs(x - c[0]) - half[0], Math.abs(y - c[1]) - half[1], Math.abs(z - c[2]) - half[2]];
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r;
};

const CORNERS = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EDGES = [[0, 1], [1, 2], [3, 2], [0, 3], [4, 5], [5, 6], [7, 6], [4, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Marching cubes between corners `lo` and `hi`. Smaller `step` = smoother and slower. Do it once and keep the result. */
export const polygonize = (f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, step: number) => {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1);
  const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);

  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const known = new Map<number, number>();
  const e = step / 2;
  const vertex = (i: number, j: number, k: number, edge: number) => {
    const [ca, cb] = EDGES[edge].map((c) => CORNERS[c]);
    const [ia, ja, ka] = [i + ca[0], j + ca[1], k + ca[2]];
    const [ib, jb, kb] = [i + cb[0], j + cb[1], k + cb[2]];
    const axis = ib !== ia ? 0 : jb !== ja ? 1 : 2;
    const key = at(Math.min(ia, ib), Math.min(ja, jb), Math.min(ka, kb)) * 3 + axis;
    const found = known.get(key);
    if (found !== undefined) return found;
    const [va, vb] = [field[at(ia, ja, ka)], field[at(ib, jb, kb)]];
    const u = Math.abs(vb - va) < 1e-9 ? 0.5 : va / (va - vb);
    const x = lo[0] + lerp(ia, ib, u) * step;
    const y = lo[1] + lerp(ja, jb, u) * step;
    const z = lo[2] + lerp(ka, kb, u) * step;
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    const size = Math.hypot(...g) || 1;
    const id = positions.length / 3;
    positions.push(x, y, z);
    normals.push(g[0] / size, g[1] / size, g[2] / size);
    known.set(key, id);
    return id;
  };

  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let cube = 0;
    CORNERS.forEach((c, n) => { if (field[at(i + c[0], j + c[1], k + c[2])] < 0) cube |= 1 << n; });
    if (!edgeTable[cube]) continue;
    for (let q = cube * 16; triTable[q] !== -1; q += 3) index.push(vertex(i, j, k, triTable[q]), vertex(i, j, k, triTable[q + 2]), vertex(i, j, k, triTable[q + 1]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
};
