# Inspect an assembled joint at rest

## Findings

The [Phase 1 checkpoint](PLAN-MAIN.md#implementation-checkpoint) calls for inspecting assembled joint clearances separately from cut placement. The live section worker receives one display mesh. On the 1× front leg the minimum distance from the fixed body was 0.29828 mm on full-resolution solids and 0.21890 mm after reconstructing the display meshes. In Node 24, slicing both full-resolution solids in a 12 × 10 mm region took about 0.19 s per plane after building the joint. The model worker already retains both solids and can restore the accepted assembly if its cache changes.

## Decisions

1. Put the 2D inspection in the side panel on demand. Leave the camera, poses, history and export geometry alone. Clear the inspection when the selected joint or accepted assembly changes to avoid stale sections.
2. Provide two centred sections, along and across the ball stem or hinge pin. Use the motion pivot frame to include recess, roll, independent axes and reversed attachments. Calculate both in one request for instant switching.
3. Use the model worker's full-resolution fixed body and selected moving part in the rest pose. Only send the local contours and measured gap. Keep the live Cut plane preview independent.
4. Show a scale bar, the nominal one-sided clearance and the minimum distance in 3D between these two complete solids. The closest points may lie outside the plane. Omit a local dimension line. Distinguish modeled gaps from printed fit.

## Steps

1. Exercise actual ball and hinge sections, holes, tilt, selection, mixed gaps and export stability with failing tests.
2. Slice the two bodies in the worker, check the selected index and measure the current pair. Wire the result through the cancellable job path.
3. Render both views in the existing panel. Verify changing a joint, pose preservation, phone layout, offline use and the large scarab in Chromium.
4. Update the checkpoint, guides and timings. Publish by feature PR and check CI and Pages on main.
