# Development

Use Node 24, npm and current stable Rust. Windows builds require the MSVC x64 toolchain, Visual Studio C++ build tools, Windows SDK and WebView2. Each app owns its lockfile. Run commands from the indicated directory.

## apps/desktop

```sh
npm ci
npm test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm run tauri dev
```

On Windows, run `npm run tauri build -- --bundles nsis`. The setup file appears under `src-tauri/target/release/bundle/nsis`. On Linux the Rust library tests run independently. The executable host is Windows-only. With x86_64-w64-mingw32-gcc, windres, NSIS and the Rust x86_64-pc-windows-gnu target installed, use `npm run tauri build -- --target x86_64-pc-windows-gnu`. Cross-compilation cannot verify shell integration.

The website images capture the production React interface rendered in Chromium against an actual in-memory scan of the installed desktop dependencies. The capture harness supplied the scanner output through the IPC interface and omitted Windows drive information. To generate the data, run `cargo run --manifest-path src-tauri/Cargo.toml --example capture -- ABSOLUTE_FOLDER`. Never publish captures of personal paths.

## apps/website

```sh
npm ci
npm test
npm run build
npm start
```

From a second terminal in that directory run `npx playwright install chromium`, then `npm run test:browser`. The browser suite expects port 3000 and checks mobile, tablet and desktop layouts.

## Vercel

1. At [New Project](https://vercel.com/new) import Arhaan-Siddiquee/VOID. Grant Vercel read access to this private repository if prompted.
2. Set Root Directory to `apps/website`, Framework to Next.js and Node.js to 24.x. Keep the default output directory and use the checked-in vercel.json for install and build commands.
3. Select Deploy. No tokens or environment variables are required. Check the preview at /, /docs and /download. Production metadata uses VERCEL_PROJECT_PRODUCTION_URL.
4. Confirm the download in a signed-out browser after a public release. Private GitHub assets require membership. Never put a GitHub token in client code.

## Desktop integration suite

From apps/desktop, build the frontend, run `npx playwright install chromium` and `npm run test:ui`. The Vite preview binds to loopback. Playwright routes read and start calls to a Rust test executable in a temporary directory. It exercises the actual scanner and SQLite queries, verifies the map, duplicate groups, filtering, suggestions, history and preferences, and removes the test fixture. This test substitutes the IPC transport. Native drive discovery, Windows event delivery and Explorer integration require Windows checks.
