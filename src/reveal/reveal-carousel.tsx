"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type Slide = { name: string; content: ReactNode };

/**
 * Swipeable views on native scroll snap. Previous/next and marker buttons scroll the track; state follows the
 * scroll position, never the other way round. Three fixed views, so navigation stops at the ends.
 */
export function RevealCarousel({ label, slides }: { label: string; slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [settled, setSettled] = useState(0);
  const [status, setStatus] = useState("");
  const pending = useRef<number | null>(null);
  const prevButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const nearest = useCallback(() => {
    const el = track.current;
    if (!el) return 0;
    return Math.round(el.scrollLeft / el.clientWidth);
  }, []);

  const goTo = useCallback((index: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(slides.length - 1, index));
    pending.current = target;
    setCurrent(target);
    el.scrollTo({ left: target * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [slides.length]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (pending.current !== null || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setCurrent(nearest());
      });
    };
    const onSettle = () => {
      pending.current = null;
      const index = nearest();
      setCurrent(index);
      setSettled((previous) => {
        if (previous !== index) setStatus(`${slides[index].name}, view ${index + 1} of ${slides.length}`);
        return index;
      });
    };
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const supportsScrollEnd = "onscrollend" in window;
    const onScrollFallback = () => {
      clearTimeout(debounce);
      debounce = setTimeout(onSettle, 120);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    if (supportsScrollEnd) el.addEventListener("scrollend", onSettle);
    else el.addEventListener("scroll", onScrollFallback, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onSettle);
      el.removeEventListener("scroll", onScrollFallback);
      cancelAnimationFrame(frame);
      clearTimeout(debounce);
    };
  }, [nearest, slides]);

  // When a button disables itself while focused, move focus to the other one.
  useEffect(() => {
    if (settled === 0 && document.activeElement === prevButton.current) nextButton.current?.focus();
    if (settled === slides.length - 1 && document.activeElement === nextButton.current) prevButton.current?.focus();
  }, [settled, slides.length]);

  return (
    <section className="carousel" aria-roledescription="carousel" aria-label={label}>
      <div className="carousel-controls">
        <button ref={prevButton} type="button" onClick={() => goTo((pending.current ?? current) - 1)} disabled={settled === 0} aria-label="Previous view">
          ‹
        </button>
        <button ref={nextButton} type="button" onClick={() => goTo((pending.current ?? current) + 1)} disabled={settled === slides.length - 1} aria-label="Next view">
          ›
        </button>
      </div>
      <div ref={track} className="carousel-track" tabIndex={0} role="group" aria-label="Views">
        {slides.map((slide, i) => (
          <div key={slide.name} role="group" aria-roledescription="slide" aria-label={`${slide.name}, ${i + 1} of ${slides.length}`} className="carousel-slide">
            {slide.content}
          </div>
        ))}
      </div>
      <p className="visually-hidden" role="status" aria-live="polite">
        {status}
      </p>
      <nav className="carousel-markers" aria-label="Choose a view">
        {slides.map((slide, i) => (
          <button key={slide.name} type="button" aria-current={i === current ? "true" : undefined} onClick={() => goTo(i)}>
            {slide.name}
          </button>
        ))}
      </nav>
    </section>
  );
}
