"use client";

import { MutableRefObject, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createStreetTextures, StreetTextures } from "./textures";
import { Pedestrian, PedestrianHandle } from "./Pedestrian";
import { DanfoBus, DanfoHandle } from "./DanfoBus";
import { PassingCar, PassingCarHandle } from "./PassingCar";
import {
  CollectibleToken,
  PoliceCharacter,
  RunnerHandle,
  SuyaReturnBeacon,
  TagBurstEffect,
  ThiefCharacter,
} from "./GameEntities";
import { CityDistricts } from "./CityDistricts";
import { streetAudio } from "@/lib/gameAudio";
import {
  AI_THIEF_SPEED,
  HEAD_START_SECONDS,
  NEIGHBOURHOODS,
  NIGHT_TRIGGER_REMAINING,
  NeighbourhoodId,
  PLAYER_SPEED,
  POLICE_MODE_HEAD_START_SECONDS,
  POLICE_SPEED,
  PlayRole,
  ROUND_DURATION_SECONDS,
  TAG_DISTANCE,
  TOKEN_PICKUP_DISTANCE,
  computeCityRoute,
  getCityChaserNextTarget,
  getCityGroundY,
  hasClearCityPath,
  resolveCityMovement,
} from "./cityData";

export type TimeOfDay = "day" | "night";
export type CameraView = "opening" | "street" | "game";
export type GamePhase =
  | "idle"
  | "countdown"
  | "playing"
  | "paused"
  | "won"
  | "tagged"
  | "escaped"
  | "timeout";

export interface LivePositions {
  px: number;
  pz: number;
  cx: number;
  cz: number;
  thiefSpotted: boolean;
  lastSeenX: number;
  lastSeenZ: number;
  lastSeenAge: number;
}

interface LagosStreetSceneProps {
  cameraView: CameraView;
  timeOfDay: TimeOfDay;
  neighbourhoodId: NeighbourhoodId;
  playRole: PlayRole;
  prefersReducedMotion: boolean;
  gamePhase: GamePhase;
  roundId: number;
  collectedTokenIds: string[];
  joystickRef: MutableRefObject<{ x: number; y: number }>;
  livePositionsRef: MutableRefObject<LivePositions>;
  onSceneReady?: () => void;
  onGameUpdate?: (timeLeft: number, collectedIds: string[]) => void;
  onGameEnd?: (
    result: "won" | "tagged" | "escaped" | "timeout",
    timeLeft: number,
    collectedCount: number
  ) => void;
  onTriggerNight?: () => void;
  onThreatChange?: (isThreat: boolean) => void;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const DAY_SKY = new THREE.Color("#93bcc4");
const NIGHT_SKY = new THREE.Color("#142B29");
const DAY_FOG = new THREE.Color("#dfd0b8");
const NIGHT_FOG = new THREE.Color("#173330");

const DAY_SUN_COLOR = new THREE.Color("#fff1d6");
const NIGHT_MOON_COLOR = new THREE.Color("#73aba3");
const DAY_HEMI_SKY = new THREE.Color("#e8f4f2");
const NIGHT_HEMI_SKY = new THREE.Color("#4d827b");
const DAY_HEMI_GROUND = new THREE.Color("#a8896c");
const NIGHT_HEMI_GROUND = new THREE.Color("#293330");

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

function getCameraPreset(view: CameraView, isPortrait: boolean): CameraPreset {
  if (view === "opening") {
    if (isPortrait) {
      // Portrait opening: shows near-side bread seller/kiosk, road, danfo, and block down to junction
      return {
        pos: new THREE.Vector3(12.6, 8.2, 16.8),
        target: new THREE.Vector3(-1.4, 2.5, -5.0),
        fov: 50,
      };
    }
    // Wide desktop opening: near-side provisions kiosk + bread seller close up on right,
    // full road + bus shelter + barber + suya + junction farther down the block
    return {
      pos: new THREE.Vector3(12.8, 8.3, 15.8),
      target: new THREE.Vector3(-1.2, 1.55, -6.4),
      fov: 44,
    };
  }

  // Closer interactive street view: bus shelter, barber, suya stand & POS kiosk clearly framed
  if (isPortrait) {
    return {
      pos: new THREE.Vector3(9.4, 6.2, 12.8),
      target: new THREE.Vector3(-3.3, 1.3, -3.5),
      fov: 46,
    };
  }
  return {
    pos: new THREE.Vector3(7.6, 5.1, 10.6),
    target: new THREE.Vector3(-3.0, 1.35, -3.8),
    fov: 39,
  };
}

function CameraDirector({
  cameraView,
  prefersReducedMotion,
  followPosRef,
  followVelRef,
  onSceneReady,
}: {
  cameraView: CameraView;
  prefersReducedMotion: boolean;
  followPosRef: MutableRefObject<THREE.Vector3>;
  followVelRef: MutableRefObject<{ x: number; z: number }>;
  onSceneReady?: () => void;
}) {
  const { camera, size } = useThree();
  const isPortrait = size.width / Math.max(1, size.height) < 0.85;

  const initializedRef = useRef(false);
  const currentPosRef = useRef(new THREE.Vector3());
  const currentTargetRef = useRef(new THREE.Vector3());
  const currentFovRef = useRef(44);
  const prevViewRef = useRef<CameraView>(cameraView);

  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const smoothLookAheadRef = useRef({ x: 0, z: 0 });

  const animRef = useRef({
    active: false,
    elapsed: 0,
    duration: 1.0,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
    fromFov: 44,
    toFov: 44,
  });

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const viewChanged = prevViewRef.current !== cameraView;
    prevViewRef.current = cameraView;

    if (cameraView === "game") {
      animRef.current.active = false;
      const offset = isPortrait ? [7.6, 9.2, 10.4] : [6.8, 7.6, 8.8];
      const p = followPosRef.current;
      if (!initializedRef.current || prefersReducedMotion) {
        initializedRef.current = true;
        currentPosRef.current.set(p.x + offset[0], p.y + offset[1], p.z + offset[2]);
        currentTargetRef.current.set(p.x, p.y + 1.0, p.z);
        currentFovRef.current = isPortrait ? 48 : 42;
        persp.position.copy(currentPosRef.current);
        persp.fov = currentFovRef.current;
        persp.lookAt(currentTargetRef.current);
        persp.updateProjectionMatrix();
      }
      return;
    }

    const preset = getCameraPreset(cameraView, isPortrait);

    if (!initializedRef.current || prefersReducedMotion || !viewChanged) {
      initializedRef.current = true;
      animRef.current.active = false;
      currentPosRef.current.copy(preset.pos);
      currentTargetRef.current.copy(preset.target);
      currentFovRef.current = preset.fov;

      persp.position.copy(preset.pos);
      persp.fov = preset.fov;
      persp.lookAt(preset.target);
      persp.updateProjectionMatrix();
      onSceneReady?.();
      return;
    }

    const a = animRef.current;
    a.active = true;
    a.elapsed = 0;
    a.duration = 1.0;
    a.fromPos.copy(currentPosRef.current);
    a.toPos.copy(preset.pos);
    a.fromTarget.copy(currentTargetRef.current);
    a.toTarget.copy(preset.target);
    a.fromFov = currentFovRef.current;
    a.toFov = preset.fov;
  }, [camera, cameraView, isPortrait, prefersReducedMotion, followPosRef, onSceneReady]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const persp = camera as THREE.PerspectiveCamera;

    // Smooth follow camera during Police & Thief mode with eased junction look-ahead
    if (cameraView === "game") {
      const p = followPosRef.current;
      const v = followVelRef.current;
      const offsetX = isPortrait ? 7.8 : 7.0;
      const offsetY = isPortrait ? 9.6 : 8.0;
      const offsetZ = isPortrait ? 10.6 : 9.2;
      const targetFov = isPortrait ? 48 : 43;

      // Ease look-ahead separately so 90-degree corners never swing the camera abruptly
      const laSmooth = prefersReducedMotion ? 1 : 1 - Math.exp(-3.1 * dt);
      smoothLookAheadRef.current.x = THREE.MathUtils.lerp(
        smoothLookAheadRef.current.x,
        v.x * 0.68,
        laSmooth
      );
      smoothLookAheadRef.current.z = THREE.MathUtils.lerp(
        smoothLookAheadRef.current.z,
        v.z * 0.68,
        laSmooth
      );

      desiredPosRef.current.set(
        p.x + offsetX + smoothLookAheadRef.current.x * 0.42,
        p.y + offsetY,
        p.z + offsetZ + smoothLookAheadRef.current.z * 0.42
      );
      desiredTargetRef.current.set(
        p.x + smoothLookAheadRef.current.x * 0.85,
        p.y + 1.0,
        p.z + smoothLookAheadRef.current.z * 0.85
      );

      const smooth = prefersReducedMotion ? 1 : 1 - Math.exp(-5.4 * dt);
      currentPosRef.current.lerp(desiredPosRef.current, smooth);
      currentTargetRef.current.lerp(desiredTargetRef.current, smooth);
      currentFovRef.current = THREE.MathUtils.lerp(
        currentFovRef.current,
        targetFov,
        smooth
      );

      persp.position.copy(currentPosRef.current);
      persp.fov = currentFovRef.current;
      persp.lookAt(currentTargetRef.current);
      persp.updateProjectionMatrix();
      return;
    }

    const a = animRef.current;
    if (!a.active) return;

    a.elapsed = Math.min(a.duration, a.elapsed + dt);
    const rawT = a.elapsed / a.duration;
    const ease =
      rawT < 0.5
        ? 4 * rawT * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

    currentPosRef.current.lerpVectors(a.fromPos, a.toPos, ease);
    currentTargetRef.current.lerpVectors(a.fromTarget, a.toTarget, ease);
    currentFovRef.current = THREE.MathUtils.lerp(a.fromFov, a.toFov, ease);

    persp.position.copy(currentPosRef.current);
    persp.fov = currentFovRef.current;
    persp.lookAt(currentTargetRef.current);
    persp.updateProjectionMatrix();

    if (rawT >= 1) {
      a.active = false;
    }
  });

  return null;
}

/** Draped power cable between two poles */
function PowerCable({
  start,
  end,
  sag = 0.55,
}: {
  start: [number, number, number];
  end: [number, number, number];
  sag?: number;
}) {
  const geometry = useMemo(() => {
    const p0 = new THREE.Vector3(...start);
    const p2 = new THREE.Vector3(...end);
    const mid = p0.clone().add(p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    return new THREE.TubeGeometry(curve, 12, 0.022, 5, false);
  }, [start, end, sag]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#142b29" roughness={0.95} />
    </mesh>
  );
}

/** Stylized low-poly tropical Lagos street tree */
function StreetTree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 2.7, 7]} />
        <meshStandardMaterial color="#594132" roughness={0.92} />
      </mesh>
      <mesh position={[0, 3.05, 0]} castShadow>
        <dodecahedronGeometry args={[1.35, 0]} />
        <meshStandardMaterial color="#255c52" roughness={0.86} />
      </mesh>
      <mesh position={[0.72, 2.68, 0.45]} castShadow>
        <dodecahedronGeometry args={[0.82, 0]} />
        <meshStandardMaterial color="#2d6b5e" roughness={0.86} />
      </mesh>
      <mesh position={[-0.65, 2.78, -0.35]} castShadow>
        <dodecahedronGeometry args={[0.88, 0]} />
        <meshStandardMaterial color="#1e4f47" roughness={0.86} />
      </mesh>
    </group>
  );
}

/** Rooftop overhead water tank on a steel stand */
function RooftopWaterTank({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Steel stand legs */}
      {[
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.5, lz]} castShadow>
          <boxGeometry args={[0.07, 1.0, 0.07]} />
          <meshStandardMaterial color="#1f2e2d" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.98, 0]}>
        <boxGeometry args={[1.05, 0.08, 1.05]} />
        <meshStandardMaterial color="#1f2e2d" roughness={0.85} />
      </mesh>
      {/* Petrol-teal cylindrical water tank */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <cylinderGeometry args={[0.56, 0.56, 1.24, 12]} />
        <meshStandardMaterial color="#174F4B" roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.28, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.1, 8]} />
        <meshStandardMaterial color="#142B29" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Subtle starfield visible in the upper sky at night */
