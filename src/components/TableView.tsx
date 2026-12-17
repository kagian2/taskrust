import { useLoader } from "../lib/useLoader";
import { Row } from "../lib/ipc";
import { DataTable, Column } from "./DataTable";
import { Panel } from "./Panel";

interface Props {
  load: () => Promise<Row[]>;
  columns: Column<Row>[];
  rowKey: (r: Row, i: number) => string | number;
  query?: string;
  searchKeys?: string[];
  initialSort?: string;
  countLabel?: string;
  emptyNote?: string;
}

export function TableView({ load, columns, rowKey, query = "", searchKeys = [], initialSort, countLabel, emptyNote }: Props) {
  const { data, loading, error, reload } = useLoader(load, []);

  const rows = (data ?? []).filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (searchKeys.length ? searchKeys : Object.keys(r)).some((k) =>
      String(r[k] ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <Panel loading={loading && !data} error={error} onRefresh={reload}
           count={`${rows.length} ${countLabel ?? "items"}`}>
      {rows.length === 0 && !loading ? (
        <div className="state-msg">{emptyNote ?? "Nothing to show."}</div>
      ) : (
        <DataTable columns={columns} rows={rows} rowKey={rowKey} initialSort={initialSort} />
      )}
    </Panel>
  );
}
