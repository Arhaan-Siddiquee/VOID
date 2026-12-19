import { Features, Action } from "../shared";
export const metadata = { title: "Features" };
export default function Page() {
  return (
    <section>
      <div className="eyebrow">Toolbox</div>
      <h1>Explore your storage.</h1>
      <Features />
      <Action />
    </section>
  );
}
