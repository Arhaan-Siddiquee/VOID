# Release operations

## Manual-update builds

Windows verification builds on windows-latest, runs Rust and map tests, bundles NSIS, installs in a temporary folder, checks for a responsive window and uninstalls. A successful run exposes the unsigned installer as a GitHub Actions artifact. This smoke test does not inspect WebView contents or guarantee hardware compatibility.

The initial release uses the run recorded in .github/first-release. For subsequent manual-update releases, increment the same version in package.json, package-lock.json, Cargo.toml, Cargo.lock and tauri.conf.json, add docs/VERSION.md and push to main. After Windows verification succeeds, run **Publish verified Windows build** with that run ID. The workflow checks provenance and creates a vVERSION tag on the verified commit with the exact tested NSIS installer and SHA256SUMS.txt. It will not overwrite an existing release. Do not use this workflow after moving to the signed channel.

## Signed Tauri updater

An update signature verifies the updater payload. Windows Authenticode publisher signing is separate and requires its own certificate. No private key or signing certificate is included.

1. Use a public HTTPS distribution location. The included workflow requires this repository's releases to be public. Keeping the source private requires a separate public distribution repository and corresponding changes to the website, updater endpoint and publication workflow.
2. From apps/desktop, run `npm run tauri signer generate -- -w "$HOME/.tauri/void.key"` using PowerShell. Choose a strong password and keep an encrypted offline backup outside the repository. Never commit or send private key material in chat.
3. Under GitHub Settings → Secrets and variables → Actions, set repository variable TAURI_SIGNING_PUBLIC_KEY to the full contents of the .pub file. Store the private key file contents and password as secrets TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD.
4. Bump the version as above. Run **Signed update draft** on main. It enables the updater, embeds the public key and HTTPS latest.json endpoint, and requests updater artifacts. Verify that the draft has the NSIS executable, its signature and latest.json with a windows-x86_64 platform and matching URLs. Review release notes and validate the installer in a fresh Windows VM before publishing.
5. Install the first updater-enabled build manually. In a staging channel, check a later signed version through Settings → Check for updates and confirm installation. Test rejection of a modified artifact before production rollout. Keep signing credentials stable across versions.

No signing secrets are needed for ordinary CI, scanning or the website. Keep secrets scoped to trusted branches. When anonymous release lookup fails, the download page shows a pinned, previously verified release with a repository access notice. After a private release, copy the verified JSON from Check published installer into apps/website/app/verified.json and add the published release notes as body. Remove the pinned record if withdrawing a build.
