"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";

export interface PedestrianHandle {
  group: THREE.Group | null;
  setPose: (walkPhase: number, moveBlend: number) => void;
}

interface PedestrianProps {
  shirtColor: string;
  pantsColor: string;
  skinColor?: string;
  headwrapColor?: string;
  isDress?: boolean;
  carryingBreadTray?: boolean;
  initialPosition?: [number, number, number];
}

export const Pedestrian = forwardRef<PedestrianHandle, PedestrianProps>(
  function Pedestrian(
    {
      shirtColor,
      pantsColor,
      skinColor = "#6b4228",
      headwrapColor,
      isDress = false,
      carryingBreadTray = false,
      initialPosition = [0, 0, 0],
    },
    ref
  ) {
    const groupRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const leftLegRef = useRef<THREE.Group>(null);
    const rightLegRef = useRef<THREE.Group>(null);
    const torsoRef = useRef<THREE.Group>(null);

    useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current;
      },
      setPose(walkPhase: number, moveBlend: number) {
        const swing = Math.sin(walkPhase) * 0.68 * moveBlend;
        const armSwing = Math.sin(walkPhase) * 0.56 * moveBlend;
        const bob = Math.abs(Math.cos(walkPhase)) * 0.045 * moveBlend;

        if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -armSwing;
        if (rightArmRef.current) {
          rightArmRef.current.rotation.x = carryingBreadTray
            ? -2.35
            : armSwing;
        }
        if (torsoRef.current) torsoRef.current.position.y = 0.82 + bob;
      },
    }));

    return (
      <group ref={groupRef} position={initialPosition}>
        {/* Legs pivoted at hip (y = 0.78) */}
        <group ref={leftLegRef} position={[-0.11, 0.78, 0]}>
          <mesh position={[0, -0.34, 0]} castShadow>
            <boxGeometry args={[0.15, 0.68, 0.16]} />
            <meshStandardMaterial color={pantsColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.71, 0.04]} castShadow>
            <boxGeometry args={[0.15, 0.09, 0.24]} />
            <meshStandardMaterial color="#1d1e24" roughness={0.9} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.11, 0.78, 0]}>
          <mesh position={[0, -0.34, 0]} castShadow>
            <boxGeometry args={[0.15, 0.68, 0.16]} />
            <meshStandardMaterial color={pantsColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.71, 0.04]} castShadow>
            <boxGeometry args={[0.15, 0.09, 0.24]} />
            <meshStandardMaterial color="#1d1e24" roughness={0.9} />
          </mesh>
        </group>

        {/* Upper body & arms */}
        <group ref={torsoRef} position={[0, 0.82, 0]}>
          {/* Torso */}
          <mesh position={[0, 0.26, 0]} castShadow>
            <boxGeometry args={[0.42, 0.56, 0.24]} />
            <meshStandardMaterial color={shirtColor} roughness={0.82} />
          </mesh>

          {/* Optional wrapper/dress skirt */}
          {isDress && (
            <mesh position={[0, -0.14, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.27, 0.44, 7]} />
              <meshStandardMaterial color={pantsColor} roughness={0.84} />
            </mesh>
          )}

          {/* Neck & Head */}
          <mesh position={[0, 0.69, 0]} castShadow>
            <boxGeometry args={[0.26, 0.28, 0.26]} />
            <meshStandardMaterial color={skinColor} roughness={0.78} />
          </mesh>

          {/* Hair or Headwrap */}
          {headwrapColor ? (
            <mesh position={[0, 0.83, -0.01]} castShadow>
              <boxGeometry args={[0.29, 0.15, 0.29]} />
              <meshStandardMaterial color={headwrapColor} roughness={0.8} />
            </mesh>
          ) : (
            <mesh position={[0, 0.82, -0.01]} castShadow>
              <boxGeometry args={[0.27, 0.09, 0.27]} />
              <meshStandardMaterial color="#18161a" roughness={0.92} />
            </mesh>
          )}

          {/* Optional wooden head tray loaded with Agege bread loaves for the bread seller */}
          {carryingBreadTray && (
            <group position={[0, 0.94, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.68, 0.06, 0.56]} />
                <meshStandardMaterial color="#7d5436" roughness={0.88} />
              </mesh>
              {/* Warm golden-cream Agege bread loaves */}
              <mesh position={[-0.14, 0.11, -0.08]} castShadow>
                <boxGeometry args={[0.24, 0.16, 0.18]} />
                <meshStandardMaterial color="#e6b776" roughness={0.85} />
              </mesh>
              <mesh position={[0.14, 0.11, -0.08]} castShadow>
                <boxGeometry args={[0.24, 0.16, 0.18]} />
                <meshStandardMaterial color="#dfac68" roughness={0.85} />
              </mesh>
              <mesh position={[-0.12, 0.11, 0.13]} castShadow>
                <boxGeometry args={[0.24, 0.16, 0.18]} />
                <meshStandardMaterial color="#e8be82" roughness={0.85} />
              </mesh>
              <mesh position={[0.14, 0.11, 0.12]} castShadow>
                <boxGeometry args={[0.22, 0.16, 0.18]} />
                <meshStandardMaterial color="#dca55e" roughness={0.85} />
              </mesh>
            </group>
          )}

          {/* Left Arm pivoted at shoulder */}
          <group ref={leftArmRef} position={[-0.28, 0.48, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <boxGeometry args={[0.12, 0.28, 0.13]} />
              <meshStandardMaterial color={shirtColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, -0.37, 0]} castShadow>
              <boxGeometry args={[0.1, 0.24, 0.11]} />
              <meshStandardMaterial color={skinColor} roughness={0.78} />
            </mesh>
          </group>

          {/* Right Arm pivoted at shoulder */}
          <group ref={rightArmRef} position={[0.28, 0.48, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <boxGeometry args={[0.12, 0.28, 0.13]} />
              <meshStandardMaterial color={shirtColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, -0.37, 0]} castShadow>
              <boxGeometry args={[0.1, 0.24, 0.11]} />
              <meshStandardMaterial color={skinColor} roughness={0.78} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
);
