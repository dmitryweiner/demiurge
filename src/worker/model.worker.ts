import { pack } from '../project';
import { Assembly } from '../geo/assembly';
import type { Manifold } from 'manifold-3d';
import { initCSG } from 'maker-kit/csg/manifold';
import { serveJobs } from 'maker-kit/worker/serve';
import { coupon, evaluateCut, openBody, preview, sample } from '../geo/cut';
import { isJob, type Job, type ModelResult } from './protocol';

const ready = initCSG();
let source: { id: number; body: Manifold; assembly: Assembly } | undefined;
serveJobs<Job, ModelResult>({
  isJob,
  async handle(job, progress) {
    if (job.kind === 'save') {
      const bytes = await pack(job.file, job.scale ?? 1, job.mounts ?? [], job.clearance).arrayBuffer();
      return { result: bytes, transfer: [bytes] };
    }
    const api = await ready;
    if (job.kind === 'coupon' && job.joint) {
      const bytes = coupon(api, job.joint.type, job.joint.gap, job.joint.recessed);
      return { result: bytes, transfer: [bytes] };
    }
    if (!source || source.id !== job.id) {
      const raw = job.file ? openBody(api, await job.file.arrayBuffer()) : sample(api);
      const body = job.scale === 2 ? raw.scale(2) : raw;
      if (raw !== body) raw.delete();
      source?.assembly.dispose();
      source?.body.delete();
      source = { id: job.id, body, assembly: new Assembly(api, body) };
    }
    const { body, assembly } = source;
    const mounts = job.mounts ?? [];
    const report = (i: number) =>
      progress({
        step: i,
        total: mounts.length + 1,
        label: { code: i === mounts.length ? 'Preparing preview' : 'Checking joint ' + (i + 1) + ' of ' + mounts.length },
      });
    if (job.kind === 'section') return { result: assembly.section(mounts, job.selected!, report) };
    if (job.kind === 'smart') {
      const result = assembly.suggest(mounts, job.plane, (step, total) =>
        progress({ step, total, label: { code: step === total - 1 ? 'Checking candidate cuts' : 'Searching for a narrowing' } }),
      );
      return { result };
    }
    if (job.kind === 'export' || job.kind === 'limb') {
      const bytes = mounts.length
        ? assembly.export(mounts, job.kind === 'limb' ? job.selected : undefined)
        : evaluateCut(api, body, job.plane, job.kind === 'limb' ? 'limb' : true, job.joint);
      return { result: bytes, transfer: [bytes] };
    }
    const result =
      job.kind === 'assembly'
        ? assembly.build(mounts, report)
        : job.kind === 'open'
          ? preview(body, [body])
          : mounts.length
            ? assembly.cut(mounts, job.plane)
            : evaluateCut(api, body, job.plane, false, job.joint);
    if (job.kind === 'open' && mounts.length) result.restored = assembly.build(mounts, report);
    const meshes = [...result.parts, ...(result.restored?.parts ?? [])];
    const transfer = meshes.flatMap((m) => [m.indices.buffer, m.positions.buffer, m.normals.buffer]);
    if (result.rims) transfer.push(result.rims.buffer);
    return { result, transfer };
  },
});
