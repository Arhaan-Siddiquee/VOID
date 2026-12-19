import { Banner } from "../banner";
import Link from "next/link";
export const metadata = { title: "About" };
export default function Page() {
  return (
    <>
      <Banner label="About VOID" title="Storage is" accent="personal." />
      <section className="inside about copy">
        <p>
          A build cache and a family video can take up the same amount of space.
          Only you know which one matters.
        </p>
        <p>
          VOID gives you a way to inspect both. Rust walks your folders, SQLite
          stores the results locally and a desktop interface puts each file in
          context. You can disconnect from the internet and still run the entire
          analysis.
        </p>
        <details>
          <summary>What stays on my computer?</summary>
          <p>
            Scan history includes file paths, sizes, dates and any duplicate
            hashes. VOID keeps this information in a local SQLite database.
          </p>
        </details>
        <details>
          <summary>Can VOID change my files?</summary>
          <p>
            VOID opens the selected location in Explorer. You decide whether to
            move or delete anything there.
          </p>
        </details>
        <Link className="cta" href="/docs#privacy">
          How VOID handles data →
        </Link>
      </section>
    </>
  );
}
