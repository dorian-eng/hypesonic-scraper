import { promises as fs } from "node:fs";
import path from "node:path";

// The folder that holds Apollo CSV exports. Sits at the repo root.
export const CSV_DIR = path.join(process.cwd(), "CSV");

export type ColumnType = "number" | "date" | "url" | "text";

export type Column = {
  key: string;
  label: string;
  type: ColumnType;
};

export type Dataset = {
  name: string;
  columns: Column[];
  rows: Record<string, string>[];
  rowCount: number;
};

export type DatasetSummary = {
  name: string;
  sizeBytes: number;
  modified: string;
};

/**
 * RFC 4180 CSV parser. Handles quoted fields containing commas, newlines, and
 * escaped double-quotes (""). Apollo exports rely on all three.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  // Normalize newlines so \r\n and \r both behave like \n.
  const s = text.replace(/\r\n?/g, "\n");

  for (let i = 0; i < s.length; i++) {
    const c = s[i];

    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  // Flush trailing field/row if the file doesn't end in a newline.
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

const URL_RE = /^https?:\/\/\S+$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?/;

function isNumeric(v: string): boolean {
  if (v === "") return false;
  // Allow leading currency/sign and thousands separators.
  const cleaned = v.replace(/[$,%\s]/g, "");
  return cleaned !== "" && !Number.isNaN(Number(cleaned));
}

/**
 * Infer a column's type from a sample of its values. Picks the type that the
 * majority of non-empty values satisfy, defaulting to text.
 */
function inferType(values: string[]): ColumnType {
  const sample = values.filter((v) => v.trim() !== "").slice(0, 200);
  if (sample.length === 0) return "text";

  let num = 0;
  let url = 0;
  let date = 0;
  for (const v of sample) {
    if (URL_RE.test(v)) url++;
    else if (isNumeric(v)) num++;
    else if (DATE_RE.test(v)) date++;
  }

  const threshold = sample.length * 0.7;
  if (url >= threshold) return "url";
  if (num >= threshold) return "number";
  if (date >= threshold) return "date";
  return "text";
}

/** List the CSV files available in the CSV folder, most recent first. */
export async function listDatasets(): Promise<DatasetSummary[]> {
  let entries: string[] = [];
  try {
    entries = await fs.readdir(CSV_DIR);
  } catch {
    return [];
  }

  const summaries: DatasetSummary[] = [];
  for (const entry of entries) {
    if (!entry.toLowerCase().endsWith(".csv")) continue;
    const stat = await fs.stat(path.join(CSV_DIR, entry));
    summaries.push({
      name: entry,
      sizeBytes: stat.size,
      modified: stat.mtime.toISOString(),
    });
  }

  summaries.sort((a, b) => b.modified.localeCompare(a.modified));
  return summaries;
}

/** Guard against path traversal: only allow plain .csv filenames. */
export function isSafeName(name: string): boolean {
  return /^[^/\\]+\.csv$/i.test(name) && !name.includes("..");
}

/** Read and fully parse one CSV file into columns + typed rows. */
export async function readDataset(name: string): Promise<Dataset> {
  if (!isSafeName(name)) throw new Error("Invalid dataset name");

  const text = await fs.readFile(path.join(CSV_DIR, name), "utf8");
  const matrix = parseCsv(text);
  if (matrix.length === 0) {
    return { name, columns: [], rows: [], rowCount: 0 };
  }

  const header = matrix[0];
  const dataRows = matrix.slice(1).filter((r) => r.some((c) => c.trim() !== ""));

  const columns: Column[] = header.map((label, idx) => {
    const key = `c${idx}`;
    const columnValues = dataRows.map((r) => r[idx] ?? "");
    return { key, label: label.trim() || `Column ${idx + 1}`, type: inferType(columnValues) };
  });

  const rows: Record<string, string>[] = dataRows.map((r) => {
    const obj: Record<string, string> = {};
    columns.forEach((col, idx) => {
      obj[col.key] = (r[idx] ?? "").trim();
    });
    return obj;
  });

  return { name, columns, rows, rowCount: rows.length };
}
