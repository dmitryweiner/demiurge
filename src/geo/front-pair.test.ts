import { readFileSync, writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { openBody } from './cut';
import { Assembly } from './assembly';
import { scarabPlane } from './scarab';
import { mirror } from '../worker/protocol';
it.runIf(process.env.PAIR === '1')(
  'exports a scarab with two independently articulated front legs at both sizes',
  async () => {
    const api = await initCSG();
    for (const scale of [1, 2]) {
      const raw = openBody(api, readFileSync('scarab2.stl').buffer);
      const original = raw.scale(scale);
      raw.delete();
      const model = new Assembly(api, original);
      const p = scarabPlane(scale);
      const right = {
        plane: p,
        joint: { x: p.x, y: p.y, z: p.z, type: 'ball' as const, roll: 0, gap: 0.3, range: 8, swap: false, recessed: true },
      };
      const mounts = [right, mirror(right)];
      let bytes: ArrayBuffer;
      try {
        const result = model.build(mounts);
        expect(result.joints?.map((j) => j.blocked)).toEqual([[], []]);
        console.log(scale, result.joints);
        bytes = model.export(mounts);
      } finally {
        model.dispose();
        original.delete();
      }
      const check = toManifold(api, parseSTL(bytes));
      const parts = check.decompose().toSorted((a, b) => b.volume() - a.volume());
      try {
        expect(parts).toHaveLength(3);
        for (const leg of parts.slice(1)) expect(parts[0]!.minGap(leg, 0.4)).toBeCloseTo(0.3, 2);
        expect(parts[1]!.minGap(parts[2]!, 1)).toBe(1);
        if (process.env.WRITE_PAIR === '1')
          writeFileSync('exports/scarab2-' + scale + 'x-front-pair-0.30mm.stl', new Uint8Array(bytes), { flag: 'wx' });
      } finally {
        for (const part of parts) part.delete();
        check.delete();
      }
    }
  },
  180000,
);
