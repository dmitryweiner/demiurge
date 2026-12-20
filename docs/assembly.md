# Multiple joints and saved projects

## Try the six-leg scarab

1. Choose **Open STL** and select the original `scarab2.stl`. The preset buttons appear for this filename and 2,180,630 triangles. Renaming or remeshing the file can hide them. Choose **Enlarge · 2×** for a 120 × 211.6 × 63.4 mm assembly, or keep the original 60 × 105.8 × 31.7 mm model. The joint diameter and running clearance stay fixed.
2. Choose **Build all six legs** before adding any joints. To start over, save the project and choose **Reset assembly**. This applies a preset for the supplied mesh. The model has several connections between the shell and the roots, so the preset cuts farther along the middle and rear legs where each separates with one bounded cut. The two scales have different middle-leg placements. All six joints use a 4 mm ball, 0.30 mm clearance and a 0.30 mm cut gap. The middle and rear pairs use **Swing relief**.
3. Watch the progress indicator as the worker builds and checks each attachment. Use **Bottom** for an unobstructed view of the legs. **Play motion** sweeps all joints through their selected ranges in alternating directions. This is a kinematic inspection, with no walking or ground-contact model.
4. Select a moving part in the view or use the joint list. Blue marks the active part. The remaining moving parts are amber. Set an angle and direction, switch legs and move another one. The first leg keeps its pose. Stop playback to restore the inspection poses. **Rest all** resets them.
5. **Download assembly · STL** exports the complete geometry at rest. Keep the seven shells in one object at 100% in the slicer. For a smaller trial, select the middle or rear joint and choose **Download moving part + socket · STL**.

| Pair   | Joint numbers | Swing | 1× core overlap | 2× core overlap |
| ------ | ------------- | ----- | --------------- | --------------- |
| Front  | 1 and 2       | ±8°   | 100%            | 100%            |
| Middle | 3 and 4       | ±8°   | 95.8–96.0%      | 100%            |
| Rear   | 5 and 6       | ±5°   | 97.6%           | 100%            |

At 2× all six sockets fit inside the original profile. At 1× each socket adds about 30–45 mm³ of material outside the original shape. The rear tips interfered at ±8° when both swung inward. The preset uses ±5° for that pair. Printed ball joints can rotate past these preview limits. No travel stops are included.

## Build a custom assembly

- Start with [one joint](articulation.md). Each successful preview commits a design change.
- **Mirror across X** reflects the cut, moving point, brush strokes, mount and axes across the STL plane X = 0. Both joints are independently editable. If the reflected selection misses an asymmetric surface, use **Add joint** and select it manually.
- **Add joint** starts a new cut on the remaining fixed body. The starting plane reflects the selected cut and has no moving point. Adjust it and optionally **Mark moving part** on the fixed body. Use **Test cut**, inspect the blue part and choose **Preview joint**. Chains with one moving part attached to another are outside the current model.
- **Swing relief** on a recessed socket trims the outside of the moving root when the selected travel would bring that edge toward the fixed face. The tool reports additional volume removed. Inspect the preview for thin walls. A successful test does not guarantee printability.
- Select a joint to change its type, placement, clearance or travel and preview again. **Remove joint** rebuilds from the original without that step.
- **Edit cut** restores the body as it was immediately before the selected joint. Only earlier joints remain visible while cutting. **Test cut** checks the new separation. **Preview joint** replaces that step and checks the remaining assembly in order. A later joint can fail if its mark or attachment no longer fits. Correct the draft or use **Discard edits** to return to the last accepted design. Saving and assembly export are unavailable until you accept or discard the draft.
- **Undo** and **Redo** navigate accepted assembly edits, including reset. Camera and pose changes are temporary. Opening a new model, loading a project or resizing starts a new history.
- [Brush](articulation.md#refine-the-boundary-with-brush) has separate stroke controls inside the cut editor. After **Preview joint**, assembly undo restores the previous joint and its entire selection. **Edit cut** lets you undo individual saved strokes.

## Collision checks

The worker checks rest gaps and half and full travel in both directions for hinges and eight directions for balls. It skips part pairs with disjoint conservative motion bounds. For other pairs it checks combinations of the sampled poses, including rest. When adding a new part it checks previous attachments against the remaining fixed body. These are discrete tests. Contacts between sampled angles, arbitrary twist and print tolerances can still affect movement.

## Project files

**Save project** becomes available after accepting at least one joint. Preview or discard pending edits first. The editable `.demiurge` file can be nearly as large as the original STL. It includes the source STL once, the scale and the ordered list of cuts and joint parameters. The built-in link uses its generator instead of an embedded file. **Open project** rebuilds the assembly locally and starts at rest. Undo history, unsaved edits, preview poses and camera position are session-only. There is no autosave. Save before resizing, switching files or reloading. The offline cache holds application assets only. A new release can automatically reload an open tab when it regains focus. A downloaded STL has no editable joint definitions.

Version 2 keeps the 32-bit little-endian header length, UTF-8 maker-kit project header (up to 4 MiB) and original STL bytes. The header records the source name, byte count, scale (1 or 2) and ordered mounts. Each mount combines a cut plane and a joint. The optional plane mark stores XYZ in scaled model millimetres. Optional joint axes store stem turn and tilt in degrees. Version 1 projects still open with volume selection, the stored swap and the original cut angles. Older app versions cannot open version 2 files. The loader checks the version, settings and payload length before rebuilding. No network service is involved.

Version 3 adds the ordered brush points and radii in scaled model millimetres and the part each stroke extends before a manual swap. The worker rebuilds the boundary from the original model.

Version 4 adds **Spin X** in degrees to the cut plane. Earlier projects use zero spin. Mirroring reverses the spin and reflects the frame centre. Saving uses version 4 for nonzero spin, version 3 for brushed cuts without spin and version 2 otherwise. The live section, camera focus and handle visibility are temporary.
