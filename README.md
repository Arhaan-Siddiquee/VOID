# VOID
Visual Disk Intelligence — A powerful, local-first Windows storage analyzer.

VOID is a Windows utility built with Tauri 2, Rust, React, TypeScript and Tailwind. Select a drive or paste a local folder path for a read-only scan. Disk Speed Test can also measure throughput and latency with a temporary file or query Windows drive health. The index and optional BLAKE3 matching run on your PC. A separate Next.js site displays product information and discovers stable installers.

![Disk Map with a real dependency scan](apps/website/public/map.png)

[Windows releases](https://github.com/Arhaan-Siddiquee/VOID/releases) · [Windows checks](https://github.com/Arhaan-Siddiquee/VOID/actions/workflows/windows.yml) · [Website checks](https://github.com/Arhaan-Siddiquee/VOID/actions/workflows/site.yml)

### Before scanning

- Start with a small folder. For duplicates, enable content verification before starting. Compare paths before making changes in Explorer.
- Sizes are logical bytes. Hard links, sparse files and compressed files can make potential savings larger than physical savings.
- History is local and contains sensitive filenames. Large scans require free disk space. VOID skips inaccessible paths, reparse points and its own data folder.
- The initial build has no Authenticode signature or automatic updates. Access to releases follows repository visibility.

### Project guide

| Location | Purpose |
| --- | --- |
| [apps/desktop](apps/desktop) | Desktop webview and Windows host |
| [apps/website](apps/website) | Independent product website |
| [Installation](docs/installation.md) | Requirements, scanning and privacy |
| [Architecture](docs/architecture.md) | Data flow and constraints |
| [Development](docs/development.md) | Build, tests, screenshots and Vercel |
| [Releases](docs/releases.md) | Distribution, signatures and update channels |

MIT licensed. See [LICENSE](LICENSE).
