"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface RunnerHandle {
  group: THREE.Group | null;
  setRunPose: (runPhase: number, speedFactor: number) => void;
  setThreat?: (threat: number, elapsed: number) => void;
}

/**
 * Playable Thief character: distinct athletic silhouette with terracotta-coral jacket,
 * warm cream shoulder stripe, dark cap, and small backpack + subtle warm cream ground ring.
 */
export const ThiefCharacter = forwardRef<RunnerHandle>(
  function ThiefCharacter(_, ref) {
    const groupRef = useRef<THREE.Group>(null);
    const torsoRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const leftLegRef = useRef<THREE.Group>(null);
    const rightLegRef = useRef<THREE.Group>(null);

    useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current;
      },
      setRunPose(runPhase: number, speedFactor: number) {
        const legSwing = Math.sin(runPhase) * 0.92 * speedFactor;
        const armSwing = Math.sin(runPhase) * 0.82 * speedFactor;
        const bob = Math.abs(Math.cos(runPhase)) * 0.075 * speedFactor;
        const lean = 0.16 * speedFactor;

        if (leftLegRef.current) leftLegRef.current.rotation.x = legSwing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -legSwing;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -armSwing;
        if (rightArmRef.current) rightArmRef.current.rotation.x = armSwing;
        if (torsoRef.current) {
          torsoRef.current.position.y = 0.84 + bob;
          torsoRef.current.rotation.x = lean;
        }
      },
    }));

    return (
      <group ref={groupRef}>
        {/* Readable player ground ring (keeps Thief easy to track at Day and Night) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.42, 0.56, 20]} />
          <meshBasicMaterial
            color="#FFF1D6"
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>

        {/* Legs */}
        <group ref={leftLegRef} position={[-0.12, 0.8, 0]}>
          <mesh position={[0, -0.35, 0]} castShadow>
            <boxGeometry args={[0.16, 0.7, 0.17]} />
            <meshStandardMaterial color="#142B29" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.73, 0.05]} castShadow>
            <boxGeometry args={[0.17, 0.1, 0.27]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.7} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.12, 0.8, 0]}>
          <mesh position={[0, -0.35, 0]} castShadow>
            <boxGeometry args={[0.16, 0.7, 0.17]} />
            <meshStandardMaterial color="#142B29" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.73, 0.05]} castShadow>
            <boxGeometry args={[0.17, 0.1, 0.27]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.7} />
          </mesh>
        </group>

        {/* Upper body */}
        <group ref={torsoRef} position={[0, 0.84, 0]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.46, 0.6, 0.27]} />
            <meshStandardMaterial
              color="#C96750"
              emissive="#C96750"
              emissiveIntensity={0.18}
              roughness={0.76}
            />
          </mesh>
          {/* Bright warm-cream chest/shoulder stripe */}
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.48, 0.12, 0.29]} />
            <meshStandardMaterial
              color="#FFF1D6"
              emissive="#FFB36B"
              emissiveIntensity={0.18}
            />
          </mesh>
          {/* Distinct runner backpack */}
          <mesh position={[0, 0.28, -0.2]} castShadow>
            <boxGeometry args={[0.34, 0.42, 0.18]} />
            <meshStandardMaterial color="#174F4B" roughness={0.8} />
          </mesh>
          {/* Head & cap */}
          <mesh position={[0, 0.73, 0]} castShadow>
            <boxGeometry args={[0.27, 0.29, 0.27]} />
            <meshStandardMaterial color="#6b4228" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.88, 0.02]} castShadow>
            <boxGeometry args={[0.3, 0.11, 0.34]} />
            <meshStandardMaterial color="#142B29" roughness={0.8} />
          </mesh>

          {/* Arms */}
          <group ref={leftArmRef} position={[-0.31, 0.5, 0]}>
            <mesh position={[0, -0.24, 0]} castShadow>
              <boxGeometry args={[0.13, 0.48, 0.14]} />
              <meshStandardMaterial color="#C96750" roughness={0.8} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.31, 0.5, 0]}>
            <mesh position={[0, -0.24, 0]} castShadow>
              <boxGeometry args={[0.13, 0.48, 0.14]} />
              <meshStandardMaterial color="#C96750" roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
);

/**
 * Computer-controlled Police officer: distinct broad-shouldered uniform silhouette in
 * deep petrol teal, peaked officer cap with cream band, high-vis amber vest & ring.
 */
