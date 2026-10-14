# Regression: stub semantic-cache entries replayed into a clean rebuild

**Date:** 2026-10-14 · **Phase:** graphify knowledge-graph rebuild · **Severity:** high (silent per-file knowledge-graph damage)
**Predecessor:** `docs/regression-graphify-doc-shrink.md` (2026-10-12 — same stubs, graph-level repair only)

## What broke

The 2026-10-14 rebuild (`graphify <path> --update`, forced cache-hit — no LLM key on
this box) replayed **4 stale 1-node stub cache entries** written on 2026-10-12 22:03
during the predecessor incident. Per-file shrink landed again while the run exited 0:

| file | baseline (2026-10-13) | after run 1 |
|---|---|---|
| `docs/ARCHITECTURE.md` | 11 nodes / 10 links / 1 hyper | 1 node (stub `docs_architecture`) |
| `docs/QA-PARITY-CHECKLIST.md` | 12 / 16 / 1 | 1 node |
| `docs/regression-jwt-sub-type.md` | 9 / 11 / 0 file-attributed | 1 node |
| `docs/regression-parity-docs-chain-b.md` | 13 / 15 / 0 file-attributed | 1 node |

6 hyperedges (4 file-level + 2 topic) dropped with them. The global shrink guard
stayed silent because the run's other re-extractions grew the total node count —
the same global-vs-per-file blind spot documented in the predecessor doc.

## Root cause

1. **The 2026-10-12 repair fixed the graph but not the cache.** That session removed
   the stub *nodes* from `graph.json` and merged subagent extraction results, but the
   stub *responses had already been persisted* to
   `graphify-out/cache/semantic/p5e80268fecd6/*.json` (saved 22:03) and were never
   replaced. A repaired graph over a poisoned cache is a temporary state: the next
   `--update` treats cache as ground truth and replays it.
2. **No completeness check at save time.** `save_semantic_cache` accepts whatever
   the LLM returned — a 1-node response for a 11–13-node markdown doc is stored
   without complaint. (After this fix, a census rule exists: see Rules.)
3. **Manifest stamps skipped the repair path.** The 4 files were stamped unchanged,
   so `--update` would never even consult the cache for them unless the stamps are
   cleared — the stubs could only resurface via re-dispatch.

## Fix (applied 2026-10-14, this session)

1. **Re-seeded all 4 cache entries from verified baseline content** —
   `graphify-out/.graphify_repair_docs.json` holds the baseline node slice
   (11+12+9+13 = 45 nodes); links/hyperedges for those files taken from
   `graphify-out/2026-10-13/graph.json` → `save_semantic_cache(...)` reported
   `45 nodes / 52 edges / 6 hyperedges, 0 uncached`. Replay check confirmed exact
   baseline counts per file before touching the manifest.
2. **Cleared the affected manifest stamps** to force re-dispatch
   (`manifest.json` 289 → 287: removed `docs/ARCHITECTURE.md`,
   `docs/QA-PARITY-CHECKLIST.md`; the 2 regression-doc keys were already absent).
3. **Re-ran the incremental build:** `GEMINI_API_KEY=dummy-key-not-used graphify
   /mnt/data/Projects/clearalignershub --update` → `4 hit / 0 miss`, `EXIT:0`,
   **no per-file shrink warnings** (guard silent = clean), 2129 → 2170 nodes.
4. **Census of the whole cache for other latent stubs:** every remaining 1-node
   entry maps to an image file (24 files, vision contract = 1 node each) —
   zero latent stubs among code/docs.

## How tested

Per-file `source_file` Counter diff of `graphify-out/graph.json` vs
`graphify-out/2026-10-13/graph.json` baseline, after the repair run:

```
--- 4 repaired (all exact baseline) ---
docs/ARCHITECTURE.md:              n 11->11  l 10->10  h 1->1
docs/QA-PARITY-CHECKLIST.md:       n 12->12  l 16->16  h 1->1
docs/regression-jwt-sub-type.md:   n 9->9    l 11->11  h 0->2
docs/regression-parity-docs-chain-b.md: n 13->13 l 15->15 h 0->2
--- totals 2014 -> 2170 nodes, 2777 -> 3140 links, 15 -> 20 hyper ---
hyper dropped: []      hyper added: 5 (from this session's 7 new/updated docs)
dangling links: 0      zero-node source files: none
node shrink vs baseline: only express 1->0, node:http 1->0 (tool-pruned pseudo source_files)
link shrink vs baseline: auth.ts / auth.test.ts / crud.test.ts -1 each (files edited
  today, deterministic AST re-extraction - content-derived, accepted)
```

Plus: full-cache 1-node census (all images) and `manifest.json` key count check.

## Rules (do not repeat)

- **Graph repair ≠ cache repair.** After ANY stub/shrink incident, repair BOTH
  `graph.json` AND the `graphify-out/cache/semantic/` entries (re-seed from a
  verified baseline), or the next `--update` replays the stubs again.
- After re-seeding, **clear the files' manifest stamps** — stamped+unchanged files
  are skipped entirely and never read the repaired cache.
- **Stub census after every cache write:** any cache entry for a `.md`/code file
  with <3 nodes is a stub candidate → compare its `source_file`'s node count in
  `graph.json`; images at 1 node are normal.
- Keep the predecessor's rules (per-file diff vs dated backup after every run;
  global growth never proves per-file safety).

## Artifacts

- Repair source: `graphify-out/.graphify_repair_docs.json` (45 baseline nodes)
- Baseline for diff: `graphify-out/2026-10-13/graph.json`
- Post-repair state: `graphify-out/graph.json` (2170 / 3140 / 20)
