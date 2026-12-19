import Link from "next/link";
export const metadata = { title: "About" };
export default function Page() {
  return (
    <section className="copy">
      <div className="eyebrow">About VOID</div>
      <h1>Storage is personal.</h1>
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
      <Link className="cta" href="/docs#privacy">
        How VOID handles data →
      </Link>
    </section>
  );
}
