# Print-in-place fit

The starting target is an FDM printer with a 0.4 mm nozzle. The initial 0.30 mm clearance is a trial value. The original synthetic ball sample moved with the desired resistance at 0.30 mm. The first scarab limb failed almost immediately at the stem. The revised front-leg sample at 1× stayed attached and moved with an acceptable local bulge. At 2× the tester reported excellent articulation. This feedback covers the isolated front-leg prints. There is no physical result yet for the hinge, middle or rear attachments or complete six-leg assemblies. Material, layer height, line width, print orientation and measured travel were not recorded for the successful front-leg tests.

## Recessed ball revision

The original straight stem ran into a bend in the leg. About 56% of its intended insertion volume intersected the mesh. This is a possible contributor to the fracture. The print alone does not establish its precise cause.

**Recess socket** moves the pivot toward the fixed side of the cut. A 4 mm ball sits inside the root with a nominal radial wall of 0.9 mm around the cavity before trimming the opening. The neck grows from 2.24 mm to a 3.92 mm diameter shoulder and continues 1.8 mm into the moving part. The new profile preserves the calibrated ball diameter and gap.

The overlap check measures the fraction of a 3.4 mm diameter, 1.8 mm deep central cylinder inside the trimmed moving part. Below 85% the builder asks for a new placement or larger model. This is a geometric heuristic. A passing result does not establish strength. The socket warning measures the volume added to the fixed part by the housing before hollowing. It can reveal a visible bulge.

The following measurements describe the front-leg preset only. A [Smart select](articulation.md#smart-select) proposal can place the cut and socket elsewhere. Recheck the attachment and print a fit sample for a changed design. For the other legs see the [six-leg table](assembly.md#try-the-six-leg-scarab).

| Model scale | Socket outside the original contour | Central anchor overlap | Gap at rest |
| ----------- | ----------------------------------: | ---------------------: | ----------: |
| 1×          |                           31.36 mm³ |                   100% |    0.298 mm |
| 2×          |                               0 mm³ |                   100% |    0.298 mm |

For the six-leg project, try the **2×** middle and rear samples first. The larger leg also puts more leverage on the joint. Test movement and inspect the root before committing to the whole model. Increasing scale in the slicer would also change the designed clearance.

## Try a small sample

1. Test the cut on the example link or your model. Choose Ball or Hinge.
2. Use the project value or enable **Custom clearance** to try a different **Clearance** between 0.15 and 0.50 mm. The slider moves in 0.05 mm steps. Open **Calibrate clearance** and choose **Download fit sample**. The filename records the type and gap. Each sample uses a fixed 0.30 mm cut gap and an 8° test range. It follows the selected joint type, socket style and clearance. It does not copy the current placement, swing relief or print orientation. Each STL contains one gap. Repeat at nearby settings to compare.
3. Each sample measures 22 × 10 × 8 mm with both halves on the bed. The ball sample has a horizontal stem. The hinge sample has a vertical pin. Use the intended filament, layer height, line width and slicer profile. Keep both shells in their relative positions.
4. Check the layer preview for fused gaps, enclosed supports, unsupported islands, first-layer expansion and bridging. The software does not plan supports or verify these conditions. A different joint orientation can change the result.
5. Print the sample and record the smallest gap that moves freely and stays captive. Project files save the chosen clearance. Record the material, layer height, line width, orientation, measured travel and retention separately. Set this value in **Clearance**. With an existing assembly, preview the joint to accept its custom value. Check the complete model in the slicer.
6. To use this value on other joints, open **Calibrate clearance** and choose **Copy clearance to project…**. Review the number of linked joints and choose **Apply clearance**. The button is disabled if the values already match or the assembly has pending edits. The custom joint stays independent. To link it too, clear **Custom clearance** and preview again. See [project clearance and recovery](assembly.md#project-clearance).

## Geometry

Clearance is the gap on one side. A 0.30 mm gap adds 0.60 mm to the mating diameter. The cut gap is a separate parameter used to split the source.

- With **Recess socket** off, the original ball has a 2 mm radius and a 0.92 mm neck radius. The socket cavity radius equals the ball radius plus clearance. The nominal shell is 1.1 mm thick before the conical opening.
- The hinge has a 1.2 mm pin radius, a 2.9 mm outer eye radius and a 3.2 mm eye height. The pin is integral to the fork. The same clearance applies at the bore and each end of the eye.

Use [Inspect joint section](assembly.md#inspect-a-joint-section) after **Preview joint** to see the opening, pin or socket and the gap on the full-resolution model at rest. Its minimum is measured over both complete parts. Inspect the sliced toolpaths separately before printing.

These dimensions are fixed in this prototype. The prescribed gap is checked on faceted geometry with a 0.02 mm numerical allowance. Preview meshes can be simplified. Use the exported STL for dimensions. The checks cover geometry and sampled motion only. They cannot establish retention after printing, strength or load capacity.

## Local samples and regeneration

The following files are in the original workspace under `exports/`. They are excluded from Git and Pages. Replace `<scale>` with `1x` or `2x`. Use 100% in the slicer and keep the shells together.

| File                                                                | Purpose                                                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `scarab2-<scale>-leg-recessed-0.30mm.stl`                           | Revised front-leg print trial                                                           |
| `scarab2-<scale>-middle-leg.stl` and `scarab2-<scale>-rear-leg.stl` | Next print trials. Each reimported as two solids with approximately 0.298 mm rest gap   |
| `scarab2-<scale>-six-legs.demiurge`                                 | Editable assembly with embedded source                                                  |
| `scarab2-<scale>-six-legs.stl`                                      | Full assembly for slicing. Check the build volume, especially the 211.6 mm length at 2× |

To regenerate samples, open the project or [build all six legs](assembly.md#try-the-six-leg-scarab). Select joint 1, 3 or 5 for the front, middle or rear leg respectively. Choose **Download moving part + socket · STL**. Browser filenames differ from the local archive names above. The older `scarab2-ball-0.30mm.stl` uses the failed straight stem.

To recreate both full-size files for one scale from the original STL, create the `exports/` directory if needed and run `SIX=2 WRITE_SIX=1 npx vitest run src/geo/six.test.ts` for 2× or substitute `SIX=1` for 1×. The test refuses to overwrite existing files. Omit `WRITE_SIX` for verification only.
