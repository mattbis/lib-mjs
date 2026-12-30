# `lib-mjs`

#### license: GNU General Public License Version 3 ([`LICENSE`](LICENSE) — Free Software)
#### style & conventions: `lib-agent` (`src-mjs`, namespace prefix `libmjs_`)

Second-party `.mjs` libraries and utilities.

## Structure

- `src-mjs.dev/lib/arg/` — safe option extraction ([`libmjs_arg.mjs`](src-mjs.dev/lib/arg/libmjs_arg.mjs))
- `src-mjs.dev/lib/internal/` — halting invariants ([`libmjs_invariant.mjs`](src-mjs.dev/lib/internal/libmjs_invariant.mjs))
- `src-mjs.dev/lib/is/` — type guards & argument formatting ([`libmjs_is.mjs`](src-mjs.dev/lib/is/libmjs_is.mjs))
- `src-mjs.dev/lib/host/` — isomorphic host/TTY/color detection ([`libmjs_env.mjs`](src-mjs.dev/lib/host/libmjs_env.mjs))
- `src-mjs.dev/lib/ansi/` — ANSI styling & Unicode box formatting ([`libmjs_ansi.mjs`](src-mjs.dev/lib/ansi/libmjs_ansi.mjs))
- `src-mjs.dev/lib/buffer/` — circular rolling buffer ([`libmjs_circular_buffer.mjs`](src-mjs.dev/lib/buffer/libmjs_circular_buffer.mjs), [`libmjs_CircularBuffer.mjs`](src-mjs.dev/lib/buffer/libmjs_CircularBuffer.mjs))
- `src-mjs.dev/lib/logger/` — `ChalkPack` 2p isomorphic logger ([`libmjs_logger.mjs`](src-mjs.dev/lib/logger/libmjs_logger.mjs), [`libmjs_ChalkPack.mjs`](src-mjs.dev/lib/logger/libmjs_ChalkPack.mjs), [`index.mjs`](src-mjs.dev/lib/logger/index.mjs))
- `src-mjs.testing/` — Node built-in behavioral test suites (`npm test`)
