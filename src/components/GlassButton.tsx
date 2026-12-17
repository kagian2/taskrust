import { useRef, ReactNode, MouseEvent } from "react";

interface Props {
  children: ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "danger";
  disabled?: boolean;
  title?: string;
}

export function GlassButton({ children, onClick, variant = "default", disabled, title }: Props) {
  const ref = useRef<HTMLButtonElement>(null);

  const handle = (e: MouseEvent<HTMLButtonElement>) => {
    const btn = ref.current;
    if (btn) {
      const r = document.createElement("span");
      r.className = "ripple";
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      r.style.width = r.style.height = `${size}px`;
      r.style.left = `${e.clientX - rect.left - size / 2}px`;
      r.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(r);
      setTimeout(() => r.remove(), 600);
    }
    onClick?.();
  };

  return (
    <button ref={ref} className={`btn ${variant}`} onClick={handle} disabled={disabled} title={title}>
      {children}
    </button>
  );
}
