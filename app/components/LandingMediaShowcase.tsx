"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { getDeferredMediaSrc, useInView } from "@/app/utils/useInView";
import {
  LANDING_MEDIA_FILM_ORDER,
  getLandingMediaFilm,
  promoteLandingMediaFilm,
  shouldLoadLandingMediaFilmSrc,
  type LandingMediaFilmId,
} from "./landingMediaModel";

function LandingMediaItem({
  filmId,
  featured,
  showcaseInView,
}: {
  filmId: LandingMediaFilmId;
  featured: boolean;
  showcaseInView: boolean;
}) {
  const film = getLandingMediaFilm(filmId);
  const shouldLoad = shouldLoadLandingMediaFilmSrc(featured, showcaseInView);
  const mediaSrc = getDeferredMediaSrc(film.src, shouldLoad);

  return (
    <div
      data-film={filmId}
      className={[
        "landing-media-item",
        featured ? "landing-media-item--main" : "landing-media-item--side",
      ].join(" ")}
    >
      <div
        className={[
          "landing-media-player",
          featured ? "landing-media-player--main" : "landing-media-player--side",
        ].join(" ")}
      >
        <video
          src={mediaSrc}
          poster={film.poster}
          controls={featured}
          playsInline
          preload={shouldLoad ? "metadata" : "none"}
          aria-label={`${film.label} film`}
          className="landing-media-player__video"
        />
      </div>
      <p className="landing-media-caption">{film.label}</p>
    </div>
  );
}

export default function LandingMediaShowcase() {
  const showcaseRef = useRef<HTMLDivElement>(null);
  const showcaseInView = useInView(showcaseRef, {
    rootMargin: "60% 0px",
    once: true,
  });
  const [order, setOrder] = useState(LANDING_MEDIA_FILM_ORDER);
  const [featuredId, ...sideIds] = order;

  const previousRects = useRef(new Map<string, DOMRect>());

  function promote(filmId: LandingMediaFilmId) {
    previousRects.current.clear();
    showcaseRef.current?.querySelectorAll<HTMLElement>("[data-film]").forEach((item) => {
      previousRects.current.set(item.dataset.film!, item.getBoundingClientRect());
    });
    setOrder((current) => promoteLandingMediaFilm(current, filmId));
  }

  useLayoutEffect(() => {
    if (!previousRects.current.size) return;
    const animations: Animation[] = [];
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      showcaseRef.current?.querySelectorAll<HTMLElement>("[data-film]").forEach((item) => {
        const before = previousRects.current.get(item.dataset.film!);
        const after = item.getBoundingClientRect();
        if (!before || !after.width || !after.height ||
            (before.left === after.left && before.top === after.top)) return;
        animations.push(item.animate([
          { transformOrigin: "top left", transform:
            `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width}, ${before.height / after.height})` },
          { transformOrigin: "top left", transform: "none" },
        ], { duration: 360, easing: "cubic-bezier(.22,1,.36,1)" }));
      });
    }
    previousRects.current.clear();
    return () => animations.forEach((animation) => animation.cancel());
  }, [order]);

  return (
    <div ref={showcaseRef} className="landing-media-showcase">
      <span className="sr-only" aria-live="polite">Featured film · {getLandingMediaFilm(featuredId).label}</span>
      <div className="landing-media-showcase__layout">
        <LandingMediaItem
          key={featuredId}
          filmId={featuredId}
          featured
          showcaseInView={showcaseInView}
        />
        <div
          className="landing-media-showcase__side"
          aria-label="Additional films"
        >
          {sideIds.map((filmId, slot) => (
            <button
              key={slot}
              type="button"
              className="landing-media-slot"
              onClick={() => promote(filmId)}
              aria-label={`Move ${getLandingMediaFilm(filmId).label} to the main player`}
            >
              <LandingMediaItem
                filmId={filmId}
                featured={false}
                showcaseInView={showcaseInView}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
