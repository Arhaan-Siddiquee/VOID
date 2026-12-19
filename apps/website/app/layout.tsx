import Link from "next/link";
import "./style.css";
import { repo } from "./release";
const title = "VOID — Visual Disk Intelligence for Windows";
const description =
  "Map your drives, inspect large files and find identical content locally on Windows.";
export const metadata = {
  metadataBase: new URL(
    "https://" +
      (process.env.VERCEL_PROJECT_PRODUCTION_URL || "localhost:3000"),
  ),
  title: { default: title, template: "%s · VOID" },
  description,
  icons: { icon: "/void.svg" },
  openGraph: {
    title,
    description,
    type: "website",
    images: [
      { url: "/map.png", width: 1300, height: 810, alt: "VOID Disk Map" },
    ],
  },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <header>
          <nav>
            <Link className="logo" href="/">
              <img src="/void.svg" alt="" />
              VOID
            </Link>
            <Link href="/features">Features</Link>
            <Link href="/docs">Docs</Link>
            <Link href="/about">About</Link>
            <Link className="outline" href="/download">
              Download
            </Link>
          </nav>
        </header>
        <main id="content">{children}</main>
        <footer>
          <Link className="logo" href="/">
            <img src="/void.svg" alt="" />
            VOID
          </Link>
          <span>Visual Disk Intelligence</span>
          <Link href="/docs#privacy">Privacy</Link>
          <a href={repo}>GitHub ↗</a>
        </footer>
      </body>
    </html>
  );
}
