import { smartSelect } from './smart';
import { scarabPlane } from './scarab';
import { readFileSync } from 'node:fs';
import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { expect, it } from 'vitest';
import { openBody, evaluateCut, preview } from './cut';
import { Vector3 } from 'three';

it.runIf(process.env.SCARAB === '1')(
  'resolves a mark from a simplified front-leg triangle against the original scarab',
  async () => {
    const api = await initCSG();
    const source = openBody(api, readFileSync('scarab2.stl').buffer);
    try {
      const { positions, indices } = preview(source, [source]).parts[0]!;
      expect(indices.length / 3).toBeLessThan(source.numTri());
      const target = new Vector3(18, -25, -1);
      const centre = new Vector3();
      const vertex = new Vector3();
      const mark = new Vector3();
      for (let i = 0; i < indices.length; i += 3) {
        centre.set(0, 0, 0);
        for (let j = 0; j < 3; j++) centre.add(vertex.fromArray(positions, 3 * indices[i + j]!));
        centre.divideScalar(3);
        if (centre.distanceToSquared(target) < mark.distanceToSquared(target)) mark.copy(centre);
      }
      const plane = { ...scarabPlane(1), mark: mark.toArray() };
      const suggested = smartSelect(api, source, { ...plane, x: 0, y: 0, z: 0, turn: 0, tilt: 0 });
      const leg = evaluateCut(api, source, suggested, false).parts[1]!;
      const bounds = new Vector3(Infinity, Infinity, Infinity);
      for (let i = 0; i < leg.positions.length; i += 3) bounds.min(vertex.fromArray(leg.positions, i));
      expect(bounds.x).toBeGreaterThan(0);
      expect(bounds.y).toBeLessThan(-40);
      const cut = evaluateCut(api, source, plane, false);
      expect(cut.parts[1]!.indices.length).toBeLessThan(cut.parts[0]!.indices.length);
      const edge = new Vector3().fromArray(cut.rims!);
      const brushed = evaluateCut(api, source, { ...plane, strokes: [{ grow: 1, radius: 0.8, points: [edge.toArray()] }] }, false);
      expect(brushed.removed).not.toBeCloseTo(cut.removed, 3);
      expect(brushed.parts).toHaveLength(2);
    } finally {
      source.delete();
    }
  },
  60000,
);

it.runIf(process.env.SCARAB === '1')(
  'isolates the leg and exports two connected bodies for each joint type',
  async () => {
    const api = await initCSG();
    const file = readFileSync('scarab2.stl');
    const source = openBody(api, file.buffer);
    try {
      const p = { x: 15, y: -21, z: -2, width: 11, height: 10, tilt: 0, turn: -45, gap: 0.3 };
      for (const type of ['ball', 'hinge'] as const) {
        const j = { type, x: 15, y: -21, z: -2, roll: 0, gap: 0.3, range: 8, swap: false };
        const data = evaluateCut(api, source, p, true, j);
        const after = toManifold(api, parseSTL(data));
        try {
          const parts = after.decompose();
          try {
            expect(parts.length).toBe(2);
            expect(parts[0]!.minGap(parts[1]!, 0.35)).toBeCloseTo(0.3, 2);
          } finally {
            for (const part of parts) part.delete();
          }
        } finally {
          after.delete();
        }
      }
    } finally {
      source.delete();
    }
  },
  120000,
);

it.runIf(process.env.SCARAB === '1')(
  'checks the recessed front leg at both model sizes',
  async () => {
    const api = await initCSG();
    const original = openBody(api, readFileSync('scarab2.stl').buffer);
    try {
      for (const scale of [2, 1]) {
        const source = original.scale(scale);
        try {
          const p = scarabPlane(scale);
          const j = { type: 'ball' as const, x: p.x, y: p.y, z: p.z, roll: 0, gap: 0.3, range: 8, swap: false, recessed: true };
          const view = evaluateCut(api, source, p, false, j);
          expect(view.joint?.blocked).toEqual([]);
          expect(view.joint?.fit?.engagement).toBeGreaterThan(0.9);
          expect(view.joint?.fit?.outside).toBeCloseTo(scale === 2 ? 0 : 31.36, 1);
          const data = evaluateCut(api, source, p, 'limb', j);
          const check = toManifold(api, parseSTL(data));
          const parts = check.decompose();
          try {
            expect(parts.length).toBe(2);
            expect(parts[0]!.minGap(parts[1]!, 0.35)).toBeCloseTo(0.3, 2);
          } finally {
            for (const part of parts) part.delete();
            check.delete();
          }
        } finally {
          source.delete();
        }
      }
    } finally {
      original.delete();
    }
  },
  120000,
);
