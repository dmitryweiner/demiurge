# Large mesh experiment

## Initial 1× benchmark

Measured on an Apple M1 Max with 32 GB RAM, Chromium 156.0.8078.4 headless, production build. Reproduce with `npm run smoke -- --preview --scarab --shots`. Times below are single-run worker durations. They exclude file selection, browser download and final painting.

| Operation                              | Worker time | Main thread long tasks in the surrounding test interval |
| -------------------------------------- | ----------: | ------------------------------------------------------- |
| Import and simplify                    |      5.14 s | 104 ms, 51 ms                                           |
| Separate the front leg                 |      3.58 s | None observed                                           |
| Construct ball joint and sample motion |      9.05 s | 86 ms                                                   |
| Rebuild at rest, validate and export   |      9.02 s | None observed                                           |

A PerformanceObserver recorded tasks of 50 ms or longer. Intervals include browser automation, camera changes and drawing. This does not measure peak memory or guarantee a frame rate on other devices. The test opens the file, cancels, checks the example survived, imports again, changes the camera, picks the surface and exercises motion and download. Only one build runs at a time. Cancel terminates the worker and keeps the previous view. The next job reloads the source if necessary.

## Findings

- The 109,031,584 byte binary STL contains 2,180,630 triangles. Welding gives 1,090,309 vertices. Manifold accepted one closed solid of approximately 39,392 mm³ without repair. This does not rule out all self-intersections.
- At X = 15 mm and Y = −21 mm a vertical probe through the leg encountered surfaces near Z = −5.54 and −0.23 mm. This is one chord through the mesh. It does not establish minimum wall thickness.
- An axis-aligned cut near (15, −20.5, −2) separated a leg but adding a straight stem left loose geometry. Turning the plane to −45° and centring it at (15, −21, −2) allowed the stem to follow the leg. These figures describe the initial print. The [revised preset](articulation.md) follows the leg more closely and uses a recessed pivot.
- At 0.30 mm nominal clearance and ±8° travel the ball and hinge geometries each yielded two connected solids. The browser ball export had 2,171,768 triangles. The optional large-file test parses both exports again and measures the gap.
- The worker holds a full-resolution solid and uses a 0.08 mm simplification tolerance for display pieces with at least 80,000 triangles. The original scarab preview contained 49,836 triangles in the initial geometry probe. The kit handles camera and framing. The app draws movable indexed meshes under the viewer model using worker-computed normals for large parts.

## Recessed joint at 2×

The updated browser test resizes before cutting. A production run took 3.79 s for the cut, 11.54 s for joint preview and 11.14 s for the complete export (2,186,742 triangles). The separate moving part and socket export contained 111,206 triangles. Both received the same prescribed clearance.

## Remaining measurements

Measure peak memory, input-to-frame latency, and GPU upload cost on representative devices. Investigate the observed long tasks before promising smooth interaction. Compare full-resolution picking against refinement of a proxy hit on the source. The assembly worker now retains the last evaluated parts and reuses them for export or when appending another joint. Changing earlier steps rebuilds from the immutable source.
