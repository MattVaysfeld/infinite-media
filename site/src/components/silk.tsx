"use client";

import { useEffect, useRef } from "react";
import { VIBE_COLOR } from "@/lib/media";
import { calmMotion, createSilk, paintCover, toColor, type Color } from "@/lib/silk";

const PLAIN: [Color, Color] = [[0.13, 0.47, 0.55], [0.05, 0.27, 0.35]];
const average = (colors: Color[]) =>
  colors[0].map((_, i) => colors.reduce((sum, c) => sum + c[i], 0) / colors.length) as Color;

function backdropColors(vibes: string[]): [Color, Color] {
  const colors = vibes.map((v) => toColor(VIBE_COLOR[v]));
  if (!colors.length) return PLAIN;
  return [
    average(colors.filter((_, i) => i % 2 === 0)),
    colors.length > 1
      ? average(colors.filter((_, i) => i % 2 === 1))
      : (colors[0].map((c, i) => c * 0.35 + PLAIN[1][i] * 0.65) as Color),
  ];
}

/** The moving background. Its colors follow the vibes, and it speeds up during a search. */
export function SilkBackdrop({ vibes, glow, busy }: { vibes: string[]; glow: number; busy: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const goal = useRef({ colors: PLAIN, glow, busy });
  const redraw = useRef<() => void>(null);

  useEffect(() => {
    goal.current = { colors: backdropColors(vibes), glow, busy };
    redraw.current?.();
  }, [vibes, glow, busy]);

  useEffect(() => {
    const draw = createSilk(canvas.current!);
    if (!draw) return;
    const calm = calmMotion();
    let [a, b] = goal.current.colors;
    let light = goal.current.glow;
    let [time, speed, last, frame] = [8, 0.07, 0, 0];

    const paint = () => {
      const scale = Math.min(devicePixelRatio || 1, 1.5) * 0.6;
      draw(Math.max(1, Math.round(innerWidth * scale)), Math.max(1, Math.round(innerHeight * scale)), {
        time, seed: 0, glow: light, backdrop: true, a, b,
      });
    };
    const settle = () => {
      if (!calm.matches) return;
      [a, b] = goal.current.colors;
      light = goal.current.glow;
      paint();
    };
    const tick = (now: number) => {
      const step = Math.min(0.05, (now - last) / 1000);
      const ease = 1 - Math.exp(-step * 2.6);
      const mix = (from: Color, to: Color) => from.map((v, i) => v + (to[i] - v) * ease) as Color;
      last = now;
      speed += ((goal.current.busy ? 0.9 : 0.07) - speed) * ease;
      time += step * speed;
      light += (goal.current.glow - light) * ease;
      a = mix(a, goal.current.colors[0]);
      b = mix(b, goal.current.colors[1]);
      paint();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (calm.matches) settle();
      else frame = requestAnimationFrame(tick);
    };
    redraw.current = settle;
    start();
    calm.addEventListener("change", start);
    addEventListener("resize", settle);
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = null;
      calm.removeEventListener("change", start);
      removeEventListener("resize", settle);
    };
  }, []);

  return <canvas ref={canvas} className="backdrop" aria-hidden="true" />;
}

/** Generated artwork for one title, in the colors of its vibes. It moves while its card is hovered. */
export function Cover({ id, vibes }: { id: string; vibes: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [first, second = first] = vibes;

  useEffect(() => {
    const target = canvas.current!;
    const card = target.parentElement!;
    const colors: [Color, Color] = [toColor(VIBE_COLOR[first]), toColor(VIBE_COLOR[second])];
    const seed = ([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) / 9973) * 60;
    let [time, last, frame] = [0, 0, 0];
    const paint = () => paintCover(target, colors, seed, time);
    const tick = (now: number) => {
      time += Math.min(0.05, last ? (now - last) / 1000 : 0) * 0.35;
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "touch" || calmMotion().matches) return;
      last = 0;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };
    const leave = () => cancelAnimationFrame(frame);
    const resize = new ResizeObserver(paint);
    resize.observe(target);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    return () => {
      leave();
      resize.disconnect();
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
    };
  }, [id, first, second]);

  return <canvas ref={canvas} className="cover" aria-hidden="true" />;
}
