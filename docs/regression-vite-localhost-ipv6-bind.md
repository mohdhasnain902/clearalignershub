# Regression: `localhost:5174` showed the Hermes trading-bot dashboard instead of ClearAlignersHub

**Date:** 2026-10-18 · **Project:** clearalignershub portal

## Symptom
Opening `http://localhost:5174` in the browser rendered **Trading Bot Dashboard**
(Hermes), not the ClearAlignersHub portal — even though `ps` showed the CAH vite
process with `--port 5174`.

## Root cause (two stacked faults)
1. **Port squatting by drift**: a second Hermes dashboard instance
   (`bash start.sh` orphan, `--port 5173`) found 5173 taken and silently drifted to
   **5174**, binding `0.0.0.0:5174`. Vite's default `strictPort: false` allows this.
2. **Split-brain on address families**: CAH vite (`server.host` unset → `localhost`
   → `::1` only) bound **`[::1]:5174`**. Both servers therefore "had" 5174: browsers
   preferring IPv4 hit the trading bot; `curl` preferring IPv6 hit CAH (which made
   the earlier `curl`-based verification misleading).

## Fix
- Killed the stray duplicate Hermes frontend chain (start.sh/npm/vite on 5174);
  the primary Hermes dashboard on **5173 was left running untouched** (Hermes
  `start.sh` is fire-once, no respawn loop — checked before killing).
- `portal/dashboard/vite.config.ts`: added `server.host: true` → binds `*:5174`
  (both families).
- Relaunched CAH vite with `npm run dev -- --port 5174 --strictPort` → any future
  port conflict fails loudly instead of drifting. Log:
  `<repo>/dev/vite-dashboard.log` (gitignored via root `.gitignore` `dev/*.log`).

## How tested
- `ss -ltnp`: exactly one listener on `*:5174` (CAH) + `0.0.0.0:5173` (Hermes).
- `curl http://127.0.0.1:5174/` **and** `curl 'http://[::1]:5174/'` → both return
  `<title>ClearAlignersHub Portal</title>`.
- `http://127.0.0.1:5174/api/health` → 200 (vite proxy to backend :4000 intact).
- `http://127.0.0.1:5173/` → `<title>Trading Bot Dashboard</title>` (Hermes intact).

## Rules going forward
- Dev servers for this repo: **always `--strictPort`** (or `strictPort: true`) —
  silent drift turns into cross-app port confusion.
- CAH vite must keep `server.host: true` — `localhost` alone is IPv6-only on this
  box; never verify a port with `curl localhost` alone (it hides IPv4 squatters).
