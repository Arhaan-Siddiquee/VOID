"use client";
import { useState } from "react";
import "./lander.css";
import "./inside.css";

export function Banner({
  label,
  title,
  accent,
}: {
  label: string;
  title: string;
  accent: string;
}) {
  const [pulse, setPulse] = useState(0);
  return (
    <section
      className="sky mast"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--drift",
          ((e.clientX - box.left) / box.width - 0.5) * 50 + "px",
        );
      }}
      onPointerLeave={(e) =>
        e.currentTarget.style.setProperty("--drift", "0px")
      }
      onPointerDown={() => setPulse((n) => n + 1)}
    >
      <div className="eyebrow">{label}</div>
      <h1>
        {title} <em>{accent}</em>
      </h1>
      <div className="tracks" aria-hidden="true">
        <svg key={pulse} viewBox="0 0 1000 120" preserveAspectRatio="none">
          {Array.from({ length: 31 }, (_, i) => (
            <ellipse
              key={i}
              cx="500"
              cy="115"
              rx={32 + i * 19}
              ry={6 + i * 3.4}
              fill="none"
              stroke="currentColor"
              strokeWidth={i % 5 === 0 ? 2 : 0.9}
              strokeDasharray={i % 4 === 0 ? "1 4" : "6 3 1 2"}
              style={{ animationDelay: i * 25 + "ms" }}
            />
          ))}
        </svg>
      </div>
    </section>
  );
}
export function Checksum({ hash }: { hash: string }) {
  const [label, set] = useState("Copy SHA-256");
  return (
    <div className="checksum">
      <code>{hash}</code>
      <button
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(hash);
            set("Copied ✓");
          } catch {
            set("Select the hash to copy");
          }
          setTimeout(() => set("Copy SHA-256"), 2400);
        }}
      >
        {label}
      </button>
    </div>
  );
}
