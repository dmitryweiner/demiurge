# Large mesh experiment

## Live cut preview

During [cut placement](articulation.md#position-the-cut-in-3d), the viewer colours the sides immediately. A separate worker caches the display mesh and reuses its rotated copy while the plane slides. It computes the clipped outline, fill and approximate area. The viewer ignores results from earlier placements. The model worker keeps the full-resolution solid for **Smart select** verification, **Test cut**, Brush, joint checks and export.

Run `npm run smoke -- --preview` to check the example section and controls. With the [local scarab](../README.md#testing), add `--scarab --shots` to capture the 1× suggestion in `shots/smart-leg.png` and the focused 2× preset in `shots/leg-section.png`. The test drags the focused frame and restores it with Escape before checking the split. The worker timings below do not measure drag latency.

## Inspecting an assembled joint

[Inspect joint section](assembly.md#inspect-a-joint-section) uses the model worker's full-resolution solids. In a local Node 24 comparison on the 1× right front leg, the minimum gap at rest was 0.29828 mm between the fixed body (2,076,124 triangles) and leg (102,362 triangles). Reconstructing the solids from the display meshes (55,398 and 5,590 triangles) gave 0.21890 mm. The difference is significant relative to the nominal 0.30 mm clearance.

In a production Chromium run on an Apple M1 Max with 32 GB, the mirrored 2× front pair took 406 ms to inspect with the assembly already in the worker. This covers both 12 × 10 mm sections of joint 2 and the minimum distance to the fixed body (0.2983 mm). It excludes drawing the SVG. Restoring an uncached assembly adds rebuild time. Switching planes reuses the result. Run `npm run smoke -- --preview --scarab --shots` and look for **Inspecting joint at rest** and `shots/section-scarab.png`.

## Smart select on the scarab

The model worker samples the display approximation of the remaining fixed body, ranks local narrowings and checks candidate cuts against the original resolution. The search returns just the editable plane and selection settings. **Test cut** performs a fresh split with any adjustments and saved strokes, then transfers the display meshes and rims.

### Nearby picks at original scale

The first pass checks 13 orientations. If none succeeds and the limit of three full-resolution rejections has not been reached, the worker tries 12 intermediate orientations. For each it samples up to 16 sections per side at the original spacing, offset by half a step. It uses both sides to score the narrowing and considers centres within eight steps of the mark. The step is the larger of the bounding box diagonal divided by 160 and half the cut gap. Competing verified cuts at distinct roots still require a new mark.

The local comparison on 2026-12-20 replayed 11 unrounded surface hits from the right front leg in Chromium **Top** view on the original solid in Node 24.21.0. In the default desktop smoke viewport the pixel offsets from the canvas centre were (62, 89), (64, 105), (61, 89), (63, 89), (62, 90), (62, 88), (62, 92), (63, 96), (64, 100), (64, 104) and (64, 106). Re-pick the surface rather than typing the rounded coordinates. Even a small change in X or Y can hit a different face.

| Search                   | Verified splits | Centres within 1.5 mm of (16.6, −24.4, −1.2) mm | Full-resolution checks | Median per full check |
| ------------------------ | --------------: | ----------------------------------------------: | ---------------------: | --------------------: |
| Original 13 orientations |            8/11 |                                            7/11 |                     12 |                2.37 s |
| With local retry         |           11/11 |                                           10/11 |                     15 |                2.34 s |

The three recovered picks each needed one full-resolution check. The eight previous centres stayed unchanged. The last pick, near (17.9, −29.8, −0.3) mm, still gave a cut farther along the leg at (16.8, −27.4, −0.8) mm. The radius above describes this cluster only. A verified split need not match the intended attachment. These single trials on one limb do not estimate success on other models.

### Two narrowings on the same limb

The last pick above produced two parallel cuts that both passed on the original model. Their centres are about 3.27 mm apart. The old grouping rule discarded the second because the first frame's shorter side was 5.09 mm. Along the same sampled contour the area rose from 14.26 to 14.93 mm² and fell to 11.62 mm². The scores were 0.3228 and 0.3115, within the 10% ambiguity threshold.

The worker now checks for a rise of at least 4% above the larger minimum between close candidates on the same trace. This reuses the tolerance for a flat section. Different traces still use centre distance because their areas are measured in different sequences. A shallow rise or a peak between samples can still go undetected.

Re-picking all 11 points in a local Chromium development build on 2026-12-20 gave ten suggestions within the radius above and one **Several narrowings match** warning. The worker used 15 original-mesh checks in total, as before. On the last pick it checked the two highest scores and stopped. Previously the second check went to a lower-ranked cut that failed. The limits are unchanged, though the number of checks for other models can vary.

The production smoke test re-picks four points in headless Chromium 156.0.8078.4 on an Apple M1 Max with 32 GB RAM. Run `npm run smoke -- --preview --scarab --shots` with the local model. The check counts below come from the development run. The production status line reports durations for successful searches.

| Offset (px) | Moving point (mm)   | Suggested centre (mm) |   Section | Original-mesh checks | Smart select |
| ----------- | ------------------- | --------------------- | --------: | -------------------: | -----------: |
| (62, 89)    | (17.3, −25, 0.4)    | (16.6, −24.7, −1)     | 12.36 mm² |                    1 |       4.80 s |
| (64, 104)   | (17.9, −29.2, 0.1)  | (16.6, −24.9, −0.7)   | 15.05 mm² |                    1 |       4.15 s |
| (64, 106)   | (17.9, −29.8, −0.3) | Ambiguous             |         — |                    2 |            — |
| (64, 105)   | (17.9, −29.5, −0.1) | (16.7, −24, −1.4)     | 15.33 mm² |                    2 |       6.11 s |

The test undid the first two suggestions, checked that the warning left the draft unchanged and ran **Test cut** on the final suggestion in 3.31 s. Times are individual worker job durations excluding import. The surrounding intervals recorded main-thread tasks of 78 ms for the first search and 184 ms for Test cut. They do not measure interaction latency. The subsequent 2× joint and mirror checks use the stored preset.

## Changing the project clearance

In the 2026-12-20 production smoke run, the 2× mirrored front pair exported at the initial 0.30 mm clearance with 2,191,442 triangles. Cancelling a change to 0.25 mm kept the 0.30 mm design. Repeating the change after cancellation took 20.99 s in the model worker, including reloading the source after worker termination. Both joints reported a minimum rest gap of at least 0.248 mm on the faceted solids. This single Chromium run used the same machine as the nearby picks. It does not establish physical fit.

Run `npm run smoke -- --preview --scarab --shots` with the local file. The standard suite also checks a [smaller pair with an override](assembly.md#try-two-different-clearances), including a rejected change and export of the last accepted assembly.

## Six-leg assembly at 2× (2026-12-18)

Measured on an Apple M1 Max with 32 GB RAM, Chromium 156.0.8078.4 headless, local production build at commit `ce8c404`. These are single-run job durations from the status line. They exclude selecting the file, final painting and writing the download to disk.

| Action                                                    |    Time |
| --------------------------------------------------------- | ------: |
| Open the original STL at 1×                               |  4.19 s |
| Reload with **Enlarge · 2×**                              |  4.04 s |
| **Build all six legs** including sampled collision checks | 45.96 s |
| **Download assembly · STL** using the cached assembly     |  3.49 s |

The export contained 2,208,344 triangles and matched the archived 2× STL byte for byte. The worker reuses evaluated solids for export and appended joints. Editing an earlier joint rebuilds from the source. A cached export time is not a rebuild time.

For the same sequence, use the buttons above and read the status after each action. The automated version is `npm run smoke -- --preview --six --shots`. Run the [local geometry tests](../README.md#testing) separately to reimport both scales. At each scale, the geometry tests found one fixed and six moving solids with approximately 0.298 mm minimum clearance between the fixed body and each leg at rest.

## Historical 1× benchmark

Measured on the same hardware and browser before the recessed socket and multi-joint cache. The current `--scarab` scenario switches to 2× and mirrors the front leg. It no longer reproduces this sequence. Times below are single-run worker durations. They exclude file selection, browser download and final painting.

| Operation                              | Worker time | Main thread long tasks in the surrounding test interval |
| -------------------------------------- | ----------: | ------------------------------------------------------- |
| Import and simplify                    |      5.14 s | 104 ms, 51 ms                                           |
| Separate the front leg                 |      3.58 s | None observed                                           |
| Construct ball joint and sample motion |      9.05 s | 86 ms                                                   |
| Rebuild at rest, validate and export   |      9.02 s | None observed                                           |

A PerformanceObserver recorded tasks of 50 ms or longer. Intervals include browser automation, camera changes and drawing. This does not measure peak memory or guarantee a frame rate on other devices. The test opens the file, cancels, checks the example survived, imports again, changes the camera, picks the surface and exercises motion and download. Only one model build runs at a time. Cancel terminates the model worker and keeps the previous view. The next job reloads the source if necessary.

## Findings

- The 109,031,584 byte binary STL contains 2,180,630 triangles. Welding gives 1,090,309 vertices. Manifold accepted one closed solid of approximately 39,392 mm³ without repair. This does not rule out all self-intersections.
- At X = 15 mm and Y = −21 mm a vertical probe through the leg encountered surfaces near Z = −5.54 and −0.23 mm. This is one chord through the mesh. It does not establish minimum wall thickness.
- An axis-aligned cut near (15, −20.5, −2) separated a leg but adding a straight stem left loose geometry. Turning the plane to −45° and centring it at (15, −21, −2) allowed the stem to follow the leg. These figures describe the initial print. The [revised preset](articulation.md) follows the leg more closely and uses a recessed pivot.
- At 0.30 mm nominal clearance and ±8° travel the ball and hinge geometries each yielded two connected solids. The browser ball export had 2,171,768 triangles. The optional large-file test parses both exports again and measures the gap.
- The worker holds a full-resolution solid and uses a 0.08 mm simplification tolerance for display pieces with at least 80,000 triangles. The original scarab preview contained 49,836 triangles in the initial geometry probe. The kit handles camera and framing. The app draws movable indexed meshes under the viewer model using worker-computed normals for large parts.

## Historical single recessed joint at 2×

This intermediate benchmark resized before cutting and exported one joint before caching was introduced. A production run took 3.79 s for the cut, 11.54 s for joint preview and 11.14 s for the complete export (2,186,742 triangles). The separate moving part and socket export contained 111,206 triangles. Both received the same prescribed clearance.

## Remaining measurements

Measure peak memory, input-to-frame latency, and GPU upload cost on representative devices. Investigate the observed long tasks before promising smooth interaction. Compare full-resolution picking against refinement of a proxy hit on the source.
