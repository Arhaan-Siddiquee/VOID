# Architecture

The Vite application invokes narrowly scoped Tauri commands. Rust runs blocking work off the webview thread. One mutex guards the active scan token. Atomic pause and cancellation checks run between entries and hash chunks. The scanner emits progress events. Drive discovery uses sysinfo. Explorer reveal accepts an indexed row ID and validates the path again.

A transaction appends one scans record and a tree of items to SQLite in WAL mode. The root has parent zero. Traversal accumulates descendant logical lengths and counts up a depth-first stack. An error or cancellation before commit rolls back. A depth cutoff of 256, an open-directory budget of 32, SQLite disk-backed temporary tables, a 16 MiB cache target per connection and 100-row pages constrain memory. WalkDir can buffer siblings in very deep trees. Query pages fetch one extra result to signal another page. Directory totals include descendants, so summing every folder would double count. Distribution uses files alone.

The optional second pass asks SQLite for repeated nonzero sizes. Batches of up to 32 candidates use one to eight Rayon workers and 256 KiB read buffers. Files must match indexed metadata and pass before/after checks. Grouping requires a matching size and full BLAKE3 digest. Savings assume one retained logical copy. This is a snapshot, not an atomic volume image. Hard links are counted per path. Zero-byte files are omitted from matching.

The walker rejects linked ancestors of the root, disables link following and skips detected Windows reparse points. Hashing rechecks ancestors and opens the final Windows component with FILE_FLAG_OPEN_REPARSE_POINT. These checks cannot eliminate concurrent filesystem races. Do not scan hostile, actively changing trees as a privileged user. VOID never requests elevated scanning permissions. Inaccessible files, non-Unicode paths and unsupported entries can produce incomplete coverage.

The map recursively partitions the longer axis near half of the visible weight. Filters and pagination renormalize area. Zero-size entries remain in the list. History comparisons use the same path and available page, so changes to exclusions or mounted media affect comparisons.

The independent website reads the unauthenticated GitHub latest release endpoint with ten-minute revalidation. Only an uploaded, nonempty, correctly named Windows x64 asset under the expected repository and stable tag becomes a direct download. A private repository, rate limit or network failure leaves the portal in release-status mode. No desktop data flows into the site.
