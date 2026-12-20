# Project clearance and individual joints

## Findings

[Phase 1](PLAN-MAIN.md#1-print-in-place-scarab) uses a one-sided joint gap in millimetres. The cutting slab has its own gap. Existing files only store the numeric joint gap. The four local scarab projects are version 1 and use 0.30 mm throughout. The assembly worker checks the whole proposed list before replacing its cache. On a 25 × 10 × 10 mm bar with recessed mounts at X = ±4.8 mm, increasing the second clearance from 0.30 to 0.50 mm interferes with the first attachment. This gives a real rollback case.

## Decisions

1. Start at 0.30 mm and apply a new project value explicitly to all linked joints. Commit the default and joints as one history entry after the worker accepts the assembly. A failed or cancelled change keeps the previous assembly available.
2. Store the individual override separately from the value. An override equal to the default must stay independent when the default changes. Keep the existing 0.15–0.50 mm range and leave Cut gap alone.
3. Open versions 1–4 with a 0.30 mm default. Values of 0.30 mm follow it and other values become overrides, preserving existing geometry. Use version 5 when the old format cannot express the profile. Validate the default, flags and inherited values.
4. Mirror the source setting so a copy initially fits like its original. Add joint and the scarab presets start linked to the project. Preserve the default on reset and scale changes. New STL and Example start fresh.
5. Keep one calibration sample using the joint's current value. Copy it into the project settings for explicit review and application, keeping individual overrides. This does not provide physical print evidence.

## Steps

1. Add failing tests for two-joint round trips, legacy migration, malformed profiles, copies, inheritance, geometry and rollback.
2. Extend the design history and file header. Reuse maker-kit controls, dialog, history and project codec. Keep solid checks in the existing assembly worker.
3. Add the project and joint controls and the calibration shortcut. Exercise explicit application, undo, redo, failure, export and reload in Chromium, including a phone and offline use.
4. Update the guides and checkpoint, run the checks and large-model verification, publish through a feature PR and check CI and Pages.
