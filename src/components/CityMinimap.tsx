"use client";

import { MutableRefObject, useEffect, useRef } from "react";
import {
  CITY_ROADS,
  NEIGHBOURHOODS,
  NeighbourhoodId,
  PlayRole,
} from "./street3d/cityData";
import type { LivePositions } from "./street3d/LagosStreetScene";
import styles from "./CityMinimap.module.css";

interface CityMinimapProps {
  neighbourhoodId: NeighbourhoodId;
  playRole: PlayRole;
  collectedTokenIds: string[];
  livePositionsRef: MutableRefObject<LivePositions>;
  active: boolean;
}

export function CityMinimap({
  neighbourhoodId,
  playRole,
  collectedTokenIds,
  livePositionsRef,
  active,
}: CityMinimapProps) {
  const thiefDotRef = useRef<SVGCircleElement>(null);
  const policeDotRef = useRef<SVGCircleElement>(null);
  const lastSeenGroupRef = useRef<SVGGElement>(null);

  const hood = NEIGHBOURHOODS[neighbourhoodId];
  const allCollected = collectedTokenIds.length === hood.tokens.length;

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    const sync = () => {
      const p = livePositionsRef.current;

      if (policeDotRef.current) {
        policeDotRef.current.setAttribute("cx", String(p.cx));
        policeDotRef.current.setAttribute("cy", String(p.cz));
      }

      if (playRole === "thief") {
        // Playing as Thief: always show player & chaser
        if (thiefDotRef.current) {
          thiefDotRef.current.setAttribute("cx", String(p.px));
          thiefDotRef.current.setAttribute("cy", String(p.pz));
          thiefDotRef.current.setAttribute("opacity", "1");
        }
        if (lastSeenGroupRef.current) {
          lastSeenGroupRef.current.setAttribute("opacity", "0");
        }
      } else {
        // Playing as Police: show Thief live when spotted, else leave a fading last-seen marker
        if (thiefDotRef.current) {
          thiefDotRef.current.setAttribute("cx", String(p.px));
          thiefDotRef.current.setAttribute("cy", String(p.pz));
          thiefDotRef.current.setAttribute(
            "opacity",
            p.thiefSpotted ? "1" : "0"
          );
        }
        if (lastSeenGroupRef.current) {
          if (p.thiefSpotted) {
            lastSeenGroupRef.current.setAttribute("opacity", "0");
          } else {
            const fade = Math.max(0, 1 - p.lastSeenAge / 5.5);
            lastSeenGroupRef.current.setAttribute(
              "transform",
              `translate(${p.lastSeenX}, ${p.lastSeenZ})`
            );
            lastSeenGroupRef.current.setAttribute("opacity", fade.toFixed(2));
          }
        }
      }

      rafId = requestAnimationFrame(sync);
    };
    rafId = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(rafId);
  }, [active, playRole, livePositionsRef]);

  if (!active) return null;

  return (
    <div className={styles.minimapWrap} aria-label="City minimap">
      <svg
        className={styles.minimapSvg}
        viewBox="-52 -50 104 68"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Land & Lagoon */}
        <rect x={-52} y={-50} width={94} height={68} fill="#142B29" />
        <rect x={41.5} y={-50} width={12} height={68} fill="#174F4B" />

        {/* Roads */}
        {CITY_ROADS.map((road) => (
          <line
            key={road.id}
            x1={road.x1}
            y1={road.z1}
            x2={road.x2}
            y2={road.z2}
            stroke={road.kind === "cutthrough" ? "#C96750" : "#D8B894"}
            strokeOpacity={road.kind === "cutthrough" ? 0.65 : 0.45}
            strokeWidth={road.kind === "main" ? 3.2 : 1.8}
            strokeLinecap="round"
          />
        ))}

        {/* Finish point marker (highlighted once all 3 tokens are collected) */}
        {allCollected && (
          <circle
            cx={hood.finishPoint.x}
            cy={hood.finishPoint.z}
            r={7.2}
            fill="#FFB36B"
            fillOpacity={0.32}
            stroke="#FFB36B"
            strokeWidth={1.2}
          />
        )}
        <circle
          cx={hood.finishPoint.x}
          cy={hood.finishPoint.z}
          r={allCollected ? 4.4 : 2.5}
          fill={allCollected ? "#C96750" : "none"}
          stroke="#FFF1D6"
          strokeWidth={1.2}
        />

        {/* Remaining uncollected token locations stay visible in both roles */}
        {hood.tokens.map((tok) => {
          if (collectedTokenIds.includes(tok.id)) return null;
          return (
            <polygon
              key={tok.id}
              transform={`translate(${tok.x}, ${tok.z})`}
              points="0,-2.8 2.4,0 0,2.8 -2.4,0"
              fill="#FFB36B"
              stroke="#142B29"
              strokeWidth={0.6}
            />
          );
        })}

        {/* Fading last-seen Thief marker (Police mode when Thief ducks out of sight) */}
        <g ref={lastSeenGroupRef} opacity={0}>
          <circle
            r={4.2}
            fill="none"
            stroke="#C96750"
            strokeWidth={1.2}
            strokeDasharray="2 1.5"
          />
          <circle r={1.8} fill="#C96750" />
        </g>

        {/* Police marker */}
        <circle
          ref={policeDotRef}
          cx={hood.policeStart.x}
          cy={hood.policeStart.z}
          r={playRole === "police" ? 3.4 : 2.8}
          fill={playRole === "police" ? "#FFF1D6" : "#FFB36B"}
          stroke="#174F4B"
          strokeWidth={1.2}
        />

        {/* Thief marker */}
        <circle
          ref={thiefDotRef}
          cx={hood.playerStart.x}
          cy={hood.playerStart.z}
          r={playRole === "thief" ? 3.4 : 2.9}
          fill={playRole === "thief" ? "#FFF1D6" : "#C96750"}
          stroke={playRole === "thief" ? "#C96750" : "#FFF1D6"}
          strokeWidth={1.2}
        />
      </svg>
    </div>
  );
}
