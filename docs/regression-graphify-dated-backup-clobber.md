# Regression: graphify dated auto-backup clobbered a manual baseline copy

**Date:** 2026-10-15
**Component:** graphify tooling (`cluster-only`, `label`) — knowledge-graph maintenance
**Severity:** low (redundant copy lost, fully recovered; no graph data damaged)

## What broke

A manual baseline snapshot of the pre-S5 graph (2184 nodes / 3163 links) was kept at
`graphify-out/2026-10-15/graph.json` for per-file damage diffs during the S5 graph
refresh. Running `graphify cluster-only` printed:

```
[graphify] backed up semantic+curated graph (6 files) -> 2026-10-15/
```

and overwrote `graphify-out/2026-10-15/graph.json` with the *current* (post-merge,
2304-node) graph. The manual baseline copy was silently replaced — same path, same
file name, no prompt.

## Root cause

Two backup conventions collide on one path:

1. The manual workflow stores dated baselines in `graphify-out/YYYY-MM-DD/`.
2. graphify's automatic pre-run backup targets **today's** date dir with the same
   file names (`graph.json`, `labels.json`, `manifest.json`, …) and overwrites
   unconditionally.

Any manual baseline placed in *today's* date dir is a write target of the next
`cluster-only` / `label` run.

## Fix / recovery

- The intact original baseline was still present at `graphify-out/2026-10-14/graph.json`
  (2184 nodes / 3163 links — the last full build), so the reference for per-file diffs
  was restored from there and re-verified (`nodes 2184 links 3163`, matches the
  pre-S5 build recorded in MEMORY).
- All later verifications diffed against `graphify-out/2026-10-14/graph.json`.

## How it was tested

- Node/link counts of the recovery source checked: `2184 / 3163` — exact match to the
  known pre-S5 baseline.
- Per-file node diff re-run against that baseline: only expected growth (S5 code files,
  new docs) and the three legitimate shrinks (2 git-`D` deleted files, 1 refactored
  file) — zero unexplained losses.

## Prevention (do this in every future graphify session)

- **Never store a manual baseline inside `graphify-out/YYYY-MM-DD/` for today's date.**
  Today's date dir is tool-owned; `cluster-only`/`label`/`extract` back up into it.
- Keep manual baselines under `graphify-out/backups/<name>-graph.json`, or under a
  date dir that is **not** today (e.g. the last-build dir `2026-10-14/`).
- Before running any graphify command that rewrites state, confirm the baseline copy
  path is outside `graphify-out/<today>/`.

## Related operational note: cluster-only hub-renames shifted communities

Running `graphify cluster-only` (or `label`) re-clusters and then re-validates each
community's label against its membership. Communities whose membership shifted get
their previous label discarded and replaced with a **hub filename label** (e.g.
`statusMachine.ts`, `crud.ts`) — on the 2026-10-15 rebuild this hit 14 of 319
communities. Placeholders (`Community N`) are not the symptom; hub filenames are.

**Recovery (proven, ~30 lines):**

1. The tool's auto-backup just written to `graphify-out/<today>/graph.json` holds the
   **pre-cluster** nodes with their `community` ids and good `community_name` values.
2. For each hub-named community `c` in the fresh graph: find the pre-cluster community
   with maximum node-id overlap, take its `community_name` (skip if that label is
   itself a hub filename), write it back to every node of `c` and to
   `.graphify_labels.json[str(c)]`.
3. Re-verify: 0 hub / 0 placeholder / 0 intra-community conflict / 0 live-file mismatch.
4. Then `graphify label . --missing-only` (0 missing → no LLM) → `export html --labels`
   → `graphify-theme-apply`.

Label → membership port by node-overlap is safe because cluster ids in this project
have stayed stable id-set-wise across runs (319 → 319); only the id→content mapping
drifts for shifted communities.
