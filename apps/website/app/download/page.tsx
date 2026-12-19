import { latest, repo } from "../release";
import { Requirements } from "../shared";
import Link from "next/link";
export const metadata = { title: "Windows download" };
export const revalidate = 600;
export default async function Page() {
  const r = await latest();
  return (
    <section className="copy">
      <div className="eyebrow">Distribution / x64</div>
      <h1>VOID for Windows</h1>
      {r ? (
        <>
          <p>
            {r.tag} · {(r.asset.size / 1048576).toFixed(2)} MiB ·{" "}
            {new Date(r.date).toISOString().slice(0, 10)}
          </p>
          <a href={r.asset.browser_download_url} className="cta">
            Download Windows x64 installer
          </a>
          <h2>Release notes</h2>
          <p className="whitespace-pre-wrap">{r.notes}</p>
          <a href={repo + "/releases/tag/" + r.tag}>Open release on GitHub ↗</a>
        </>
      ) : (
        <>
          <p>
            We couldn’t verify a public Windows installer. If you have
            repository access, check GitHub Releases while signed in.
          </p>
          <a className="outline" href={repo + "/releases"}>
            Check GitHub Releases ↗
          </a>
        </>
      )}
      <h2>Requirements</h2>
      <Requirements />
      <h2>Installation</h2>
      <p>
        Verify the downloaded file against the release checksum, then run the
        installer for your Windows account. Launch VOID from Start and select a
        folder to scan.
      </p>
      <Link href="/docs">Read the installation guide →</Link>
    </section>
  );
}
