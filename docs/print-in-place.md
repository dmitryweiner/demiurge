# Print-in-place fit

The starting target is an FDM printer with a 0.4 mm nozzle. The initial 0.30 mm clearance is a trial value. The original synthetic ball sample moved with the desired resistance at 0.30 mm. The first scarab limb failed almost immediately at the stem. The revised front-leg sample at 1× stayed attached and moved with an acceptable local bulge. At 2× the tester reported excellent articulation. This feedback covers the isolated front-leg prints. The middle and rear attachments and complete six-leg prints still need physical tests.

## Recessed ball revision

The original straight stem ran into a bend in the leg. About 56% of its intended insertion volume intersected the mesh. This is a possible contributor to the fracture. The print alone does not establish its precise cause.

**Recess socket** moves the pivot toward the fixed side of the cut. A 4 mm ball sits inside the root with a nominal radial wall of 0.9 mm around the cavity before trimming the opening. The neck grows from 2.24 mm to a 3.92 mm diameter shoulder and continues 1.8 mm into the moving part. The new profile preserves the calibrated ball diameter and gap.

The overlap check measures the fraction of a 3.4 mm diameter, 1.8 mm deep central cylinder inside the trimmed moving part. Below 85% the builder asks for a new placement or larger model. This is a geometric heuristic. A passing result does not establish strength. The socket warning measures the volume added to the fixed part by the housing before hollowing. It can reveal a visible bulge.

| Model scale | Socket outside the original contour | Central anchor overlap | Gap at rest |
| ----------- | ----------------------------------: | ---------------------: | ----------: |
| 1×          |                           31.36 mm³ |                   100% |    0.298 mm |
| 2×          |                               0 mm³ |                   100% |    0.298 mm |

For the six-leg project, try the **2×** middle and rear samples first. The larger leg also puts more leverage on the joint. Test movement and inspect the root before committing to the whole model. Increasing scale in the slicer would also change the designed clearance.

## Try a small sample

1. Test the cut on the example link or your model. Choose Ball or Hinge.
2. Set **Clearance** between 0.15 and 0.50 mm in 0.05 mm steps. Open **Calibrate clearance** and choose **Download fit sample**. The filename records the type and gap. Repeat at nearby settings to compare.
3. Each sample measures 22 × 10 × 8 mm with both halves on the bed. Its stem is horizontal and its hinge pin is vertical. Use the intended filament, layer height, line width and slicer profile. Keep both shells in their relative positions.
4. Check the layer preview for fused gaps, enclosed supports, unsupported islands, first-layer expansion and bridging. The software does not plan supports or verify these conditions. A different joint orientation can change the result.
5. Print the sample and record the smallest gap that moves freely and stays captive. Set this value in **Clearance**, preview the actual joint again and check the complete model in the slicer.

## Geometry

Clearance is the gap on one side. A 0.30 mm gap adds 0.60 mm to the mating diameter. The cut gap is a separate parameter used to split the source.

- With **Recess socket** off, the original ball has a 2 mm radius and a 0.92 mm neck radius. The socket cavity radius equals the ball radius plus clearance. The nominal shell is 1.1 mm thick before the conical opening.
- The hinge has a 1.2 mm pin radius, a 2.9 mm outer eye radius and a 3.2 mm eye height. The pin is integral to the fork. The same clearance applies at the bore and each end of the eye.

These dimensions are fixed in this prototype. The prescribed gap is checked on faceted geometry with a 0.02 mm numerical allowance. Preview meshes can be simplified. Use the exported STL for dimensions. The checks cover geometry and sampled motion only. They cannot establish retention after printing, strength or load capacity.
