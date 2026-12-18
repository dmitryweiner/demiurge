# Multiple joints and saved projects

## Try the six-leg scarab

1. Open the original scarab2.stl. Choose **Enlarge · 2×** for a 120 × 211.6 × 63.4 mm assembly, or keep the original 60 × 105.8 × 31.7 mm model. The joint diameter and running clearance stay fixed.
2. Choose **Build all six legs**. This applies a preset for the supplied mesh. The model has several connections between the shell and the roots, so the preset cuts farther along the middle and rear legs where each separates with one bounded cut. The two scales have different middle-leg placements.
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
- **Mirror across X** reflects the cut and placement across the STL plane X = 0. Both joints are independently editable. Symmetry about a different origin requires manual placement.
- **Add joint** starts a new cut on the remaining fixed body. The starting plane is the reflected previous cut. Adjust it and use **Test cut**, **Swap parts** if needed and **Preview joint**. Chains with one moving part attached to another are outside the current model.
- **Swing relief** on a recessed socket trims the outside of the moving root when the selected travel would bring that edge toward the fixed face. The tool reports additional volume removed. Inspect the preview for thin walls. A successful test does not guarantee printability.
- Select a joint to change its type, placement, clearance or travel and preview again. **Discard edits** returns to the last accepted design. **Remove joint** rebuilds from the original without that step. Replace a committed cut by removing the joint and creating a new one.
- **Undo** and **Redo** navigate accepted assembly edits, including reset. Camera and pose changes are temporary. Opening a new model, loading a project or resizing starts a new history.

## Collision checks

The worker checks rest gaps and half and full travel in both directions for hinges and eight directions for balls. It skips part pairs with disjoint conservative motion bounds. For other pairs it checks combinations of the sampled poses, including rest. When adding a new part it checks previous attachments against the remaining fixed body. These are discrete tests. Contacts between sampled angles, arbitrary twist and print tolerances can still affect movement.

## Project files

**Save project** stores an editable .demiurge file. It includes the source STL once, the scale and the ordered list of cuts and joint parameters. The built-in link uses its generator instead of an embedded file. **Open project** rebuilds the assembly locally and starts at rest. Undo history, unsaved edits, preview poses and camera position are session-only. Save before reloading the page. A downloaded STL has no editable joint definitions.

The file layout is a 32-bit little-endian header length, a UTF-8 maker-kit project header and the original STL bytes. The loader checks the version, settings and payload length before rebuilding. No network service is involved.
