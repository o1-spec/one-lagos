"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";

export interface DanfoHandle {
  group: THREE.Group | null;
  updateVehicle: (
    wheelDelta: number,
    nightFactor: number,
    isBraking: boolean,
    idleJitter: number
  ) => void;
}

interface DanfoBusProps {
  sideTexture: THREE.CanvasTexture;
}

export const DanfoBus = forwardRef<DanfoHandle, DanfoBusProps>(
  function DanfoBus({ sideTexture }, ref) {
    const groupRef = useRef<THREE.Group>(null);
    const bodyRef = useRef<THREE.Group>(null);
    const wheelFL = useRef<THREE.Group>(null);
    const wheelFR = useRef<THREE.Group>(null);
    const wheelRL = useRef<THREE.Group>(null);
    const wheelRR = useRef<THREE.Group>(null);
    const headLightLMat = useRef<THREE.MeshStandardMaterial>(null);
    const headLightRMat = useRef<THREE.MeshStandardMaterial>(null);
    const tailLightLMat = useRef<THREE.MeshStandardMaterial>(null);
    const tailLightRMat = useRef<THREE.MeshStandardMaterial>(null);
    const headBeamRef = useRef<THREE.PointLight>(null);

    useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current;
      },
      updateVehicle(
        wheelDelta: number,
        nightFactor: number,
        isBraking: boolean,
        idleJitter: number
      ) {
        const wheels = [wheelFL.current, wheelFR.current, wheelRL.current, wheelRR.current];
        for (const w of wheels) {
          if (w) w.rotation.x -= wheelDelta;
        }
        if (bodyRef.current) {
          bodyRef.current.position.y = 0.015 * idleJitter;
        }
        const headGlow = 0.25 + nightFactor * 2.4;
        if (headLightLMat.current) headLightLMat.current.emissiveIntensity = headGlow;
        if (headLightRMat.current) headLightRMat.current.emissiveIntensity = headGlow;

        const tailGlow = (isBraking ? 2.2 : 0.2) + nightFactor * 1.1;
        if (tailLightLMat.current) tailLightLMat.current.emissiveIntensity = tailGlow;
        if (tailLightRMat.current) tailLightRMat.current.emissiveIntensity = tailGlow;

        if (headBeamRef.current) {
          headBeamRef.current.intensity = nightFactor * 4.5;
        }
      },
    }));

    const wheelPositions: [number, number, number][] = [
      [-0.86, 0.36, -1.3],
      [0.86, 0.36, -1.3],
      [-0.86, 0.36, 1.3],
      [0.86, 0.36, 1.3],
    ];
    const wheelRefs = [wheelFL, wheelFR, wheelRL, wheelRR];

    return (
      <group ref={groupRef} position={[-2.15, 0, 18]}>
        {/* Main body (faces -Z, driving down the street) */}
        <group ref={bodyRef}>
          {/* Lower chassis / yellow body with black stripes */}
          <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.82, 0.92, 4.32]} />
            <meshStandardMaterial
              map={sideTexture}
              roughness={0.62}
              metalness={0.08}
            />
          </mesh>

          {/* Upper cabin */}
          <mesh position={[0, 1.66, 0.08]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.68, 4.02]} />
            <meshStandardMaterial color="#f0b422" roughness={0.58} metalness={0.06} />
          </mesh>

          {/* Front dark tinted windshield (faces -Z) */}
          <mesh position={[0, 1.66, -1.94]}>
            <boxGeometry args={[1.56, 0.5, 0.05]} />
            <meshStandardMaterial color="#1d273c" roughness={0.22} metalness={0.35} />
          </mesh>

          {/* Rear window (faces +Z) */}
          <mesh position={[0, 1.66, 2.1]}>
            <boxGeometry args={[1.42, 0.46, 0.05]} />
            <meshStandardMaterial color="#1d273c" roughness={0.28} metalness={0.3} />
          </mesh>

          {/* Side windows (left & right) */}
          <mesh position={[-0.89, 1.66, 0.06]}>
            <boxGeometry args={[0.04, 0.46, 3.35]} />
            <meshStandardMaterial color="#1d273c" roughness={0.25} metalness={0.3} />
          </mesh>
          <mesh position={[0.89, 1.66, 0.06]}>
            <boxGeometry args={[0.04, 0.46, 3.35]} />
            <meshStandardMaterial color="#1d273c" roughness={0.25} metalness={0.3} />
          </mesh>

          {/* Front & rear bumpers */}
          <mesh position={[0, 0.42, -2.2]} castShadow>
            <boxGeometry args={[1.9, 0.2, 0.16]} />
            <meshStandardMaterial color="#1d2029" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.42, 2.2]} castShadow>
            <boxGeometry args={[1.9, 0.2, 0.16]} />
            <meshStandardMaterial color="#1d2029" roughness={0.85} />
          </mesh>

          {/* Front grille & Lagos license plate */}
          <mesh position={[0, 0.86, -2.17]}>
            <boxGeometry args={[1.1, 0.22, 0.04]} />
            <meshStandardMaterial color="#1a1d24" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.56, -2.17]}>
            <boxGeometry args={[0.52, 0.14, 0.04]} />
            <meshStandardMaterial color="#f2ece0" roughness={0.6} />
          </mesh>

          {/* Headlights (-Z front) */}
          <mesh position={[-0.66, 0.86, -2.17]}>
            <boxGeometry args={[0.24, 0.18, 0.05]} />
            <meshStandardMaterial
              ref={headLightLMat}
              color="#FFF1D6"
              emissive="#FFB36B"
              emissiveIntensity={0.25}
            />
          </mesh>
          <mesh position={[0.66, 0.86, -2.17]}>
            <boxGeometry args={[0.24, 0.18, 0.05]} />
            <meshStandardMaterial
              ref={headLightRMat}
              color="#FFF1D6"
              emissive="#FFB36B"
              emissiveIntensity={0.25}
            />
          </mesh>

          {/* Headlight spill light at night */}
          <pointLight
            ref={headBeamRef}
            position={[0, 0.85, -3.4]}
            color="#FFB36B"
            intensity={0}
            distance={11}
            decay={2}
          />

          {/* Tail / brake lights (+Z rear) */}
          <mesh position={[-0.72, 0.82, 2.17]}>
            <boxGeometry args={[0.2, 0.28, 0.05]} />
            <meshStandardMaterial
              ref={tailLightLMat}
              color="#c83024"
              emissive="#ff3c28"
              emissiveIntensity={0.25}
            />
          </mesh>
          <mesh position={[0.72, 0.82, 2.17]}>
            <boxGeometry args={[0.2, 0.28, 0.05]} />
            <meshStandardMaterial
              ref={tailLightRMat}
              color="#c83024"
              emissive="#ff3c28"
              emissiveIntensity={0.25}
            />
          </mesh>

          {/* Roof rack + market luggage inspired by Lagos street buses */}
          <mesh position={[0, 2.04, 0.2]} castShadow>
            <boxGeometry args={[1.54, 0.07, 2.7]} />
            <meshStandardMaterial color="#232836" roughness={0.78} />
          </mesh>
          {/* Blue water jerrycan */}
          <mesh position={[0.38, 2.28, 0.45]} castShadow>
            <boxGeometry args={[0.38, 0.44, 0.38]} />
            <meshStandardMaterial color="#2463a8" roughness={0.55} />
          </mesh>
          {/* Woven market sack */}
          <mesh position={[-0.32, 2.24, 0.72]} castShadow>
            <boxGeometry args={[0.62, 0.36, 0.56]} />
            <meshStandardMaterial color="#9c3b36" roughness={0.85} />
          </mesh>
          {/* Cardboard carton */}
          <mesh position={[-0.1, 2.22, -0.35]} castShadow>
            <boxGeometry args={[0.72, 0.34, 0.62]} />
            <meshStandardMaterial color="#c9a574" roughness={0.88} />
          </mesh>
        </group>

        {/* Four spinning wheels with visible hubcap spokes so rotation is clearly readable */}
        {wheelPositions.map((pos, idx) => (
          <group key={idx} ref={wheelRefs[idx]} position={pos}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.36, 0.36, 0.24, 14]} />
              <meshStandardMaterial color="#181a21" roughness={0.9} />
            </mesh>
            {/* Silver hub */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.2, 0.2, 0.26, 10]} />
              <meshStandardMaterial color="#8f96a6" roughness={0.55} metalness={0.3} />
            </mesh>
            {/* Dark lug bar across hubcap so wheel spin reads unmistakably */}
            <mesh position={[pos[0] < 0 ? -0.14 : 0.14, 0, 0]}>
              <boxGeometry args={[0.03, 0.3, 0.08]} />
              <meshStandardMaterial color="#1f2430" roughness={0.7} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
);
