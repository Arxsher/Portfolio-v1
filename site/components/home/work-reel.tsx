"use client";

// Home "work" on phones: there is no hover to bring up the project card, so
// the card comes to you. It scrolls up into the middle of the screen and
// stays there (a sticky, screen-tall box in a tall track) while the scroll
// rolls it through the projects, one at a time: the same drum of glyphs,
// rolling counter and cross-fading text as the desktop card
// (components/project-preview.tsx), driven by the scroll instead of the
// pointer. Each project rests for most of its stretch and the roll to the
// next happens in between, so wherever the scroll stops, one project shows
// cleanly. Then the pin lets go and the section scrolls on.
//
// The card is a link to the project on show. Only on touch screens without
// reduced motion (see .work-reel in globals.css); everywhere else the rows
// with their hover card are shown instead, and this stays hidden.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "@/components/icons";
import { clamp, lerp, smoothstep } from "@/components/lab/hooks";
import { ProjectIcon } from "@/components/project-icons";
import { DIGIT_H, DOTS, DigitColumn, GLOW, MetaLine, R, STEP, Tags, type ProjectPreview } from "@/components/project-preview";

/** Of each project's stretch of scroll, the share it rests (the rest rolls to the next). */
const REST = 0.55;

export function WorkReel({ items, total = items.length }: { items: ProjectPreview[]; total?: number }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    const card = cardRef.current;
    if (!track || !card) return;
    const media = matchMedia("(hover: none) and (prefers-reduced-motion: no-preference)");
    const solid = Array.from(card.querySelectorAll<HTMLElement>("[data-solid]"));
    const faint = Array.from(card.querySelectorAll<HTMLElement>("[data-faint]"));
    const blocks = Array.from(card.querySelectorAll<HTMLElement>("[data-block]"));
    const bars = Array.from(card.querySelectorAll<HTMLElement>("[data-bar]"));
    const units = card.querySelector<HTMLElement>('[data-digits="units"]');
    const tens = card.querySelector<HTMLElement>('[data-digits="tens"]');
    const textBox = card.querySelector<HTMLElement>("[data-textbox]");
    const last = Math.max(1, items.length - 1);
    let heights: number[] = [];
    let raf = 0;
    let drawn = -1;
    let shown = 0;

    const measure = () => {
      heights = blocks.map((block) => block.offsetHeight);
      drawn = -1;
    };

    const write = (reel: number) => {
      for (let i = 0; i < solid.length; i++) {
        const angle = (i - reel) * STEP;
        if (Math.abs(angle) > 1.7) {
          solid[i].style.visibility = "hidden";
          faint[i].style.visibility = "hidden";
          continue;
        }
        const c = Math.cos(angle);
        const size = 0.6 + 0.4 * c;
        const transform = `translate3d(0, ${(R * Math.sin(angle)).toFixed(2)}px, 0) scale(${size.toFixed(4)}, ${(size * c).toFixed(4)})`;
        solid[i].style.visibility = "visible";
        solid[i].style.transform = transform;
        faint[i].style.visibility = "visible";
        faint[i].style.transform = transform;
        faint[i].style.opacity = (0.6 * c * c).toFixed(3);
      }
      // the counter: 1-based, the units carry into the tens
      const value = reel + 1;
      const u = value - 10 * Math.floor(value / 10);
      const t = Math.floor(value / 10) + smoothstep(9, 10, u);
      if (units) units.style.transform = `translate3d(0, ${(-u * DIGIT_H).toFixed(2)}px, 0)`;
      if (tens) tens.style.transform = `translate3d(0, ${(-(t % 10) * DIGIT_H).toFixed(2)}px, 0)`;
      for (let i = 0; i < blocks.length; i++) {
        const d = i - reel;
        const distance = Math.abs(d);
        const block = blocks[i];
        if (distance >= 0.999) {
          block.style.visibility = "hidden";
          continue;
        }
        block.style.visibility = "visible";
        block.style.opacity = (1 - smoothstep(0.25, 0.75, distance)).toFixed(3);
        block.style.transform = `translate3d(0, ${(d * 14).toFixed(2)}px, 0)`;
        block.style.filter = distance > 0.1 ? `blur(${((distance - 0.1) * 6).toFixed(2)}px)` : "none";
      }
      for (let i = 0; i < bars.length; i++) bars[i].style.transform = `scaleX(${clamp(reel - i + 1).toFixed(3)})`;
      if (textBox && heights.length) {
        const low = clamp(Math.floor(reel), 0, heights.length - 1);
        const high = Math.min(low + 1, heights.length - 1);
        textBox.style.height = `${lerp(heights[low], heights[high], clamp(reel - low)).toFixed(1)}px`;
      }
    };

    const frame = () => {
      raf = 0;
      const V = window.innerHeight;
      const pin = Math.max(1, track.offsetHeight - V);
      const q = clamp(-track.getBoundingClientRect().top / pin) * last;
      // rest on each project, roll in between
      const base = Math.min(Math.floor(q), last - 1);
      const reel = base + smoothstep(REST / 2, 1 - REST / 2, q - base);
      if (Math.abs(reel - drawn) > 0.0005) {
        drawn = reel;
        write(reel);
      }
      const near = Math.round(reel);
      if (near !== shown) {
        shown = near;
        setIndex(near);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    let on = false;
    const apply = () => {
      const active = media.matches;
      if (active === on) return;
      on = active;
      // the page's scroll effect follows the card while it is pinned (see scroll-fx.tsx)
      card.toggleAttribute("data-fx-target", active);
      if (active) {
        measure();
        frame();
        window.addEventListener("scroll", schedule, { passive: true });
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener("scroll", schedule);
      }
    };
    const onResize = () => {
      if (!on) return;
      measure();
      schedule();
    };
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      media.removeEventListener("change", apply);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", schedule);
    };
  }, [items.length]);

  const current = items[index] ?? items[0];
  return (
    <div ref={trackRef} className="work-reel work-track relative" style={{ "--reel-n": items.length } as React.CSSProperties}>
      <div className="sticky top-0 flex h-[100svh] items-center justify-center">
        <Link
          ref={cardRef}
          href={current?.href ?? "/projects/"}
          aria-label={current ? `${current.name}: ${current.tagline}` : undefined}
          className="block w-full max-w-[360px] rounded-[20px] bg-float shadow-float select-none focus-ring active:scale-[0.985] transition-transform duration-150 ease-out"
        >
          <div className="relative m-1.5 h-[156px] overflow-hidden rounded-[15px] bg-tile dark:bg-background">
            <div className="absolute inset-0" style={DOTS} />
            <div className="absolute inset-0" style={GLOW} />
            <p className="absolute top-2.5 left-3 flex items-center text-[11px] text-tertiary tabular-nums">
              <DigitColumn part="tens" digits={10} />
              <DigitColumn part="units" digits={11} />
              <span className="ms-1 opacity-60">/ {String(total).padStart(2, "0")}</span>
            </p>
            <div className="absolute inset-0">
              {items.map((item) => (
                <span
                  key={item.slug}
                  data-faint=""
                  className="absolute top-1/2 left-1/2 -mt-[17px] -ml-[17px] size-[34px] text-tertiary"
                  style={{ visibility: "hidden" }}
                >
                  <ProjectIcon slug={item.slug} className="size-full" />
                </span>
              ))}
            </div>
            <div className="absolute top-1/2 left-1/2 -mt-[38px] -ml-[38px] size-[76px] overflow-hidden rounded-[22px] bg-float shadow-lift dark:shadow-[0_0_0_1px_var(--edge-firm),0_10px_24px_-10px_rgb(0_0_0/0.7)]">
              {items.map((item) => (
                <span
                  key={item.slug}
                  data-solid=""
                  className="absolute top-1/2 left-1/2 -mt-[17px] -ml-[17px] size-[34px] text-primary brightness-[.82] dark:brightness-100"
                  style={{ visibility: "hidden" }}
                >
                  <ProjectIcon slug={item.slug} className="size-full" />
                </span>
              ))}
            </div>
          </div>
          <div data-textbox="" className="relative overflow-hidden">
            {items.map((item, i) => (
              <div
                key={item.slug}
                data-block=""
                data-live={i === index || undefined}
                aria-hidden={i !== index || undefined}
                className="absolute inset-x-0 top-0 px-4 pt-2.5 pb-3"
                style={{ visibility: i === 0 ? "visible" : "hidden" }}
              >
                <p className="text-[16px]/[1.4] font-medium text-primary">{item.name}</p>
                <p className="text-[14px]/[1.45] text-secondary">{item.tagline}</p>
                <MetaLine meta={item.meta} className="mt-2" />
                <p className="mt-1 line-clamp-3 text-[13.5px]/[1.5] text-pretty text-body">{item.description}</p>
                <Tags tags={item.tags} className="mt-2.5" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 px-4 pt-1 pb-4">
            <span aria-hidden="true" className="flex items-center gap-1">
              {items.map((item) => (
                <span key={item.slug} className="h-[3px] w-4 overflow-hidden rounded-full bg-well">
                  <span data-bar="" className="block h-full origin-left rounded-full bg-tertiary" style={{ transform: "scaleX(0)" }} />
                </span>
              ))}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[13px] text-secondary">
              View project
              <ChevronRight size={13} className="text-tertiary" />
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
