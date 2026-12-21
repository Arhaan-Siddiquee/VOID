import { Banner } from "../banner";
export const metadata = { title: "Documentation" };
const guide = [
  [
    "install",
    "Install VOID",
    "Download the x64 installer from a verified GitHub release. From the download folder, run Get-FileHash .\\VOID_*_x64-setup.exe in PowerShell. Compare the SHA-256 with SHA256SUMS.txt for that release. Stop if it differs. Check the release notes for signing status before running setup. WebView2 may be installed if missing.",
  ],
  [
    "scan",
    "First scan",
    "Open Drives. Pick a mounted drive or type a full folder path such as D:\\Downloads and select Scan. In Settings you can exclude full paths, one per line. Pause between entries or cancel to discard unfinished results.",
  ],
  [
    "map",
    "Read the treemap",
    "Open Disk Map. Tile area is proportional to logical bytes in the current page of up to 100 entries. Blue tiles indicate folders in version 0.2. Hover to see a path, select a folder to drill down, or use the breadcrumb to return. Empty files appear only in the list.",
  ],
  [
    "duplicates",
    "Find duplicates",
    "Enable duplicate checks before scanning. Equal-size, nonempty files are read in full and grouped by BLAKE3 digest. Open a group to compare paths. Potential savings assume one retained copy and can overstate physical savings for hard links. Check the current files in Explorer before taking action.",
  ],
  [
    "speed",
    "Disk Speed Test · v0.2",
    "Choose a local drive in Disk Speed Test. Core Benchmark measures sequential reads and writes in MB/s. Latency Test times 256 random 4 KiB reads. These tests write one temporary file (64 MiB for latency, up to 1 GiB for throughput) and remove it on close. Leave at least 256 MiB extra free and keep the drive connected. Drive Health reads the Windows disk status and available reliability counters. Unsupported readings are unavailable.",
  ],
  [
    "help",
    "Troubleshooting",
    "If scanning skips items, check access rights and exclusions. Links, junctions and some cloud placeholders are skipped. Try a smaller local folder or reduce hashing workers on a slow drive. If the window is blank, repair WebView2. Uninstall through Windows Settings → Apps.",
  ],
  [
    "privacy",
    "Privacy and security",
    "Snapshots include full paths, timestamps, sizes, drive details and optional hashes in the local SQLite database under %LOCALAPPDATA%\\dev.arhaan.void. This database is not separately encrypted. Keep your Windows account secure. Close VOID before removing history.db and its -wal and -shm files to clear history. Preferences remain in WebView2 local storage. Update checks contact GitHub only in updater-enabled builds.",
  ],
];
export default function Page() {
  return (
    <>
      <Banner label="Field guide" title="Using" accent="VOID" />
      <section className="inside docs copy">
        <div className="index">
          {guide.map(([id, t]) => (
            <a href={"#" + id} key={id}>
              {t}
            </a>
          ))}
        </div>
        {guide.map(([id, t, b]) => (
          <div id={id} key={id}>
            <h2>
              <a href={"#" + id}>{t}</a>
            </h2>
            <p>{b}</p>
          </div>
        ))}
        <a className="cta" href="#content">
          Back to top ↑
        </a>
      </section>
    </>
  );
}
