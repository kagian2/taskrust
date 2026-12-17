import { useMemo, useState, ReactNode } from "react";

export interface Column<T> {
  key: string;
  label: string;
  align?: "left" | "right";
  width?: number;
  render?: (row: T) => ReactNode;
  sortVal?: (row: T) => string | number;
}

interface Props<T extends Record<string, any>> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, i: number) => string | number;
  selected?: string | number | null;
  onSelect?: (row: T) => void;
  onContext?: (row: T, e: React.MouseEvent) => void;
  initialSort?: string;
}

export function DataTable<T extends Record<string, any>>({
  columns, rows, rowKey, selected, onSelect, onContext, initialSort,
}: Props<T>) {
  const [sort, setSort] = useState<string>(initialSort ?? columns[0]?.key);
  const [dir, setDir] = useState<-1 | 1>(1);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort);
    if (!col) return rows;
    const val = (r: T) => (col.sortVal ? col.sortVal(r) : r[col.key]);
    return [...rows].sort((a, b) => {
      const ka = val(a), kb = val(b);
      if (ka == null) return 1;
      if (kb == null) return -1;
      if (ka < kb) return -dir;
      if (ka > kb) return dir;
      return 0;
    });
  }, [rows, sort, dir, columns]);

  const toggle = (k: string) => {
    if (sort === k) setDir((d) => (d === 1 ? -1 : 1));
    else { setSort(k); setDir(1); }
  };

  return (
    <table className="table">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} className={c.align === "right" ? "num" : ""} style={c.width ? { width: c.width } : undefined} onClick={() => toggle(c.key)}>
              {c.label}{sort === c.key ? <span className="arrow">{dir === 1 ? "▲" : "▼"}</span> : null}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((r, i) => {
          const k = rowKey(r, i);
          return (
            <tr key={k} className={selected === k ? "sel" : ""}
                onClick={() => onSelect?.(r)}
                onContextMenu={(e) => { e.preventDefault(); onContext?.(r, e); }}>
              {columns.map((c) => (
                <td key={c.key} className={c.align === "right" ? "num" : ""} title={String(r[c.key] ?? "")}>
                  {c.render ? c.render(r) : (r[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
