"use client";

import { MutableRefObject, useCallback, useRef, useState } from "react";
import styles from "./TouchJoystick.module.css";

interface TouchJoystickProps {
  vectorRef: MutableRefObject<{ x: number; y: number }>;
  active: boolean;
}

const MAX_RADIUS = 38;

export function TouchJoystick({ vectorRef, active }: TouchJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_RADIUS) {
        dx = (dx / dist) * MAX_RADIUS;
        dy = (dy / dist) * MAX_RADIUS;
      }
      setKnob({ x: dx, y: dy });
      // Screen-up is negative dy -> forward (+y in joystick vector)
      vectorRef.current.x = dx / MAX_RADIUS;
      vectorRef.current.y = -dy / MAX_RADIUS;
    },
    [vectorRef]
  );

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    vectorRef.current.x = 0;
    vectorRef.current.y = 0;
  }, [vectorRef]);

  if (!active) return null;

  return (
    <div
      ref={padRef}
      className={styles.joystickBase}
      role="application"
      aria-label="Movement joystick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        updateFromPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromPoint(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      onPointerCancel={reset}
    >
      <div
        className={styles.joystickKnob}
        style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
      />
    </div>
  );
}
