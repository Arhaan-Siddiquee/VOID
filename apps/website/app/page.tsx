import Link from "next/link";
import { Action, Features, Requirements } from "./shared";
import { Preview } from "./preview";
export default function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">
            <i /> Windows storage analyzer
          </div>
          <h1>
            Where did <br />
            your space <br />
            <em>go?</em>
          </h1>
          <p>
            Turn a crowded drive into a map. Trace the biggest folders, compare
            identical files and review what’s worth keeping.
          </p>
          <Action />
          <Link className="learn" href="/docs">
            First scan guide →
          </Link>
        </div>
        <Preview />
      </section>
      <section>
        <div className="eyebrow">Inside VOID</div>
        <h2>From drive to file.</h2>
        <Features />
      </section>
      <section className="faq">
        <div>
          <div className="eyebrow">Getting started</div>
          <h2>Before you scan</h2>
          <Requirements />
        </div>
        <div>
          {[
            [
              "Does VOID delete files?",
              "No. VOID opens the selected location in Explorer. You make any changes there.",
            ],
            [
              "Can I scan an external drive?",
              "Yes. Choose a mounted Windows volume or enter a local folder path. Leave the drive connected until scanning finishes.",
            ],
            [
              "Why doesn’t the scan match Windows storage usage?",
              "VOID counts logical file sizes. Permissions, excluded paths, links, compression and reserved space can all affect the comparison.",
            ],
            [
              "Will it work offline?",
              "Yes. Scanning, comparisons and history run locally. Downloading the installer, installing a missing WebView2 runtime and checking for updates require a connection.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
