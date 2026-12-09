"use client";
import { useEffect, useState } from "react";

/** Counts up once per browser session (motion.md §3, rule 4); afterwards shows the value. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || sessionStorage.getItem("dashboard-counted")) return;
    const start = performance.now();
    const delay = 120;
    const dur = 700;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start - delay) / dur));
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else sessionStorage.setItem("dashboard-counted", "1");
    };
    setShown(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}</>;
}
