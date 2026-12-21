# Install and use VOID

Use Windows 10 or 11 x64 with Microsoft Edge WebView2. Setup may download a missing runtime. Normal scans use the current user's permissions.

1. Open [Releases](https://github.com/Arhaan-Siddiquee/VOID/releases) with a GitHub account that can read the repository.
2. Download the x64 setup executable. When a SHA256SUMS.txt file accompanies it, compare the value with PowerShell `Get-FileHash .\VOID_*_x64-setup.exe`. A matching checksum detects transfer errors. It does not establish publisher identity. The initial build is unsigned.
3. Run the trusted installer. Open VOID from Start. In Drives, enter a local folder path or choose a volume.
4. In Settings, enter full exclusion paths on separate lines. To find duplicates, enable the checkbox before scanning. More workers increase simultaneous reads. Try one on a mechanical disk.
5. Watch the file and byte counts. Cancellation discards the new snapshot. A blocked operating system read may delay the next pause or cancellation checkpoint.
6. Use Disk Map for a proportional view of each page and Large Files to filter by extension or MiB. Review skipped counts in Overview. In Scan History, choose a prior snapshot. Paths may since have moved.
7. Scans leave your files untouched. Open the location in Explorer and verify current contents and backups before changing anything.

## Storage and recovery

The unencrypted SQLite index in `%LOCALAPPDATA%\dev.arhaan.void\history.db` contains paths, sizes, times, drive details and optional hashes. The WebView stores preferences. Closing VOID and removing history.db together with any history.db-wal and history.db-shm permanently clears snapshots. Back them up first if needed. Windows Settings → Apps removes the program. Local data may remain.

For permission errors, choose a readable folder. For low disk space, use smaller scopes or clear obsolete history. Repair WebView2 if the window is blank.

## Disk Speed Test

Select a mounted local drive letter. Close other disk-heavy tasks for consistent results. Core Benchmark writes, flushes and reads 64, 256 or 1024 MiB in sequential 1 MiB blocks. Latency Test prepares 64 MiB and times 256 random 4 KiB reads. Both use a single outstanding request and bypass Windows file caching. Controller caches, USB adapters, other workloads and test size can still affect the results.

These tests require write access to the drive root or the Windows temporary directory on that drive. Keep 256 MiB free in addition to the test size. Cancel stops after the current operation. Windows removes the test file when the handle closes. Keep removable media connected until the test finishes.

Drive Health reads Windows disk status and any available reliability counters without writing a test file. Missing or restricted counters are unavailable. Wear indicates the reported percentage used. A healthy status does not guarantee that a drive will keep working. No results are uploaded.
