# Demiurge

[Open Demiurge](https://dmitryweiner.github.io/demiurge/) · [CI and Pages](https://github.com/dmitryweiner/demiurge/actions/workflows/ci.yml)

Demiurge adds independent print-in-place ball joints and hinges to a closed STL. It runs entirely in the browser. See the [implementation checkpoint and next increment](plans/PLAN-MAIN.md#implementation-checkpoint) for current scope, print results and open work.

Use Node 24 and run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. The built-in link works without a file. For the scarab, choose **Open STL**, select the local **scarab2.stl**, choose **Enlarge · 2×** and **Build all six legs**, then **Play motion**. Use **Open project** to resume a saved .demiurge assembly.

- [Multiple joints, the six-leg scarab and saved projects](docs/assembly.md)
- [Marking a moving part, editing its cut and inspecting motion](docs/articulation.md)
- [Calibrating the print-in-place joint](docs/print-in-place.md)
- [Large model test and limitations](docs/performance.md)

## Publishing a milestone

Push the milestone to `main`. GitHub Actions runs the checks, builds the production app and tests it in Chromium, including offline use. On success, GitHub Pages publishes only `dist/` at the link above. Pull requests run the checks without deploying. To redeploy, run **CI and Pages** on `main` from the Actions tab.

STL files, saved projects, print exports and screenshots stay local. The hosted app processes models in the browser. To use the scarab preset, open your own copy of `scarab2.stl`.

## Testing

Run `npm run check` for type checking, lint, formatting and unit tests. Install the matching Chromium with `npx playwright install chromium` for browser tests. Use `npm run smoke` for development and `npm run smoke -- --preview` for a production build and offline check. The production service worker caches the app and WASM after the first online visit. It does not save the current project.

The standard suite uses small fixtures. For large-model checks, place the original `scarab2.stl` at the repository root. Run the following separately to limit peak memory. Omit `--shots` if screenshots are unnecessary.

| Command                                            | Coverage                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `SCARAB=1 npx vitest run src/geo/scarab.test.ts`   | Simplified surface mark, ball and hinge at 1× and recessed front-leg samples at both sizes |
| `PAIR=1 npx vitest run src/geo/front-pair.test.ts` | Mirrored front pair at both sizes                                                          |
| `SIX=1 npx vitest run src/geo/six.test.ts`         | Six-leg assembly at 1×, seven exported solids and rest gaps. Repeat with `SIX=2` for 2×    |
| `npm run smoke -- --preview --scarab --shots`      | Cancel and retry, surface pick, resize to 2×, first leg, socket sample and mirrored pair   |
| `npm run smoke -- --preview --six --shots`         | Six-leg preset at 2×, pose controls, playback and full assembly export                     |

The large-file tests normally leave the existing print files untouched. See [local samples and regeneration](docs/print-in-place.md#local-samples-and-regeneration).
