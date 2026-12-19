import {
  ArrowUpRight,
  ChartColumn,
  HardDrive,
  LayoutPanelLeft,
  Copy,
  FileSearch,
  LockKeyhole,
  Download,
} from "lucide-react";
import Link from "next/link";
import { latest } from "./release";
export async function Action() {
  const r = await latest();
  return r ? (
    <a className="cta" href={r.asset.browser_download_url}>
      <Download />
      Download for Windows
    </a>
  ) : (
    <Link href="/download" className="cta">
      Windows release status <ArrowUpRight />
    </Link>
  );
}
export function Features() {
  return (
    <div className="features">
      {(
        [
          [
            LayoutPanelLeft,
            "Read the map",
            "Each tile gets its share of the visible bytes. Follow one large folder down to individual files.",
          ],
          [
            Copy,
            "Compare the contents",
            "Opt in to compare equal-size files by their full BLAKE3 hashes, even when names differ.",
          ],
          [
            FileSearch,
            "Find the outliers",
            "Narrow the list by extension, size or name. Open Explorer at the exact location.",
          ],
          [
            ChartColumn,
            "Review old downloads",
            "Check large downloads, files untouched for months and partial transfers. You decide what to keep.",
          ],
          [
            HardDrive,
            "Compare snapshots",
            "See available capacity and compare indexed bytes across scans of the same location.",
          ],
          [
            LockKeyhole,
            "Keep paths on your PC",
            "SQLite history stays on your machine. No account, remote indexing or automatic deletion.",
          ],
        ] as const
      ).map(([Icon, title, body]) => (
        <div key={title}>
          <Icon />
          <h3>{title}</h3>
          <p>{body}</p>
        </div>
      ))}
    </div>
  );
}
export function Requirements() {
  return (
    <p>
      Windows 10 or 11 · x64 · Microsoft Edge WebView2 Runtime. Allow disk space
      for the local index, which grows with each scan.
    </p>
  );
}
