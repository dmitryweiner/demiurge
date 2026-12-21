# Demiurge — main plan

## Implementation checkpoint

Reviewed 2026-12-21. Phase 0 demonstrated feasibility and Phase 1 is in progress. The latest feature release is [joint sections](https://github.com/dmitryweiner/demiurge/pull/4) at `8f996fa`. Start with the [remaining scarab work](#remaining-scarab-work) and [suggested next increment](#suggested-next-increment). [Open the published app](https://dmitryweiner.github.io/demiurge/) or see [setup, testing and deployment](../README.md). Only **Assembly** has a working UI. The delivery sequence below describes goals, including unfinished work.

- **Working today.** Import one closed solid, mark the moving side independently of the bounded cut and create independent recessed or external ball joints or hinges on a common fixed body. Edit accepted cuts, change mount positions and axes, set project clearance, override it per joint and adjust travel, mirror placements, inspect poses, play motion, undo, redo, save and reopen projects. Export full-resolution parts together at rest. See [first cut](../docs/articulation.md) and [assemblies](../docs/assembly.md).
- **Cut placement.** [Position the cut in 3D](../docs/articulation.md#position-the-cut-in-3d) by dragging the orange frame parallel to the screen with the mouse. The three rotation rings, gold arrows along the normal and **Focus cut** remain available. A separate worker clips the display mesh at the centre plane, including holes. The section area and side colours help with placement. **Test cut** checks the full-resolution solid.
- **Manual selection.** The worker matches a surface mark to one surviving piece within about 0.10 mm. A mark that was removed, misses the surface or matches both pieces blocks the cut. Unmarked cuts retain volume selection and manual swap. **Edit cut** preserves the mount and axes. **Preview joint** checks subsequent joints before accepting the change. **Discard edits** restores the previous assembly.
- **[Smart select](../docs/articulation.md#smart-select).** Click a limb or search from an existing moving point. The model worker samples sections of the fixed body left by earlier joints, ranks narrowings and verifies a bounded split at full resolution. The [local retry](2026-12-20-smart-select.md) tries 12 intermediate angles near the mark when the first 13 orientations yield no usable cut and checks remain. The worker [distinguishes nearby narrowings](2026-12-20-distinct-necks.md) on the same trace when a wider section separates them. A clear candidate becomes an editable Cut plane. Ambiguous, cancelled and failed searches leave the draft intact. **Undo suggestion** restores the prior draft. **Test cut** replays strokes before Brush becomes available. The search can miss short or curved necks and does not check joint fit.
- **[Brush](../docs/articulation.md#refine-the-boundary-with-brush).** After **Test cut** separates exactly two solids, add or remove local patches, inspect both cut rims and undo or replay strokes. The worker rebuilds the full-resolution solids before accepting each stroke. Brushed cuts use a local hardware trim and can restrict travel. The print results below apply to unbrushed designs.
- **[Project clearance](../docs/assembly.md#project-clearance).** [Apply a default](2026-12-20-project-clearance.md) in the 0.15–0.50 mm range to linked joints in one undoable edit. The worker checks the entire proposal before accepting it. Custom clearances and cut gaps stay independent. Mirror copies the clearance setting. Add joint and presets follow the default. The calibration sample uses the current joint gap and can prefill the project dialog.
- **[Joint sections](../docs/assembly.md#inspect-a-joint-section).** The [on-demand inspection](2026-12-20-joint-section.md) shows two sections through the pivot along and across the stem or pin. The worker uses full-resolution parts at rest. The selected joint's nominal clearance and the 3D minimum between the complete fixed body and that moving part appear beside the drawing. The closest points can lie outside the section.
- **[Project files](../docs/assembly.md#project-files).** Open versions 1–5. Versions 1–4 link 0.30 mm gaps and preserve other values as custom. Save version 5 for a changed default or an override. Otherwise use version 4 for nonzero frame spin, version 3 for brush strokes without spin and version 2 for other designs.
- **Scarab baseline.** The supplied model has hand-tuned one-leg and [six-leg presets](../docs/assembly.md#try-the-six-leg-scarab). At 0.30 mm the front and middle pairs use ±8° and the rear pair uses ±5° because the rear tips interfered at ±8°. These are preview ranges. Both six-leg sizes round-tripped through STL with seven solids and approximately 0.298 mm minimum rest gap at each joint. Collision tests sample poses. They leave continuous travel, twist and printability unverified. See [performance](../docs/performance.md).
- **Physical evidence.** The original straight stem broke. The revised recessed front-leg samples worked at 1× and 2×. The 1× bulge was acceptable and the 2× result was preferred. The next suggested prints are the 2× middle and rear samples. The full assembly and hinge still await print feedback. See [fit results and local filenames](../docs/print-in-place.md).

### Remaining scarab work

The [Phase 1 exit test](#1-print-in-place-scarab) covers both geometry and print trials. To resume locally, [open the archived 2× assembly](../docs/assembly.md#try-the-six-leg-scarab) from `exports/scarab2-2x-six-legs.demiurge`.

- **Motion.** Add independent ball twist and test it together with swing and neighbouring leg poses. Current [collision checks](../docs/assembly.md#collision-checks) sample angles. Bound the motion between samples or identify unchecked intervals. Add 3D foot dragging, reverse playback and individual visibility controls.
- **Joint design.** Size the hardware to the available material. Check wall thickness, neck clearance at the rim and ball retention. The current core overlap check covers the recessed anchor only. Separate hinge bore and end gaps, allow asymmetric travel and explain lost motion when switching joint types.
- **Material removal.** Extend the local **Swing relief** trim to account for the full requested path. Show added and removed material before accepting an edit and protect nearby walls.
- **Print preparation.** Support build orientation changes, recheck the assembly and flag islands, bridges, first-layer gap closure and inaccessible supports. Record the print settings and fit. The [single-gap sample](2026-12-20-project-clearance.md) is intentional.
- **Final verification.** Repeat the complete edit, undo, save, reopen and STL reimport sequence with combined motion. Inspect the layers in a slicer and record measured travel and retention for the printed parts. The existing STL tests cover shell separation and rest gaps.

### Verification

- **[Documentation review](2026-12-21-documentation.md) (2026-12-21).** Verified local links. `npm run check` passed with 91 tests and 5 optional skips. The separate [six-leg tests](../README.md#testing) with `SIX=1` and `SIX=2` each rebuilt the assembly and reimported seven solids with the expected gaps from the exported STL. Chromium opened the archived 2× version 1 project at rest with six linked joints and the expected ±8°, ±8°, ±5° pair ranges. No new print results.
- **Joint sections (2026-12-20).** `npm run check` passed with 91 tests and 5 optional tests skipped. Geometry tests cover both ball mount styles, a rolled hinge, holes, mixed gaps, invalid selections and byte-identical STL export after inspection.
- **Browser and large model.** `npm run smoke -- --preview --scarab --shots` passed. Checks include both planes, scale, pose preservation, selection changes, phone layout, offline use and the mirrored 2× front pair. Joint 2 gave 0.2983 mm at rest for a nominal 0.30 mm. Both sections and the gap took [406 ms](../docs/performance.md#inspecting-an-assembled-joint) on the cached assembly. These are geometric checks only.
- **Published release.** [CI and Pages](https://github.com/dmitryweiner/demiurge/actions/runs/50659122688) passed for `8f996fa`. On the deployed example, Chromium at phone width switched both planes offline. The 3D minima were 0.2983 mm for the recessed ball and 0.2996 mm for the hinge at 0.30 mm nominal.

### Suggested next increment

**Proposed next step — ball twist.** Start with the built-in example and the 2× front leg. Discuss the twist range, how it combines with swing, which limits to save and which poses to check before implementation. Keep preview limits distinct from physical stops. Measure the cost of combined poses before extending the checks to several legs.

The existing [pose transform](../src/geo/motion.ts) and [playback](../src/playback.ts) use angle and swing direction. Review both [fixed-body checks](../src/geo/joint.ts) and [moving-pair bounds and samples](../src/geo/assembly.ts) when adding rotation. Keep the resting section and STL independent of the preview pose.

Separately, the next suggested print trials are the [2× middle and rear samples](../docs/print-in-place.md#local-samples-and-regeneration). Record the print settings and observed fit.

## Product

Design a moving assembly, inspect its motion, and produce printable parts and a shopping list. Two entry points share one editable assembly. A mesh user defines what should move. A mechanism designer defines what the output should do. Both can inspect and replace the proposed components, change dimensions, add a housing, and revisit earlier choices.

All UI, documentation and code comments are in English. Write feature guides in docs/ alongside each increment, including worked examples, units, limitations, warnings and recovery steps. No localization layer required.

## Agreed direction

| Question                       | Proposed starting point                                                                   | Consequence                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First usable release (agreed)  | Articulate one scarab leg, then repeat on other legs                                      | Tests selection, geometry, motion and export together. Mechanism synthesis follows.                                                                                        |
| Manufacturing (agreed)         | FDM with a 0.4 mm nozzle. The first joint prints in place with user-adjustable clearance. | Keep the leg captive and movable without installing hardware. Export the whole scarab in its print pose.                                                                   |
| Leg motion (agreed)            | The scarab leg should move in multiple directions. The user chooses the joint type.       | Start with a ball joint as the suggested option and a revolute hinge as an alternative. Keep the same leg selection when switching.                                        |
| Motion (agreed)                | Kinematics only across all milestones.                                                    | Solve poses from joint constraints and prescribed inputs. Check collisions and clearances geometrically. No dynamics engine, mass, gravity, friction or load calculations. |
| Moving part selection (agreed) | Start with Cut plane, then add Brush and Smart select in that order.                      | Combine tools on the same selection. Keep the cut, joint centre and motion axes independently editable.                                                                    |
| Design levels (agreed)         | Functional, Mechanical and Assembly are linked views of one project.                      | Start at any level, including direct STL import in Assembly.                                                                                                               |
| Runtime (agreed)               | Browser only for now, with local processing and offline support.                          | Run expensive work in Web Workers, using WebAssembly where practical. Keep the UI responsive throughout.                                                                   |

## Three linked views

- Functional: connect blocks for inputs, transformations and outputs. Example: 1500 rpm motor → 30:1 reduction → rotary-to-linear conversion → 50 mm stroke.
- Mechanical: choose a realization for each block, such as a spur train, planetary set, worm drive or belt drive. Compare achievable ratios, layout and fit. Start with the templates in phase 3.
- Assembly: edit actual gears, shafts, purchases, housings and imported bodies. Inspect motion and clearances.

Trace each generated part back to its mechanism and requirements. When a user changes a gear, update the achieved ratio in all views. Keep explicit targets intact and flag mismatches. When a target changes, preview affected mechanisms and parts before rebuilding. Allow standalone geometry with no inferred function.

## Shared foundation

- Follow ../_conventions/3d-tools.md and ../maker-kit/consumer. Use TypeScript, Vite, Three.js and manifold-3d in a worker. Demiurge pins maker-kit v0.8.0.
- Use maker-kit for the viewport, panel, lists, messages, mobile sheet, undo, storage, progress, worker queue, STL, CSG and smoke tests. Check the kit before adding utilities. Extract reusable changes into ../maker-kit with tests, documentation and a consumer check. Update the pin when released. Keep assembly rules and synthesis in Demiurge.
- Review Plate Builder for project files and list editing, Cast Builder for mesh references, solidification and splitting, ClayForm for parametric rebuilds, Case Constructor for hinge solids, hardware, fasteners, lids and validation. Compare assumptions about coordinates, clearances and ownership before sharing code.
- Store a versioned project with immutable source assets keyed by content, scale, part definitions, local frames, joint limits, drives, constraints, selected solutions, overrides, purchases and print profile. Store millimetres and degrees in project data. Convert degrees to radians for Three.js rotations. Keep pose separate from design. Save portable projects with assets. History references assets without copying buffers. Report storage limits and allow direct file save.
- Keep functional requirements separate from generated parts. Stable IDs link requirements to components, mating frames and diagnostics. Regenerate only affected dependents. Preserve locked choices or report unsatisfied constraints. Show replacements before applying them as one undoable edit.
- Keep input, camera controls and rendering on the main thread. Reuse rigid meshes while scrubbing. Use the maker-kit worker queue for STL parsing, mesh analysis, spatial indexing, cuts, joint generation, clearance checks and export. Run manifold-3d WASM inside the worker. Profile other costly routines before moving them to WASM.
- Keep full-resolution data in the worker where practical. Transfer typed array buffers instead of repeatedly cloning meshes. Send compact edit commands and progress updates. Cancel obsolete jobs and discard stale results by design revision. Never export an outdated preview. Keep original detail for export unless the user accepts a repair or simplification.

## Delivery sequence

### 0. Feasibility on the supplied model

Binary scarab2.stl is 109,031,584 bytes with 2,180,630 triangles and bounds spanning approximately 60.00 × 105.82 × 31.68 source units. STL has no reliable unit metadata. Confirm scale on import. Keep the local file outside the public bundle and use small synthetic fixtures in CI.

Measure load time, peak memory where available, selection latency, one local cut, boolean rebuild and export on a named desktop browser. Inspect connected shells, open edges, self-intersections where detectable and local thickness. Test whether legs touch other surfaces. Compare direct processing with a lightweight picking mesh mapped to the original. If the cut fails, isolate the cause and preview repair, rescaling or a different cut. Document actual results and choose a viable path before building the full editor.

Measure main-thread stalls and input latency during import, joint rebuild and export, including buffer transfer and GPU upload. Exercise camera controls while jobs run, cancel a build and rapidly change parameters. Verify that only the latest result appears and that cancellation preserves the last valid design. Record the browser, hardware and measurements in docs/performance.md.

### 1. Print-in-place scarab

Use the 0.4 mm nozzle as the initial FDM profile. Let users set the project clearance in millimetres and override it per joint. Define clearance as the gap between facing surfaces on one side. For a ball joint, the spherical cavity radius equals the ball radius plus the gap. For a round pin, bore diameter equals pin diameter plus twice the radial gap. Show the value in a section view. Allow separate radial and axial gaps for hinges. Nozzle diameter alone cannot determine a working clearance.

Use [one sample per chosen gap](2026-12-20-project-clearance.md) and let the user apply a tested value to the project. The current [fit sample](../docs/print-in-place.md#try-a-small-sample) has a fixed orientation. Record layer height, line width, material and orientation with the result.

1. Import, orbit, zoom, inspect scale and pick a leg. Use Cut plane to position, rotate and resize a bounded cutting plane at its root. Click the moving side to seed the selection. Highlight both resulting bodies and flag remaining bridges and disconnected fragments. Adjusting the cut preserves the joint centre and axes. Moving the centre or reorienting the axes preserves the cut. Revalidate the attachment after each edit.
2. Set the joint centre, local frame, rest pose and desired movement with handles or numeric inputs. Offer a joint selector with a preview of the available motion. Keep the cut and attachment points when switching types. Show which requested motions would be lost and let the user adjust the limits before accepting.
   - Ball joint (suggested for the scarab): generate a captive ball, neck and socket. Set a swing cone and inspect twist separately. Check neck clearance at the socket rim and retention through the opening. Distinguish preview limits from physical stops. A spherical pair alone does not constrain twist.
   - Revolute hinge: choose an axis and angular interval. Generate an integral axle on one body and a surrounding knuckle on the other.
   - Size both designs from the attachment volume, minimum walls, chosen gaps and build direction. Report infeasible choices with reasons and retain the last valid design.
3. Sweep moving geometry over the requested range to estimate relief, allowing for clearance. Use conservative bounds between samples or label uncovered intervals. Protect attachment walls and untouched regions. Show removed material, added solids and affected volume before confirmation. Offer a smaller range, new axis, different print orientation or larger model when infeasible.
4. Join each joint feature to its own body. Verify connectivity, retention, gaps and independent movement. Flag unsupported islands, difficult bridges, first-layer gap closure and inaccessible supports. Recheck all joints when changing build orientation. Drag the foot in 3D about the joint centre, adjust twist, scrub, play, reverse and reset. Orbit independently, hide parts, isolate and inspect in section. Repeat on another leg and check interactions.
5. Save, reopen and undo. Export one STL in the chosen print pose with separate watertight shells in their correct relative positions. Never union moving parts or export the current animation frame by accident. Include slicer guidance for checking gaps and avoiding trapped supports.

Exit test: demonstrate forward/backward and outward/inward leg motion. Sample the interior and boundary of the swing cone at several twist angles, including combined poses. Switch to a hinge on the same leg and undo. Reopen a saved design, change the range and clearance, regenerate and reimport the single STL in a geometry test or slicer. Verify shell separation, relative positions and measured gaps. Separately record slicer inspection, the fit sample and whether the printed leg moves through the requested range and stays captive. See the [first cut guide](../docs/articulation.md).

### 1.1. Selection refinements

Use the editable Cut plane selection for both tools.

1. **Brush is available** after a successful two-body split. Users can add or remove patches, inspect the boundary and undo strokes. Brush cannot remove a bridge that prevents the initial split.
2. **Smart select is available.** Start from a click on the leg or reuse a moving point. Inspect the proposed section, adjust or undo the plane and run **Test cut**. If there is no clear candidate, pick again or use the manual controls.

The [first cut guide](../docs/articulation.md#smart-select) combines both tools with plane adjustment. Synthetic fixtures check that the adjacent limb stays intact after a brush correction. The browser suite exercises draft, stroke and assembly undo. The scarab presets remain separate hand-tuned placements.

### 2. Editable mechanisms and standard components

Add sliding joints, rigid mounts, linked rotations and linear drives. Support dragging a driver with dependent poses updated deterministically. Diagnose missing grounding, contradictory constraints and unsupported loops. Add joint variants with explicit compatibility checks when swapping types.

Build a revisioned catalog of pins, machine screws, bolts with nuts, self-tapping screws, bearings, motors and servos. Each entry includes a dimensional source, variant, simplified solid, interfaces, mounting holes, clearance and tool access volumes, and purchase description. Distinguish verified dimensions from user-defined envelopes. Generate mating seats and hardware counts. Test replacing a bearing or motor and updating the shaft, mounts and bill of materials. Guides: docs/motion.md and docs/hardware.md.

### 3. Functional diagrams and synthesis

Let users connect a grounded input to an output, specifying motion type, axis, direction, speed ratio or stroke, space limits and locked dimensions. Ask for missing requirements. Enumerate supported templates, reject impossible candidates with reasons and rank feasible choices by fit, requested accuracy and part count. Show achieved values and alternatives. Allow manual edits and re-solving around locked parameters.

- Reducer example: request a 3:1 reduction, select spur gear tooth counts, module, centre distance, shafts and bearings. Check direction, tooth geometry, backlash, shaft spacing and supports. Verify three input turns give one output turn in the displayed direction.
- Press example: convert rotation to guided translation with a lead screw. Derive travel from lead and turns, provide end limits and check guide clearance. Verify stroke and reversal.

Exit test: change the ratio or stroke, lock an incompatible dimension, explain the conflict and recover without losing edits. Guide: docs/mechanisms.md.

### 4. Housing and production package

Generate a split shell and lid around fixed parts and motion envelopes with configurable margins, walls, seams, fasteners, bearing supports, shaft exits, cable openings and service access. Let users edit faces and openings. Recheck lid removal, tool access, mounting and motion after any upstream change. Test a housed reducer and deliberately obstruct its output. Export the current parts, purchases, assembly order and unresolved warnings together. Guide: docs/housing.md.

## Validation across milestones

- Separate design errors, manufacturing warnings and unverified conditions. Identify parts, parameters and failing poses. Offer a direct edit or jump to the pose. Block invalid solid exports and stale builds. Preserve the editable project on failure.
- Use bounding volumes to shortlist pairs, then mesh or solid checks for interference and minimum gaps. Allow intended contact only at specified interfaces. Show sampled ranges and resolution. Test collisions between endpoints and between independently driven parts. State which combinations were checked.
- Test geometry with small known solids, degenerate cuts, narrow roots, tolerance boundaries and unit conversion. Test transforms, solver results, undo, migrations, worker cancellation and export round trips. Run type checks, lint, unit tests, production build and browser smoke tests including offline reload. Track large-file benchmarks separately.
- Record print profile, material, orientation and measured fit for physical tests. Never infer print success, strength or safe operating loads from animation alone.
