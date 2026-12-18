import { scarabPlane } from './scarab';
import { readFileSync } from 'node:fs';
import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { expect, it } from 'vitest';
import { openBody, evaluateCut } from './cut';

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
