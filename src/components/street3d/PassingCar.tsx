"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";

export interface PassingCarHandle {
  group: THREE.Group | null;
  updateCar: (wheelDelta: number, nightFactor: number) => void;
}

/**
 * Second passing street vehicle (compact Lagos saloon) moving in the opposite lane
 * through the junction so the stopping yellow danfo has a distinct role.
 */
export const PassingCar = forwardRef<PassingCarHandle>(function PassingCar(
  _,
  ref
) {
  const groupRef = useRef<THREE.Group>(null);
  const w1 = useRef<THREE.Group>(null);
  const w2 = useRef<THREE.Group>(null);
  const w3 = useRef<THREE.Group>(null);
  const w4 = useRef<THREE.Group>(null);
  const headL = useRef<THREE.MeshStandardMaterial>(null);
  const headR = useRef<THREE.MeshStandardMaterial>(null);
  const tailL = useRef<THREE.MeshStandardMaterial>(null);
  const tailR = useRef<THREE.MeshStandardMaterial>(null);

  useImperativeHandle(ref, () => ({
    get group() {
      return groupRef.current;
    },
    updateCar(wheelDelta: number, nightFactor: number) {
      for (const w of [w1.current, w2.current, w3.current, w4.current]) {
        if (w) w.rotation.x += wheelDelta;
      }
      const headGlow = 0.2 + nightFactor * 2.2;
      if (headL.current) headL.current.emissiveIntensity = headGlow;
      if (headR.current) headR.current.emissiveIntensity = headGlow;
      const tailGlow = 0.15 + nightFactor * 1.4;
      if (tailL.current) tailL.current.emissiveIntensity = tailGlow;
      if (tailR.current) tailR.current.emissiveIntensity = tailGlow;
    },
  }));

  const wheelPositions: [number, number, number][] = [
    [-0.78, 0.31, 1.1],
    [0.78, 0.31, 1.1],
    [-0.78, 0.31, -1.1],
    [0.78, 0.31, -1.1],
  ];
  const wheelRefs = [w1, w2, w3, w4];

  return (
    <group ref={groupRef} position={[2.05, 0, -34]}>
      {/* Lower body (faces +Z, driving from the junction toward the foreground) */}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.64, 0.56, 3.6]} />
        <meshStandardMaterial color="#275c57" roughness={0.55} metalness={0.18} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 1.12, -0.14]} castShadow receiveShadow>
        <boxGeometry args={[1.44, 0.48, 1.85]} />
        <meshStandardMaterial color="#fff1d6" roughness={0.52} metalness={0.1} />
      </mesh>
      {/* Front & rear windshields */}
      <mesh position={[0, 1.12, 0.79]}>
        <boxGeometry args={[1.3, 0.38, 0.04]} />
        <meshStandardMaterial color="#182b2a" roughness={0.22} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.12, -1.07]}>
        <boxGeometry args={[1.26, 0.36, 0.04]} />
        <meshStandardMaterial color="#182b2a" roughness={0.22} metalness={0.35} />
      </mesh>
      {/* Side windows */}
      <mesh position={[-0.73, 1.12, -0.14]}>
        <boxGeometry args={[0.04, 0.34, 1.5]} />
        <meshStandardMaterial color="#182b2a" roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh position={[0.73, 1.12, -0.14]}>
        <boxGeometry args={[0.04, 0.34, 1.5]} />
        <meshStandardMaterial color="#182b2a" roughness={0.25} metalness={0.3} />
      </mesh>

      {/* Headlights (+Z front) */}
      <mesh position={[-0.56, 0.64, 1.81]}>
        <boxGeometry args={[0.26, 0.14, 0.05]} />
        <meshStandardMaterial
          ref={headL}
          color="#FFF1D6"
          emissive="#FFB36B"
          emissiveIntensity={0.2}
        />
      </mesh>
      <mesh position={[0.56, 0.64, 1.81]}>
        <boxGeometry args={[0.26, 0.14, 0.05]} />
        <meshStandardMaterial
          ref={headR}
          color="#FFF1D6"
          emissive="#FFB36B"
          emissiveIntensity={0.2}
        />
      </mesh>

      {/* Tail lights (-Z rear) */}
      <mesh position={[-0.56, 0.64, -1.81]}>
        <boxGeometry args={[0.24, 0.14, 0.05]} />
        <meshStandardMaterial
          ref={tailL}
          color="#c94a38"
          emissive="#ff5238"
          emissiveIntensity={0.15}
        />
      </mesh>
      <mesh position={[0.56, 0.64, -1.81]}>
        <boxGeometry args={[0.24, 0.14, 0.05]} />
        <meshStandardMaterial
          ref={tailR}
          color="#c94a38"
          emissive="#ff5238"
          emissiveIntensity={0.15}
        />
      </mesh>

      {/* Four spinning wheels */}
      {wheelPositions.map((pos, idx) => (
        <group key={idx} ref={wheelRefs[idx]} position={pos}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.31, 0.31, 0.2, 12]} />
            <meshStandardMaterial color="#142b29" roughness={0.9} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.22, 8]} />
            <meshStandardMaterial color="#b8c4c0" roughness={0.5} metalness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
