import { readFileSync, writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { openBody } from './cut';
import { Assembly } from './assembly';
import { scarabMounts } from './scarab';
import { pack } from '../project';
it.runIf(!!process.env.SIX)(
  'reimports the six-leg assembly with the prescribed clearances',
  async () => {
    const api = await initCSG();
    const scale = Number(process.env.SIX);
    const file = readFileSync('scarab2.stl');
    const raw = openBody(api, file.buffer);
    const original = raw.scale(scale);
    raw.delete();
    const model = new Assembly(api, original);
    const mounts = scarabMounts(scale);
    let bytes: ArrayBuffer;
    try {
      const result = model.build(mounts);
      expect(result.joints?.map((j) => j.blocked)).toEqual([[], [], [], [], [], []]);
      console.log(scale, result.joints);
      bytes = model.export(mounts);
    } finally {
      model.dispose();
      original.delete();
    }
    const check = toManifold(api, parseSTL(bytes));
    const parts = check.decompose().toSorted((a, b) => b.volume() - a.volume());
    try {
      expect(parts).toHaveLength(7);
      for (const leg of parts.slice(1)) expect(parts[0]!.minGap(leg, 0.4)).toBeCloseTo(0.3, 2);
      console.log(
        'volumes',
        parts.map((p) => p.volume()),
      );
      if (process.env.WRITE_SIX === '1') {
        const basename = 'exports/scarab2-' + scale + 'x-six-legs';
        writeFileSync(basename + '.stl', new Uint8Array(bytes), { flag: 'wx' });
        writeFileSync(basename + '.demiurge', new Uint8Array(await pack(new File([file], 'scarab2.stl'), scale, mounts).arrayBuffer()), {
          flag: 'wx',
        });
      }
    } finally {
      for (const part of parts) part.delete();
      check.delete();
    }
  },
  400000,
);
