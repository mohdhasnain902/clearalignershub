// Laravel paginator parity (recon §5.2 / ARCHITECTURE §5).
// Every list endpoint returns the exact 14-key shape:
//   current_page, data, first_page_url, from, last_page, last_page_url,
//   links, next_page_url, path, per_page, prev_page_url, to, total
// Query contract: `paginate=yes` (accepted, informational) + `current_page=<n>`;
// we additionally honour `per_page` (SPA rows-per-page control: 5/10/20) with
// Laravel's default of 15 when absent. Out-of-range pages return empty data
// (QA §10: "current_page beyond last → empty data, no 500").
import type { Request } from "express";

export interface PageParams {
  page: number; // 1-based, clamped to >= 1
  perPage: number; // 1..100
  skip: number;
  take: number;
}

export function parsePage(req: Request): PageParams {
  const rawPage = Number.parseInt(String(req.query.current_page ?? "1"), 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const rawPer = Number.parseInt(String(req.query.per_page ?? "15"), 10);
  const perPage = Number.isFinite(rawPer) && rawPer >= 1 && rawPer <= 100 ? rawPer : 15;
  return { page, perPage, skip: (page - 1) * perPage, take: perPage };
}

export interface Paginator<T> {
  current_page: number;
  data: T[];
  first_page_url: string;
  from: number | null;
  last_page: number;
  last_page_url: string;
  links: { url: string | null; label: string; active: boolean }[];
  next_page_url: string | null;
  path: string;
  per_page: number;
  prev_page_url: string | null;
  to: number | null;
  total: number;
}

// Build the paginator around a page of rows already fetched with skip/take.
// `links` = page-number entries ± a 1-page ellipsis window (SPA renders its own
// MUI footer; links only need shape parity — see recon §5.2).
export function paginate<T>(
  rows: T[],
  total: number,
  page: number,
  perPage: number,
  path: string
): Paginator<T> {
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const url = (p: number) => `${path}?page=${p}`; // SPA reads next/prev_page_url only
  const from = rows.length ? (page - 1) * perPage + 1 : null;
  const to = rows.length ? (page - 1) * perPage + rows.length : null;

  const links: Paginator<T>["links"] = [];
  for (let p = 1; p <= lastPage; p++) {
    if (p !== 1 && p !== lastPage && Math.abs(p - page) > 1) {
      if (links.at(-1)?.label !== "...") links.push({ url: null, label: "...", active: false });
      continue;
    }
    links.push({ url: url(p), label: String(p), active: p === page });
  }

  return {
    current_page: page,
    data: rows,
    first_page_url: url(1),
    from,
    last_page: lastPage,
    last_page_url: url(lastPage),
    links,
    next_page_url: page < lastPage ? url(page + 1) : null,
    path,
    per_page: perPage,
    prev_page_url: page > 1 ? url(page - 1) : null,
    to,
    total,
  };
}
