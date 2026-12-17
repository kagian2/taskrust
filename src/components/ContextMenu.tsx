import { useEffect, ReactNode } from "react";

export interface MenuItem {
  label: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  submenu?: MenuItem[];
  separator?: boolean;
}

export interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
  title?: ReactNode;
}

export function ContextMenu({ state, onClose }: { state: MenuState | null; onClose: () => void }) {
  useEffect(() => {
    if (!state) return;
    const h = () => onClose();
    window.addEventListener("click", h);
    window.addEventListener("resize", h);
    return () => { window.removeEventListener("click", h); window.removeEventListener("resize", h); };
  }, [state, onClose]);

  if (!state) return null;
  const x = Math.min(state.x, window.innerWidth - 230);
  const y = Math.min(state.y, window.innerHeight - state.items.length * 34 - 20);

  return (
    <div className="ctx glass" style={{ left: x, top: y }} onClick={(e) => e.stopPropagation()}>
      {state.title && <div className="ctx-title">{state.title}</div>}
      {state.items.map((it, i) =>
        it.separator ? (
          <div key={i} className="ctx-sep" />
        ) : (
          <div
            key={i}
            className={`ctx-item ${it.danger ? "danger" : ""} ${it.disabled ? "disabled" : ""} ${it.submenu ? "has-sub" : ""}`}
            onClick={() => { if (!it.disabled && !it.submenu) { it.onClick?.(); onClose(); } }}
          >
            {it.label}
            {it.submenu && <span className="chev">›</span>}
            {it.submenu && (
              <div className="ctx-sub glass">
                {it.submenu.map((s, j) => (
                  <div key={j} className={`ctx-item ${s.disabled ? "disabled" : ""}`}
                       onClick={(e) => { e.stopPropagation(); if (!s.disabled) { s.onClick?.(); onClose(); } }}>
                    {s.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
