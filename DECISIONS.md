# Decisions

Log of small implementation decisions (PRD §0). One line each; ADRs in `docs/adr/` are for hard-to-reverse choices.

- 2026-12-17 · T01 · Defaults config: App. B keys keep their App. B names; composite rows are split into sub-keys, and keys added for numbers that live only in the PRD text carry their unit (`Pct` = percent so 5 means 5%, `Bps`, `Usdt`, `Sec`/`Ms`/`Min`/`H`, `Atr` = ATR multiple, `Bars`, `Frac` = fraction).
- 2026-12-17 · T01 · `rating.penalties` are stored as positive SR points that the rating subtracts (App. B writes them as −15, −10, …).
- 2026-12-17 · T01 · `reversal.weights` in App. B sum to 95, not 100; kept as written, because §10.7 says they are always normalised to 100 at runtime.
- 2026-12-17 · T01 · Vitest runs in the `node` environment by default (most tests are pure math); component tests opt in with a `// @vitest-environment jsdom` docblock.
- 2026-12-17 · T01 · Playwright drives the installed Google Chrome (`channel: "chrome"`) because the bundled Chromium does not support macOS 13; `PW_BUNDLED_CHROMIUM=1` switches back (CI, Docker).
- 2026-12-17 · T01 · shadcn/ui initialised with its current default preset (`base-nova`, Base UI primitives, `cn` package instead of clsx + tailwind-merge); dark theme forced via the `dark` class on `<html>`.
- 2026-12-17 · T01 · `turbopack.root` pinned to the project folder so a lockfile in a parent folder is never picked up.