export const PoliceCharacter = forwardRef<RunnerHandle>(
  function PoliceCharacter(_, ref) {
    const groupRef = useRef<THREE.Group>(null);
    const torsoRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const leftLegRef = useRef<THREE.Group>(null);
    const rightLegRef = useRef<THREE.Group>(null);
    const threatRingRef = useRef<THREE.Mesh>(null);
    const threatMatRef = useRef<THREE.MeshBasicMaterial>(null);

    useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current;
      },
      setRunPose(runPhase: number, speedFactor: number) {
        const legSwing = Math.sin(runPhase) * 0.85 * speedFactor;
        const armSwing = Math.sin(runPhase) * 0.78 * speedFactor;
        const bob = Math.abs(Math.cos(runPhase)) * 0.065 * speedFactor;

        if (leftLegRef.current) leftLegRef.current.rotation.x = legSwing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -legSwing;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -armSwing;
        if (rightArmRef.current) rightArmRef.current.rotation.x = armSwing;
        if (torsoRef.current) {
          torsoRef.current.position.y = 0.88 + bob;
          torsoRef.current.rotation.x = 0.12 * speedFactor;
        }
      },
      setThreat(threat: number, elapsed: number) {
        if (threatRingRef.current) {
          const pulse = threat > 0.05 ? 1 + Math.sin(elapsed * 12) * 0.14 * threat : 1;
          const sc = (1 + threat * 0.55) * pulse;
          threatRingRef.current.scale.set(sc, sc, 1);
        }
        if (threatMatRef.current) {
          threatMatRef.current.color.set(threat > 0.25 ? "#C96750" : "#FFB36B");
          threatMatRef.current.opacity = 0.65 + threat * 0.35;
        }
      },
    }));

    return (
      <group ref={groupRef}>
        {/* Distinct chaser warning ring underfoot (expands & pulses coral when close enough to threaten a tag) */}
        <mesh
          ref={threatRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.035, 0]}
        >
          <ringGeometry args={[0.45, 0.65, 22]} />
          <meshBasicMaterial
            ref={threatMatRef}
            color="#FFB36B"
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>

        {/* Legs */}
        <group ref={leftLegRef} position={[-0.13, 0.84, 0]}>
          <mesh position={[0, -0.37, 0]} castShadow>
            <boxGeometry args={[0.17, 0.74, 0.18]} />
            <meshStandardMaterial color="#0f2826" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.76, 0.04]} castShadow>
            <boxGeometry args={[0.18, 0.1, 0.27]} />
            <meshStandardMaterial color="#111618" roughness={0.9} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.13, 0.84, 0]}>
          <mesh position={[0, -0.37, 0]} castShadow>
            <boxGeometry args={[0.17, 0.74, 0.18]} />
            <meshStandardMaterial color="#0f2826" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.76, 0.04]} castShadow>
            <boxGeometry args={[0.18, 0.1, 0.27]} />
            <meshStandardMaterial color="#111618" roughness={0.9} />
          </mesh>
        </group>

        {/* Broader officer torso */}
        <group ref={torsoRef} position={[0, 0.88, 0]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[0.52, 0.64, 0.3]} />
            <meshStandardMaterial color="#174F4B" roughness={0.76} />
          </mesh>
          {/* High-visibility peach-amber sash / vest stripes (super readable at night!) */}
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.54, 0.14, 0.32]} />
            <meshStandardMaterial
              color="#FFB36B"
              emissive="#FFB36B"
              emissiveIntensity={0.48}
            />
          </mesh>
          {/* Head & peaked officer cap with cream band */}
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[0.28, 0.3, 0.28]} />
            <meshStandardMaterial color="#5e3922" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.96, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.18, 0.14, 10]} />
            <meshStandardMaterial color="#142B29" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.91, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.045, 10]} />
            <meshStandardMaterial
              color="#FFF1D6"
              emissive="#FFF1D6"
              emissiveIntensity={0.35}
            />
          </mesh>
          {/* Cap visor */}
          <mesh position={[0, 0.91, 0.16]}>
            <boxGeometry args={[0.24, 0.03, 0.14]} />
            <meshStandardMaterial color="#0d1c1b" roughness={0.6} />
          </mesh>

          {/* Arms */}
          <group ref={leftArmRef} position={[-0.35, 0.54, 0]}>
            <mesh position={[0, -0.25, 0]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.15]} />
              <meshStandardMaterial color="#174F4B" roughness={0.8} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.35, 0.54, 0]}>
            <mesh position={[0, -0.25, 0]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.15]} />
              <meshStandardMaterial color="#174F4B" roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
);

