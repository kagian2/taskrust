import { useEffect, useRef } from "react";

interface Props {
  data: number[];
  color: string;      // CSS color e.g. "hsl(var(--c-cpu))"
  max?: number;       // y max, default 100
  height?: number;
  grid?: boolean;
}

/** Larger filled area chart with a subtle grid, for the Performance hero cards. */
export function Chart({ data, color, max = 100, height = 150, grid = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 300;
    const h = height;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const css = getComputedStyle(document.documentElement);
    const gridCol = `hsl(${css.getPropertyValue("--glass-brd").trim() || "0 0% 30%"})`;

    // grid
    if (grid) {
      ctx.strokeStyle = css.getPropertyValue("--glass-brd").trim() || "rgba(255,255,255,0.08)";
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        const x = (w / 6) * i;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      void gridCol;
    }

    if (data.length < 2) return;
    const n = data.length;
    const stepX = w / (n - 1);
    const y = (v: number) => h - 2 - (Math.min(v, max) / max) * (h - 6);

    // area
    ctx.beginPath();
    ctx.moveTo(0, h);
    data.forEach((v, i) => ctx.lineTo(i * stepX, y(v)));
    ctx.lineTo((n - 1) * stepX, h);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();

    // line
    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(i * stepX, y(v)) : ctx.moveTo(0, y(v))));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
  }, [data, color, max, height, grid]);

  return <canvas ref={ref} style={{ width: "100%", height, display: "block" }} />;
}
