@AGENTS.md

# hypesonic-scraper

A Next.js 16 (App Router, React 19, Tailwind v4) app for viewing and filtering
Apollo CSV exports.

## Data

- Apollo CSV exports live in the `CSV/` folder at the repo root. Drop new
  exports there — they appear in the picker automatically, most recent first.
- `lib/csv.ts` is the single source of truth for reading that folder: an
  RFC-4180 `parseCsv`, per-column type inference (`number` / `date` / `url` /
  `text`), `listDatasets()`, and `readDataset(name)`. Reuse these — do not write
  ad-hoc CSV parsing.
- The folder is served through Route Handlers under `app/api/datasets/`
  (`GET /api/datasets` lists files, `GET /api/datasets/[name]` returns parsed
  rows). Filenames are validated with `isSafeName` to prevent path traversal.

## Table rendering — default to DataTable

**`components/DataTable.tsx` is the default renderer for ANY tabular / record
data in this project.** When asked to display, list, filter, or compare rows of
data, render it through `DataTable` rather than hand-building a `<table>` or a
list. It is type-aware and already provides:

- global search across all columns
- click-to-sort on every column (asc → desc → off), numeric/date/text aware
- column show/hide
- pagination with adjustable page size
- sticky header, scroll container, URL cells as links, numbers right-aligned

It takes `{ columns: Column[]; rows: Record<string,string>[]; caption? }` where
`Column` comes from `lib/csv.ts`. To feed it new data, shape that data into
those `columns` + `rows` and pass it in. Extend `DataTable` itself when a
capability is missing, so every view benefits.
