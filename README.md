# `lib-mjs`

#### license: GNU General Public License Version 3 ([`LICENSE`](LICENSE) — Free Software)
#### style & conventions: `lib-agent` (`src-mjs`, namespace prefix `libmjs_`)

Second-party `.mjs` libraries and utilities.

## Structure

- `src-mjs.dev/lib/arg/` — safe option extraction & CLI argument parsing ([`libmjs_arg.mjs`](src-mjs.dev/lib/arg/libmjs_arg.mjs))
- `src-mjs.dev/lib/internal/` — halting invariants ([`libmjs_invariant.mjs`](src-mjs.dev/lib/internal/libmjs_invariant.mjs))
- `src-mjs.dev/lib/is/` — type guards & argument formatting ([`libmjs_is.mjs`](src-mjs.dev/lib/is/libmjs_is.mjs))
- `src-mjs.dev/lib/host/` — isomorphic host/TTY/color/OS-paths/entrypoint detection ([`libmjs_env.mjs`](src-mjs.dev/lib/host/libmjs_env.mjs))
- `src-mjs.dev/lib/ansi/` — ANSI styling & Unicode box formatting ([`libmjs_ansi.mjs`](src-mjs.dev/lib/ansi/libmjs_ansi.mjs))
- `src-mjs.dev/lib/buffer/` — circular rolling buffer ([`libmjs_circular_buffer.mjs`](src-mjs.dev/lib/buffer/libmjs_circular_buffer.mjs), [`libmjs_CircularBuffer.mjs`](src-mjs.dev/lib/buffer/libmjs_CircularBuffer.mjs))
- `src-mjs.dev/lib/flow/` — async try/sleep & timing/formatting helpers ([`libmjs_flow.mjs`](src-mjs.dev/lib/flow/libmjs_flow.mjs))
- `src-mjs.dev/lib/str/` — string & filename normalization ([`libmjs_str.mjs`](src-mjs.dev/lib/str/libmjs_str.mjs))
- `src-mjs.dev/lib/fs/` — filesystem existence, metadata & recursive directory walker ([`libmjs_fs.mjs`](src-mjs.dev/lib/fs/libmjs_fs.mjs))
- `src-mjs.dev/lib/db/` — 1p `node:sqlite` database helpers ([`libmjs_sqlite.mjs`](src-mjs.dev/lib/db/libmjs_sqlite.mjs))
- `src-mjs.dev/lib/git/` — 1p `git` CLI repository helpers ([`libmjs_git.mjs`](src-mjs.dev/lib/git/libmjs_git.mjs))
- `src-mjs.dev/lib/identity/` — canonical structural object identity & equality ([`libmjs_object_identity.mjs`](src-mjs.dev/lib/identity/libmjs_object_identity.mjs))
- `src-mjs.dev/lib/runtime/` — single-instance script & Node runtime lock machinery ([`libmjs_single_instance.mjs`](src-mjs.dev/lib/runtime/libmjs_single_instance.mjs))
- `src-mjs.dev/lib/logger/` — `ChalkPack` 2p isomorphic logger ([`libmjs_logger.mjs`](src-mjs.dev/lib/logger/libmjs_logger.mjs), [`libmjs_ChalkPack.mjs`](src-mjs.dev/lib/logger/libmjs_ChalkPack.mjs), [`index.mjs`](src-mjs.dev/lib/logger/index.mjs))
- `src-mjs.dev/lib/tree/` — homogeneous metric/spatial ClusterTree with pluggable `Space` adapters (`scalar`, `string`, `box`, `vector`) ([`libmjs_cluster_space.mjs`](src-mjs.dev/lib/tree/libmjs_cluster_space.mjs), [`libmjs_cluster_tree.mjs`](src-mjs.dev/lib/tree/libmjs_cluster_tree.mjs), [`libmjs_ClusterTree.mjs`](src-mjs.dev/lib/tree/libmjs_ClusterTree.mjs))
- `src-mjs.testing/` — Node built-in behavioral test suites (`npm test`)
