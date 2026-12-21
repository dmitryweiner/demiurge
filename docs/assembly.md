# Multiple joints and saved projects

## Try the six-leg scarab

To resume the archived 2× design in the original workspace, choose **Open project** and select `exports/scarab2-2x-six-legs.demiurge`. It includes the original STL and opens at rest with all six joints linked to the 0.30 mm project clearance. Use the matching assembly STL in a slicer. **Open STL** accepts a single solid only. To rebuild from the source, follow the steps below.

1. Choose **Open STL** and select the original `scarab2.stl`. The preset buttons appear for this filename and 2,180,630 triangles. Renaming or remeshing the file can hide them. Choose **Enlarge · 2×** for a 120 × 211.6 × 63.4 mm assembly, or keep the original 60 × 105.8 × 31.7 mm model. The joint diameter and running clearance stay fixed.
2. If you already have joints, save the project and choose **Reset assembly** to clear them. Choose **Build all six legs** to apply the preset for the supplied mesh. The model has several connections between the shell and the roots, so the preset cuts farther along the middle and rear legs where each separates with one bounded cut. The two scales have different middle-leg placements. All six joints use a 4 mm ball, the [project clearance](#project-clearance) and a 0.30 mm cut gap. The results below use the initial 0.30 mm clearance. The middle and rear pairs use **Swing relief**.
3. Watch the progress indicator as the worker builds and checks each attachment. Use **Bottom** for an unobstructed view of the legs. **Play motion** sweeps all joints through their selected ranges in alternating directions. This is a kinematic inspection, with no walking or ground-contact model.
4. Select a moving part in the view or use the joint list. Blue marks the active part. The remaining moving parts are amber. Set **Angle** to tilt a leg and **Direction** to choose the plane of the swing. Direction has no visible effect at zero angle. The leg cannot yet twist about its own stem. Switch legs and move another one. The first leg keeps its pose. Stop playback to restore the inspection poses. **Rest all** resets them.
5. **Download assembly · STL** exports the complete geometry at rest. Keep the seven shells in one object at 100% in the slicer. For a smaller trial, select the middle or rear joint and choose **Download moving part + socket · STL**.

| Pair   | Joint numbers | Swing | 1× core overlap | 2× core overlap |
| ------ | ------------- | ----- | --------------- | --------------- |
| Front  | 1 and 2       | ±8°   | 100%            | 100%            |
| Middle | 3 and 4       | ±8°   | 95.8–96.0%      | 100%            |
| Rear   | 5 and 6       | ±5°   | 97.6%           | 100%            |

At 2× all six sockets fit inside the original profile. At 1× each socket adds about 30–45 mm³ of material outside the original shape. The rear tips interfered at ±8° when both swung inward. The preset uses ±5° for that pair. Printed ball joints can rotate past these preview limits. No travel stops are included.

## Build a custom assembly

- Start with [one joint](articulation.md). **Smart select**, **Test cut** and brush strokes edit a draft. **Undo suggestion** restores the draft from before the search. A successful **Preview joint** adds the change to the assembly history.
- **Mirror across X** reflects the cut, moving point, brush strokes, mount and axes across the STL plane X = 0. The copy starts with the same clearance setting, including any custom value. Both joints are independently editable. If the reflected selection misses an asymmetric surface, use **Add joint** and select it manually.
- **Add joint** starts a new cut on the remaining fixed body. The new joint follows the project clearance. The starting plane reflects the selected cut and has no moving point or brush strokes. Adjust it manually or use [Smart select](articulation.md#smart-select) on the fixed body. Use **Test cut**, inspect the blue part and choose **Preview joint**. Chains with one moving part attached to another are outside the current model.
- **Swing relief** on a recessed socket trims the outside of the moving root when the selected travel would bring that edge toward the fixed face. The tool reports additional volume removed. Inspect the preview for thin walls. A successful test does not guarantee printability.
- Select a joint to change its type, placement, clearance or travel and preview again. **Remove joint** rebuilds from the original without that step.
- **Edit cut** restores the body as it was immediately before the selected joint. Only earlier joints remain visible while cutting. **Smart select** searches that same body and keeps the accepted mount and axes. **Test cut** checks the new separation. **Preview joint** replaces that step and checks the remaining assembly in order. A later joint can fail if its mark or attachment no longer fits. Correct the draft or use **Discard edits** to return to the last accepted design. Saving and assembly export are unavailable until you accept or discard the draft.
- **Undo** and **Redo** navigate accepted assembly edits, including reset. Camera and pose changes are temporary. Opening a new model, loading a project or resizing starts a new history.
- [Brush](articulation.md#refine-the-boundary-with-brush) has separate stroke controls inside the cut editor. After **Preview joint**, assembly undo restores the previous joint and its entire selection. **Edit cut** lets you undo individual saved strokes.

## Project clearance

Choose **Project clearance** under the model name. The button shows the current one-sided gap in millimetres. The dialog shows how many accepted joints use that value. Set **Default** between 0.15 and 0.50 mm and choose **Apply clearance**. **Cancel** or **Escape** closes the dialog without applying. The default covers ball joints and both the bore and ends of a hinge. **Cut gap** controls the cutting slab separately.

- To give one joint its own value, enable **Custom clearance**, set **Clearance** and choose **Preview joint**. This value stays independent even when it matches the default. Clear the checkbox and preview again to follow the project.
- With an existing assembly, preview or discard pending joint edits before changing the default. The worker checks the proposed assembly, including interactions with custom joints. A successful change is one **Undo** step. If a joint fails or you cancel the build, the previous default, assembly and exports remain available. Inspect the reported joint and try a different value or placement.
- Before the first joint, changing the default preserves the cut draft. A new STL or **Example** starts at 0.30 mm. Resizing and **Reset assembly** keep the current default but remove the joints. The one-leg and six-leg presets use the current default.
- Use a [fit sample](print-in-place.md#try-a-small-sample) to test a value before printing an assembly.

### Try two different clearances

On a 25 × 10 × 10 mm solid bar centred at the origin, set cut X to 4.8 mm, choose **Test cut**, enable **Custom clearance** at 0.30 mm and preview the recessed ball at ±8°. Choose **Mirror across X**. On the new joint, clear **Custom clearance** and preview. Apply a project clearance of 0.25 mm. Joint 1 stays at 0.30 mm and joint 2 follows 0.25 mm. Save and reopen the project to inspect both settings. On this bar, applying 0.50 mm would interfere with joint 1. The change is rejected and you can still export the last accepted pair.

## Inspect a joint section

After **Preview joint**, select a joint and choose **Inspect joint section** under **Motion**. If playback is running, stop it first. The panel shows a 12 × 10 mm window centred on the pivot at rest. The 3D view keeps its current pose, isolation and camera. Grey hatching marks the fixed body, blue marks the selected moving part and the dark background shows open space. Use the 2 mm scale bar for size.

- **Ball** — **Along stem** shows the ball, the opening in the socket and the stem. **Across stem** looks through the ball centre perpendicular to the stem. A recessed ball uses its actual pivot inside the fixed body.
- **Hinge** — **Along pin** shows the pin, eye and end gaps. **Across pin** shows the annular gap between pin and bore. Both sections follow the hinge roll.

**Nominal gap** is the selected joint's one-sided clearance, including a custom override. **3D minimum** is the shortest distance at rest between the complete fixed body and that moving part on the full-resolution faceted model. It can occur outside the drawing. The other moving parts are excluded. A ≥ sign means the distance reached the search limit. The drawing and values cannot establish print fit or clearance during motion.

Try **Example** → **Test cut** → **Preview joint** at 0.30 mm. Move the angle to 7° and inspect the resting ball. The minimum is about 0.2983 mm. Switch to **Hinge**, preview again and inspect the pin. Expect about 0.2996 mm. Small differences from nominal reflect the faceted surfaces. On the [mixed pair](#try-two-different-clearances), inspect each joint separately to see its own gap.

The two views are computed together on demand. Switching planes needs no rebuild. Choose **Hide joint section** to close. Changing the selection or editing the design closes the previous section. Preview or discard pending edits to inspect again. If the calculation is cancelled, request the section again. Inspection does not edit the project or change the exported STL.

## Collision checks

The worker checks rest gaps and half and full travel in both directions for hinges and eight directions for balls. It skips part pairs with disjoint conservative motion bounds. For other pairs it checks combinations of the sampled poses, including rest. When adding a new part it checks previous attachments against the remaining fixed body. These are discrete tests. Contacts between sampled angles, arbitrary twist and print tolerances can still affect movement.

## Project files

**Save project** becomes available after accepting at least one joint. Preview or discard pending edits first. The editable `.demiurge` file can be nearly as large as the original STL. It includes the source STL once, the scale and the ordered list of cuts and joint parameters. The built-in link uses its generator instead of an embedded file. **Open project** rebuilds the assembly locally and starts at rest. Undo history, unsaved edits, preview poses and camera position are session-only. There is no autosave. Save before resizing, switching files or reloading. The offline cache holds application assets only. A new release can automatically reload an open tab when it regains focus. A downloaded STL has no editable joint definitions.

The file starts with a 32-bit little-endian header length, followed by a UTF-8 maker-kit project header (up to 4 MiB) and the original STL bytes for imported models. The header records the source name, byte count, scale (1 or 2) and ordered mounts. Each mount combines a cut plane and a joint. The loader checks the version, settings and payload length before rebuilding.

**Open project** reads versions 1–5. In versions 1–4 the default is 0.30 mm. Joints at 0.30 mm follow it, and all other saved clearances become custom values. The actual dimensions stay the same. **Save project** uses version 5 when the default differs from 0.30 mm or any joint has an explicit override. Otherwise it chooses version 2, 3 or 4 according to the cut data.

| Version | When saved                          | Selection and placement                                                                                                |
| ------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1       | Older files only                    | Volume selection, stored swap and original cut angles                                                                  |
| 2       | No strokes and zero spin throughout | Adds optional moving points in scaled model millimetres and independent stem turn and tilt in degrees                  |
| 3       | Any brush strokes, all spins zero   | Adds ordered stroke points and radii in scaled model millimetres and the side each stroke extends before a manual swap |
| 4       | Any nonzero **Spin X**              | Adds frame spin in degrees and preserves any brush strokes                                                             |
| 5       | Changed default or custom clearance | Adds project clearance and optional per-joint override flags. Retains the effective gap on each joint and all cut data |

Smart select saves the resulting plane and moving point in the same fields as a manual selection. Reopening does not rerun the search. Versions 1–3 assume zero spin. **Mirror across X** reverses spin and reflects the frame centre. The live section, camera focus and handle visibility are temporary.
