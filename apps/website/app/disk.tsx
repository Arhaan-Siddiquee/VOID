"use client";
import { Orbit } from "./brand";
import { useEffect, useRef, useState } from "react";

export default function Disk() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, set] = useState<boolean | null>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused === null) {
      set(reduce);
      return;
    }
    let w = 0,
      h = 0,
      id = 0,
      last = 0,
      t = 0,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      visible = false;
    const waves: { x: number; y: number; time: number }[] = [];
    const dots = Array.from({ length: innerWidth < 700 ? 8500 : 21000 }, () => {
      const band = Math.random(),
        r = 0.05 + 0.94 * band ** 1.28;
      return {
        r: r + 0.024 * Math.sin(70 * r) + Math.random() ** 3 * 0.055,
        a: Math.random() * Math.PI * 2,
        size: 0.55 + Math.random() * 1.65,
      };
    });
    let color = getComputedStyle(canvas).getPropertyValue("--dots");
    const theme = new MutationObserver(() => {
      color = getComputedStyle(canvas).getPropertyValue("--dots");
      if (!id && visible) draw(performance.now());
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    function draw(now: number) {
      id = 0;
      if (!visible) return;
      if (!paused) id = requestAnimationFrame(draw);
      if (!paused && now - last < 32) return;
      t += Math.min(50, now - last) * 0.001;
      last = now;
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      ctx.clearRect(0, 0, w, h);
      const cx = w * (0.5 + x * 0.024),
        cy = h * (0.49 + y * 0.035),
        rx = Math.max(w * 0.58, h * 0.98);
      ctx.fillStyle = color;
      while (waves.length && t - waves[0].time > 1.6) waves.shift();
      for (const d of dots) {
        const a = d.a + t * (0.07 + 0.32 * (1 - d.r)),
          r = d.r + 0.009 * Math.sin(a * 4 + d.r * 23 - t * 1.4);
        let px = cx + Math.cos(a) * r * rx,
          py = cy + Math.sin(a) * r * h * 0.455;
        for (const wave of waves) {
          const age = t - wave.time,
            delta = Math.hypot(px - wave.x, py - wave.y) - (w + h) * age * 0.43;
          if (Math.abs(delta) < 65)
            py -= Math.cos(delta * 0.024) * 26 * (1 - age / 1.6);
        }
        ctx.fillRect(px, py, d.size, d.size);
      }
    }
    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio, 1.5);
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (!id) draw(performance.now());
    }
    function move(e: PointerEvent) {
      tx = e.offsetX / w - 0.5;
      ty = e.offsetY / h - 0.5;
    }
    function ripple(e: MouseEvent) {
      if (paused) return;
      if (waves.length >= 3) waves.shift();
      waves.push({
        x: e.detail ? e.offsetX : w / 2,
        y: e.detail ? e.offsetY : h / 2,
        time: t,
      });
    }
    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !id) resize();
    });
    obs.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    canvas.onpointermove = move;
    canvas.onclick = ripple;
    canvas.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        canvas.click();
      }
    };
    return () => {
      cancelAnimationFrame(id);
      theme.disconnect();
      obs.disconnect();
      ro.disconnect();
      canvas.onpointermove = null;
      canvas.onclick = null;
      canvas.onkeydown = null;
    };
  }, [paused]);
  return (
    <div className="platter" data-still={paused}>
      <canvas
        ref={ref}
        tabIndex={0}
        role="button"
        aria-label="Send a ripple across the disk"
        aria-disabled={!!paused}
      />
      <span aria-hidden="true">
        <Orbit />
      </span>
      <button onClick={() => set(!paused)}>
        {paused ? "▷ Play motion" : "Ⅱ Pause motion"}
      </button>
      <small>{paused ? "VOID / WINDOWS" : "Tap the disk to ripple"}</small>
    </div>
  );
}
