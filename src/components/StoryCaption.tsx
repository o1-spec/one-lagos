"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { CHARACTER_STORIES, StoryId } from "@/lib/stories";
import { StopId, TIMELINE_STOPS } from "@/lib/timeline";
import styles from "./StoryCaption.module.css";

interface StoryCaptionProps {
  storyId: StoryId;
  stopId: StopId;
  prefersReducedMotion: boolean;
  onClose: () => void;
}

export function StoryCaption({
  storyId,
  stopId,
  prefersReducedMotion,
  onClose,
}: StoryCaptionProps) {
  const cardRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const prevStopRef = useRef<StopId>(stopId);

  const story = CHARACTER_STORIES[storyId];
  const stopMeta =
    TIMELINE_STOPS.find((s) => s.id === stopId) ?? TIMELINE_STOPS[0];
  const caption = story.captions[stopId];

  // Brief card entrance when opened or switched between stories
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    if (prefersReducedMotion) {
      gsap.set(card, { opacity: 1, y: 0 });
      return;
    }

    const tween = gsap.fromTo(
      card,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.28, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [storyId, prefersReducedMotion]);

  // Short fade when caption updates at a new named stop (instant with reduced motion)
  useEffect(() => {
    if (prevStopRef.current === stopId) return;
    prevStopRef.current = stopId;

    const textEl = textRef.current;
    if (!textEl || prefersReducedMotion) return;

    const tween = gsap.fromTo(
      textEl,
      { opacity: 0 },
      { opacity: 1, duration: 0.24, ease: "power1.out" }
    );
    return () => {
      tween.kill();
    };
  }, [stopId, prefersReducedMotion]);

  const positionClass =
    storyId === "barber" ? styles.anchorBarber : styles.anchorSuya;

  return (
    <aside
      id="story-caption-panel"
      ref={cardRef}
      className={`${styles.card} ${positionClass}`}
      aria-label={`${story.placeName} story`}
      aria-live="polite"
    >
      <div className={styles.header}>
        <div className={styles.meta}>
          <h2 className={styles.placeName}>{story.placeName}</h2>
          <span className={styles.stopTag}>
            {stopMeta.timeLabel} · {stopMeta.label}
          </span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          aria-label={`Close ${story.placeName} story`}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      <p ref={textRef} className={styles.caption}>
        {caption}
      </p>
    </aside>
  );
}
