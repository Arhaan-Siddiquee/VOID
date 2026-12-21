import { Theme } from "./theme";
import { Brand } from "./brand";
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {
          let theme;
          try { theme = localStorage.getItem('void-theme') } catch {}
          document.documentElement.dataset.theme =
            theme === 'dark' || theme === 'light' ? theme :
              matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        })()`,
          }}
        />
      </head>
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <header>
          <nav>
            <Brand />
            <Link href="/features">Features</Link>
            <Link href="/docs">Docs</Link>
            <Link href="/about">About</Link>
            <Theme />
            <Link className="outline" href="/download">
              Download
            </Link>
          </nav>
        </header>
        <main id="content">{children}</main>
        <footer>
          <Brand />
          <span>Visual Disk Intelligence</span>
          <Link href="/docs#privacy">Privacy</Link>
          <a href={repo}>GitHub ↗</a>
        </footer>
      </body>
    </html>
  );
}
