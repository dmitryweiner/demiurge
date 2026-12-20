# Smart select near a short attachment

This increment implements the nearby-click investigation in the [main plan](PLAN-MAIN.md#implementation-checkpoint).

## Findings

The 13 orientations found a verified split for 8 of 11 right front leg picks on the 1× scarab. Rounding a pick can move it to a different surface. At (17.3, −25) mm a vertical ray reached Z ≈ 1.6 mm, while the browser pick displayed Z ≈ 0.4 mm. Use actual surface hits for comparisons.

Closer slice spacing alone still missed short necks. A cut close to the mark has little evidence of a shoulder on the moving side when each direction is scored independently. The prototype recovered the three misses with intermediate angles and samples across the mark. One existing placement was about 3 mm away from the cluster.

## Decisions

1. Keep the existing search first. A local retry can recover misses without changing verified cuts or resolving ambiguity on the user's behalf.
2. Try 12 intermediate orientations near the mark. Use both sides to recognise a shoulder and limit the search radius so the retry stays local.
3. Keep the worker's original split and surface checks and share the full-resolution rejection limit. Each full check took about 2.3 s in the experiment.
4. Keep the current draft, undo and project format. A suggestion remains an editable cut and has no physical print evidence.

## Steps

1. Reproduce the failure on a short oblique neck, verify the adjacent limb and check draft preservation for competing necks.
2. Implement the bounded retry in the model worker's geometry code. Verify the new test against the previous and updated search.
3. Re-pick both reference points in the local Chromium scarab test, undo the first suggestion and test the second cut. Check offline use, project reload and export.
4. Record timings, limitations and next steps in the guides and checkpoint. Publish through a feature PR and check CI and Pages on main.
