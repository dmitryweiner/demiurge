# Large mesh experiment

## Live cut preview

During [cut placement](articulation.md#position-the-cut-in-3d), the viewer colours the sides immediately. A separate worker caches the display mesh and reuses its rotated copy while the plane slides. It computes the clipped outline, fill and approximate area. The viewer ignores results from earlier placements. The model worker keeps the full-resolution solid for **Smart select** verification, **Test cut**, Brush, joint checks and export.

Run `npm run smoke -- --preview` to check the example section and controls. With the [local scarab](../README.md#testing), add `--scarab --shots` to capture the 1× suggestion in `shots/smart-leg.png` and the focused 2× preset in `shots/leg-section.png`. The test drags the focused frame and restores it with Escape before checking the split. The worker timings below do not measure drag latency.

## Smart select on the scarab

The model worker samples the display approximation of the remaining fixed body, ranks local narrowings and checks candidate cuts against the original resolution. The search returns just the editable plane and selection settings. **Test cut** performs a fresh split with any adjustments and saved strokes, then transfers the display meshes and rims.

On 2026-12-20 the local production run with `--preview --scarab --shots` used headless Chromium 156.0.8078.4 on an Apple M1 Max with 32 GB RAM. At 1×, a moving point near (17.9, −29.5, −0.1) mm on the right front leg gave a suggested section of approximately 15.33 mm². Smart select took 6.33 s and Test cut took 3.38 s. These are individual worker job durations. The surrounding browser intervals included main-thread tasks of 82 ms and 191 ms respectively. The timings exclude file import and do not establish interaction latency. The later 2× joint and mirror checks use the stored preset.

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
