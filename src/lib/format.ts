export function bytes(n: number): string {
  if (n <= 0) return "0";
  const u = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const v = n / Math.pow(1024, i);
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
}

export function rate(n: number): string {
  return n < 1 ? "—" : `${bytes(n)}/s`;
}

export function pct(n: number): string {
  return `${n.toFixed(n >= 100 ? 0 : 1)}%`;
}

export function duration(secsAgo: number): string {
  if (secsAgo <= 0) return "—";
  const d = Math.floor(secsAgo / 86400);
  const h = Math.floor((secsAgo % 86400) / 3600);
  const m = Math.floor((secsAgo % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}
