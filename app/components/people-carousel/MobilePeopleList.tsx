"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { clamp } from "@/app/utils/numbers";
import { SITE_PATHS } from "@/app/utils/routes";
import LandingFooter from "../LandingFooter";
import { PeopleCarouselCardSurface } from "./PeopleCarouselCard";
import type { PeopleCarouselItem } from "./items";
import { findMemberIndexByItemId, parseMemberSlugFromPath } from "./memberPaths";

export default function MobilePeopleList({ items }: { items: PeopleCarouselItem[] }) {
  const pathname = usePathname();
  const slug = parseMemberSlugFromPath(pathname);
  const selected = slug ? items[findMemberIndexByItemId(items, slug)] : undefined;
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const list = listRef.current;
    if (!scroll || !list) return;
    const cards = Array.from(list.querySelectorAll<HTMLButtonElement>("button"));
    scroll.scrollTop = 0;
    if (!cards.length) return;
    let frame = 0;
    let previousStart = 0;
    let previousEnd = -1;
    let zone = 0;
    let step = 1;
    let height = 0;
    let midpoint = 0;

    function paint() {
      frame = 0;
      const top = scroll!.scrollTop;
      const focus = top / step;
      const start = clamp(Math.floor((top - zone) / step) - 1, 0, cards.length - 1);
      const end = clamp(Math.ceil((top + height - zone) / step) + 1, 0, cards.length - 1);
      for (let i = previousStart; i <= previousEnd; i++) {
        if (i < start || i > end) cards[i].removeAttribute("style");
      }
      for (let i = start; i <= end; i++) {
        const center = zone + i * step - top;
        const fade = clamp((midpoint - center) / Math.max(midpoint, 1), 0, 1);
        const scale = 1 - Math.min(Math.abs(i - focus) * 0.12, 0.35);
        cards[i].style.transform = `scale(${scale})`;
        cards[i].style.opacity = String(1 - fade);
        cards[i].style.filter = fade > 0 ? `blur(${fade * 4}px)` : "none";
      }
      previousStart = start;
      previousEnd = end;
    }
    function measure() {
      height = scroll!.clientHeight;
      const first = cards[0];
      zone = first.offsetTop + first.offsetHeight / 2;
      step = cards.length > 1 ? cards[1].offsetTop - first.offsetTop : first.offsetHeight;
      midpoint = (height - scroll!.getBoundingClientRect().top) / 2;
      paint();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroll);
    observer.observe(cards[0]);
    scroll.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      scroll.removeEventListener("scroll", schedule);
    };
  }, [items]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected) {
      const card = listRef.current?.querySelector<HTMLButtonElement>(`[data-member="${selected.id}"]`);
      if (card && scrollRef.current && listRef.current) {
        const first = listRef.current.firstElementChild as HTMLElement;
        scrollRef.current.scrollTop = card.offsetTop - first.offsetTop;
      }
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selected]);

  function openProfile(item: PeopleCarouselItem) {
    window.history.pushState({ fromPeopleList: true }, "", item.memberHref);
  }

  function closeProfile() {
    if (window.history.state?.fromPeopleList) window.history.back();
    else window.history.replaceState(null, "", SITE_PATHS.people);
  }

  return (
    <>
      <div ref={scrollRef} className="mobile-people-scroll" aria-label="People">
        <div ref={listRef} className="mobile-people-list">
          {items.map((item) => (
            <button
              key={item.id}
              data-member={item.id}
              type="button"
              aria-label={`Expand ${item.name}`}
              className="mobile-people-card"
              onClick={() => openProfile(item)}
            >
              <span className="people-carousel-card__role">{item.role}</span>
              {item.committeeTitle && <span className="people-carousel-card__committee-label people-carousel-card__committee-label--compact">{item.committeeTitle}</span>}
              <span className="people-carousel-card__label">{item.name}</span>
            </button>
          ))}
          {!items.length && <p role="status">No matching people</p>}
        </div>
        <LandingFooter />
      </div>
      <dialog ref={dialogRef} className="mobile-people-profile" aria-label={selected?.name}
        onCancel={(event) => { event.preventDefault(); closeProfile(); }}
        onClick={(event) => { if (event.target === event.currentTarget) closeProfile(); }}>
        {selected && <div className="mobile-people-profile__panel">
          <PeopleCarouselCardSurface item={selected} className="people-carousel-card__surface people-carousel-expand__surface--open" />
          <button type="button" className="mobile-people-profile__close" aria-label="Close profile" onClick={closeProfile}>×</button>
        </div>}
      </dialog>
    </>
  );
}
