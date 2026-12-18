import { beforeAll, describe, expect, it } from 'vitest';
import { CsgScope, initCSG, toManifold, type CsgApi } from 'maker-kit/csg/manifold';
import { boxMesh } from 'maker-kit/3d/mesh';
import { encodeSTL, parseSTL } from 'maker-kit/3d/stl';
import { coupon, openBody, evaluateCut, separate } from './cut';
import { isJob } from '../worker/protocol';

let api: CsgApi;
beforeAll(async () => {
  api = await initCSG();
});
const plane = { x: 2, y: 0, z: 4, width: 12, height: 10, gap: 0.4, tilt: 0, turn: 0 };
const data = encodeSTL(boxMesh(20, 10, 8));
describe('bounded cut', () => {
  it('retains the original and separates exactly two closed shells', () => {
    const source = openBody(api, data);
    try {
      const view = evaluateCut(api, source, plane, false);
      expect(view.parts).toHaveLength(2);
      expect(view.removed).toBeCloseTo(32);
      expect(source.volume()).toBeCloseTo(1600);
      const stl = evaluateCut(api, source, plane, true);
      const imported = toManifold(api, parseSTL(stl));
      try {
        expect(imported.volume()).toBeCloseTo(1568);
        expect(
          imported
            .decompose()
            .map((p) => {
              const n = p.volume();
              p.delete();
              return n;
            })
            .toSorted((a, b) => a - b),
        ).toEqual([expect.closeTo(624), expect.closeTo(944)]);
      } finally {
        imported.delete();
      }
    } finally {
      source.delete();
    }
  });
  it('reports bridges, misses, and nonpositive thickness', () => {
    const source = openBody(api, data);
    try {
      expect(() => evaluateCut(api, source, { ...plane, width: 5 }, false)).toThrow(/connected/);
      expect(() => evaluateCut(api, source, { ...plane, x: 50 }, true)).toThrow(/miss/);
      expect(isJob({ kind: 'cut', file: null, id: 1, plane: { ...plane, gap: 0 } })).toBe(false);
      expect(isJob({ kind: 'cut', file: null, id: 1, plane })).toBe(true);
    } finally {
      source.delete();
    }
  });
  it('turns the cutter around its centre', () => {
    const source = openBody(api, data);
    try {
      expect(evaluateCut(api, source, { ...plane, turn: 90, width: 26 }, false).removed).toBeCloseTo(64);
    } finally {
      source.delete();
    }
  });
  it('accepts a proxy pick, rejects missing and ambiguous marks and checks the rotated cut volume', () => {
    const source = openBody(api, data);
    try {
      const cut = { ...plane, turn: 90, width: 26, gap: 0.05 };
      expect(evaluateCut(api, source, { ...cut, mark: [0, 4, 8.07] }, false).parts).toHaveLength(2);
      expect(() => evaluateCut(api, source, { ...cut, mark: [0, 4, 10] }, true)).toThrow(/off the remaining surface/);
      expect(() => evaluateCut(api, source, { ...cut, mark: [0, 0.04, 8] }, false)).toThrow(/Ambiguous/);
      expect(() => evaluateCut(api, source, { ...cut, mark: [0, 0, 8] }, false)).toThrow(/removes/);
      for (const mark of [null, [0, 2], [0, 1, NaN], [0, '1', 2]])
        expect(isJob({ kind: 'cut', file: null, id: 1, plane: { ...plane, mark } })).toBe(false);
    } finally {
      source.delete();
    }
  });
  it('rejects open surfaces', () => {
    const mesh = parseSTL(data);
    expect(() => openBody(api, encodeSTL({ ...mesh, indices: mesh.indices.slice(3) }))).toThrow(/closed/);
  });
  it('follows a folded arm across the plane and rejects a pick near both tips away from the box', () => {
    const scope = new CsgScope();
    try {
      const bar = (x: number, y: number, w: number, h: number) =>
        scope.keep(scope.keep(api.Manifold.cube([w, h, 2], true)).translate(x, y, 0));
      const source = scope.keep(
        api.Manifold.union([bar(0, 0, 30, 2), bar(14, 5, 2, 10), bar(-14, 5, 2, 10), bar(5, 10, 20, 2), bar(-10.04, 10, 9.92, 2)]),
      );
      const cut = { ...plane, x: 0, z: 0, width: 4 };
      const { sorted } = separate(api, scope, source, { ...cut, mark: [-3, 10, 1] });
      expect(sorted[1]!.boundingBox().max[0]).toBe(15);
      expect(() => separate(api, scope, source, { ...cut, mark: [-5, 10, 1] })).toThrow(/Ambiguous/);
    } finally {
      scope.dispose();
    }
  });
});

