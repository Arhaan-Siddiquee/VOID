# Install and use VOID

Use Windows 10 or 11 x64 with Microsoft Edge WebView2. Setup may download a missing runtime. Normal scans use the current user's permissions.

1. Open [Releases](https://github.com/Arhaan-Siddiquee/VOID/releases) with a GitHub account that can read the repository.
2. Download the x64 setup executable. When a SHA256SUMS.txt file accompanies it, compare the value with PowerShell `Get-FileHash .\VOID_*_x64-setup.exe`. A matching checksum detects transfer errors. It does not establish publisher identity. The initial build is unsigned.
3. Run the trusted installer. Open VOID from Start. In Drives, enter a local folder path or choose a volume.
4. In Settings, enter full exclusion paths on separate lines. To find duplicates, enable the checkbox before scanning. More workers increase simultaneous reads. Try one on a mechanical disk.
5. Watch the file and byte counts. Cancellation discards the new snapshot. A blocked operating system read may delay the next pause or cancellation checkpoint.
6. Use Disk Map for a proportional view of each page and Large Files to filter by extension or MiB. Review skipped counts in Overview. In Scan History, choose a prior snapshot. Paths may since have moved.
7. VOID cannot delete files. Open the location in Explorer and verify current contents and backups before changing anything.

## Storage and recovery

The unencrypted SQLite index in `%LOCALAPPDATA%\dev.arhaan.void\history.db` contains paths, sizes, times, drive details and optional hashes. The WebView stores preferences. Closing VOID and removing history.db together with any history.db-wal and history.db-shm permanently clears snapshots. Back them up first if needed. Windows Settings → Apps removes the program. Local data may remain.

For permission errors, choose a readable folder. For low disk space, use smaller scopes or clear obsolete history. Repair WebView2 if the window is blank. SMART telemetry is unavailable. No health status is inferred from free space.
