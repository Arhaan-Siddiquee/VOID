"use client";
import { useState } from "react";
import { Copy, LayoutPanelLeft, Expand } from "lucide-react";
export function Preview() {
  const [map, set] = useState(true);
  const src = map ? "/map.png" : "/groups.png";
  return (
    <figure>
      <div className="frame">
        <div className="switch">
          <button aria-pressed={map} onClick={() => set(true)}>
            <LayoutPanelLeft />
            Disk map
          </button>
          <button aria-pressed={!map} onClick={() => set(false)}>
            <Copy />
            Duplicates
          </button>
          <a
            className="ml-auto"
            href={src}
            target="_blank"
            aria-label="View full screenshot"
          >
            <Expand />
          </a>
        </div>
        <img
          width="1300"
          height="810"
          src={src}
          alt={
            map
              ? "VOID treemap of installed development packages"
              : "VOID listing matching file groups and potential savings"
          }
        />
      </div>
      <figcaption>
        Desktop interface · Real scan of the project dependencies
      </figcaption>
    </figure>
  );
}
