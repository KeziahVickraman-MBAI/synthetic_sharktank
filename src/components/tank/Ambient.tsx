"use client";
// The water: slow plankton on a canvas and faint light rays from the top (DESIGN.md section 7).
// Fixed behind everything, never interactive, stops for people who prefer reduced motion.
import { useEffect, useRef } from "react";

export default function Ambient({ density = 56 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const specks = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.2,
      rise: 0.004 + Math.random() * 0.01, // share of the screen height per second
      sway: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.26,
    }));

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of specks) {
        s.y -= s.rise * dt;
        if (s.y < -0.02) {
          s.y = 1.02;
          s.x = Math.random();
        }
        const x = (s.x + Math.sin(t * 0.0002 + s.sway) * 0.012) * w;
        ctx.beginPath();
        ctx.arc(x, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(190, 232, 255, ${s.alpha})`;
        ctx.fill();
      }
    };
    let last = performance.now();
    const loop = (now: number) => {
      draw(now, Math.min(0.1, (now - last) / 1000));
      last = now;
      raf = requestAnimationFrame(loop);
    };
    resize();
    window.addEventListener("resize", resize);
    if (still) draw(0, 0);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [density]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      <div className="dt-rays" />
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
