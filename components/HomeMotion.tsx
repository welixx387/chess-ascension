"use client";

import { useEffect, useRef } from "react";

export function HomeReveals() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const elements = document.querySelectorAll<HTMLElement>(".scroll-reveal");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.revealed = "true";
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    elements.forEach((element) => {
      if (element.getBoundingClientRect().top > window.innerHeight * 0.9) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);
  return null;
}

export function HeroScene() {
  const stage = useRef<HTMLDivElement>(null);

  return <div
    ref={stage}
    className="hero-stage"
    onPointerMove={(event) => {
      if (event.pointerType !== "mouse" || !stage.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const bounds = stage.current.getBoundingClientRect();
      stage.current.style.setProperty("--scene-x", ((event.clientX - bounds.left) / bounds.width - 0.5) * 13 + "px");
      stage.current.style.setProperty("--scene-y", ((event.clientY - bounds.top) / bounds.height - 0.5) * 10 + "px");
    }}
    onPointerLeave={() => {
      stage.current?.style.removeProperty("--scene-x");
      stage.current?.style.removeProperty("--scene-y");
    }}
  >
    <img className="hero-stage-image" src="/hero-stage.jpg" alt="" fetchPriority="high" decoding="async" />
  </div>;
}
