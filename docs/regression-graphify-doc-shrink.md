# Regression: graphify incremental extract destroyed doc nodes (stub replacement)

**Date:** 2026-10-12 · **Phase:** 4 Step 8 (graphify) · **Severity:** high (silent knowledge-graph damage)

## What broke

`graphify extract . --backend gemini --max-concurrency 2` (run 1, EXIT 0) wrote
`graphify-out/graph.json` with **per-file semantic shrink** while the overall node
count *grew* (1900 → 1946):

| file | nodes before | nodes after run 1 |
|---|---|---|
| `docs/ARCHITECTURE.md` | 11 | 1 (stub `docs_architecture`) |
| `docs/FRONTEND-PROMPT.md` | 11 | 1 (stub `docs_frontend_prompt`) |
| `docs/QA-PARITY-CHECKLIST.md` | 12 | 1 (stub `docs_qa_parity_checklist`) |

Additionally 4/7 dispatched files produced **zero** nodes (3 regression docs +
`portal/IMPLEMENTATION_LOG.md`), and 3 regression docs created during Phase 2–3 had
never been extracted at all (absent from the graph since the 2026-10-10 baseline).

Run 2 (retry) was correctly **refused** (net −3, `EXIT:1`) — but run 1 had already
landed the damage.

## Root cause

1. **Sparse semantic cache** — only 10 entries for 285 indexed files (legacy
   wrong-`cache_root` writes, see `docs/regression-graphify-cache-root.md`). Unchanged
   docs were therefore re-dispatched to the LLM instead of cache-replayed.
2. **Gemini returns stubs/omits doc nodes** — for these markdown files the model
   returned a single file-level node or no nodes; 89 nodes also came back missing
   `source_file` and 111 edges missing `relation` (they get dropped).
3. **Incremental replace-per-file + global-only guard** — the shrink guard compares
   *total* node count vs existing graph.json. Run 1 grew overall (new Phase-4 code
   nodes), so the per-file 11→1 shrinks passed with only a warning. Run 2's global
   count was smaller → refused. The guard cannot protect a file when other files grow.

## Fix (applied 2026-10-12)

Surgical repair, no full rebuild (full rebuild would re-dispatch all uncached docs
and risk the same stub replacement everywhere):

1. Diffed current `graphify-out/graph.json` vs backup `graphify-out/2026-10-10/graph.json`
   (verified 1900/2486 = pre-session baseline).
2. Removed the 3 stub nodes + their edges; restored 34 baseline nodes, 37 links,
   3 hyperedges (`clearalignershub_architecture`, `_frontend_prompt`, `_qa_checklist`).
3. Extracted the 3 never-ingested regression docs via a **Claude subagent**
   (skill's Part-B path — Gemini omitted them twice): 37 nodes / 44 edges /
   7 hyperedges → merged into graph.json.
4. `graphify cluster-only .` (303 communities) → `graphify label . --backend gemini
   --max-concurrency 2` → `graphify export html .` → `graphify-theme-apply`.

**Result:** 2014 nodes / 2777 links / 15 hyperedges / 303 labeled communities,
Obsidian theme applied, all 3 regression docs present (9/13/15 nodes).

## How tested

- Per-`source_file` node counts via python Counter on graph.json (ARCH/FE/QA back to
  baseline counts; regression docs non-zero).
- Node/link/hyperedge totals before/after each repair step printed and checked.
- `graphify cluster-only` + `label` + `export html` EXIT 0; theme-apply reports
  `OK 2014 nodes, 2777 edges, 303 communities -> graph.html`.

## Rules (do not repeat)

- **Never run blind `graphify extract`** on this project while the semantic cache is
  sparse — unchanged docs get re-dispatched and can be replaced by stubs.
- After ANY extract run, **diff per-file node counts against the latest dated backup**
  (`graphify-out/<date>/graph.json`); a growing total does NOT prove no shrink.
- If Gemini omits doc nodes twice → extract those docs with a **Claude subagent**
  (nodes+edges+hyperedges JSON mirroring `graphify-out/cache/semantic/*.json` schema)
  and merge manually; do not retry Gemini in a loop.
- Dated backups are overwritten within the same day (run 2's backup replaced run 1's
  baseline backup) — copy the true baseline aside before a risky run.
