# Demiurge

Start with the [implementation checkpoint](plans/PLAN-MAIN.md#implementation-checkpoint). It distinguishes shipped features, physical print results and proposed work. Use [README](README.md) for setup, tests and the GitHub Pages workflow.

- Discuss work with the user in Russian. Keep the UI, documentation and code comments in English.
- After every iteration, update the implementation checkpoint in `plans/PLAN-MAIN.md` with the current state, checks run and next step. Review `README.md` and the guides in `docs/` and update any affected instructions or examples in the same iteration. Keep shipped behaviour, physical print results and proposed work distinct.
- Preserve browser-only operation and offline support. Keep heavy geometry in the Web Worker with Manifold WASM. Simulate kinematics only.
- Check `../maker-kit` and the sibling projects listed in the plan before introducing shared utilities. Put reusable changes in maker-kit. Keep application-specific assembly rules here.
- Keep local models and print exports out of Git and the public bundle. Publish completed milestones through `main` and check the **CI and Pages** run.

## Scripts

- `scripts/smoke.mjs` runs the Chromium checks. Use `npm run smoke -- --preview --scarab` for four surface picks, ambiguity recovery, joint sections, mirrored export and clearance changes with the local STL. See [testing](README.md#testing) for other flags.
- `scripts/icons.mjs` regenerates PWA icons from `public/icon.svg` with `npm run icons`.

## Geometry timings

- [Inspecting a joint](docs/performance.md#inspecting-an-assembled-joint) on the cached 2× scarab front pair took 406 ms in Chromium on an M1 Max for two sections and a 3D gap measurement. Keep full-resolution inspection on demand in the model worker.
