# Cut a moving part

This guide covers the first cut. See [multiple joints and saved projects](assembly.md) to continue. Use **Save project** before opening another file, loading **Example**, resizing or reloading. Saving becomes available after a successful joint preview. The source file on disk stays unchanged.

## Select the cut

1. Choose **Example** to use the link or **Open STL** to choose a local binary or ASCII file. The input must form one connected, closed, outward-facing solid. Check the displayed dimensions. Coordinates are treated as millimetres. For an imported STL, choose **Original · 1×** or **Enlarge · 2×** before cutting. **Resizing reloads the source and clears all joints, poses and undo history.** Joint dimensions and gaps stay in millimetres.
2. Drag outside the frame and handles to orbit, scroll to zoom or use the camera buttons. For a suggested placement, try [Smart select](#smart-select). To place the cut manually, click the surface to set the centre of the orange cutting box. Move the centre inside the attachment using X, Y and Z. The coordinates refer to the STL origin.
3. With zero rotation the cut faces along X. Width spans Y, height spans Z. Use the [frame, rotation rings and gold arrows](#position-the-cut-in-3d) to align the frame. **Cut gap** sets the thickness of material removed (0.05–5 mm). The [project clearance](assembly.md#project-clearance) sets the joint gap. Enable **Custom clearance** after **Test cut** to change it for one joint. Keep the box clear of neighbouring parts.
4. Optionally choose **Mark moving part** and click once on the surface that should move. The cyan square marks the point without moving the box. The next ordinary click places the box again. **Move mark** replaces the point. **Clear mark** restores selection by volume.
5. Choose **Test cut**. The worker subtracts the box from the full-resolution body and counts connected solids. An incomplete cut leaves a bridge. Increase the area or adjust the angle. Reduce the area if the cut creates extra pieces.
6. Inspect the colours. Blue identifies the marked part. Without a mark, blue initially identifies the smaller body by volume and **Swap parts** reverses that choice. Before changing joint settings, **Download test cut · STL** exports the first split as two loose parts. Choose **Preview joint** to create a captive connection.

## Smart select

1. Choose **Example**, then **Top**. Choose **Smart select** and click the solid rim at the far right of the smaller ring. With an existing moving point, **Smart select** searches from that point immediately. Use **Move mark** to pick a different surface.
2. Inspect the suggested orange frame and cyan point. The link should have a 98 mm² section across the bridge. Check that the frame clears nearby features. Use **Focus cut** and [Cut plane](#position-the-cut-in-3d) to adjust the suggestion. Try moving X to −2 mm while leaving the cut gap at 0.30 mm.
3. Choose **Test cut**. Check that only the right end is blue. [Brush](#refine-the-boundary-with-brush) can now change the boundary. Try a small dab at the edge, away from the mount. Set travel to ±2° and choose **Preview joint** to check and accept the design.
4. **Undo suggestion** restores the draft immediately before the search, including its mark, strokes and mount. This also drops later adjustments to that draft. After accepting the joint use assembly **Undo** instead.

For a limb, click a broad surface on the moving side of the desired narrowing. The search starts with 13 orientations on the current fixed body. It favours a nearby narrow bridge or a straight stem meeting a wider body. If it finds no usable cut and has checks left, it tries 12 more angles close to the mark. This second pass looks on both sides of the mark so it can recognise a short neck even when you click close to it. The worker checks the proposed frame on the full-resolution solid before showing it. It keeps the cut gap and resets frame spin to zero. Existing strokes stay at their original coordinates until **Test cut** replays them. An independently positioned mount and its axes keep their settings.

**Several narrowings match** means two distinct cuts passed the checks with similar scores. This can happen even on one limb when it widens between two nearby narrowings. The draft stays unchanged. If the cyan mark is visible, choose **Move mark** and click closer to the intended attachment, then choose **Smart select**. Without a mark, choose **Smart select** and click again. You can also place the frame manually.

A search can miss a curved or very short neck, find a different narrowing along the limb or reject a cut that would move more than 80% of the remaining volume. A uniform bar may have no usable narrowing. When no clear candidate is found, the draft stays unchanged. **Cancel** stops a running search. A proposed split does not establish room for a joint or predict how it will print.

## Position the cut in 3D

The mint fill with a white outline shows the solid inside the orange frame at the centre of the cut gap. Holes stay open. The area in mm² is an estimate from the display mesh, which can be simplified on large models. Cyan and pink show opposite sides of the plane and fade away from the frame. The colours indicate position only. A bridge can still connect the two sides outside the frame. **Test cut** checks the split on the full-resolution solid and replays any saved brush strokes.

- **No section** means the centre plane found no area inside the frame on the display mesh. Move the frame or increase its width or height.
- **Section unavailable** means the preview calculation failed. Adjust the plane to retry. You can still run **Test cut**.

### Rotate and move the plane

- With **Handles** on, move the mouse over the orange outline or inside the frame, clear of the rings and arrows. When the hand cursor appears, drag with the left button. The frame moves parallel to the screen at the depth of the point you grabbed. Its angles, size and moving point stay fixed. The three numbers show the centre X, Y and Z in millimetres. A single click still places the centre on the model surface.
- Drag a ring or its letter to rotate about the corresponding model axis through the frame centre. Red controls X, green Y and blue Z. **Spin X**, **Tilt Y** and **Turn Z** give the equivalent angles in degrees, applied in that order. After a compound rotation, dragging one ring can change several fields. Changing **Spin X** alone rotates the rectangle about its normal and leaves the hinge roll unchanged.
- Drag either gold arrow to move the cut along its current normal. **−1 mm** and **+1 mm** step along the same line. When looking straight down the normal, drag vertically or use the buttons.
- Hold **Shift** while dragging the frame, a ring or an arrow for one-fifth of the usual movement. Press **Escape** before releasing the mouse to restore the starting position and angles.
- **Focus cut** frames the cut for closer inspection. **Full view** returns to the whole model. Drag outside the frame and handles to orbit. Turn **Handles** off to orbit anywhere or reach a surface under a ring. Touch gestures on the model still orbit and zoom. Marking a point temporarily hides the handles.

Try **Example** with width 8 mm and height 15 mm. At the default position, the section covers 56 mm² and leaves a bridge. Set **Spin X** to 90° to cover the full 14 × 7 mm cross-section. The area changes to 98 mm². Choose **Test cut** to verify the separation.

### Try moving the larger end

Choose **Example**, switch to **Top** and set cut X to 3 mm. Keep Y and Z at 0 mm. Choose **Mark moving part** and click the flat bridge just left of the orange box, near the centre of the view. **Test cut** should colour the larger left ring and its side of the bridge blue. For a recessed ball, try ±4° travel. To try the smaller end, use **Clear mark** and test again.

Large meshes use a simplified view. The worker looks for a single surviving surface within approximately 0.10 mm of the picked point. A point inside the cutting box is removed. A point within 0.10 mm of the box or close to both parts is ambiguous. If the worker cannot match the point, choose **Move mark** and pick a broad surface farther from the cut and nearby parts. A failed mark never falls back to volume. A mark selects a whole connected part and cannot remove a bridge.

## Refine the boundary with Brush

1. Choose **Example**, **Top**, then **Test cut**. Zoom into the bridge. The orange lines follow both rims of the cut. Brush becomes available when a bounded cut has separated exactly two solids.
2. Choose **Add** and set **Radius** to 1.5 mm. On the upper half of the bridge drag a short stroke from blue across the orange edge onto grey. Release to rebuild. The blue part now extends into the grey side. A click near the edge makes one round dab.
3. Choose **Remove** and click just inside the blue part near the lower half of the edge. Grey now extends into blue. Use **Orbit** to inspect the underside and both rims. **Undo stroke**, **Redo** and **Clear all** edit the brush history independently of assembly history. Clearing the strokes is reversible.
4. Try **Ball**, **Recess socket**, 0.30 mm clearance and ±2° travel. **Preview joint** checks and accepts the whole edit. **Edit cut** brings back the strokes for further corrections. A new cut from **Add joint** starts without strokes.

The translucent cursor shows a spherical brush with a radius of 0.5–10 mm. A stroke can contain up to 48 sampled points. Use several short strokes for a long edge, up to 64 strokes per cut. Each stroke must reach both parts. The worker transfers original material inside the brush and clears the opposite part by approximately **Cut gap**. It redraws the full-resolution boundary after each successful stroke. Large models can take several seconds because the worker replays the strokes in order.

The brush can reach through thin walls. Use a small radius near other features and inspect the result from both sides. The worker rejects strokes that touch disconnected regions of the original body, leave extra fragments or invalidate a moving point. A rejected stroke leaves the last successful split available. Zoom in, move more slowly or try a smaller radius. If a stroke misses the other part, move closer to the rim or increase the radius.

Strokes stay at their model coordinates when you adjust the plane. **Test cut** replays them against the new split. If a stroke no longer fits, undo it or clear the strokes and paint again. Use a moving point to keep the same body selected across volume changes. For an unmarked cut, **Swap parts** exchanges the roles of the two finished shapes.

## Scarab example

To try **Smart select** at **Original · 1×**, choose **Top**. On the right front leg, click near the bend around (18, −30, 0) mm. A pick near (17.9, −29.5, −0.1) mm suggested a frame around (16.7, −24, −1.4) mm in the [browser test](performance.md#smart-select-on-the-scarab). Try **Undo suggestion**, then **Smart select** again a little closer to the body. A pick near (17.3, −25, 0.4) mm found the same narrowing with the frame near (16.6, −24.7, −1) mm. These are rounded surface coordinates. Nearby clicks can still give different cuts. Use **Test cut** to inspect the blue part. The printed examples use the hand-tuned placement below.

Open the original `scarab2.stl`, choose **Enlarge · 2×**, then **Use scarab leg example** under **Cut plane**. Choose **Test cut** to reveal the joint controls. The preset aligns the socket with the root. The table below gives the original 1× values. At 2× the coordinates and box dimensions double. Angles and cut gap stay fixed. This is a stored example for the supplied file. It does not detect legs in other models.

| Centre (mm)         | Turn | Tilt | Width × height | Cut gap |
| ------------------- | ---- | ---- | -------------- | ------- |
| (15.2, −20.8, −2.9) | −52° | −20° | 10 × 9 mm      | 0.30 mm |

Choose **Ball** with **Recess socket** enabled, 0.30 mm clearance and ±8° travel. Choose **Preview joint**. Use **Focus joint** and **Isolate moving part** to see the ball and neck. Change **Angle** and **Direction** to inspect swing in different planes. **Rest pose** returns the part to its print position. To try one-axis motion, switch to **Hinge** and preview again. The cut stays in place. If the hinge does not fit, adjust **Axis roll** or select **Discard edits** to recover the accepted joint.

After a successful preview, choose [Inspect joint section](assembly.md#inspect-a-joint-section) under **Motion** to compare the nominal gap and the 3D minimum at rest. This uses the full-resolution assembled parts. The coloured section used for placing a cut still shows the approximate area on the display mesh.

## Placement and checks

The mount starts at the cut centre, with the stem normal to the cut. **Placement** adjusts the mount without moving the cut. **Stem turn** rotates around Z and **Stem tilt** around local Y, in degrees. The builder points the stem toward the moving side. **Axis roll** rotates the hinge pin about the stem. For a recessed ball the pivot lies 1.85 mm plus half the cut gap behind the mount, toward the fixed part. The preview and collision checks use this pivot.

After **Test cut**, the split replaces the frame and hides **Smart select**. To adjust a draft, expand **Cut plane** and change a numeric field. This restores the frame and the search button. To return without changing the plane, choose **Move mark** (or **Mark moving part**), then **Cancel marking**. Run **Test cut** again before brushing or previewing the joint.

The mount position and orientation follow the cut until you edit them. Changing a mount coordinate keeps the three coordinates together. Editing a stem angle or hinge roll keeps the orientation. The point or manual swap survives another **Test cut**. **Align mount with cut** centres the mount, follows **Turn Z** and **Tilt Y** and resets roll to zero. **Spin X** only changes the cut frame.

For an accepted joint choose **Edit cut**. This keeps its mount and axes even if they originally followed the plane. Run **Test cut**, then **Preview joint** to check and accept the change. If the mount no longer fits, adjust **Placement**, align it with the new cut or **Discard edits** to recover the previous assembly. **Reset cut** restores the default plane and joint settings and clears the mark, manual swap and brush strokes in the draft. **Reset assembly** removes all joints in one undoable step.

The builder trims the root and adds the mating geometry described in the [printing guide](print-in-place.md). The removed volume after **Test cut** covers the box and brush corrections. Joint relief removes additional material. On brushed cuts the builder limits the initial trim to the hardware region to preserve the painted perimeter. A protrusion can restrict travel. Keep the cut centre clear, reduce travel or undo the stroke if validation fails. **Swing relief** can trim the painted edge. Inspect the finished joint before export.

The worker checks separation at rest and samples half and full travel in eight swing directions for a ball or both directions for a hinge. A distance below 0.01 mm at a sampled pose rejects the proposed joint. Reduce travel or adjust placement. Angle and Direction move the display between samples without a new collision calculation. Unchecked positions can still collide. **Travel ±** sets a symmetric preview range from ±1° to ±45°. No physical end stops are generated.

**Download assembly · STL** generates all parts together at rest from full-resolution geometry. It checks the output mesh before download. Use **Save project** for further editing. **Open STL** accepts only a single solid, so it rejects the exported assembly. Use a slicer to inspect the exported assembly.

## Print just the moving part and socket

With a recessed ball selected, **Download moving part + socket · STL** preserves the moving part and crops the fixed part around the cavity. The crop is a 6.5 × 7.4 × 7.4 mm box in the joint frame. Only the shell at the back of the socket is kept. The crop creates new flat faces. Avoid using it to judge how the joint will look on the complete model. Keep both parts together in your slicer and check the layer preview for support trapped in the socket. The file already has the chosen scale.
