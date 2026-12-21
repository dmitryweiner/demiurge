# Demiurge

[Open Demiurge](https://dmitryweiner.github.io/demiurge/) · [CI and Pages](https://github.com/dmitryweiner/demiurge/actions/workflows/ci.yml)

Demiurge adds independent print-in-place ball joints and hinges to a closed STL. It runs entirely in the browser. See the [implementation checkpoint and next increment](plans/PLAN-MAIN.md#implementation-checkpoint) for current scope, print results and open work.

Use Node 24 and run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. Choose **Example** to try the built-in link without an STL. Switch to **Top**, choose [Smart select](docs/articulation.md#smart-select) and click the solid band on the far right of the smaller ring. The suggested cut should cross the bridge with a section of about 98 mm². With **Handles** on, [drag the orange frame](docs/articulation.md#rotate-and-move-the-plane) with the mouse to reposition it. Drag outside the frame and handles to orbit. The coloured section shows where the plane crosses the model. Choose **Test cut** to check the split and enable Brush.

Choose [Project clearance](docs/assembly.md#project-clearance) under the model name to set the joint gap for the assembly. Enable **Custom clearance** on a joint to keep its own value. After **Preview joint**, choose [Inspect joint section](docs/assembly.md#inspect-a-joint-section) under **Motion** to see the ball or hinge at rest. The initial 0.30 mm is a trial setting. [Print a fit sample](docs/print-in-place.md#try-a-small-sample) before committing to a full build.

For the [six-leg scarab](docs/assembly.md#try-the-six-leg-scarab), choose **Open STL**, select the local **scarab2.stl**, choose **Enlarge · 2×** and **Build all six legs**, then **Play motion**. To resume later, choose **Save project** after a successful joint preview and reopen the `.demiurge` file with **Open project**. Unsaved drafts are lost on reload.

- [Multiple joints, the six-leg scarab and saved projects](docs/assembly.md)
- [Smart select, manual marks, refining the cut with Brush and inspecting motion](docs/articulation.md)
- [Calibrating the print-in-place joint](docs/print-in-place.md)
- [Large model test and limitations](docs/performance.md)

## Publishing a milestone

Merge feature pull requests into `main`. Documentation-only updates can go directly to `main`. GitHub Actions runs the checks, builds the production app and tests it in Chromium, including offline use. On success, GitHub Pages publishes only `dist/` at the link above. Pull requests run the checks without deploying. To redeploy, run **CI and Pages** on `main` from the Actions tab.

STL files, saved projects, print exports and screenshots stay local. The hosted app processes models in the browser. To use the scarab preset, open your own copy of `scarab2.stl`.

## Testing

Run `npm run check` for type checking, lint, formatting and unit tests. Install the matching Chromium with `npx playwright install chromium` for browser tests. Use `npm run smoke` for development and `npm run smoke -- --preview` for a production build and offline check. The production service worker caches the app and WASM after the first online visit. It does not save the current project.

The standard suite uses small fixtures. The browser tests cover joint sections and their scale bar, the cut section area, frame dragging, rotation rings, movement along the cut normal, surface marks, Smart select, Brush, project clearance, overrides, failed changes and reopening saved assemblies. For large-model checks, place the original `scarab2.stl` at the repository root. Run the following separately to limit peak memory. Omit `--shots` if screenshots are unnecessary.

| Command                                            | Coverage                                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `SCARAB=1 npx vitest run src/geo/scarab.test.ts`   | Smart select, mark, brush, ball and hinge at 1× and recessed front-leg samples at both sizes               |
| `PAIR=1 npx vitest run src/geo/front-pair.test.ts` | Mirrored front pair at both sizes                                                                          |
| `SIX=1 npx vitest run src/geo/six.test.ts`         | Six-leg assembly at 1×, seven exported solids and rest gaps. Repeat with `SIX=2` for 2×                    |
| `npm run smoke -- --preview --scarab --shots`      | Four 1× picks, ambiguity recovery, 2× frame drag, joint sections, mirrored export and a new pair clearance |
| `npm run smoke -- --preview --six --shots`         | Six-leg preset at 2×, pose controls, playback and full assembly export                                     |

The large-file tests normally leave the existing print files untouched. See [local samples and regeneration](docs/print-in-place.md#local-samples-and-regeneration).
