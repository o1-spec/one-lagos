"use client";

import type { ChangeEvent } from "react";
import {
  END_MINUTES,
  START_MINUTES,
  TIMELINE_STOPS,
  formatMinutes,
  getActiveStopId,
  getPeriodLabel,
  minutesToProgress,
} from "@/lib/timeline";
import styles from "./StreetTimeline.module.css";

interface StreetTimelineProps {
  minutes: number;
  visible: boolean;
  onScrub: (minutes: number) => void;
  onSelectStop: (minutes: number) => void;
}

export function StreetTimeline({
  minutes,
  visible,
  onScrub,
  onSelectStop,
}: StreetTimelineProps) {
  const progress = minutesToProgress(minutes);
  const percent = progress * 100;
  const formattedTime = formatMinutes(minutes);
  const periodLabel = getPeriodLabel(minutes);
  const activeStopId = getActiveStopId(minutes);

  const handleRangeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextMinutes = Number(event.target.value);
    if (!Number.isNaN(nextMinutes)) {
      onScrub(nextMinutes);
    }
  };

  return (
    <nav
      className={styles.timelineDock}
      aria-label="Time of day timeline"
      aria-hidden={!visible}
      inert={!visible ? true : undefined}
    >
      <div className={styles.timelineInner}>
        {/* Scrubber track + accessible native range input */}
        <div className={styles.scrubberRow}>
          <div className={styles.trackVisual} aria-hidden="true">
            <div className={styles.trackRail} />
            <div
              className={styles.trackFill}
              style={{ width: `${percent}%` }}
            />
            {TIMELINE_STOPS.map((stop) => {
              const isPassed = minutes >= stop.minutes - 1;
              const isCurrent = activeStopId === stop.id;
              return (
                <span
                  key={stop.id}
                  className={`${styles.trackTick} ${
                    isPassed ? styles.trackTickPassed : ""
                  } ${isCurrent ? styles.trackTickCurrent : ""}`}
                  style={{ left: `${stop.positionPercent}%` }}
                />
              );
            })}
            <span
              className={styles.thumbVisual}
              style={{ left: `${percent}%` }}
            />
          </div>

          <input
            type="range"
            className={styles.rangeInput}
            min={START_MINUTES}
            max={END_MINUTES}
            step={5}
            value={Math.round(minutes)}
            onChange={handleRangeChange}
            aria-label="Scrub time of day on One Street, Lagos"
            aria-valuemin={START_MINUTES}
            aria-valuemax={END_MINUTES}
            aria-valuenow={Math.round(minutes)}
            aria-valuetext={`${formattedTime}, ${periodLabel}`}
          />
        </div>

        {/* Proportionally positioned clickable stops */}
        <div className={styles.stopsRow} role="group" aria-label="Times of day">
          {TIMELINE_STOPS.map((stop, index) => {
            const isActive = activeStopId === stop.id;
            const alignClass =
              index === 0
                ? styles.stopFirst
                : index === TIMELINE_STOPS.length - 1
                  ? styles.stopLast
                  : styles.stopMiddle;

            return (
              <button
                key={stop.id}
                type="button"
                className={`${styles.stopButton} ${alignClass} ${
                  isActive ? styles.stopActive : ""
                }`}
                style={{ left: `${stop.positionPercent}%` }}
                aria-pressed={isActive}
                onClick={() => onSelectStop(stop.minutes)}
              >
                <span className={styles.stopTimeDesktop}>{stop.timeLabel}</span>
                <span className={styles.stopTimeMobile}>{stop.shortTime}</span>
                <span className={styles.stopName}>{stop.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
