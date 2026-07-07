"use client";

import { useMemo, useState } from "react";
import type { Column } from "@/lib/csv";

type Row = Record<string, string>;
type SortDir = "asc" | "desc";
type Sort = { key: string; dir: SortDir } | null;

const PAGE_SIZES = [25, 50, 100, 250];

function toNumber(v: string): number {
  const cleaned = v.replace(/[$,%\s]/g, "");
  const n = Number(cleaned);
  return Number.isNaN(n) ? Number.NEGATIVE_INFINITY : n;
}

function compare(a: string, b: string, type: Column["type"]): number {
  const aEmpty = a.trim() === "";
  const bEmpty = b.trim() === "";
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1; // empties always sort last
  if (bEmpty) return -1;

  if (type === "number") return toNumber(a) - toNumber(b);
  if (type === "date") {
    const da = Date.parse(a);
    const db = Date.parse(b);
    if (!Number.isNaN(da) && !Number.isNaN(db)) return da - db;
  }
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

const numberFmt = new Intl.NumberFormat("en-US");

function formatNumber(v: string): string {
  const n = Number(v.replace(/[$,%\s]/g, ""));
  if (Number.isNaN(n)) return v;
  return numberFmt.format(n);
}

function Cell({ value, type }: { value: string; type: Column["type"] }) {
  if (value === "") return <span className="text-black/30 dark:text-white/30">—</span>;

  if (type === "url") {
    let label = value;
    try {
      label = new URL(value).hostname.replace(/^www\./, "");
    } catch {
      /* keep raw value */
    }
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 hover:underline dark:text-blue-400"
        title={value}
      >
        {label}
      </a>
    );
  }

  if (type === "number") {
    return <span className="tabular-nums">{formatNumber(value)}</span>;
  }

  return <span title={value.length > 60 ? value : undefined}>{value}</span>;
}

export type DataTableProps = {
  columns: Column[];
  rows: Row[];
  /** Optional caption shown above the table (e.g. active dataset names). */
  caption?: string;
};

/**
 * Universal, type-aware table renderer. Handles global search, click-to-sort on
 * every column, column show/hide, and pagination for arbitrary tabular data.
 * The default renderer for any CSV / record set in this project.
 */
export default function DataTable({ columns, rows, caption }: DataTableProps) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showColumnMenu, setShowColumnMenu] = useState(false);

  const visibleColumns = columns.filter((c) => !hidden.has(c.key));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((c) => row[c.key]?.toLowerCase().includes(q)),
    );
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort(
      (a, b) => compare(a[col.key] ?? "", b[col.key] ?? "", col.type) * factor,
    );
  }, [filtered, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const clampedPage = Math.min(page, pageCount - 1);
  const start = clampedPage * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  function toggleSort(key: string) {
    setPage(0);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null; // third click clears the sort
    });
  }

  function toggleColumn(key: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search all columns…"
            className="w-72 rounded-md border border-black/15 bg-transparent px-3 py-1.5 text-sm outline-none focus:border-blue-500 dark:border-white/20"
          />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowColumnMenu((v) => !v)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Columns ({visibleColumns.length}/{columns.length})
          </button>
          {showColumnMenu && (
            <div className="absolute z-20 mt-1 max-h-80 w-64 overflow-auto rounded-md border border-black/15 bg-[var(--background)] p-2 shadow-lg dark:border-white/20">
              {columns.map((c) => (
                <label
                  key={c.key}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <input
                    type="checkbox"
                    checked={!hidden.has(c.key)}
                    onChange={() => toggleColumn(c.key)}
                  />
                  <span className="truncate">{c.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(0);
          }}
          className="rounded-md border border-black/15 bg-transparent px-2 py-1.5 text-sm dark:border-white/20"
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>

        <span className="ml-auto text-sm text-black/60 dark:text-white/60">
          {sorted.length.toLocaleString()}
          {sorted.length !== rows.length && ` of ${rows.length.toLocaleString()}`} rows
        </span>
      </div>

      {caption && (
        <div className="text-xs text-black/50 dark:text-white/50">{caption}</div>
      )}

      {/* Table */}
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-black/10 dark:border-white/15">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-black/[0.04] backdrop-blur dark:bg-white/[0.06]">
            <tr>
              {visibleColumns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    onClick={() => toggleSort(c.key)}
                    className="cursor-pointer select-none whitespace-nowrap border-b border-black/10 px-3 py-2 text-left font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                    title={`Sort by ${c.label}`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {c.label}
                      <span className="text-black/40 dark:text-white/40">
                        {active ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, i) => (
              <tr
                key={start + i}
                className="odd:bg-black/[0.015] hover:bg-blue-500/10 dark:odd:bg-white/[0.03]"
              >
                {visibleColumns.map((c) => (
                  <td
                    key={c.key}
                    className={`max-w-xs truncate border-b border-black/5 px-3 py-1.5 dark:border-white/10 ${
                      c.type === "number" ? "text-right" : "text-left"
                    }`}
                  >
                    <Cell value={row[c.key] ?? ""} type={c.type} />
                  </td>
                ))}
              </tr>
            ))}
            {pageRows.length === 0 && (
              <tr>
                <td
                  colSpan={visibleColumns.length || 1}
                  className="px-3 py-10 text-center text-black/50 dark:text-white/50"
                >
                  No rows match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-black/60 dark:text-white/60">
          Page {clampedPage + 1} of {pageCount}
        </span>
        <div className="flex gap-1">
          <PageButton disabled={clampedPage === 0} onClick={() => setPage(0)}>
            « First
          </PageButton>
          <PageButton disabled={clampedPage === 0} onClick={() => setPage(clampedPage - 1)}>
            ‹ Prev
          </PageButton>
          <PageButton
            disabled={clampedPage >= pageCount - 1}
            onClick={() => setPage(clampedPage + 1)}
          >
            Next ›
          </PageButton>
          <PageButton
            disabled={clampedPage >= pageCount - 1}
            onClick={() => setPage(pageCount - 1)}
          >
            Last »
          </PageButton>
        </div>
      </div>
    </div>
  );
}

function PageButton({
  children,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md border border-black/15 px-2.5 py-1 hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/10"
    >
      {children}
    </button>
  );
}