describe('captive joints', () => {
  for (const type of ['ball', 'hinge'] as const)
    it('makes two independently closed shells for ' + type, () => {
      const source = openBody(api, data);
      const j = { type, x: plane.x, y: 0, z: 4, gap: 0.3, range: 8, roll: 0, swap: false };
      try {
        const view = evaluateCut(api, source, plane, false, j);
        expect(view.joint?.clearance).toBeGreaterThan(0.27);
        expect(view.joint?.blocked).toEqual([]);
        const restored = toManifold(api, parseSTL(evaluateCut(api, source, plane, true, j)));
        try {
          const pieces = restored.decompose();
          for (const p of pieces) p.delete();
          expect(pieces.length).toBe(2);
        } finally {
          restored.delete();
        }
      } finally {
        source.delete();
      }
    });
});
it('rejects export when the ball neck hits the socket', () => {
  const source = openBody(api, data);
  try {
    const j = { type: 'ball' as const, x: plane.x, y: 0, z: 4, gap: 0.3, range: 45, roll: 0, swap: false };
    expect(evaluateCut(api, source, plane, false, j).joint?.blocked.length).toBeGreaterThan(0);
    expect(() => evaluateCut(api, source, plane, true, j)).toThrow(/travel/);
  } finally {
    source.delete();
  }
});
it('swaps the moving side without cutting a new plane', () => {
  const source = openBody(api, data);
  try {
    const j = { type: 'hinge' as const, x: plane.x, y: 0, z: 4, gap: 0.3, range: 8, roll: 10, swap: true };
    expect(evaluateCut(api, source, plane, false, j).joint?.reverse).toBe(true);
  } finally {
    source.delete();
  }
});
describe('clearance coupons', () => {
  for (const type of ['ball', 'hinge'] as const)
    for (const gap of [0.15, 0.3, 0.5])
      it('preserves the ' + gap + ' mm ' + type + ' fit', () => {
        const part = toManifold(api, parseSTL(coupon(api, type, gap)));
        const halves = part.decompose();
        try {
          expect(halves).toHaveLength(2);
          expect(halves[0]!.minGap(halves[1]!, 1)).toBeCloseTo(gap, 2);
          expect(halves.map((h) => h.boundingBox().min[2])).toEqual([0, 0]);
        } finally {
          for (const body of halves) body.delete();
          part.delete();
        }
      });
});

describe('recessed ball socket', () => {
  const joint = { type: 'ball' as const, x: plane.x, y: 0, z: 4, gap: 0.3, range: 8, roll: 0, swap: false, recessed: true };
  it('places the pivot inside the fixed body and checks the anchor', () => {
    const source = openBody(api, data);
    try {
      const result = evaluateCut(api, source, plane, false, joint);
      expect(result.joint?.fit?.outside).toBeCloseTo(0);
      expect(result.joint?.fit?.engagement).toBeCloseTo(1);
      expect(result.joint?.blocked).toEqual([]);
      expect(result.joint?.pivot[0]).toBeCloseTo(plane.x - 2.05);
      const test = toManifold(api, parseSTL(evaluateCut(api, source, plane, 'limb', joint)));
      try {
        expect(test.boundingBox().min[0]).toBeGreaterThan(-6);
        const parts = test.decompose();
        try {
          expect(parts).toHaveLength(2);
          expect(parts[0]!.minGap(parts[1]!, 1)).toBeCloseTo(0.3, 2);
        } finally {
          for (const part of parts) part.delete();
        }
      } finally {
        test.delete();
      }
    } finally {
      source.delete();
    }
  });
  it('refuses a nearly detached stem even when it touches the leg', () => {
    const source = openBody(api, data);
    try {
      expect(() => evaluateCut(api, source, plane, false, { ...joint, y: 5 })).toThrow(/anchor/);
    } finally {
      source.delete();
    }
  });
});
it.each([0.15, 0.3, 0.5])('recessed coupon with %f mm gap', (gap) => {
  const body = toManifold(api, parseSTL(coupon(api, 'ball', gap, true)));
  const parts = body.decompose();
  try {
    expect(parts).toHaveLength(2);
    expect(parts[0]!.minGap(parts[1]!, 1)).toBeCloseTo(gap, 2);
  } finally {
    for (const part of parts) part.delete();
    body.delete();
  }
});