/** Collectible street token with glowing peach-amber/cream silhouette & quick pickup pop animation */
export function CollectibleToken({
  x,
  z,
  collected,
  prefersReducedMotion,
}: {
  x: number;
  z: number;
  collected: boolean;
  prefersReducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const popProgressRef = useRef(0);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const g = groupRef.current;
    if (!g) return;

    if (collected) {
      if (prefersReducedMotion) {
        g.visible = false;
        return;
      }
      if (popProgressRef.current < 1) {
        popProgressRef.current = Math.min(1, popProgressRef.current + dt * 4.2);
        const p = popProgressRef.current;
        const sc = p < 0.35 ? 1 + p * 1.4 : Math.max(0.001, (1 - p) * 2.2);
        g.scale.setScalar(sc);
        g.position.y = 0.22 + p * 1.35;
        if (meshRef.current) meshRef.current.rotation.y += dt * 12;
      } else {
        g.visible = false;
      }
      return;
    }

    // Active uncollected token
    popProgressRef.current = 0;
    g.visible = true;
    g.scale.setScalar(1);
    g.position.y = 0.22;
    if (meshRef.current) {
      meshRef.current.position.y =
        1.05 + (prefersReducedMotion ? 0 : Math.sin(t * 3.6 + x) * 0.14);
      if (!prefersReducedMotion) {
        meshRef.current.rotation.y += dt * 2.4;
      }
    }
  });

  return (
    <group ref={groupRef} position={[x, 0.22, z]}>
      {/* Ground marker ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.38, 0.54, 18]} />
        <meshBasicMaterial
          color="#FFB36B"
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>
      {/* Floating octahedral token */}
      <mesh ref={meshRef} position={[0, 1.05, 0]} castShadow>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial
          color="#FFF1D6"
          emissive="#FFB36B"
          emissiveIntensity={1.1}
          roughness={0.25}
          metalness={0.35}
        />
      </mesh>
    </group>
  );
}

/** Pulsing return-to-finish beacon shown once all 3 tokens are collected */
export function SuyaReturnBeacon({
  active,
  x,
  z,
  prefersReducedMotion,
}: {
  active: boolean;
  x: number;
  z: number;
  prefersReducedMotion: boolean;
}) {
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!ringRef.current) return;
    ringRef.current.visible = active;
    if (!active) return;
    const pulse = prefersReducedMotion
      ? 1
      : 1 + Math.sin(state.clock.elapsedTime * 5.2) * 0.12;
    ringRef.current.scale.set(pulse, pulse, 1);
  });

  return (
    <mesh
      ref={ringRef}
      visible={active}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[x, 0.28, z]}
    >
      <ringGeometry args={[1.15, 1.55, 28]} />
      <meshBasicMaterial
        color="#FFB36B"
        transparent
        opacity={0.88}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Crisp expanding coral/cream burst ring shown when a tag lands */
export function TagBurstEffect({
  position,
  prefersReducedMotion,
}: {
  position: { x: number; y: number; z: number } | null;
  prefersReducedMotion: boolean;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const progressRef = useRef(0);

  useFrame((_, rawDelta) => {
    const mesh = ringRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;
    if (!position) {
      progressRef.current = 0;
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    mesh.position.set(position.x, position.y + 0.14, position.z);

    if (prefersReducedMotion) {
      mesh.scale.setScalar(1.8);
      mat.opacity = 0.85;
      return;
    }

    progressRef.current = Math.min(1, progressRef.current + Math.min(rawDelta, 0.05) * 2.4);
    const p = progressRef.current;
    const sc = 0.6 + p * 2.4;
    mesh.scale.set(sc, sc, 1);
    mat.opacity = Math.max(0, 1 - p * 0.9);
  });

  return (
    <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.55, 0.95, 28]} />
      <meshBasicMaterial
        ref={matRef}
        color="#FFF1D6"
        transparent
        opacity={0.9}
        depthWrite={false}
      />
    </mesh>
  );
}
