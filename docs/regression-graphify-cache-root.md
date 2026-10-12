# Regression: graphify semantic cache written to wrong path (`cache_root` contract)

**Date:** 2026-10-08 · **Project:** clearalignershub · **Impact:** graph stuck at 1774 nodes; Claude's 88-node extraction silently ignored by CLI for 3+ runs

## What broke

Seeding a Claude-produced semantic extraction (88 nodes / 229 edges / 2 hyperedges from
`CASESPORTAL-BLUEPRINT.md` + `recon/CASESPORTAL-APP.md`) into `graphify-out/graph.json` via
`save_semantic_cache()` never took effect:

- Every `graphify --update` run printed `Replaced 12 node(s)` and `2 hit / 0 miss`, yet wrote a
  graph with **identical node ids** (1774 nodes, 0 added / 0 removed vs backup).
- `graph.json` kept gemini's legacy 11+1 doc nodes; none of the 88 seeded ids appeared.
- My manual verification said "88 nodes, 0 uncached" — a **false positive**.

## Root cause

Cache path = `cache_dir(location, kind, fp)` = `<location>/graphify-out/cache/<kind>/...`
(`graphify/cache.py`, `load_cached` ~L1042 / `save_semantic_cache` ~L1164), where
`location = cache_root if cache_root is not None else root`.

The CLI passes `out_root`, which **defaults to `target` (the project root), NOT `graphify-out`**
(`graphify/cli.py:3561`), so the CLI's cache lives at
`<project>/graphify-out/cache/semantic/…` — i.e. `cache_root` must be the **parent of** `graphify-out`.

Both of my saves passed `cache_root=<project>/graphify-out` → entries landed one level too deep:
`<project>/graphify-out/graphify-out/cache/semantic/…` (an earlier attempt also created
`<project>/graphify-out/cache/graphify-out/…`). The CLI read the correct location, found gemini's
legacy entries (`prompt_fingerprint: None`, same content-hash filenames), and replayed those 12
nodes — "replacing" 12 with the same 12 (no-op).

**Why verification lied:** I called `check_semantic_cache()` with the *same wrong* `cache_root` I
had written with → writer and checker agreed with each other but both disagreed with the CLI.

## Exact fix

```python
# CLI contract: root = cache_root = PROJECT ROOT (parent of graphify-out)
save_semantic_cache(nodes, edges, hypers, root=root, cache_root=root,
                    prompt=_extraction_system(deep=False))
check_semantic_cache(files, root=root, cache_root=root,
                     prompt=_extraction_system(deep=False))
```

1. Deleted nested junk dirs (`graphify-out/graphify-out/`, `graphify-out/cache/graphify-out/`).
2. Re-saved both entries with `cache_root=root` (overwrote gemini's entries — same
   content-hash filename, verified 32-node + 56-node entries).
3. Re-queued the two docs (`semantic_hash=''` in `graphify-out/manifest.json`) — required because
   each cache-hit run re-stamps them, so a later run sees "0 changed" and skips the cache check.
4. Ran `GEMINI_API_KEY=dummy-key-not-used graphify <root> --update` (dummy key: everything is a
   cache hit, no LLM call — **there is no real API key in this environment**).

## How tested

- `2 hit / 0 miss`, `Replaced 12 node(s)` → `graph.json: 1850 nodes, 2435 edges, 303 communities`.
- 88/88 seeded ids present; exactly 32 + 56 `CASESP` source_file nodes (gemini's 11+1 gone);
  0 of my nodes missing `source_file`; 4 hyperedges.
- `graphify cluster-only --backend=ollama` + `label --model=qwen2.5-coder:3b` → 303/303
  communities named (default `qwen2.5-coder:7b` is NOT installed here → 404; use 3b).
- `graphify export html` + `graphify-theme-apply` → OK 1850 nodes / 303 communities.

## Lesson (apply to future cache work)

Never verify a cache write with the same helper arguments used to write — **verify through the
CLI's actual contract** (`root = cache_root = project root`). Before trusting a replay, diff node
ids of `graph.json` against backup; a "hit" message proves nothing about which vintage was loaded.
