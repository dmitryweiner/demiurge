# Demiurge

Start with the [implementation checkpoint](plans/PLAN-MAIN.md#implementation-checkpoint). It distinguishes shipped features, physical print results and proposed work. Use [README](README.md) for setup, tests and the GitHub Pages workflow.

- Discuss work with the user in Russian. Keep the UI, documentation and code comments in English. Update the relevant guides in `docs/` and the checkpoint as features change.
- Preserve browser-only operation and offline support. Keep heavy geometry in the Web Worker with Manifold WASM. Simulate kinematics only.
- Check `../maker-kit` and the sibling projects listed in the plan before introducing shared utilities. Put reusable changes in maker-kit. Keep application-specific assembly rules here.
- Keep local models and print exports out of Git and the public bundle. Publish completed milestones through `main` and check the **CI and Pages** run.
