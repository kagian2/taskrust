import { ReactNode } from "react";
import { GlassButton } from "./GlassButton";

interface Props {
  loading?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  toolbar?: ReactNode;
  count?: ReactNode;
  children: ReactNode;
}

export function Panel({ loading, error, onRefresh, toolbar, count, children }: Props) {
  return (
    <div className="view" style={{ display: "flex", flexDirection: "column" }}>
      <div className="panel-bar">
        {onRefresh && (
          <GlassButton onClick={onRefresh}>
            {loading ? "Refreshing…" : "↻ Refresh"}
          </GlassButton>
        )}
        {toolbar}
        <div style={{ flex: 1 }} />
        {count != null && <span className="count">{count}</span>}
      </div>
      {error && <div className="err-box">{error}</div>}
      <div className="panel-body">
        {loading && !error ? (
          <div className="state-msg"><span className="spinner" /> Loading…</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
