import { Preview } from "../preview";
import { Banner } from "../banner";
import { Features, Action } from "../shared";
export const metadata = { title: "Features" };
export default function Page() {
  return (
    <>
      <Banner label="Toolbox" title="Explore your" accent="storage." />
      <section className="inside tools-page">
        <Features />
        <div className="showcase">
          <Preview />
          <Action />
        </div>
      </section>
    </>
  );
}
