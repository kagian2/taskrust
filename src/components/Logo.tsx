/** TaskRust mark — liquid-glass tile with an activity pulse. Scales crisply at any size. */
export function Logo({ size = 30 }: { size?: number }) {
  const id = "tr-grad";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-label="TaskRust">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="hsl(var(--accent))" />
          <stop offset="1" stopColor="hsl(var(--accent2))" />
        </linearGradient>
        <linearGradient id={id + "-hi"} x1="50" y1="0" x2="50" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="28" fill={`url(#${id})`} />
      <rect x="4" y="4" width="92" height="92" rx="28" fill={`url(#${id}-hi)`} />
      <path
        d="M20 54 H40 L48.5 32 L57 72 L66 24 L73 54 H84"
        stroke="#fff"
        strokeWidth="7.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
