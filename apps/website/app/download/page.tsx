import { Banner, Checksum } from "../banner";
import verified from "../verified.json";
import { stable, latest, repo } from "../release";
import { Requirements } from "../shared";
import Link from "next/link";
export const metadata = { title: "Windows download" };
export const revalidate = 600;
export default async function Page() {
  const live = await latest();
  const r = live ?? stable(verified);
  return (
    <>
      <Banner label="Distribution / x64" title="VOID for" accent="Windows" />
      <section className="inside download copy">
        {r ? (
          <>
            <p>
              {r.tag} · {(r.asset.size / 1048576).toFixed(2)} MiB ·{" "}
              {new Date(r.date).toISOString().slice(0, 10)}
            </p>
            {!live && (
              <p>
                Last verified release · GitHub sign-in and repository access are
                required while distribution is private.
              </p>
            )}
            <a href={r.asset.browser_download_url} className="cta">
              Download Windows x64 installer
            </a>
            {r.asset.digest?.startsWith("sha256:") && (
              <Checksum hash={r.asset.digest.slice(7)} />
            )}
            <h2>Release notes</h2>
            <p className="whitespace-pre-wrap">{r.notes}</p>
            <a href={repo + "/releases/tag/" + r.tag}>
              Open release on GitHub ↗
            </a>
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
          installer for your Windows account. Launch VOID from Start and select
          a folder to scan.
        </p>
        <Link href="/docs">Read the installation guide →</Link>
      </section>
    </>
  );
}
