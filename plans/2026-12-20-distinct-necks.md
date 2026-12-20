# Distinct narrowings along one limb

Follow the [Phase 1 selection checkpoint](PLAN-MAIN.md#implementation-checkpoint). The scope and ambiguity policy below come from that checkpoint and the existing Smart select guide.

## Findings

At 1× in Chromium Top view, re-picking the right front leg at (62, 89), (64, 105), (64, 104) and (64, 106) pixels from the canvas centre took 1, 2, 1 and 2 original-mesh checks respectively. The last pick produced two parallel candidates scoring 0.3228 and 0.3115. Their centres are about 3.27 mm apart, inside the 5.09 mm grouping distance. The search skipped the second and spent a check on a lower-ranked rejected cut. A separate diagnostic verified the skipped cut on both meshes.

On that trace, two local minima of 14.26 and 11.62 mm² have a 14.93 mm² peak between them. This clears the search's existing 4% tolerance for a nearly level neck. A small ripple on one neck should still count as one choice. Different orientations have no shared section sequence.

## Decisions

1. Apply the existing ambiguity warning and preserve the draft when distinct cuts both pass and score within 10% of the winner. The mark alone cannot establish which section the user intended.
2. Distinguish close candidates on a single trace when the area between them rises beyond the flat tolerance of both minima. Keep the distance rule for different traces to avoid treating alternate views of one neck as separate choices.
3. Reuse sampled sections and ranked checks in the model worker. Preserve both pass limits and the shared rejection limit. Verify the four picks use no additional original-mesh checks.
4. Keep the previous UI, project format, presets and print results. This change only affects selection.

## Steps

1. Reproduce the silent choice on two short necks on one branch. Check draft preservation and a nearly flat control.
2. Update grouping and rerun the geometry tests. Re-pick all four positions and count original-mesh checks.
3. Extend the scarab smoke test to exercise the ambiguity warning and recovery. Run local checks, production smoke and the optional scarab geometry suite.
4. Update the guides and checkpoint, open a feature PR and check CI and Pages after merge.