function NightStars({ opacityRef }: { opacityRef: React.MutableRefObject<number> }) {
  const matRef = useRef<THREE.PointsMaterial>(null);

  const geometry = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = ((i * 137.5) % 160) * (Math.PI / 180) + Math.PI * 0.72;
      const radius = 38 + (i % 7) * 2.4;
      const height = 9 + ((i * 29) % 20);
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = height;
      positions[i * 3 + 2] = Math.sin(angle) * radius - 18;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(() => {
    if (matRef.current) {
      matRef.current.opacity = Math.max(0, (opacityRef.current - 0.35) / 0.65) * 0.85;
    }
  });

  return (
    <points geometry={geometry}>
      <pointsMaterial
        ref={matRef}
        color="#FFF1D6"
        size={0.22}
        transparent
        opacity={0}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function StreetWorld({
  cameraView,
  timeOfDay,
  neighbourhoodId,
  playRole,
  prefersReducedMotion,
  gamePhase,
  roundId,
  collectedTokenIds,
  joystickRef,
  livePositionsRef,
  onSceneReady,
  onGameUpdate,
  onGameEnd,
  onTriggerNight,
  onThreatChange,
}: LagosStreetSceneProps) {
  const { scene, camera } = useThree();
  const hood = NEIGHBOURHOODS[neighbourhoodId];

  const textures: StreetTextures = useMemo(() => createStreetTextures(), []);
  useEffect(() => {
    return () => textures.dispose();
  }, [textures]);

  // Lighting & atmosphere refs
  const nightFactorRef = useRef(timeOfDay === "night" ? 1 : 0);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);

  // Dynamic shutters & shop lights
  const barberShutterRef = useRef<THREE.Mesh>(null);
  const barberInteriorLightRef = useRef<THREE.PointLight>(null);
  const barberAwningMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const kioskShutterRef = useRef<THREE.Mesh>(null);
  const kioskInteriorLightRef = useRef<THREE.PointLight>(null);
  const kioskAwningMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shelterRoofMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const posWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const posLightRef = useRef<THREE.PointLight>(null);
  const cornerShopLightRef = useRef<THREE.PointLight>(null);
  const cornerShopDoorMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const oppositeWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const junctionWin1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const junctionWin2MatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Suya stand night lighting & grill refs
  const suyaBulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const suyaBulbLightRef = useRef<THREE.PointLight>(null);
  const suyaGrillLightRef = useRef<THREE.PointLight>(null);
  const suyaEmberMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const suyaPavementGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const smoke1Ref = useRef<THREE.Mesh>(null);
  const smoke2Ref = useRef<THREE.Mesh>(null);
  const smoke3Ref = useRef<THREE.Mesh>(null);
  const musaRightArmRef = useRef<THREE.Group>(null);

  // Vehicles & 7 Pedestrians
  const danfoRef = useRef<DanfoHandle>(null);
  const carRef = useRef<PassingCarHandle>(null);
  const ped1Ref = useRef<PedestrianHandle>(null); // Bread seller on near pavement
  const ped2Ref = useRef<PedestrianHandle>(null); // Bus passenger A (boards danfo!)
  const ped3Ref = useRef<PedestrianHandle>(null); // Bus passenger B (thins at night -> gathers at suya!)
  const ped4Ref = useRef<PedestrianHandle>(null); // Shop exiter -> gathers at suya at night
  const ped5Ref = useRef<PedestrianHandle>(null); // Road crosser behind danfo
  const ped6Ref = useRef<PedestrianHandle>(null); // Bus-stop / POS walker
  const ped7Ref = useRef<PedestrianHandle>(null); // Suya / outdoor-goods customer

  // Playable Police & Thief refs & state
  const thiefRef = useRef<RunnerHandle>(null);
  const policeRef = useRef<RunnerHandle>(null);
  const followPosRef = useRef(
    new THREE.Vector3(hood.playerStart.x, 0.22, hood.playerStart.z)
  );
  const followVelRef = useRef({ x: 0, z: 0 });
  const keysRef = useRef<Set<string>>(new Set());

  const gameRef = useRef({
    timeLeft: ROUND_DURATION_SECONDS,
    lastReportedSec: ROUND_DURATION_SECONDS,
    headStartLeft: HEAD_START_SECONDS,
    nightTriggered: false,
    ended: false,
    tagFreezeLeft: 0,
    pendingResult: null as "won" | "tagged" | null,
    tagPos: null as { x: number; y: number; z: number } | null,
    collected: new Set<string>(),
    // Thief state (px/pz) & Police state (cx/cz)
    px: hood.playerStart.x,
    pz: hood.playerStart.z,
    py: getCityGroundY(hood.playerStart.x, hood.playerStart.z),
    pvx: 0,
    pvz: 0,
    pYaw: 0,
    pRunPhase: 0,
    cx: hood.policeStart.x,
    cz: hood.policeStart.z,
    cy: getCityGroundY(hood.policeStart.x, hood.policeStart.z),
    cvx: 0,
    cvz: 0,
    cYaw: 0,
    cRunPhase: 0,
    lastThreatState: false,
    // Committed AI Thief route state (for Play as Police mode)
    thiefRoute: [] as { x: number; z: number }[],
    thiefCommitTimer: 0,
    thiefTargetKey: "",
    thiefLastSeenX: hood.playerStart.x,
    thiefLastSeenZ: hood.playerStart.z,
    thiefLastSeenAge: 0,
  });

  // Reset Police & Thief entities cleanly whenever roundId, neighbourhood, or role changes
  useEffect(() => {
    const cfg = NEIGHBOURHOODS[neighbourhoodId];
    const g = gameRef.current;
    g.timeLeft = ROUND_DURATION_SECONDS;
    g.lastReportedSec = ROUND_DURATION_SECONDS;
    g.headStartLeft =
      playRole === "police"
        ? POLICE_MODE_HEAD_START_SECONDS
        : HEAD_START_SECONDS;
    g.nightTriggered = false;
    g.ended = false;
    g.tagFreezeLeft = 0;
    g.pendingResult = null;
    g.tagPos = null;
    g.collected = new Set<string>();
    g.px = cfg.playerStart.x;
    g.pz = cfg.playerStart.z;
    g.py = getCityGroundY(cfg.playerStart.x, cfg.playerStart.z);
    g.pvx = 0;
    g.pvz = 0;
    g.pYaw = Math.PI / 2;
    g.pRunPhase = 0;
    g.cx = cfg.policeStart.x;
    g.cz = cfg.policeStart.z;
    g.cy = getCityGroundY(cfg.policeStart.x, cfg.policeStart.z);
    g.cvx = 0;
    g.cvz = 0;
    g.cYaw = Math.atan2(g.px - g.cx, g.pz - g.cz);
    g.cRunPhase = 0;
    g.lastThreatState = false;
    g.thiefRoute = [];
    g.thiefCommitTimer = 0;
    g.thiefTargetKey = "";
    g.thiefLastSeenX = g.px;
    g.thiefLastSeenZ = g.pz;
    g.thiefLastSeenAge = 0;
    onThreatChange?.(false);

    if (playRole === "police") {
      followPosRef.current.set(g.cx, g.cy, g.cz);
    } else {
      followPosRef.current.set(g.px, g.py, g.pz);
    }
    followVelRef.current = { x: 0, z: 0 };
    livePositionsRef.current = {
      px: g.px,
      pz: g.pz,
      cx: g.cx,
      cz: g.cz,
      thiefSpotted: true,
      lastSeenX: g.px,
      lastSeenZ: g.pz,
      lastSeenAge: 0,
    };

    if (thiefRef.current?.group) {
      thiefRef.current.group.position.set(g.px, g.py, g.pz);
      thiefRef.current.group.rotation.y = g.pYaw;
      thiefRef.current.setRunPose(0, 0);
    }
    if (policeRef.current?.group) {
      policeRef.current.group.position.set(g.cx, g.cy, g.cz);
      policeRef.current.group.rotation.y = g.cYaw;
      policeRef.current.setRunPose(0, 0);
      policeRef.current.setThreat?.(0, 0);
    }
  }, [roundId, neighbourhoodId, playRole, livePositionsRef, onThreatChange]);

  // WASD + Arrow keys listener for responsive desktop movement
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        k === "w" ||
        k === "a" ||
        k === "s" ||
        k === "d" ||
        k === "arrowup" ||
        k === "arrowdown" ||
        k === "arrowleft" ||
        k === "arrowright"
      ) {
        keysRef.current.add(k);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const handleBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  const camForwardScratch = useMemo(() => new THREE.Vector3(), []);
  const camRightScratch = useMemo(() => new THREE.Vector3(), []);

  const simRef = useRef({
    // Danfo: approaches along x = -2.15 toward bus shelter (z = 1.2), waits for boarding, exits through junction (z = -31)
    danfoZ: 9.2,
    danfoSpeed: 4.8,
    danfoState: "approaching" as "approaching" | "stopped" | "departing",
    danfoStopTimer: 0,

    // Passing car: enters through junction (z = -32) in opposite lane (x = +2.05) toward +Z
    carZ: -26,
    carCooldown: 0,

    // Ped 1: Bread seller walking close up along near-side right pavement past provisions kiosk
    p1Z: 6.4,
    p1Dir: -1,
    p1WalkPhase: 0,

    // Ped 2: Bus Passenger A — waits at bus shelter, walks up and boards when danfo stops!
    p2State: "waiting" as "waiting" | "boarding" | "onboard" | "returning",
    p2X: -5.55,
    p2Z: 1.3,
    p2Y: 0.22,
    p2WalkPhase: 0.4,

    // Ped 3: Bus Passenger B — waits at bus shelter in Day; shifts to suya stand at Night
    p3X: -5.65,
    p3Z: 2.35,
    p3WalkPhase: 1.1,

    // Ped 4: Emerges from Mama Bola's / Tunde's shop in Day; gathers at suya stand at Night
    p4State: "exitingShop" as "exitingShop" | "pavementWalk" | "shopPause",
    p4X: -6.9,
    p4Z: -15.0,
    p4Dir: 1,
    p4PauseTimer: 0,
    p4WalkPhase: 0.6,

    // Ped 5: Crosses road behind danfo from left pavement to near-side pavement
    p5State: "approachCurb" as "approachCurb" | "crossing" | "farPavement",
    p5X: -4.75,
    p5Z: 6.0,
    p5Y: 0.22,
    p5WalkPhase: 1.5,

    // Ped 6: Walks from junction down left pavement, pauses briefly at POS kiosk, continues to bus stop
    p6Z: -17.5,
    p6Dir: 1,
    p6PauseTimer: 0,
    p6PausedAtPos: false,
    p6WalkPhase: 2.2,

    // Ped 7: Customer strolling to pause by suya stand & outdoor goods display
    p7Z: -0.4,
    p7Dir: -1,
    p7PauseTimer: 1.6,
    p7PausedAtSuya: true,
    p7WalkPhase: 0.9,
  });

  const scratchSky = useMemo(() => new THREE.Color(), []);
  const scratchFog = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const initColor = timeOfDay === "night" ? NIGHT_SKY : DAY_SKY;
    const initFog = timeOfDay === "night" ? NIGHT_FOG : DAY_FOG;
    scene.background = initColor.clone();
    scene.fog = new THREE.Fog(initFog.clone(), 26, 66);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    // 1. Gradual Day <-> Night transition
    const targetNight = timeOfDay === "night" ? 1 : 0;
    if (prefersReducedMotion) {
      nightFactorRef.current = targetNight;
    } else {
      const rate = dt / 1.65;
      if (nightFactorRef.current < targetNight) {
        nightFactorRef.current = Math.min(targetNight, nightFactorRef.current + rate);
      } else if (nightFactorRef.current > targetNight) {
        nightFactorRef.current = Math.max(targetNight, nightFactorRef.current - rate);
      }
    }
    const nf = nightFactorRef.current;

    scratchSky.copy(DAY_SKY).lerp(NIGHT_SKY, nf);
    scratchFog.copy(DAY_FOG).lerp(NIGHT_FOG, nf);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(scratchSky);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(scratchFog);
    }

    if (sunLightRef.current) {
      sunLightRef.current.color.copy(DAY_SUN_COLOR).lerp(NIGHT_MOON_COLOR, nf);
      sunLightRef.current.intensity = THREE.MathUtils.lerp(2.2, 0.58, nf);
      sunLightRef.current.position.set(
        THREE.MathUtils.lerp(12, -8, nf),
        THREE.MathUtils.lerp(16, 12, nf),
        THREE.MathUtils.lerp(9, 6, nf)
      );
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(DAY_HEMI_SKY).lerp(NIGHT_HEMI_SKY, nf);
      hemiLightRef.current.groundColor.copy(DAY_HEMI_GROUND).lerp(NIGHT_HEMI_GROUND, nf);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(0.96, 0.78, nf);
    }
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(0.28, 0.42, nf);
    }

    // 2. Shutters close at Night (Tunde's Barber Shop + Near-side Provisions Kiosk)
    const closedScale = THREE.MathUtils.lerp(0.08, 1.0, nf);
    if (barberShutterRef.current) {
      barberShutterRef.current.scale.y = closedScale;
      barberShutterRef.current.position.y = 2.66 - (2.44 * closedScale) / 2;
    }
    if (barberInteriorLightRef.current) {
      barberInteriorLightRef.current.intensity = THREE.MathUtils.lerp(0.7, 0.0, nf);
    }
    if (kioskShutterRef.current) {
      kioskShutterRef.current.scale.y = closedScale;
      kioskShutterRef.current.position.y = 2.38 - (1.6 * closedScale) / 2;
    }
    if (kioskInteriorLightRef.current) {
      kioskInteriorLightRef.current.intensity = THREE.MathUtils.lerp(0.55, 0.0, nf);
    }

    // Peach-amber (#FFB36B) shop, POS, and junction apartment lights at Night
    if (posWindowMatRef.current) {
      posWindowMatRef.current.emissiveIntensity = 0.06 + nf * 1.3;
    }
    if (posLightRef.current) {
      posLightRef.current.intensity = nf * 2.8;
    }
    if (cornerShopLightRef.current) {
      cornerShopLightRef.current.intensity = nf * 4.4;
    }
    if (cornerShopDoorMatRef.current) {
      cornerShopDoorMatRef.current.emissiveIntensity = 0.08 + nf * 1.45;
    }
    if (oppositeWindowMatRef.current) {
      oppositeWindowMatRef.current.emissiveIntensity = 0.05 + nf * 1.25;
    }
    if (junctionWin1MatRef.current) {
      junctionWin1MatRef.current.emissiveIntensity = 0.04 + nf * 1.15;
    }
    if (junctionWin2MatRef.current) {
      junctionWin2MatRef.current.emissiveIntensity = 0.04 + nf * 1.1;
    }

    // 3. Suya Stand peach-amber (#FFB36B) lights & glowing grill
    const emberFlicker = prefersReducedMotion
      ? 1
      : 0.92 + Math.sin(t * 7.5) * 0.06 + Math.sin(t * 13.2) * 0.03;

    if (suyaBulbMatRef.current) {
      suyaBulbMatRef.current.emissiveIntensity = 0.15 + nf * 3.6;
    }
    if (suyaBulbLightRef.current) {
      suyaBulbLightRef.current.intensity = nf * 8.6;
    }
    if (suyaGrillLightRef.current) {
      suyaGrillLightRef.current.intensity = (0.35 + nf * 9.2) * emberFlicker;
    }
    if (suyaEmberMatRef.current) {
      suyaEmberMatRef.current.emissiveIntensity = (0.55 + nf * 2.6) * emberFlicker;
    }
    if (suyaPavementGlowMatRef.current) {
      suyaPavementGlowMatRef.current.opacity = nf * 0.44 * emberFlicker;
    }

    const smokes = [smoke1Ref.current, smoke2Ref.current, smoke3Ref.current];
    for (let i = 0; i < smokes.length; i++) {
      const s = smokes[i];
      if (!s) continue;
      const cycle = prefersReducedMotion ? (i + 1) * 0.3 : (t * 0.45 + i * 0.33) % 1;
      s.position.y = 1.15 + cycle * 1.15;
      s.position.x = -5.85 + Math.sin(cycle * 5 + i) * 0.08;
      const sc = 0.12 + cycle * 0.24;
      s.scale.set(sc, sc * 0.85, sc);
      const mat = s.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * (0.22 + nf * 0.32);
    }

    if (musaRightArmRef.current) {
      musaRightArmRef.current.rotation.x = prefersReducedMotion
        ? -0.55
        : -0.55 + Math.sin(t * 3.2) * 0.14;
    }

    // Reduced-motion calm static composition
    if (prefersReducedMotion) {
      if (danfoRef.current?.group) {
        danfoRef.current.group.position.z = 1.2;
        danfoRef.current.updateVehicle(0, nf, true, 0);
      }
      if (carRef.current?.group) {
        carRef.current.group.position.z = -18;
        carRef.current.updateCar(0, nf);
      }
      if (ped1Ref.current?.group) {
        ped1Ref.current.group.position.set(5.15, 0.22, 2.2);
        ped1Ref.current.group.rotation.y = Math.PI;
        ped1Ref.current.setPose(0, 0);
      }
      if (ped2Ref.current?.group) {
        ped2Ref.current.group.visible = true;
        ped2Ref.current.group.position.set(-5.3, 0.22, 1.3);
        ped2Ref.current.group.rotation.y = Math.PI / 2;
        ped2Ref.current.setPose(0, 0);
      }
      if (ped3Ref.current?.group) {
        const isNight = timeOfDay === "night";
        ped3Ref.current.group.position.set(
          isNight ? -4.85 : -5.65,
          0.22,
          isNight ? -1.55 : 2.35
        );
        ped3Ref.current.group.rotation.y = isNight ? -Math.PI / 2 : Math.PI / 2;
        ped3Ref.current.setPose(0, 0);
      }
      if (ped4Ref.current?.group) {
        const isNight = timeOfDay === "night";
        ped4Ref.current.group.position.set(
          isNight ? -4.9 : -5.15,
          0.22,
          isNight ? -2.55 : -5.8
        );
        ped4Ref.current.group.rotation.y = -Math.PI / 2;
        ped4Ref.current.setPose(0, 0);
      }
      if (ped5Ref.current?.group) {
        ped5Ref.current.group.position.set(-4.75, 0.22, 4.45);
        ped5Ref.current.group.rotation.y = Math.PI / 2;
        ped5Ref.current.setPose(0, 0);
      }
      if (ped6Ref.current?.group) {
        ped6Ref.current.group.position.set(-5.3, 0.22, -10.2);
        ped6Ref.current.group.rotation.y = -Math.PI / 2;
        ped6Ref.current.setPose(0, 0);
      }
      if (ped7Ref.current?.group) {
        ped7Ref.current.group.position.set(-4.55, 0.22, -14.8);
        ped7Ref.current.group.rotation.y = -Math.PI / 2;
        ped7Ref.current.setPose(0, 0);
      }
    } else {
      // 4. Yellow Danfo Bus: slows down, stops at z = 1.2 for Passenger A to board, pulls away through junction
    const stopZ = 1.2;
    let isBraking = false;
    let wheelDelta = 0;

    if (sim.danfoState === "approaching") {
      const dist = sim.danfoZ - stopZ;
      if (dist <= 0.08) {
        sim.danfoZ = stopZ;
        sim.danfoSpeed = 0;
        sim.danfoState = "stopped";
        sim.danfoStopTimer = 3.8;
        isBraking = true;
        // Trigger waiting passenger A to walk up and board!
        if (sim.p2State === "waiting") {
          sim.p2State = "boarding";
        }
      } else {
        const desiredSpeed = dist < 7.5 ? Math.max(0.55, (dist / 7.5) * 5.4) : 5.4;
        sim.danfoSpeed = THREE.MathUtils.lerp(sim.danfoSpeed, desiredSpeed, dt * 4.5);
        isBraking = dist < 6.0;
        const step = sim.danfoSpeed * dt;
        sim.danfoZ -= step;
        wheelDelta = step / 0.36;
      }
    } else if (sim.danfoState === "stopped") {
      isBraking = true;
      sim.danfoStopTimer -= dt;
      if (sim.danfoStopTimer <= 0 && sim.p2State !== "boarding") {
        sim.danfoState = "departing";
      }
    } else {
      sim.danfoSpeed = THREE.MathUtils.lerp(sim.danfoSpeed, 7.2, dt * 1.45);
      const step = sim.danfoSpeed * dt;
      sim.danfoZ -= step;
      wheelDelta = step / 0.36;
      // Exits through the junction at z = -28 and loops cleanly
      if (sim.danfoZ < -32) {
        sim.danfoZ = 21;
        sim.danfoSpeed = 5.4;
        sim.danfoState = "approaching";
        if (sim.p2State === "onboard") {
          // A new passenger walks down the pavement to queue at the bus shelter
          sim.p2State = "returning";
          sim.p2X = -5.55;
          sim.p2Z = 7.6;
          sim.p2Y = 0.22;
        }
      }
    }

    if (danfoRef.current?.group) {
      danfoRef.current.group.position.z = sim.danfoZ;
      danfoRef.current.updateVehicle(wheelDelta, nf, isBraking, Math.sin(t * 28));
    }

    // 5. Second Passing Vehicle (saloon car enters from the junction in opposite lane +Z)
    if (sim.carCooldown > 0) {
      sim.carCooldown -= dt;
    } else {
      const carSpeed = 8.4;
      const carStep = carSpeed * dt;
      sim.carZ += carStep;
      if (carRef.current?.group) {
        carRef.current.group.visible = true;
        carRef.current.group.position.z = sim.carZ;
        carRef.current.updateCar(carStep / 0.31, nf);
      }
      if (sim.carZ > 24) {
        sim.carZ = -34;
        sim.carCooldown = 4.5;
        if (carRef.current?.group) carRef.current.group.visible = false;
      }
    }

    // 6. Ped 1 — Bread Seller walking close up on near-side right pavement past Provisions Kiosk
    if (ped1Ref.current?.group) {
      const p1 = ped1Ref.current.group;
      const speed = 1.25;
      sim.p1Z += sim.p1Dir * speed * dt;
      sim.p1WalkPhase += dt * 6.4;
      if (sim.p1Z < -16.5) sim.p1Dir = 1;
      if (sim.p1Z > 10.5) sim.p1Dir = -1;
      p1.position.set(5.15, 0.22, sim.p1Z);
      p1.rotation.y = sim.p1Dir > 0 ? 0 : Math.PI;
      ped1Ref.current.setPose(sim.p1WalkPhase, 1);
    }

    // 7. Ped 2 — Bus Passenger A (waits at shelter, walks up to curb and boards danfo!)
    if (ped2Ref.current?.group) {
      const p2 = ped2Ref.current.group;
      if (sim.p2State === "waiting") {
        p2.visible = true;
        sim.p2X = -5.55;
        sim.p2Z = 1.3;
        sim.p2Y = 0.22;
        p2.position.set(sim.p2X, sim.p2Y, sim.p2Z);
        p2.rotation.y = Math.PI / 2;
        ped2Ref.current.setPose(sim.p2WalkPhase, 0);
      } else if (sim.p2State === "boarding") {
        p2.visible = true;
        const targetX = -3.2;
        const dx = targetX - sim.p2X;
        if (Math.abs(dx) > 0.1) {
          sim.p2X += Math.sign(dx) * 1.45 * dt;
          sim.p2Y = sim.p2X > -3.95 ? 0.0 : 0.22;
          sim.p2WalkPhase += dt * 7.4;
          p2.position.set(sim.p2X, sim.p2Y, sim.p2Z);
          p2.rotation.y = Math.PI / 2;
          ped2Ref.current.setPose(sim.p2WalkPhase, 1);
        } else {
          // Boarded the danfo!
          sim.p2State = "onboard";
          p2.visible = false;
        }
      } else if (sim.p2State === "onboard") {
        p2.visible = false;
      } else {
        // New passenger walks down pavement to wait at the bus shelter (skip queue buildup at night)
        if (timeOfDay === "night") {
          p2.visible = false;
        } else {
          p2.visible = true;
          const dz = 1.3 - sim.p2Z;
          if (Math.abs(dz) > 0.1) {
            sim.p2Z += Math.sign(dz) * 1.35 * dt;
            sim.p2WalkPhase += dt * 6.8;
            p2.position.set(sim.p2X, 0.22, sim.p2Z);
            p2.rotation.y = Math.PI;
            ped2Ref.current.setPose(sim.p2WalkPhase, 1);
          } else {
            sim.p2State = "waiting";
          }
        }
      }
    }

    // 8. Ped 3 — Bus Passenger B (waits at bus shelter in Day; thins queue & gathers at Suya Stand at Night)
    if (ped3Ref.current?.group) {
      const p3 = ped3Ref.current.group;
      const targetX = timeOfDay === "night" ? -4.85 : -5.65;
      const targetZ = timeOfDay === "night" ? -1.55 : 2.35;
      const dx = targetX - sim.p3X;
      const dz = targetZ - sim.p3Z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.1) {
        const step = Math.min(dist, 1.4 * dt);
        sim.p3X += (dx / dist) * step;
        sim.p3Z += (dz / dist) * step;
        sim.p3WalkPhase += dt * 7.0;
        p3.rotation.y = Math.atan2(dx, dz);
        ped3Ref.current.setPose(sim.p3WalkPhase, 1);
      } else {
        const restYaw = timeOfDay === "night" ? -Math.PI / 2 : Math.PI / 2;
        p3.rotation.y = THREE.MathUtils.lerp(p3.rotation.y, restYaw, dt * 5);
        ped3Ref.current.setPose(sim.p3WalkPhase, 0);
      }
      p3.position.set(sim.p3X, 0.22, sim.p3Z);
    }

    // 9. Ped 4 — Emerges from Mama Bola's shop in Day, pauses by barber; gathers at Suya Stand at Night
    if (ped4Ref.current?.group) {
      const p4 = ped4Ref.current.group;
      if (timeOfDay === "night") {
        const targetX = -4.9;
        const targetZ = -2.55;
        const dx = targetX - sim.p4X;
        const dz = targetZ - sim.p4Z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.1) {
          const step = Math.min(dist, 1.45 * dt);
          sim.p4X += (dx / dist) * step;
          sim.p4Z += (dz / dist) * step;
          sim.p4WalkPhase += dt * 7.2;
          p4.rotation.y = Math.atan2(dx, dz);
          ped4Ref.current.setPose(sim.p4WalkPhase, 1);
        } else {
          p4.rotation.y = THREE.MathUtils.lerp(p4.rotation.y, -Math.PI / 2, dt * 5);
          ped4Ref.current.setPose(sim.p4WalkPhase, 0);
        }
      } else if (sim.p4State === "exitingShop") {
        // Steps out of Mama Bola's doorway onto the main pavement
        sim.p4X += 1.2 * dt;
        sim.p4WalkPhase += dt * 6.2;
        p4.rotation.y = Math.PI / 2;
        ped4Ref.current.setPose(sim.p4WalkPhase, 1);
        if (sim.p4X >= -5.15) {
          sim.p4X = -5.15;
          sim.p4State = "pavementWalk";
          sim.p4Dir = 1;
        }
      } else if (sim.p4State === "shopPause") {
        sim.p4PauseTimer -= dt;
        p4.rotation.y = THREE.MathUtils.lerp(p4.rotation.y, -Math.PI / 2, dt * 5);
        ped4Ref.current.setPose(sim.p4WalkPhase, 0);
        if (sim.p4PauseTimer <= 0) {
          sim.p4State = "pavementWalk";
        }
      } else {
        sim.p4X = THREE.MathUtils.lerp(sim.p4X, -5.15, dt * 3);
        sim.p4Z += sim.p4Dir * 1.35 * dt;
        sim.p4WalkPhase += dt * 6.8;
        p4.rotation.y = sim.p4Dir > 0 ? 0 : Math.PI;
        ped4Ref.current.setPose(sim.p4WalkPhase, 1);
        if (sim.p4Dir === 1 && Math.abs(sim.p4Z - -5.8) < 0.2) {
          sim.p4State = "shopPause";
          sim.p4PauseTimer = 2.8;
        } else if (sim.p4Z > 6.5) {
          sim.p4Dir = -1;
        } else if (sim.p4Z < -15.2) {
          sim.p4X = -6.9;
          sim.p4Z = -15.0;
          sim.p4State = "exitingShop";
        }
      }
      p4.position.set(sim.p4X, 0.22, sim.p4Z);
    }

    // 10. Ped 5 — Crosses road safely behind the danfo (z = 4.5) onto near-side pavement
    if (ped5Ref.current?.group) {
      const p5 = ped5Ref.current.group;
      const crossZ = 4.55;
      const danfoBlocking = sim.danfoZ > 1.9 && sim.danfoZ < 8.6;
      const carBlocking = sim.carZ > -1.0 && sim.carZ < 8.5;

      if (sim.p5State === "approachCurb") {
        const dz = crossZ - sim.p5Z;
        if (Math.abs(dz) > 0.12) {
          const dir = Math.sign(dz);
          sim.p5Z += dir * 1.4 * dt;
          sim.p5Y = 0.22;
          sim.p5WalkPhase += dt * 7.0;
          p5.rotation.y = dir > 0 ? 0 : Math.PI;
          ped5Ref.current.setPose(sim.p5WalkPhase, 1);
        } else if (danfoBlocking || carBlocking) {
          p5.rotation.y = Math.PI / 2;
          ped5Ref.current.setPose(sim.p5WalkPhase, 0);
        } else {
          sim.p5State = "crossing";
        }
      } else if (sim.p5State === "crossing") {
        sim.p5X += 1.75 * dt;
        const onRoad = sim.p5X > -3.95 && sim.p5X < 3.95;
        sim.p5Y = THREE.MathUtils.lerp(sim.p5Y, onRoad ? 0.0 : 0.22, dt * 14);
        sim.p5WalkPhase += dt * 8.2;
        p5.rotation.y = Math.PI / 2;
        ped5Ref.current.setPose(sim.p5WalkPhase, 1);
        if (sim.p5X >= 5.65) {
          sim.p5State = "farPavement";
        }
      } else {
        sim.p5Y = 0.22;
        sim.p5Z -= 1.45 * dt;
        sim.p5WalkPhase += dt * 7.0;
        p5.rotation.y = Math.PI;
        ped5Ref.current.setPose(sim.p5WalkPhase, 1);
        if (sim.p5Z < -20) {
          sim.p5X = -4.75;
          sim.p5Z = 9.2;
          sim.p5State = "approachCurb";
        }
      }
      p5.position.set(sim.p5X, sim.p5Y, sim.p5Z);
    }

    // 11. Ped 6 — Walks from junction toward bus stop, pauses briefly at POS kiosk
    if (ped6Ref.current?.group) {
      const p6 = ped6Ref.current.group;
      if (sim.p6PauseTimer > 0) {
        sim.p6PauseTimer -= dt;
        p6.rotation.y = THREE.MathUtils.lerp(p6.rotation.y, -Math.PI / 2, dt * 5);
        ped6Ref.current.setPose(sim.p6WalkPhase, 0);
      } else {
        sim.p6Z += sim.p6Dir * 1.55 * dt;
        sim.p6WalkPhase += dt * 7.5;
        p6.rotation.y = sim.p6Dir > 0 ? 0 : Math.PI;
        ped6Ref.current.setPose(sim.p6WalkPhase, 1);

        if (!sim.p6PausedAtPos && Math.abs(sim.p6Z - -10.2) < 0.22) {
          sim.p6PauseTimer = 2.4;
          sim.p6PausedAtPos = true;
        }
        if (sim.p6Z > 9.5) {
          sim.p6Dir = -1;
          sim.p6PausedAtPos = false;
        } else if (sim.p6Z < -21.5) {
          sim.p6Dir = 1;
          sim.p6PausedAtPos = false;
        }
      }
      p6.position.set(-4.5, 0.22, sim.p6Z);
    }

    // 12. Ped 7 — Strolls along left pavement, pauses briefly by Suya Stand during Day
    if (ped7Ref.current?.group) {
      const p7 = ped7Ref.current.group;
      if (sim.p7PauseTimer > 0) {
        sim.p7PauseTimer -= dt;
        p7.rotation.y = THREE.MathUtils.lerp(p7.rotation.y, -Math.PI / 2, dt * 5);
        ped7Ref.current.setPose(sim.p7WalkPhase, 0);
      } else {
        sim.p7Z += sim.p7Dir * 1.2 * dt;
        sim.p7WalkPhase += dt * 6.2;
        p7.rotation.y = sim.p7Dir > 0 ? 0 : Math.PI;
        ped7Ref.current.setPose(sim.p7WalkPhase, 1);

        if (!sim.p7PausedAtSuya && Math.abs(sim.p7Z - -2.2) < 0.22) {
          sim.p7PauseTimer = 2.8;
          sim.p7PausedAtSuya = true;
        }
        if (sim.p7Z < -19.5) {
          sim.p7Dir = 1;
          sim.p7PausedAtSuya = false;
        } else if (sim.p7Z > 7.8) {
          sim.p7Dir = -1;
          sim.p7PausedAtSuya = false;
        }
      }
      p7.position.set(-5.65, 0.22, sim.p7Z);
      }
    }
    // 13. Police & Thief playable round loop (supports both "thief" and "police" roles!)
    if (gamePhase === "playing" && !gameRef.current.ended) {
      const g = gameRef.current;

      // Brief tag-impact freeze animation before showing the results screen
      if (g.pendingResult) {
        g.tagFreezeLeft -= dt;
        if (g.tagFreezeLeft <= 0) {
          g.ended = true;
          const res = g.pendingResult;
          g.pendingResult = null;
          onGameEnd?.(res, g.timeLeft, g.collected.size);
        }
        return;
      }

      // Countdown timer + automatic Day -> Night switch at 38s remaining
      g.timeLeft = Math.max(0, g.timeLeft - dt);
      if (!g.nightTriggered && g.timeLeft <= NIGHT_TRIGGER_REMAINING) {
        g.nightTriggered = true;
        onTriggerNight?.();
      }
      const ceilSec = Math.ceil(g.timeLeft);
      if (ceilSec !== g.lastReportedSec) {
        g.lastReportedSec = ceilSec;
        onGameUpdate?.(g.timeLeft, Array.from(g.collected));
      }

      if (g.timeLeft <= 0) {
        g.ended = true;
        onThreatChange?.(false);
        streetAudio.updateDanfoProximity(99, false);
        streetAudio.playRoundEnd("timeout");
        onGameEnd?.("timeout", 0, g.collected.size);
      } else {
        // Read player WASD + Arrow keys + Touch Joystick input
        const keys = keysRef.current;
        let inputX = joystickRef.current.x;
        let inputY = joystickRef.current.y;
        if (keys.has("a") || keys.has("arrowleft")) inputX -= 1;
        if (keys.has("d") || keys.has("arrowright")) inputX += 1;
        if (keys.has("w") || keys.has("arrowup")) inputY += 1;
        if (keys.has("s") || keys.has("arrowdown")) inputY -= 1;

        const inputMag = Math.hypot(inputX, inputY);
        let targetVx = 0;
        let targetVz = 0;
        if (inputMag > 0.08) {
          const normScale = Math.min(1, inputMag) / inputMag;
          const ix = inputX * normScale;
          const iy = inputY * normScale;

          camera.getWorldDirection(camForwardScratch);
          camForwardScratch.y = 0;
          camForwardScratch.normalize();
          camRightScratch.set(-camForwardScratch.z, 0, camForwardScratch.x);

          const moveX = camRightScratch.x * ix + camForwardScratch.x * iy;
          const moveZ = camRightScratch.z * ix + camForwardScratch.z * iy;
          const moveLen = Math.hypot(moveX, moveZ) || 1;
          targetVx = (moveX / moveLen) * PLAYER_SPEED * Math.min(1, inputMag);
          targetVz = (moveZ / moveLen) * PLAYER_SPEED * Math.min(1, inputMag);
        }

        const accelRate = inputMag > 0.08 ? 28 : 22;
        const velBlend = 1 - Math.exp(-accelRate * dt);

        if (playRole === "thief") {
          // --- ROLE A: PLAYER CONTROLS THIEF, AI CONTROLS POLICE ---
          g.pvx = THREE.MathUtils.lerp(g.pvx, targetVx, velBlend);
          g.pvz = THREE.MathUtils.lerp(g.pvz, targetVz, velBlend);

          const prevPx = g.px;
          const prevPz = g.pz;
          const resolved = resolveCityMovement(
            g.px + g.pvx * dt,
            g.pz + g.pvz * dt,
            0.44
          );
          g.px = resolved.x;
          g.pz = resolved.z;
          g.py = THREE.MathUtils.lerp(g.py, getCityGroundY(g.px, g.pz), dt * 16);

          const actualDx = g.px - prevPx;
          const actualDz = g.pz - prevPz;
          const actualDist = Math.hypot(actualDx, actualDz);
          const speedNorm = Math.min(
            1,
            actualDist / Math.max(0.001, PLAYER_SPEED * dt)
          );

          if (actualDist > 0.002) {
            const desiredYaw = Math.atan2(actualDx, actualDz);
            g.pYaw = lerpAngle(g.pYaw, desiredYaw, 1 - Math.exp(-16 * dt));
            const prevStride = Math.floor(g.pRunPhase / Math.PI);
            g.pRunPhase += actualDist * 2.35;
            if (Math.floor(g.pRunPhase / Math.PI) !== prevStride) {
              streetAudio.playFootstep(getCityGroundY(g.px, g.pz) < 0.1);
            }
            followVelRef.current = { x: g.pvx, z: g.pvz };
            thiefRef.current?.setRunPose(g.pRunPhase, speedNorm);
          } else {
            followVelRef.current = { x: 0, z: 0 };
            thiefRef.current?.setRunPose(g.pRunPhase, 0);
          }
          followPosRef.current.set(g.px, g.py, g.pz);

          // AI Police pursuit
          if (g.headStartLeft > 0) {
            g.headStartLeft -= dt;
            g.cYaw = lerpAngle(
              g.cYaw,
              Math.atan2(g.px - g.cx, g.pz - g.cz),
              1 - Math.exp(-8 * dt)
            );
            policeRef.current?.setRunPose(g.cRunPhase, 0);
            policeRef.current?.setThreat?.(0, t);
          } else {
            const nextWp = getCityChaserNextTarget(g.cx, g.cz, g.px, g.pz);
            const dx = nextWp.x - g.cx;
            const dz = nextWp.z - g.cz;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05) {
              const targetYaw = Math.atan2(dx, dz);
              let yawDiff = Math.abs(
                ((targetYaw - g.cYaw + Math.PI) % (Math.PI * 2)) - Math.PI
              );
              if (yawDiff > Math.PI) yawDiff = Math.PI * 2 - yawDiff;
              const cornerFactor = yawDiff > 0.85 ? 0.78 : 1.0;
              g.cYaw = lerpAngle(g.cYaw, targetYaw, 1 - Math.exp(-10 * dt));

              const step = Math.min(dist, POLICE_SPEED * cornerFactor * dt);
              const prevCx = g.cx;
              const prevCz = g.cz;
              const resolvedC = resolveCityMovement(
                g.cx + (dx / dist) * step,
                g.cz + (dz / dist) * step,
                0.44
              );
              g.cx = resolvedC.x;
              g.cz = resolvedC.z;
              g.cy = THREE.MathUtils.lerp(
                g.cy,
                getCityGroundY(g.cx, g.cz),
                dt * 16
              );
              g.cRunPhase += Math.hypot(g.cx - prevCx, g.cz - prevCz) * 2.25;
              policeRef.current?.setRunPose(g.cRunPhase, cornerFactor);
            }
          }
        } else {
          // --- ROLE B: PLAYER CONTROLS POLICE, AI CONTROLS COMMITTED THIEF ---
          if (g.headStartLeft > 0) {
            // Brief head start so player watches the Thief take off down the street
            g.headStartLeft -= dt;
            g.cvx = 0;
            g.cvz = 0;
            g.cYaw = lerpAngle(
              g.cYaw,
              Math.atan2(g.px - g.cx, g.pz - g.cz),
              1 - Math.exp(-8 * dt)
            );
            followVelRef.current = { x: 0, z: 0 };
            policeRef.current?.setRunPose(g.cRunPhase, 0);
          } else {
            g.cvx = THREE.MathUtils.lerp(g.cvx, targetVx, velBlend);
            g.cvz = THREE.MathUtils.lerp(g.cvz, targetVz, velBlend);

            const prevCx = g.cx;
            const prevCz = g.cz;
            const resolvedC = resolveCityMovement(
              g.cx + g.cvx * dt,
              g.cz + g.cvz * dt,
              0.44
            );
            g.cx = resolvedC.x;
            g.cz = resolvedC.z;
            g.cy = THREE.MathUtils.lerp(
              g.cy,
              getCityGroundY(g.cx, g.cz),
              dt * 16
            );

            const actualDx = g.cx - prevCx;
            const actualDz = g.cz - prevCz;
            const actualDist = Math.hypot(actualDx, actualDz);
            const speedNorm = Math.min(
              1,
              actualDist / Math.max(0.001, PLAYER_SPEED * dt)
            );

            if (actualDist > 0.002) {
              const desiredYaw = Math.atan2(actualDx, actualDz);
              g.cYaw = lerpAngle(g.cYaw, desiredYaw, 1 - Math.exp(-16 * dt));
              const prevStride = Math.floor(g.cRunPhase / Math.PI);
              g.cRunPhase += actualDist * 2.35;
              if (Math.floor(g.cRunPhase / Math.PI) !== prevStride) {
                streetAudio.playFootstep(getCityGroundY(g.cx, g.cz) < 0.1);
              }
              followVelRef.current = { x: g.cvx, z: g.cvz };
              policeRef.current?.setRunPose(g.cRunPhase, speedNorm);
            } else {
              followVelRef.current = { x: 0, z: 0 };
              policeRef.current?.setRunPose(g.cRunPhase, 0);
            }
          }
          followPosRef.current.set(g.cx, g.cy, g.cz);

          // AI Thief: pick clear objective (token -> finish), evade if Police is close, and commit to route
          g.thiefCommitTimer = Math.max(0, g.thiefCommitTimer - dt);
          const policeClose = Math.hypot(g.px - g.cx, g.pz - g.cz) < 9.5;

          const remainingTokens = hood.tokens.filter(
            (tok) => !g.collected.has(tok.id)
          );
          let goalX = hood.finishPoint.x;
          let goalZ = hood.finishPoint.z;
          let goalKey = "finish";

          if (remainingTokens.length > 0) {
            let bestScore = Infinity;
            let chosen = remainingTokens[0];
            for (const tok of remainingTokens) {
              const dThief = Math.hypot(tok.x - g.px, tok.z - g.pz);
              const dPolice = Math.hypot(tok.x - g.cx, tok.z - g.cz);
              // Prefer nearby tokens that aren't guarded right next to the Police player
              const score = dThief - Math.min(12, dPolice) * 0.45;
              if (score < bestScore) {
                bestScore = score;
                chosen = tok;
              }
            }
            goalX = chosen.x;
            goalZ = chosen.z;
            goalKey = chosen.id;
          }

          if (
            g.thiefRoute.length === 0 ||
            g.thiefTargetKey !== goalKey ||
            (policeClose && g.thiefCommitTimer <= 0)
          ) {
            g.thiefRoute = computeCityRoute(
              g.px,
              g.pz,
              goalX,
              goalZ,
              policeClose ? g.cx : undefined,
              policeClose ? g.cz : undefined
            );
            g.thiefTargetKey = goalKey;
            g.thiefCommitTimer = 2.2;
          }

          const wp = g.thiefRoute[0] ?? { x: goalX, z: goalZ };
          const dx = wp.x - g.px;
          const dz = wp.z - g.pz;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.85 && g.thiefRoute.length > 1) {
            g.thiefRoute.shift();
          }
          if (dist > 0.05) {
            const step = Math.min(dist, AI_THIEF_SPEED * dt);
            const prevPx = g.px;
            const prevPz = g.pz;
            const resolvedT = resolveCityMovement(
              g.px + (dx / dist) * step,
              g.pz + (dz / dist) * step,
              0.44
            );
            g.px = resolvedT.x;
            g.pz = resolvedT.z;
            g.py = THREE.MathUtils.lerp(
              g.py,
              getCityGroundY(g.px, g.pz),
              dt * 16
            );
            g.pYaw = lerpAngle(g.pYaw, Math.atan2(dx, dz), 1 - Math.exp(-12 * dt));
            g.pRunPhase += Math.hypot(g.px - prevPx, g.pz - prevPz) * 2.35;
            thiefRef.current?.setRunPose(g.pRunPhase, 1);
          }
        }

        // Sync both 3D characters
        if (thiefRef.current?.group) {
          thiefRef.current.group.position.set(g.px, g.py, g.pz);
          thiefRef.current.group.rotation.y = g.pYaw;
        }
        if (policeRef.current?.group) {
          policeRef.current.group.position.set(g.cx, g.cy, g.cz);
          policeRef.current.group.rotation.y = g.cYaw;
        }

        // Spotting & last-seen marker tracking (used by Police minimap)
        const tagDist = Math.hypot(g.px - g.cx, g.pz - g.cz);
        const clearSight = hasClearCityPath(g.cx, g.cz, g.px, g.pz);
        const spotted = clearSight && tagDist < 24;
        if (spotted) {
          g.thiefLastSeenX = g.px;
          g.thiefLastSeenZ = g.pz;
          g.thiefLastSeenAge = 0;
        } else {
          g.thiefLastSeenAge = Math.min(6.0, g.thiefLastSeenAge + dt);
        }

        livePositionsRef.current = {
          px: g.px,
          pz: g.pz,
          cx: g.cx,
          cz: g.cz,
          thiefSpotted: spotted,
          lastSeenX: g.thiefLastSeenX,
          lastSeenZ: g.thiefLastSeenZ,
          lastSeenAge: g.thiefLastSeenAge,
        };

        // Audio proximity & roof obstruction fade tracked against whichever character the player controls
        const activeX = playRole === "police" ? g.cx : g.px;
        const activeZ = playRole === "police" ? g.cz : g.pz;
        streetAudio.updateDanfoProximity(
          Math.hypot(activeX - -2.15, activeZ - sim.danfoZ),
          true
        );

        if (barberAwningMatRef.current) {
          const underBarber =
            activeX > -11.4 && activeX < -5.8 && activeZ > -8.8 && activeZ < -2.8;
          barberAwningMatRef.current.opacity = THREE.MathUtils.lerp(
            barberAwningMatRef.current.opacity,
            underBarber ? 0.28 : 1.0,
            dt * 8
          );
        }
        if (kioskAwningMatRef.current) {
          const underKiosk =
            activeX > 5.0 && activeX < 10.2 && activeZ > -0.4 && activeZ < 4.6;
          kioskAwningMatRef.current.opacity = THREE.MathUtils.lerp(
            kioskAwningMatRef.current.opacity,
            underKiosk ? 0.28 : 1.0,
            dt * 8
          );
        }
        if (shelterRoofMatRef.current) {
          const underShelter =
            activeX > -7.8 && activeX < -4.6 && activeZ > -0.6 && activeZ < 3.8;
          shelterRoofMatRef.current.opacity = THREE.MathUtils.lerp(
            shelterRoofMatRef.current.opacity,
            underShelter ? 0.28 : 1.0,
            dt * 8
          );
        }

        // Token pickups (by Thief — whether player or AI)
        let pickedNew = false;
        for (const tok of hood.tokens) {
          if (g.collected.has(tok.id)) continue;
          if (Math.hypot(g.px - tok.x, g.pz - tok.z) <= TOKEN_PICKUP_DISTANCE) {
            g.collected.add(tok.id);
            pickedNew = true;
            streetAudio.playTokenPickup(g.collected.size);
          }
        }
        if (pickedNew) {
          onGameUpdate?.(g.timeLeft, Array.from(g.collected));
        }

        // Check finish-point escape (Thief wins in Thief mode; Police loses in Police mode)
        if (
          g.collected.size === hood.tokens.length &&
          Math.hypot(g.px - hood.finishPoint.x, g.pz - hood.finishPoint.z) <=
            hood.finishPoint.radius
        ) {
          g.ended = true;
          onThreatChange?.(false);
          streetAudio.updateDanfoProximity(99, false);
          if (playRole === "thief") {
            streetAudio.playRoundEnd("won");
            onGameEnd?.("won", g.timeLeft, g.collected.size);
          } else {
            streetAudio.playRoundEnd("tagged");
            onGameEnd?.("escaped", g.timeLeft, g.collected.size);
          }
        } else {
          // Close-chase threat cue & wall-safe tag check
          const threat =
            g.headStartLeft <= 0 && clearSight
              ? Math.max(0, Math.min(1, (5.2 - tagDist) / 4.2))
              : 0;
          policeRef.current?.setThreat?.(threat, t);
          if (threat > 0.12) {
            streetAudio.maybePlayCloseChasePulse(threat);
          }
          const isThreat = threat > 0.18;
          if (isThreat !== g.lastThreatState) {
            g.lastThreatState = isThreat;
            onThreatChange?.(isThreat);
          }

          const effectiveTagDist =
            playRole === "police" ? TAG_DISTANCE + 0.15 : TAG_DISTANCE;
          if (g.headStartLeft <= 0 && tagDist <= effectiveTagDist && clearSight) {
            onThreatChange?.(false);
            streetAudio.updateDanfoProximity(99, false);
            g.tagPos = { x: g.px, y: g.py, z: g.pz };
            g.tagFreezeLeft = prefersReducedMotion ? 0.05 : 0.45;
            if (playRole === "police") {
              streetAudio.playRoundEnd("won");
              g.pendingResult = "won";
            } else {
              streetAudio.playRoundEnd("tagged");
              g.pendingResult = "tagged";
            }
          }
        }
      }
    } else if (gamePhase === "countdown") {
      // Keep Thief & Police cleanly positioned at their starting spots during 3-2-1 countdown
      if (thiefRef.current?.group) {
        thiefRef.current.group.position.set(
          hood.playerStart.x,
          getCityGroundY(hood.playerStart.x, hood.playerStart.z),
          hood.playerStart.z
        );
        thiefRef.current.group.rotation.y = Math.PI / 2;
        thiefRef.current.setRunPose(0, 0);
      }
      if (policeRef.current?.group) {
        policeRef.current.group.position.set(
          hood.policeStart.x,
          getCityGroundY(hood.policeStart.x, hood.policeStart.z),
          hood.policeStart.z
        );
        policeRef.current.group.rotation.y = 0;
        policeRef.current.setRunPose(0, 0);
      }
    }
  });

  const showGameEntities = gamePhase !== "idle";
  const allTokensCollected = collectedTokenIds.length === hood.tokens.length;

  return (
    <>
      <CameraDirector
        cameraView={cameraView}
        prefersReducedMotion={prefersReducedMotion}
        followPosRef={followPosRef}
        followVelRef={followVelRef}
        onSceneReady={onSceneReady}
      />
      <NightStars opacityRef={nightFactorRef} />

      {/* Global Scene Lighting */}
      <ambientLight ref={ambientLightRef} intensity={0.28} color="#8ab8b0" />
      <hemisphereLight
        ref={hemiLightRef}
        args={["#e8f4f2", "#a8896c", 0.96]}
      />
      <directionalLight
        ref={sunLightRef}
        position={[12, 16, 9]}
        intensity={2.2}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={2}
        shadow-camera-far={56}
        shadow-bias={-0.0006}
      />

      {/* ==================== GROUND, ROAD, PAVEMENTS & JUNCTION ==================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -14]} receiveShadow>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial color="#a68162" roughness={0.95} />
      </mesh>

      {/* Main Asphalt Road extending down to the junction */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[8.2, 76]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* Visible Cross-Street Junction at z = -28 */}
      <mesh
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        position={[0, 0.005, -28]}
        receiveShadow
      >
        <planeGeometry args={[7.4, 56]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>
      {/* Crosswalk stripes before the junction */}
      {[-3.1, -2.1, -1.1, -0.1, 0.9, 1.9, 2.9].map((cx, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.012, -23.6]}>
          <planeGeometry args={[0.52, 1.55]} />
          <meshStandardMaterial color="#FFF1D6" roughness={0.9} />
        </mesh>
      ))}

      {/* Main Left Pavement (Across the road: wide enough for pedestrians to pass cleanly) */}
      <mesh position={[-8.6, 0.11, -3.5]} receiveShadow>
        <boxGeometry args={[9.0, 0.22, 41.5]} />
        <meshStandardMaterial map={textures.pavement} roughness={0.92} />
      </mesh>
      {/* Yellow & Black Bus-Stop Curb */}
      <mesh position={[-4.06, 0.115, 1.5]} receiveShadow>
        <boxGeometry args={[0.18, 0.23, 6.2]} />
        <meshStandardMaterial map={textures.curbYellowBlack} roughness={0.85} />
      </mesh>
      <mesh position={[-4.06, 0.115, -12.9]} receiveShadow>
        <boxGeometry args={[0.18, 0.23, 22.6]} />
        <meshStandardMaterial map={textures.curbWhiteBlack} roughness={0.85} />
      </mesh>
      <mesh position={[-4.06, 0.115, 10.9]} receiveShadow>
        <boxGeometry args={[0.18, 0.23, 12.6]} />
        <meshStandardMaterial map={textures.curbWhiteBlack} roughness={0.85} />
      </mesh>

      {/* Near-Side Right Pavement (x = +4.1 to +13.1, up to junction) */}
      <mesh position={[8.6, 0.11, -3.5]} receiveShadow>
        <boxGeometry args={[9.0, 0.22, 41.5]} />
        <meshStandardMaterial map={textures.pavement} roughness={0.92} />
      </mesh>
      <mesh position={[4.06, 0.115, -3.5]} receiveShadow>
        <boxGeometry args={[0.18, 0.23, 41.5]} />
        <meshStandardMaterial map={textures.curbWhiteBlack} roughness={0.85} />
      </mesh>

      {/* Far-side pavement beyond the junction */}
      <mesh position={[0, 0.11, -37.5]} receiveShadow>
        <boxGeometry args={[52, 0.22, 11.5]} />
        <meshStandardMaterial map={textures.pavement} roughness={0.92} />
      </mesh>

      {/* ==================== NEAR SIDE: PROVISIONS KIOSK (AUNTY BISI) ==================== */}
      <group position={[7.6, 0.22, 2.2]}>
        {/* Compact warm-sand & coral kiosk body facing -X toward the road */}
        <mesh position={[0.25, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 2.7, 3.6]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        {/* Serving counter ledge */}
        <mesh position={[-1.18, 0.84, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.12, 2.65]} />
          <meshStandardMaterial color="#C96750" roughness={0.8} />
        </mesh>
        {/* Warm kiosk interior */}
        <mesh position={[-1.01, 1.6, 0]}>
          <boxGeometry args={[0.06, 1.48, 2.45]} />
          <meshStandardMaterial color="#3b3228" roughness={0.85} />
        </mesh>
        <pointLight
          ref={kioskInteriorLightRef}
          position={[-1.25, 2.0, 0]}
          color="#FFB36B"
          intensity={0.55}
          distance={4.5}
          decay={2}
        />
        {/* Animated Petrol-Teal Kiosk Shutter (closes cleanly at Night) */}
        <mesh
          ref={kioskShutterRef}
          position={[-1.04, 2.3, 0]}
          scale={[1, 0.08, 1]}
          castShadow
        >
          <boxGeometry args={[0.08, 1.6, 2.5]} />
          <meshStandardMaterial map={textures.shutter} roughness={0.72} />
        </mesh>
        {/* Striped Lagos Awning (fades briefly if player runs under it) */}
        <mesh position={[-0.75, 2.74, 0]} rotation={[0, 0, 0.24]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.1, 3.9]} />
          <meshStandardMaterial
            ref={kioskAwningMatRef}
            map={textures.stripedAwning}
            roughness={0.78}
            transparent
            opacity={1}
          />
        </mesh>
        {/* Hand-painted BISI PROVISIONS signboard */}
        <mesh position={[-1.15, 2.98, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[2.6, 0.72, 0.08]} />
          <meshStandardMaterial map={textures.kioskSign} roughness={0.62} />
        </mesh>
        {/* Stacked beverage crates outside the kiosk */}
        <mesh position={[-1.35, 0.22, 1.42]} castShadow>
          <boxGeometry args={[0.54, 0.44, 0.44]} />
          <meshStandardMaterial color="#C96750" roughness={0.68} />
        </mesh>
        <mesh position={[-1.35, 0.66, 1.42]} castShadow>
          <boxGeometry args={[0.54, 0.44, 0.44]} />
          <meshStandardMaterial color="#174F4B" roughness={0.68} />
        </mesh>
        <mesh position={[-1.35, 0.22, -1.35]} castShadow>
          <boxGeometry args={[0.54, 0.44, 0.44]} />
          <meshStandardMaterial color="#174F4B" roughness={0.68} />
        </mesh>
      </group>

      {/* Near-side down-block building */}
      <group position={[8.8, 0.22, -12.5]}>
        <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 3.5, 7.6]} />
          <meshStandardMaterial map={textures.oppositeWall} roughness={0.92} />
        </mesh>
        <mesh position={[-0.25, 3.6, 0]} rotation={[0, 0, 0.09]} castShadow receiveShadow>
          <boxGeometry args={[4.1, 0.14, 7.9]} />
          <meshStandardMaterial map={textures.roof} roughness={0.82} />
        </mesh>
        <mesh position={[-1.72, 1.2, -1.2]}>
          <boxGeometry args={[0.08, 2.2, 2.1]} />
          <meshStandardMaterial map={textures.shutter} roughness={0.75} />
        </mesh>
        <mesh position={[-1.72, 1.65, 1.8]}>
          <boxGeometry args={[0.08, 1.35, 1.8]} />
          <meshStandardMaterial
            ref={oppositeWindowMatRef}
            color="#2b3836"
            emissive="#FFB36B"
            emissiveIntensity={0.05}
            roughness={0.6}
          />
        </mesh>
      </group>

      {/* ==================== ACROSS THE ROAD: BUS SHELTER ==================== */}
      <group position={[-6.4, 0.22, 1.6]}>
        {/* Back shelter panel in petrol teal */}
        <mesh position={[-0.55, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.12, 2.5, 3.4]} />
          <meshStandardMaterial color="#174F4B" roughness={0.78} />
        </mesh>
        {/* Front support posts */}
        <mesh position={[0.68, 1.35, -1.55]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 2.7, 6]} />
          <meshStandardMaterial color="#142B29" roughness={0.8} />
        </mesh>
        <mesh position={[0.68, 1.35, 1.55]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 2.7, 6]} />
          <meshStandardMaterial color="#142B29" roughness={0.8} />
        </mesh>
        {/* Slanted terracotta-coral corrugated shelter roof (fades if player runs under it) */}
        <mesh position={[0.08, 2.72, 0]} rotation={[0, 0, -0.1]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.12, 3.75]} />
          <meshStandardMaterial
            ref={shelterRoofMatRef}
            map={textures.coralAwning}
            roughness={0.78}
            transparent
            opacity={1}
          />
        </mesh>
        {/* Waiting bench inside shelter */}
        <mesh position={[-0.08, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.09, 2.45]} />
          <meshStandardMaterial color="#8c6240" roughness={0.86} />
        </mesh>
        <mesh position={[-0.08, 0.22, -0.95]} castShadow>
          <boxGeometry args={[0.42, 0.44, 0.16]} />
          <meshStandardMaterial color="#142B29" roughness={0.9} />
        </mesh>
        <mesh position={[-0.08, 0.22, 0.95]} castShadow>
          <boxGeometry args={[0.42, 0.44, 0.16]} />
          <meshStandardMaterial color="#142B29" roughness={0.9} />
        </mesh>
        {/* Bus Stop signpost at curb edge */}
        <mesh position={[1.72, 1.4, 1.55]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 2.8, 8]} />
          <meshStandardMaterial color="#142B29" roughness={0.8} />
        </mesh>
        <mesh position={[1.72, 2.48, 1.55]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[0.92, 0.48, 0.06]} />
          <meshStandardMaterial map={textures.busStopSign} roughness={0.55} />
        </mesh>
      </group>

      {/* ==================== ACROSS THE ROAD: MUSA'S SUYA STAND ==================== */}
      <group position={[0, 0.22, 0]}>
        <group position={[-5.85, 0, -2.2]}>
          {[
            [-0.42, -0.58],
            [0.42, -0.58],
            [-0.42, 0.58],
            [0.42, 0.58],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.44, lz]} castShadow>
              <boxGeometry args={[0.06, 0.88, 0.06]} />
              <meshStandardMaterial color="#142B29" roughness={0.85} />
            </mesh>
          ))}
          <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.3, 1.32]} />
            <meshStandardMaterial color="#1f2e2d" roughness={0.78} metalness={0.25} />
          </mesh>
          <mesh position={[0, 1.04, 0]}>
            <boxGeometry args={[0.8, 0.06, 1.14]} />
            <meshStandardMaterial
              ref={suyaEmberMatRef}
              color="#7a240e"
              emissive="#ff6b1a"
              emissiveIntensity={0.55}
              roughness={0.9}
            />
          </mesh>
          {[-0.36, -0.14, 0.08, 0.3].map((sz, i) => (
            <mesh key={i} position={[0, 1.09, sz]} castShadow>
              <boxGeometry args={[0.68, 0.055, 0.1]} />
              <meshStandardMaterial color="#6e2e18" roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[-0.08, 0.86, 1.04]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.08, 0.82]} />
            <meshStandardMaterial color="#875d3d" roughness={0.88} />
          </mesh>
          <mesh position={[-0.08, 0.42, 1.04]} castShadow>
            <boxGeometry args={[0.66, 0.84, 0.72]} />
            <meshStandardMaterial color="#593d28" roughness={0.9} />
          </mesh>
          <mesh position={[0.05, 0.93, 0.92]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.36]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.9} />
          </mesh>
          <mesh position={[-0.14, 0.99, 1.2]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.18, 8]} />
            <meshStandardMaterial color="#C96750" roughness={0.6} />
          </mesh>

          <mesh position={[-0.45, 1.38, -0.78]} castShadow>
            <boxGeometry args={[0.09, 2.76, 0.09]} />
            <meshStandardMaterial color="#4f3b2c" roughness={0.9} />
          </mesh>
          <mesh position={[0.05, 2.58, -0.22]} castShadow>
            <boxGeometry args={[1.18, 0.07, 0.07]} />
            <meshStandardMaterial color="#4f3b2c" roughness={0.9} />
          </mesh>
          <mesh position={[-0.1, 2.62, 0.16]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <boxGeometry args={[1.38, 0.52, 0.07]} />
            <meshStandardMaterial map={textures.suyaSign} roughness={0.62} />
          </mesh>
          <mesh position={[0.14, 2.38, -0.22]}>
            <cylinderGeometry args={[0.015, 0.015, 0.34, 6]} />
            <meshStandardMaterial color="#142b29" />
          </mesh>
          <mesh position={[0.14, 2.18, -0.22]}>
            <sphereGeometry args={[0.095, 10, 10]} />
            <meshStandardMaterial
              ref={suyaBulbMatRef}
              color="#FFF1D6"
              emissive="#FFB36B"
              emissiveIntensity={0.15}
            />
          </mesh>
          <pointLight
            ref={suyaBulbLightRef}
            position={[0.25, 2.12, -0.08]}
            color="#FFB36B"
            intensity={0}
            distance={12.0}
            decay={1.7}
          />
          <pointLight
            ref={suyaGrillLightRef}
            position={[0.3, 1.3, 0.1]}
            color="#FFB36B"
            intensity={0.35}
            distance={10.0}
            decay={1.75}
          />
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5.6, 0.015, -2.0]}>
          <circleGeometry args={[2.95, 24]} />
          <meshBasicMaterial
            ref={suyaPavementGlowMatRef}
            color="#FFB36B"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>

        <mesh ref={smoke1Ref} position={[-5.85, 1.4, -2.2]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#e6d6c3" transparent opacity={0.2} roughness={1} />
        </mesh>
        <mesh ref={smoke2Ref} position={[-5.85, 1.7, -2.25]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#e6d6c3" transparent opacity={0.18} roughness={1} />
        </mesh>
        <mesh ref={smoke3Ref} position={[-5.85, 2.0, -2.15]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#e6d6c3" transparent opacity={0.15} roughness={1} />
        </mesh>

        {/* Musa the suya seller */}
        <group position={[-6.65, 0, -2.15]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[-0.1, 0.38, 0]} castShadow>
            <boxGeometry args={[0.16, 0.76, 0.16]} />
            <meshStandardMaterial color="#142B29" roughness={0.85} />
          </mesh>
          <mesh position={[0.1, 0.38, 0]} castShadow>
            <boxGeometry args={[0.16, 0.76, 0.16]} />
            <meshStandardMaterial color="#142B29" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.08, 0]} castShadow>
            <boxGeometry args={[0.44, 0.6, 0.26]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.94, 0.14]} castShadow>
            <boxGeometry args={[0.38, 0.56, 0.04]} />
            <meshStandardMaterial color="#C96750" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.52, 0]} castShadow>
            <boxGeometry args={[0.26, 0.28, 0.26]} />
            <meshStandardMaterial color="#5e3922" roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.67, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.16, 0.1, 8]} />
            <meshStandardMaterial color="#174F4B" roughness={0.85} />
          </mesh>
          <mesh position={[-0.29, 1.06, 0.08]} rotation={[-0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.12, 0.46, 0.12]} />
            <meshStandardMaterial color="#5e3922" roughness={0.8} />
          </mesh>
          <group ref={musaRightArmRef} position={[0.29, 1.28, 0]} rotation={[-0.55, 0, 0]}>
            <mesh position={[0, -0.22, 0]} castShadow>
              <boxGeometry args={[0.12, 0.46, 0.12]} />
              <meshStandardMaterial color="#5e3922" roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ==================== ACROSS THE ROAD: TUNDE'S BARBER SHOP ==================== */}
      <group position={[-8.8, 0.22, -5.8]}>
        <mesh position={[-1.4, 1.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.35, 3.5, 4.8]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.75, -2.25]} castShadow receiveShadow>
          <boxGeometry args={[3.15, 3.5, 0.35]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.75, 2.25]} castShadow receiveShadow>
          <boxGeometry args={[3.15, 3.5, 0.35]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        <mesh position={[1.45, 3.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.84, 4.8]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        <mesh position={[1.45, 1.33, -1.95]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 2.66, 0.9]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>
        <mesh position={[1.45, 1.33, 1.95]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 2.66, 0.9]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.9} />
        </mesh>

        <mesh position={[-1.18, 1.5, 0]}>
          <boxGeometry args={[0.06, 1.2, 1.7]} />
          <meshStandardMaterial color="#9eb8c9" roughness={0.15} metalness={0.65} />
        </mesh>
        <mesh position={[0.1, 0.55, 0]} castShadow>
          <boxGeometry args={[0.68, 0.42, 0.68]} />
          <meshStandardMaterial color="#C96750" roughness={0.65} />
        </mesh>
        <mesh position={[-0.18, 0.95, 0]} castShadow>
          <boxGeometry args={[0.16, 0.65, 0.66]} />
          <meshStandardMaterial color="#C96750" roughness={0.65} />
        </mesh>
        <mesh position={[0.1, 0.2, 0]}>
          <cylinderGeometry args={[0.14, 0.26, 0.36, 8]} />
          <meshStandardMaterial color="#7e8796" metalness={0.5} roughness={0.4} />
        </mesh>
        <pointLight
          ref={barberInteriorLightRef}
          position={[0.4, 2.35, 0]}
          color="#FFB36B"
          intensity={0.7}
          distance={5.5}
          decay={2}
        />

        <mesh
          ref={barberShutterRef}
          position={[1.48, 2.56, 0]}
          scale={[1, 0.08, 1]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.12, 2.44, 3.05]} />
          <meshStandardMaterial map={textures.shutter} roughness={0.72} metalness={0.22} />
        </mesh>

        <mesh position={[0.45, 3.62, 0]} rotation={[0, 0, -0.11]} castShadow receiveShadow>
          <boxGeometry args={[4.6, 0.14, 5.1]} />
          <meshStandardMaterial
            ref={barberAwningMatRef}
            map={textures.coralAwning}
            roughness={0.78}
            metalness={0.12}
            transparent
            opacity={1}
          />
        </mesh>
        <mesh position={[2.45, 1.65, -2.15]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 3.3, 6]} />
          <meshStandardMaterial color="#174F4B" roughness={0.75} />
        </mesh>
        <mesh position={[2.45, 1.65, 2.15]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 3.3, 6]} />
          <meshStandardMaterial color="#174F4B" roughness={0.75} />
        </mesh>

        <mesh position={[2.56, 3.12, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[2.55, 0.78, 0.09]} />
          <meshStandardMaterial map={textures.barberSign} roughness={0.62} />
        </mesh>
        <mesh position={[1.63, 1.65, 1.88]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.48, 0.48, 0.03]} />
          <meshStandardMaterial map={textures.hoursCard} roughness={0.75} />
        </mesh>
        <mesh position={[2.05, 0.24, 1.55]} castShadow>
          <boxGeometry args={[0.38, 0.46, 0.38]} />
          <meshStandardMaterial color="#C96750" roughness={0.7} />
        </mesh>
      </group>

      {/* ==================== ACROSS THE ROAD: POS KIOSK ==================== */}
      <group position={[-7.8, 0.22, -10.2]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 2.7, 2.6]} />
          <meshStandardMaterial color="#174F4B" roughness={0.82} />
        </mesh>
        {/* Counter window glowing warm peach-amber at night */}
        <mesh position={[1.07, 1.5, 0]}>
          <boxGeometry args={[0.06, 0.95, 1.5]} />
          <meshStandardMaterial
            ref={posWindowMatRef}
            color="#2b3836"
            emissive="#FFB36B"
            emissiveIntensity={0.06}
            roughness={0.55}
          />
        </mesh>
        <pointLight
          ref={posLightRef}
          position={[1.55, 1.7, 0]}
          color="#FFB36B"
          intensity={0}
          distance={6.0}
          decay={2}
        />
        {/* Serving shelf */}
        <mesh position={[1.22, 0.98, 0]} castShadow>
          <boxGeometry args={[0.36, 0.09, 1.65]} />
          <meshStandardMaterial color="#D8B894" roughness={0.85} />
        </mesh>
        {/* Coral slanted mini-roof */}
        <mesh position={[0.2, 2.78, 0]} rotation={[0, 0, -0.14]} castShadow>
          <boxGeometry args={[2.75, 0.12, 2.95]} />
          <meshStandardMaterial map={textures.coralAwning} roughness={0.78} />
        </mesh>
        {/* FAST POS signboard */}
        <mesh position={[1.15, 2.48, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[1.95, 0.62, 0.07]} />
          <meshStandardMaterial map={textures.posSign} roughness={0.62} />
        </mesh>
      </group>

      {/* ==================== ACROSS THE ROAD: GOODS-OUTSIDE SHOP (MAMA BOLA) ==================== */}
      <group position={[-8.9, 0.22, -15.4]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 3.8, 5.2]} />
          <meshStandardMaterial map={textures.cornerShopWall} roughness={0.9} />
        </mesh>
        <mesh position={[0.35, 3.92, 0]} rotation={[0, 0, -0.1]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.14, 5.5]} />
          <meshStandardMaterial map={textures.roof} roughness={0.82} />
        </mesh>
        <mesh position={[1.72, 1.25, 0.15]}>
          <boxGeometry args={[0.08, 2.3, 2.2]} />
          <meshStandardMaterial
            ref={cornerShopDoorMatRef}
            color="#3d3832"
            emissive="#FFB36B"
            emissiveIntensity={0.08}
            roughness={0.7}
          />
        </mesh>
        <pointLight
          ref={cornerShopLightRef}
          position={[2.5, 2.1, 0.15]}
          color="#FFB36B"
          intensity={0}
          distance={8.5}
          decay={1.85}
        />
        <mesh position={[2.0, 3.35, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[3.1, 0.82, 0.09]} />
          <meshStandardMaterial map={textures.shopSign} roughness={0.6} />
        </mesh>

        {/* Striped market umbrella + goods displayed outside on pavement */}
        <group position={[2.65, 0, 1.55]}>
          <mesh position={[0, 1.22, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 2.44, 8]} />
            <meshStandardMaterial color="#142B29" roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.38, 0]} castShadow>
            <coneGeometry args={[1.42, 0.56, 8]} />
            <meshStandardMaterial map={textures.umbrella} roughness={0.75} side={THREE.DoubleSide} />
          </mesh>
          {/* Display table with provisions */}
          <mesh position={[-0.25, 0.72, -0.3]} castShadow receiveShadow>
            <boxGeometry args={[0.75, 0.08, 1.4]} />
            <meshStandardMaterial color="#875d3d" roughness={0.88} />
          </mesh>
          <mesh position={[-0.25, 0.36, -0.3]} castShadow>
            <boxGeometry args={[0.64, 0.72, 1.26]} />
            <meshStandardMaterial color="#593d28" roughness={0.9} />
          </mesh>
          {/* Yellow oil jerrycan & coral/teal crates displayed outside */}
          <mesh position={[-0.22, 0.96, -0.62]} castShadow>
            <boxGeometry args={[0.26, 0.38, 0.24]} />
            <meshStandardMaterial color="#F0B422" roughness={0.55} />
          </mesh>
          <mesh position={[-0.22, 0.92, -0.15]} castShadow>
            <boxGeometry args={[0.32, 0.3, 0.32]} />
            <meshStandardMaterial color="#174F4B" roughness={0.65} />
          </mesh>
          {/* Rice sacks leaning by the storefront */}
          <mesh position={[-0.55, 0.34, -2.95]} castShadow>
            <boxGeometry args={[0.48, 0.68, 0.42]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.9} />
          </mesh>
          <mesh position={[-0.55, 0.3, -2.42]} castShadow>
            <boxGeometry args={[0.48, 0.6, 0.42]} />
            <meshStandardMaterial color="#D8B894" roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* ==================== FARTHER DOWN: JUNCTION BUILDINGS, WATER TANKS & TREES ==================== */}
      {/* Left-back 2-storey warm-sand & coral block with rooftop water tank */}
      <group position={[-10.2, 0.22, -35.8]}>
        <mesh position={[0, 3.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.8, 6.2, 5.8]} />
          <meshStandardMaterial map={textures.barberWall} roughness={0.92} />
        </mesh>
        <mesh position={[0, 6.26, 0]}>
          <boxGeometry args={[7.1, 0.22, 6.1]} />
          <meshStandardMaterial color="#C96750" roughness={0.85} />
        </mesh>
        {/* Glowing peach-amber window */}
        <mesh position={[1.4, 4.3, 2.94]}>
          <boxGeometry args={[1.45, 1.15, 0.08]} />
          <meshStandardMaterial
            ref={junctionWin1MatRef}
            color="#1f3432"
            emissive="#FFB36B"
            emissiveIntensity={0.04}
          />
        </mesh>
        <mesh position={[-1.4, 4.3, 2.94]}>
          <boxGeometry args={[1.45, 1.15, 0.08]} />
          <meshStandardMaterial color="#174F4B" roughness={0.75} />
        </mesh>
        <RooftopWaterTank position={[1.6, 6.35, -0.6]} />
      </group>

      {/* Center-right 3-storey coral apartment block with rooftop water tank */}
      <group position={[4.2, 0.22, -36.5]}>
        <mesh position={[0, 4.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 8.6, 6.2]} />
          <meshStandardMaterial map={textures.cornerShopWall} roughness={0.92} />
        </mesh>
        <mesh position={[0, 8.66, 0]}>
          <boxGeometry args={[8.7, 0.24, 6.5]} />
          <meshStandardMaterial color="#174F4B" roughness={0.85} />
        </mesh>
        {/* Multi-storey windows */}
        {[-2.4, 0, 2.4].map((wx, idx) => (
          <mesh key={idx} position={[wx, 6.4, 3.14]}>
            <boxGeometry args={[1.35, 1.25, 0.08]} />
            <meshStandardMaterial
              ref={idx === 1 ? junctionWin2MatRef : undefined}
              color="#174F4B"
              emissive={idx === 1 ? "#FFB36B" : "#000000"}
              emissiveIntensity={idx === 1 ? 0.04 : 0}
            />
          </mesh>
        ))}
        {[-2.4, 0, 2.4].map((wx, idx) => (
          <mesh key={`mid-${idx}`} position={[wx, 3.9, 3.14]}>
            <boxGeometry args={[1.35, 1.25, 0.08]} />
            <meshStandardMaterial color="#174F4B" roughness={0.75} />
          </mesh>
        ))}
        <RooftopWaterTank position={[-2.2, 8.75, -0.5]} />
      </group>

      {/* Far-left low corner shop framing the junction */}
      <group position={[-17.4, 0.22, -34.8]}>
        <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.2, 3.6, 4.8]} />
          <meshStandardMaterial map={textures.oppositeWall} roughness={0.92} />
        </mesh>
        <mesh position={[0, 3.72, 0.2]} rotation={[0.08, 0, 0]}>
          <boxGeometry args={[5.5, 0.16, 5.4]} />
          <meshStandardMaterial map={textures.coralAwning} roughness={0.8} />
        </mesh>
      </group>

      {/* Stylized Lagos Trees giving the block depth */}
      <StreetTree position={[-5.9, 0.22, -21.2]} scale={0.95} />
      <StreetTree position={[6.4, 0.22, -21.0]} scale={1.08} />
      <StreetTree position={[-14.2, 0.22, -33.2]} scale={0.9} />

      {/* ==================== UTILITY POLES & DRAPED POWER LINES ==================== */}
      {[
        [-4.45, 5.0],
        [-4.45, -13.0],
        [-4.45, -23.0],
        [4.55, -3.5],
        [4.55, -22.5],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0.22, pz]}>
          <mesh position={[0, 3.4, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.13, 6.8, 7]} />
            <meshStandardMaterial color="#4a4038" roughness={0.92} />
          </mesh>
          <mesh position={[0, 6.45, 0]} castShadow>
            <boxGeometry args={[1.2, 0.09, 0.1]} />
            <meshStandardMaterial color="#3c342e" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <PowerCable start={[-4.45, 6.6, 5.0]} end={[-4.45, 6.6, -13.0]} sag={0.7} />
      <PowerCable start={[-4.45, 6.6, -13.0]} end={[-4.45, 6.6, -23.0]} sag={0.55} />
      <PowerCable start={[-4.45, 6.6, 5.0]} end={[4.55, 6.6, -3.5]} sag={0.62} />
      <PowerCable start={[4.55, 6.6, -3.5]} end={[4.55, 6.6, -22.5]} sag={0.72} />
      <PowerCable start={[-4.45, 6.6, -23.0]} end={[4.55, 6.6, -22.5]} sag={0.5} />

      {/* ==================== VEHICLES ==================== */}
      <DanfoBus ref={danfoRef} sideTexture={textures.danfoSide} />
      <PassingCar ref={carRef} />

      {/* ==================== 7 STAGGERED PEDESTRIANS ==================== */}
      {/* Ped 1: Bread Seller carrying Agege bread tray close up past Provisions Kiosk */}
      <Pedestrian
        ref={ped1Ref}
        shirtColor="#FFF1D6"
        pantsColor="#C96750"
        headwrapColor="#174F4B"
        isDress
        carryingBreadTray
        initialPosition={[5.15, 0.22, 6.4]}
      />

      {/* Ped 2: Bus Passenger A — waits at bus shelter, walks up and boards the danfo */}
      <Pedestrian
        ref={ped2Ref}
        shirtColor="#FFB36B"
        pantsColor="#174F4B"
        headwrapColor="#C96750"
        isDress
        initialPosition={[-5.55, 0.22, 1.3]}
      />

      {/* Ped 3: Bus Passenger B — waits at bus shelter in Day; shifts to suya stand at Night */}
      <Pedestrian
        ref={ped3Ref}
        shirtColor="#174F4B"
        pantsColor="#D8B894"
        initialPosition={[-5.65, 0.22, 2.35]}
      />

      {/* Ped 4: Shop Exiter (Ada) — emerges from shop in Day; gathers at suya stand at Night */}
      <Pedestrian
        ref={ped4Ref}
        shirtColor="#C96750"
        pantsColor="#142B29"
        headwrapColor="#FFF1D6"
        isDress
        initialPosition={[-6.9, 0.22, -15.0]}
      />

      {/* Ped 5: Road Crosser (Chidi) — crosses behind danfo to near-side pavement */}
      <Pedestrian
        ref={ped5Ref}
        shirtColor="#D8B894"
        pantsColor="#142B29"
        initialPosition={[-4.75, 0.22, 6.0]}
      />

      {/* Ped 6: Bus-stop / POS Walker (Tobi) — walks from junction, pauses at POS kiosk */}
      <Pedestrian
        ref={ped6Ref}
        shirtColor="#246B66"
        pantsColor="#FFF1D6"
        initialPosition={[-4.5, 0.22, -17.5]}
      />

      {/* Ped 7: Suya & Outdoor-Goods Customer (Bola) — strolls & pauses by suya stand */}
      <Pedestrian
        ref={ped7Ref}
        shirtColor="#C96750"
        pantsColor="#D8B894"
        initialPosition={[-5.65, 0.22, -0.4]}
      />

      {/* ==================== RESIDENTIAL BLOCKS & LAGOON ROAD DISTRICTS ==================== */}
      <CityDistricts
        textures={textures}
        nightFactor={timeOfDay === "night" ? 1 : 0}
      />

      {/* ==================== POLICE & THIEF GAME ENTITIES ==================== */}
      {showGameEntities && (
        <>
          <ThiefCharacter ref={thiefRef} />
          <PoliceCharacter ref={policeRef} />
          {hood.tokens.map((tok) => (
            <CollectibleToken
              key={`${roundId}-${hood.id}-${tok.id}`}
              x={tok.x}
              z={tok.z}
              collected={collectedTokenIds.includes(tok.id)}
              prefersReducedMotion={prefersReducedMotion}
            />
          ))}
          <SuyaReturnBeacon
            active={allTokensCollected && gamePhase === "playing"}
            x={hood.finishPoint.x}
            z={hood.finishPoint.z}
            prefersReducedMotion={prefersReducedMotion}
          />
          <TagBurstEffect
            position={gameRef.current.tagPos}
            prefersReducedMotion={prefersReducedMotion}
          />
        </>
      )}
    </>
  );
}

export function LagosStreetScene(props: LagosStreetSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [12.8, 8.3, 15.8], fov: 44, near: 0.2, far: 140 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <StreetWorld {...props} />
    </Canvas>
  );
}
