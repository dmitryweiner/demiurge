import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { serveJobs } from 'maker-kit/worker/serve';
import type { Manifold } from 'manifold-3d';
import { SectionPreview, type Section } from '../geo/section';
import { isPlane, type SectionJob } from './protocol';

let cached: { id: number; body: Manifold; preview: SectionPreview } | undefined;
const ready = initCSG();
serveJobs<SectionJob, Section>({
  isJob(value): value is SectionJob {
    if (
      !value ||
      typeof value !== 'object' ||
      !('id' in value) ||
      !Number.isSafeInteger(value.id) ||
      !('plane' in value) ||
      !isPlane(value.plane)
    )
      return false;
    if (!('mesh' in value)) return true;
    const mesh = value.mesh;
    return (
      !!mesh &&
      typeof mesh === 'object' &&
      'positions' in mesh &&
      mesh.positions instanceof Float32Array &&
      'indices' in mesh &&
      mesh.indices instanceof Uint32Array
    );
  },
  async handle(job) {
    if (job.mesh) {
      const api = await ready;
      cached?.preview.dispose();
      cached?.body.delete();
      cached = undefined;
      const body = toManifold(api, job.mesh);
      cached = { id: job.id, body, preview: new SectionPreview(api, body) };
    }
    if (!cached || cached.id !== job.id) throw new Error('Section source changed.');
    const result = cached.preview.slice(job.plane);
    return { result, transfer: [result.fill.buffer, result.outline.buffer] };
  },
});
