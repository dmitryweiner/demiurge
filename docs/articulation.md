# Cut a moving part

This guide covers the first cut. See [multiple joints and saved projects](assembly.md) to continue. Use **Save project** before opening another file, loading **Example**, resizing or reloading. Saving becomes available after a successful joint preview. The source file on disk stays unchanged.

## Select the cut

1. Choose **Example** to use the link or **Open STL** to choose a local binary or ASCII file. The input must form one connected, closed, outward-facing solid. Check the displayed dimensions. Coordinates are treated as millimetres. For an imported STL, choose **Original · 1×** or **Enlarge · 2×** before cutting. **Resizing reloads the source and clears all joints, poses and undo history.** Joint dimensions and gaps stay in millimetres.
2. Drag to orbit, scroll to zoom or use the camera buttons. Click the surface to set the centre of the orange cutting box. On a large mesh this picks the simplified view. Move the centre inside the attachment using X, Y and Z. The coordinates refer to the STL origin. Clicking places the box. It does not select the moving side.
3. With zero rotation the cut faces along X. Width spans Y, height spans Z. Tilt rotates around Y and Turn around Z. **Cut gap** sets the thickness of material removed (0.05–5 mm). **Clearance** separately sets the joint gap. Keep the box clear of neighbouring parts.
4. Choose **Test cut**. The worker subtracts the box from the original mesh and counts connected solids. An incomplete cut leaves a bridge. Increase the area or adjust the angle. Reduce the area if the cut creates extra pieces.
5. Inspect the two colours. Blue initially identifies the smaller body by volume. **Swap parts** changes which body moves. Before changing joint settings, **Download test cut · STL** exports the first split as two loose parts. Choose **Preview joint** to create a captive connection.

## Scarab example

Open the original `scarab2.stl`, choose **Enlarge · 2×**, then **Use scarab leg example** under **Cut plane**. Choose **Test cut** to reveal the joint controls. The preset aligns the socket with the root. The table below gives the original 1× values. At 2× the coordinates and box dimensions double. Angles and cut gap stay fixed. This is a stored example for the supplied file. It does not detect legs in other models.

| Centre (mm)         | Turn | Tilt | Width × height | Cut gap |
| ------------------- | ---- | ---- | -------------- | ------- |
| (15.2, −20.8, −2.9) | −52° | −20° | 10 × 9 mm      | 0.30 mm |

Choose **Ball** with **Recess socket** enabled, 0.30 mm clearance and ±8° travel. Choose **Preview joint**. Use **Focus joint** and **Isolate moving part** to see the ball and neck. Change **Angle** and **Direction** to inspect swing in different planes. **Rest pose** returns the part to its print position. To try one-axis motion, switch to **Hinge** and preview again. The cut stays in place. If the hinge does not fit, adjust **Axis roll** or select **Discard edits** to recover the accepted joint.

## Placement and checks

The mount starts at the cut centre. **Placement** adjusts the mount without moving the cut. For a recessed ball the pivot lies 1.85 mm plus half the cut gap behind the mount, toward the fixed part. The preview and collision checks rotate around this same pivot. Axis roll rotates the hinge pin about the cut normal. Before the first joint preview, reopen **Cut plane** to adjust the cut. The next successful **Test cut** resets the mount coordinates and clears **Swap parts**. Once accepted, a cut can only be replaced by removing its joint and creating another. **Reset cut** restores the default plane. **Reset assembly** removes all joints in one undoable step.

The builder trims the root and adds the mating geometry described in the [printing guide](print-in-place.md). The removed volume after Test cut covers the cutting box only. Joint relief removes additional material. If a connection breaks into loose pieces, move the centre deeper into the root or turn the plane to follow the limb. A clearance failure can also indicate that the surrounding surfaces are too close.

The worker checks separation at rest and samples half and full travel in eight swing directions for a ball or both directions for a hinge. A distance below 0.01 mm at a sampled pose rejects the proposed joint. Reduce travel or adjust placement. Angle and Direction move the display between samples without a new collision calculation. Unchecked positions can still collide. **Travel ±** sets a symmetric preview range from ±1° to ±45°. No physical end stops are generated.

**Download assembly · STL** generates all parts together at rest from full-resolution geometry. It checks the output mesh before download. Use **Save project** for further editing. **Open STL** accepts only a single solid, so it rejects the exported assembly. Use a slicer to inspect the exported assembly.

## Print just the moving part and socket

With a recessed ball selected, **Download moving part + socket · STL** preserves the moving part and crops the fixed part around the cavity. The crop is a 6.5 × 7.4 × 7.4 mm box in the joint frame. Only the shell at the back of the socket is kept. The crop creates new flat faces. Avoid using it to judge how the joint will look on the complete model. Keep both parts together in your slicer and check the layer preview for support trapped in the socket. The file already has the chosen scale.
