import Disk from "./disk";
import "./lander.css";
import Link from "next/link";
import { Action, Features, Requirements } from "./shared";
import { Preview } from "./preview";
export default function Home() {
  return (
    <>
      <section className="sky">
        <h1>
          Where did your
          <br />
          <em>disk space go?</em>
        </h1>
        <p>
          Map your drives, spot duplicate files and find what’s taking up space.
          All on your Windows PC.
        </p>
        <div className="actions">
          <Action />
          <Link href="#tour">Explore VOID ↓</Link>
        </div>
        <Disk />
      </section>
      <section id="tour">
        <div className="eyebrow">Visual Disk Intelligence</div>
        <h2>Explore the desktop app.</h2>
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
              "Scans leave your files untouched. Speed and latency tests create and remove their own temporary file.",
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
