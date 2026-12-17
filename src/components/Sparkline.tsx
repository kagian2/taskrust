import { useEffect, useRef } from "react";

interface Props {
  data: number[];
  max?: number;
  height?: number;
  /** CSS color, e.g. "hsl(var(--c-cpu))". Defaults to accent. */
  color?: string;
  fill?: boolean;
}

export function Sparkline({ data, max = 100, height = 40, color, fill = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 60;
    const h = height;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    if (data.length < 2) return;

    const css = getComputedStyle(document.documentElement);
    const col = color || `hsl(${css.getPropertyValue("--accent").trim()})`;

    const n = data.length;
    const stepX = w / (n - 1);
    const y = (v: number) => h - 2 - (Math.min(v, max) / max) * (h - 4);

    if (fill) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      data.forEach((v, i) => ctx.lineTo(i * stepX, y(v)));
      ctx.lineTo((n - 1) * stepX, h);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = col;
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(i * stepX, y(v)) : ctx.moveTo(0, y(v))));
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.stroke();
  }, [data, max, height, color, fill]);

  return <canvas ref={ref} style={{ width: "100%", height }} />;
}
