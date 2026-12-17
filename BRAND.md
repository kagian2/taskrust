# TaskRust — Brand

**Name:** TaskRust
**Tagline:** *See everything. Control everything.*
**Voice:** Fast, honest, no-nonsense. "Nothing hidden." Pro-grade but friendly.

## Logo
A liquid-glass squircle with a white **activity pulse** (heartbeat/monitor line) — live monitoring + speed.
- Scalable mark: `src/components/Logo.tsx` (inline SVG, themes with the active accent).
- Static assets: `src/assets/logo.svg`, `src/assets/logo.png`, full icon set in `src-tauri/icons/`.
- Source master: `src-tauri/icons/source.png` (1024², regenerate icons with `npm run tauri icon <png>`).

## Color
| Token | Value | Use |
|---|---|---|
| Accent (mint) | `hsl(146 90% 55%)` / `#3ee89a` | primary, pulse glow, graphs |
| Accent 2 (cyan) | `hsl(188 90% 56%)` / `#2dd4de` | gradient end |
| Glass tint | hue 210, runtime blur/opacity | panels |

Accent presets ship in-app: Mint (default), Ocean, Sunset, Grape, Mono, Rose. All swap the logo too.

## Type
Segoe UI Variable / system UI. Tabular numerals for all metrics.
