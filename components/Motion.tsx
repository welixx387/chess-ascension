"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const cards = ".panel,.studio-pane,.account-card,.opening-card,.home-tools a,.module,.home-free,.home-opening-link,.course-step,.home-levels li,.studio-brief article,.profile-results > section,.account-header,.home-section > h2,.home-facts li,.faq details,.page-title,.lesson-layout .prose,.footer-inner";
export default function Motion() {
  const path = usePathname();
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || !window.IntersectionObserver) return;
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver(entries => {
      let index = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (!motion.matches && entry.boundingClientRect.bottom > 0)
          entry.target.animate([{ opacity:.72, translate:"0 6px" },{opacity:1,translate:"0 0"}],
            {duration:180,delay:Math.min(index++,3)*16,easing:"cubic-bezier(.18,.8,.24,1)",fill:"backwards"});
      }
    }, { rootMargin:"0px 0px 32px" });
    function watch(el:Element) {
      if(seen.has(el)) return;
      seen.add(el); observer.observe(el);
    }
    document.querySelectorAll(cards).forEach(watch);
    const changes = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || node.closest(".board-frame, .recharts-wrapper")) continue;
        if(node.matches(cards)) watch(node);
        node.querySelectorAll(cards).forEach(watch);
      }
    });
    changes.observe(document.getElementById("main")!, {childList:true,subtree:true});
    let frame = 0;
    const track = (e: PointerEvent) => {
      if (motion.matches || e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
      const card = e.target.closest<HTMLElement>(".home-tools a,.opening-card,.account-card,.home-opening-link,.price,.course-step");
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!card.isConnected) return;
        const bounds = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX-bounds.left+"px");
        card.style.setProperty("--my", e.clientY-bounds.top+"px");
      });
    };
    document.addEventListener("pointermove",track,{passive:true});
    return () => { cancelAnimationFrame(frame); observer.disconnect(); changes.disconnect(); document.removeEventListener("pointermove",track); };
  }, [path]);
  return null;
}
