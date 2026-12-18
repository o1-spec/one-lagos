"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  CITY_OBSTACLES,
  CITY_ROADS,
  NEIGHBOURHOODS,
  NEIGHBOURHOOD_LIST,
  NeighbourhoodId,
  PlayRole,
} from "./street3d/cityData";
import styles from "./CityMapOpening.module.css";

interface CityMapOpeningProps {
  selectedId: NeighbourhoodId;
  playRole: PlayRole;
  visible: boolean;
  zooming: boolean;
  muted: boolean;
  prefersReducedMotion: boolean;
  onSelectNeighbourhood: (id: NeighbourhoodId) => void;
  onSelectRole: (role: PlayRole) => void;
  onToggleMute: () => void;
  onStartGame: () => void;
}

const VIEW_MIN_X = -56;
const VIEW_MIN_Z = -52;
const VIEW_W = 128;
const VIEW_H = 72;

export function CityMapOpening({
  selectedId,
  playRole,
  visible,
  zooming,
  muted,
  prefersReducedMotion,
  onSelectNeighbourhood,
  onSelectRole,
  onToggleMute,
  onStartGame,
}: CityMapOpeningProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const selected = NEIGHBOURHOODS[selectedId];

  // Zoom smoothly toward the selected neighbourhood when Start Game is pressed
  useEffect(() => {
    const svg = svgRef.current;
    const wrap = wrapRef.current;
    if (!svg || !wrap) return;

    if (zooming) {
      const originX = ((selected.mapFocus.x - VIEW_MIN_X) / VIEW_W) * 100;
      const originY = ((selected.mapFocus.z - VIEW_MIN_Z) / VIEW_H) * 100;
      svg.style.transformOrigin = `${originX}% ${originY}%`;

      if (prefersReducedMotion) {
        gsap.set(wrap, { autoAlpha: 0 });
        return;
      }

      const tl = gsap.timeline();
      tl.to(svg, { scale: 2.5, duration: 0.72, ease: "power3.inOut" }, 0).to(
        wrap,
        { autoAlpha: 0, duration: 0.45, ease: "power2.in" },
        0.32
      );
      return () => {
        tl.kill();
      };
    }

    if (visible) {
      gsap.set(svg, { scale: 1 });
      if (prefersReducedMotion) {
        gsap.set(wrap, { autoAlpha: 1 });
      } else {
        gsap.to(wrap, { autoAlpha: 1, duration: 0.4, ease: "power2.out" });
      }
    }
  }, [zooming, visible, selected.mapFocus.x, selected.mapFocus.z, prefersReducedMotion]);

  return (
    <section
      ref={wrapRef}
      className={styles.mapStage}
      aria-label="One Street, Lagos City Map"
      aria-hidden={!visible}
      inert={!visible ? true : undefined}
    >
      {/* Illustrated Cartographic SVG Map matching the exact 3D cityData coordinates */}
      <svg
        ref={svgRef}
        className={styles.mapSvg}
        viewBox={`${VIEW_MIN_X} ${VIEW_MIN_Z} ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated map of One Street, Lagos showing Market Junction, Residential Blocks, Lagoon Road, the Lagoon, and bridges"
      >
        {/* Warm sand landmass */}
        <rect
          x={VIEW_MIN_X}
          y={VIEW_MIN_Z}
          width={VIEW_W}
          height={VIEW_H}
          fill="#D8B894"
        />

        {/* Subtle cartographic contour grid */}
        {[-40, -20, 0, 20, 40].map((gx) => (
          <line
            key={`gx-${gx}`}
            x1={gx}
            y1={VIEW_MIN_Z}
            x2={gx}
            y2={VIEW_MIN_Z + VIEW_H}
            stroke="#142B29"
            strokeOpacity={0.07}
            strokeWidth={0.22}
          />
        ))}
        {[-40, -20, 0].map((gz) => (
          <line
            key={`gz-${gz}`}
            x1={VIEW_MIN_X}
            y1={gz}
            x2={VIEW_MIN_X + VIEW_W}
            y2={gz}
            stroke="#142B29"
            strokeOpacity={0.07}
            strokeWidth={0.22}
          />
        ))}

        {/* Deep petrol-teal Lagos Lagoon along eastern waterfront (x > 41.5) */}
        <path
          d="M 41.5 -54 L 74 -54 L 74 22 L 41.5 22 Q 40.5 6 41.5 -10 Q 42.2 -26 41.5 -54 Z"
          fill="#174F4B"
        />
        {/* Lagoon shoreline waves / contour lines */}
        <path
          d="M 44.5 -52 Q 43.2 -24 44.8 18"
          fill="none"
          stroke="#FFF1D6"
          strokeOpacity={0.2}
          strokeWidth={0.35}
        />
        <path
          d="M 49 -52 Q 47.4 -20 49.4 18"
          fill="none"
          stroke="#FFF1D6"
          strokeOpacity={0.14}
          strokeWidth={0.3}
        />
        <text
          x={57.5}
          y={-8}
          fill="#FFF1D6"
          fillOpacity={0.52}
          fontSize={3.1}
          fontWeight={700}
          letterSpacing={0.9}
          textAnchor="middle"
          transform="rotate(-90 57.5 -8)"
        >
          LAGOS LAGOON
        </text>

        {/* Lagoon Bridge spanning across the water at z = -44 */}
        <line
          x1={37}
          y1={-44}
          x2={74}
          y2={-44}
          stroke="#C96750"
          strokeWidth={4.2}
        />
        <line
          x1={37}
          y1={-44}
          x2={74}
          y2={-44}
          stroke="#FFF1D6"
          strokeWidth={0.5}
          strokeDasharray="2.2 1.8"
        />
        {/* Secondary southern bridge span */}
        <line
          x1={39}
          y1={-28}
          x2={74}
          y2={-28}
          stroke="#C96750"
          strokeWidth={3.2}
          strokeOpacity={0.82}
        />

        {/* Building footprints from CITY_OBSTACLES */}
        {CITY_OBSTACLES.map((obs) => (
          <rect
            key={obs.id}
            x={obs.minX}
            y={obs.minZ}
            width={obs.maxX - obs.minX}
            height={obs.maxZ - obs.minZ}
            rx={0.5}
            fill={obs.id.includes("Kiosk") || obs.id === "suyaStand" ? "#C96750" : "#C5A079"}
            stroke="#142B29"
            strokeOpacity={0.28}
            strokeWidth={0.28}
          />
        ))}

        {/* Connected Road Network from CITY_ROADS */}
        {CITY_ROADS.map((road) => {
          const isHighlighted = road.neighbourhood === selectedId;
          const strokeW =
            road.kind === "main"
              ? 3.8
              : road.kind === "side"
                ? 2.8
                : 1.65;
          return (
            <g key={road.id}>
              <line
                x1={road.x1}
                y1={road.z1}
                x2={road.x2}
                y2={road.z2}
                stroke={isHighlighted ? "#C96750" : "#142B29"}
                strokeWidth={isHighlighted ? strokeW + 0.9 : strokeW}
                strokeLinecap="round"
              />
              {road.kind !== "cutthrough" && (
                <line
                  x1={road.x1}
                  y1={road.z1}
                  x2={road.x2}
                  y2={road.z2}
                  stroke={isHighlighted ? "#FFF1D6" : "#FFF1D6"}
                  strokeOpacity={isHighlighted ? 0.95 : 0.35}
                  strokeWidth={0.38}
                  strokeDasharray={road.kind === "promenade" ? "0.9 1.1" : "2.0 1.6"}
                />
              )}
            </g>
          );
        })}

        {/* Lagoon Bus Turnaround circle */}
        <circle
          cx={34}
          cy={8}
          r={3.8}
          fill={selectedId === "lagoon" ? "#C96750" : "#142B29"}
          stroke="#FFF1D6"
          strokeWidth={0.45}
        />
        <circle cx={34} cy={8} r={1.3} fill="#174F4B" />

        {/* Selected neighbourhood token & start preview markers */}
        {selected.tokens.map((tok) => (
          <g key={tok.id} transform={`translate(${tok.x}, ${tok.z})`}>
            <polygon
              points="0,-1.7 1.4,0 0,1.7 -1.4,0"
              fill="#FFB36B"
              stroke="#142B29"
              strokeWidth={0.35}
            />
          </g>
        ))}

        {/* Interactive Neighbourhood Map Pins */}
        {NEIGHBOURHOOD_LIST.map((hood) => {
          const active = hood.id === selectedId;
          return (
            <g
              key={hood.id}
              transform={`translate(${hood.mapFocus.x}, ${hood.mapFocus.z})`}
              className={styles.mapPinGroup}
              onClick={() => onSelectNeighbourhood(hood.id)}
            >
              {active && (
                <circle
                  r={5.2}
                  fill="#FFB36B"
                  fillOpacity={0.28}
                  stroke="#FFB36B"
                  strokeWidth={0.45}
                />
              )}
              <circle
                r={2.5}
                fill={active ? "#C96750" : "#174F4B"}
                stroke="#FFF1D6"
                strokeWidth={0.65}
              />
              <rect
                x={-11.5}
                y={-7.8}
                width={23}
                height={4.2}
                rx={0.6}
                fill={active ? "#142B29" : "rgba(20, 43, 41, 0.86)"}
                stroke={active ? "#FFB36B" : "rgba(255, 241, 214, 0.45)"}
                strokeWidth={0.32}
              />
              <text
                x={0}
                y={-5.1}
                fill="#FFF1D6"
                fontSize={2.05}
                fontWeight={800}
                textAnchor="middle"
                letterSpacing={0.12}
              >
                {hood.name.toUpperCase()}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Top-left upright hand-painted title + top-right sound mute toggle */}
      <header className={styles.mapHeader}>
        <div>
          <h1 className={styles.mapTitle}>
            ONE STREET, <span className={styles.mapTitleAccent}>LAGOS</span>
          </h1>
          <p className={styles.mapSubtitle}>
            Police &amp; Thief · Pick a neighbourhood to start the chase
          </p>
        </div>

        <button
          type="button"
          className={styles.muteButton}
          aria-pressed={muted}
          onClick={onToggleMute}
        >
          {muted ? "Sound: Off" : "Sound: On"}
        </button>
      </header>

      {/* Bottom neighbourhood selector & Start Game CTA */}
      <div className={styles.mapDock}>
        <div
          className={styles.hoodList}
          role="radiogroup"
          aria-label="Choose starting neighbourhood"
        >
          {NEIGHBOURHOOD_LIST.map((hood) => {
            const active = hood.id === selectedId;
            return (
              <button
                key={hood.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${styles.hoodCard} ${
                  active ? styles.hoodCardActive : ""
                }`}
                onClick={() => onSelectNeighbourhood(hood.id)}
              >
                <span className={styles.hoodName}>{hood.name}</span>
                <span className={styles.hoodTagline}>{hood.tagline}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.startCluster}>
          <div
            className={styles.roleGroup}
            role="radiogroup"
            aria-label="Choose your role"
          >
            <button
              type="button"
              role="radio"
              aria-checked={playRole === "thief"}
              className={`${styles.roleBtn} ${
                playRole === "thief" ? styles.roleBtnActive : ""
              }`}
              onClick={() => onSelectRole("thief")}
            >
              Play as Thief
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={playRole === "police"}
              className={`${styles.roleBtn} ${
                playRole === "police" ? styles.roleBtnActive : ""
              }`}
              onClick={() => onSelectRole("police")}
            >
              Play as Police
            </button>
          </div>

          <button
            type="button"
            className={styles.startButton}
            onClick={onStartGame}
          >
            <span>Start Game</span>
            <span className={styles.startArrow} aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
