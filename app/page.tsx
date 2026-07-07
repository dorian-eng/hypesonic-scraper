"use client";

import { useCallback, useEffect, useState } from "react";
import DataTable from "@/components/DataTable";
import type { Column, Dataset, DatasetSummary } from "@/lib/csv";

type Merged = { columns: Column[]; rows: Record<string, string>[] };

/** Align multiple datasets on shared column labels and tag each row's source. */
function mergeDatasets(datasets: Dataset[]): Merged {
  const multi = datasets.length > 1;
  const columns: Column[] = [];
  const keyByLabel = new Map<string, string>();

  if (multi) {
    columns.push({ key: "__source", label: "Source", type: "text" });
  }

  for (const ds of datasets) {
    for (const col of ds.columns) {
      if (!keyByLabel.has(col.label)) {
        const key = `k${keyByLabel.size}`;
        keyByLabel.set(col.label, key);
        columns.push({ key, label: col.label, type: col.type });
      }
    }
  }

  const rows: Record<string, string>[] = [];
  for (const ds of datasets) {
    const labelForKey = new Map(ds.columns.map((c) => [c.key, c.label]));
    for (const row of ds.rows) {
      const out: Record<string, string> = {};
      if (multi) out.__source = ds.name;
      for (const [srcKey, value] of Object.entries(row)) {
        const label = labelForKey.get(srcKey);
        if (!label) continue;
        const destKey = keyByLabel.get(label);
        if (destKey) out[destKey] = value;
      }
      rows.push(out);
    }
  }

  return { columns, rows };
}

export default function Home() {
  const [available, setAvailable] = useState<DatasetSummary[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [merged, setMerged] = useState<Merged | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the list of available CSVs and select the most recent by default.
  useEffect(() => {
    fetch("/api/datasets")
      .then((r) => r.json())
      .then((data: { datasets: DatasetSummary[] }) => {
        setAvailable(data.datasets);
        if (data.datasets.length > 0) {
          setSelected(new Set([data.datasets[0].name]));
        }
      })
      .catch(() => setError("Could not load the CSV folder."));
  }, []);

  const loadSelected = useCallback(async (names: string[]) => {
    if (names.length === 0) {
      setMerged(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const datasets = await Promise.all(
        names.map((n) =>
          fetch(`/api/datasets/${encodeURIComponent(n)}`).then((r) => {
            if (!r.ok) throw new Error(`Failed to load ${n}`);
            return r.json() as Promise<Dataset>;
          }),
        ),
      );
      setMerged(mergeDatasets(datasets));
    } catch {
      setError("Failed to load one or more datasets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSelected([...selected]);
  }, [selected, loadSelected]);

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <div className="flex h-screen flex-col">
      <nav className="shrink-0 border-b border-black/10 px-6 dark:border-white/15">
        <div className="flex">
          <span className="border-b-2 border-current px-1 py-3 text-sm font-medium">
            CSV filter
          </span>
        </div>
      </nav>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-6">
        {/* Dataset picker */}
        <div className="shrink-0">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            CSV files in /CSV
          </div>
          {available.length === 0 ? (
            <p className="text-sm text-black/50 dark:text-white/50">
              No CSV files found. Drop Apollo exports into the <code>CSV/</code> folder.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {available.map((d) => {
                const on = selected.has(d.name);
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => toggle(d.name)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                      on
                        ? "border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300"
                        : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                    }`}
                    title={`${(d.sizeBytes / 1024).toFixed(0)} KB`}
                  >
                    {on ? "✓ " : ""}
                    {d.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        {/* Table */}
        {loading ? (
          <p className="text-sm text-black/50 dark:text-white/50">Loading…</p>
        ) : merged && merged.rows.length > 0 ? (
          <DataTable
            columns={merged.columns}
            rows={merged.rows}
            caption={[...selected].join(" · ")}
          />
        ) : (
          <p className="text-sm text-black/50 dark:text-white/50">
            Select one or more CSV files above to view the table.
          </p>
        )}
      </div>
    </div>
  );
}
