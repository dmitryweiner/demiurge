# Demiurge

[Open Demiurge](https://dmitryweiner.github.io/demiurge/) · [CI and Pages](https://github.com/dmitryweiner/demiurge/actions/workflows/ci.yml)

A local browser prototype for adding independent captive ball joints and hinges to a closed STL. The Assembly view implements the first scarab experiment from the [main plan](plans/PLAN-MAIN.md).

Use Node 24 and run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. The built-in link works without a file. For the scarab, choose **Open STL**, select the local **scarab2.stl**, choose **Enlarge · 2×** and **Build all six legs**, then **Play motion**. Use **Open project** to resume a saved .demiurge assembly.

- [Multiple joints, the six-leg scarab and saved projects](docs/assembly.md)
- [Cutting a part and inspecting motion](docs/articulation.md)
- [Calibrating the print-in-place joint](docs/print-in-place.md)
- [Large model test and limitations](docs/performance.md)

## Publishing a milestone

Push the milestone to `main`. GitHub Actions runs the checks, builds the production app and tests it in Chromium, including offline use. On success, GitHub Pages publishes only `dist/` at the link above. Pull requests run the checks without deploying. To redeploy, run **CI and Pages** on `main` from the Actions tab.

STL files, saved projects, print exports and screenshots stay local. The hosted app processes models in the browser. To use the scarab preset, open your own copy of `scarab2.stl`.

## Testing

Run `npm run check` for type checking, lint, formatting and unit tests. Install the matching Chromium with `npx playwright install chromium` for browser tests. Use `npm run smoke` for development and `npm run smoke -- --preview` for a production build and offline check. The production service worker caches the app and WASM after the first online visit. It does not save the current project.

The large model stays local and is excluded from the build. With scarab2.stl at the project root, run `SCARAB=1 npm test` to exercise both full-resolution exports and `npm run smoke -- --preview --scarab --shots` to exercise the browser workflow.

Run large-file tests separately to limit peak memory. Use `PAIR=1 npx vitest run src/geo/front-pair.test.ts` for mirrored front legs, `SIX=1 npx vitest run src/geo/six.test.ts` or `SIX=2 npx vitest run src/geo/six.test.ts` for the full assemblies, and `npm run smoke -- --preview --six --shots` for the six-leg browser workflow.
