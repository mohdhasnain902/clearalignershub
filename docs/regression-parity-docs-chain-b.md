# Regression — parity-doc batch: history-detail chip Chain B mislabeled as "1–18 full"

- **Date:** 2026-10-12 (same session as the 15-edit parity-doc batch)
- **Files affected:** `docs/FRONTEND-PROMPT.md` §8, `docs/QA-PARITY-CHECKLIST.md` §4
- **Impact if unfixed:** frontend build would implement the `/history-detail` Chain B chip with statuses 16/17, which the original does not render — parity break on the most heavily byte-checked screen.

## What broke
During the apply-15 batch I wrote, without a re-check at write time:
- FP §8: "Chain B (@3556287 …): 1–18 full, 15 = `Plan Approved`"
- QA §4: "Chain B (else): 1–18, 15 = `Plan Approved`"

## Root cause
Pre-edit research had correctly recorded both chip chains as 1–15+18, but while drafting the new §8 text I conflated the **table** Map T chain (full 1–18, @3517079) with the **chip** Chain B. A verification pass after applying the batch re-dumped both chip windows (`3542500-3545000`, `3555800-3558500`) and confirmed neither contains a `16===` or `17===` branch — both jump 15 → 18. `docs/CASESPORTAL-BLUEPRINT.md:180` had it right all along ("two sub-header chips … 1–15 + 18 only").

## Exact fix
- FP §8 chip block rewritten: both chains stated as **1–15 + 18**; disagreement **only** at 15 (A = `Approve Plan`, B = `Plan Approved`); note that neither has 16/17/19 (bundle-verified).
- QA §4 chip checkbox rewritten to match.

## How it was tested
1. Python re-extract of both chip windows: labels found = 13,14,15,18 only (no 16/17) in each.
2. Grep sweep: no remaining "Chain B … 1–18" claims in FP or QA; blueprint line 180 left untouched (was correct).
3. Companion claim re-checked in the same pass: the `/history` **table** chain @3517079 uses **string** compares (`"16"==`, `"17"==`) — numeric regex initially missed them; raw dump confirms full 1–18 with 16/17 present, so the table edit in the same batch is correct.

## Lesson (applies to future doc batches)
When two similar ternary chains exist on the same screen (table vs chip, two chip branches), never carry a label-range claim from one into the other without re-dumping the exact window cited in the offset. Numeric vs string compare (`16===` vs `"16"==`) also breaks naive greps — always dump raw.
