export interface RectObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TokenDef {
  id: string;
  label: string;
  x: number;
  z: number;
}

export const PLAY_BOUNDS = {
  minX: -12.0,
  maxX: 11.8,
  minZ: -21.8,
  maxZ: 8.8,
};

export const PLAYER_START = { x: -4.8, z: -2.2 };
export const POLICE_START = { x: -4.8, z: -13.6 };
export const SUYA_RETURN_ZONE = { x: -4.85, z: -2.2, radius: 1.7 };

export const ROUND_DURATION_SECONDS = 60;
export const NIGHT_TRIGGER_REMAINING = 30;
export const HEAD_START_SECONDS = 2.6;
export const PLAYER_SPEED = 5.45;
export const POLICE_SPEED = 4.45;
export const TAG_DISTANCE = 0.92;
export const TOKEN_PICKUP_DISTANCE = 1.2;

/** Three clearly visible tokens: barber, bus shelter, and near-side provisions kiosk */
export const ROUND_TOKENS: readonly TokenDef[] = [
  { id: "barber", label: "Barber’s shop", x: -5.3, z: -6.1 },
  { id: "bus", label: "Bus shelter", x: -5.0, z: 1.85 },
  { id: "kiosk", label: "Provisions kiosk", x: 5.3, z: 2.2 },
] as const;

/**
 * Solid AABB obstacles matching the 3D shop walls, kiosks, bus shelter, and suya stand.
 * Leaves both the open front pavements AND pedestrian back-routes behind the kiosks!
 */
export const STREET_OBSTACLES: readonly RectObstacle[] = [
  // Across the road (left side): leaves back route along x ~ -11.3
  { id: "suyaStand", minX: -6.95, maxX: -5.25, minZ: -3.05, maxZ: -0.75 },
  { id: "busShelter", minX: -7.15, maxX: -5.7, minZ: -0.25, maxZ: 3.45 },
  { id: "barberShop", minX: -10.55, maxX: -7.05, minZ: -8.35, maxZ: -3.25 },
  { id: "posKiosk", minX: -9.05, maxX: -6.55, minZ: -11.65, maxZ: -8.75 },
  { id: "mamaBolaShop", minX: -10.75, maxX: -7.05, minZ: -18.15, maxZ: -12.65 },
  // Near side (right side): leaves back route behind provisions kiosk along x ~ +10.4
  { id: "provisionsKiosk", minX: 6.2, maxX: 9.2, minZ: 0.2, maxZ: 4.15 },
  { id: "nearBuilding", minX: 7.0, maxX: 10.6, minZ: -16.4, maxZ: -8.6 },
];

/** Resolves circle-vs-AABB collisions and clamps within playable street bounds */
export function resolveStreetMovement(
  x: number,
  z: number,
  radius = 0.42
): { x: number; z: number } {
  let rx = Math.max(PLAY_BOUNDS.minX + radius, Math.min(PLAY_BOUNDS.maxX - radius, x));
  let rz = Math.max(PLAY_BOUNDS.minZ + radius, Math.min(PLAY_BOUNDS.maxZ - radius, z));

  // Two passes cleanly handle corners between adjacent stalls
  for (let pass = 0; pass < 2; pass++) {
    for (const obs of STREET_OBSTACLES) {
      const closestX = Math.max(obs.minX, Math.min(rx, obs.maxX));
      const closestZ = Math.max(obs.minZ, Math.min(rz, obs.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Center inside AABB: push out along shallowest axis
          const penLeft = Math.abs(rx - obs.minX);
          const penRight = Math.abs(obs.maxX - rx);
          const penTop = Math.abs(rz - obs.minZ);
          const penBottom = Math.abs(obs.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = obs.minX - radius;
          else if (minPen === penRight) rx = obs.maxX + radius;
          else if (minPen === penTop) rz = obs.minZ - radius;
          else rz = obs.maxZ + radius;
        }
      }
    }
  }

  return { x: rx, z: rz };
}

/** Slab test for 2D segment vs AABB — ensures chaser cannot tag or see through walls/stalls */
function segmentIntersectsRect(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obs: RectObstacle,
  pad = 0.08
): boolean {
  const minX = obs.minX - pad;
  const maxX = obs.maxX + pad;
  const minZ = obs.minZ - pad;
  const maxZ = obs.maxZ + pad;

  const dx = x2 - x1;
  const dz = z2 - z1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    let t1 = (minX - x1) / dx;
    let t2 = (maxX - x1) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    let t1 = (minZ - z1) / dz;
    let t2 = (maxZ - z1) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

/** True when there is no solid wall, kiosk, or stall blocking the path between A and B */
export function hasClearPath(
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  for (const obs of STREET_OBSTACLES) {
    if (segmentIntersectsRect(x1, z1, x2, z2, obs, 0.06)) {
      return false;
    }
  }
  return true;
}

/** Connected waypoint graph along pavements, crossings, and back-kiosk routes */
interface WaypointNode {
  x: number;
  z: number;
  neighbors: number[];
}

export const CHASER_WAYPOINTS: readonly WaypointNode[] = [
  // Left open pavement (0..6)
  { x: -4.7, z: 5.2, neighbors: [1, 7, 11] },       // 0: south bus-stop crossing
  { x: -4.7, z: 1.8, neighbors: [0, 2] },           // 1: bus shelter front
  { x: -4.7, z: -2.2, neighbors: [1, 3] },          // 2: suya stand front
  { x: -4.7, z: -6.0, neighbors: [2, 4, 14] },      // 3: barber front + mid crossing
  { x: -4.7, z: -10.2, neighbors: [3, 5] },         // 4: POS front
  { x: -4.7, z: -14.8, neighbors: [4, 6] },         // 5: Mama Bola front
  { x: -4.7, z: -19.8, neighbors: [5, 10, 16] },    // 6: north junction crossing

  // Left back-kiosk pedestrian route (7..10)
  { x: -11.3, z: 5.2, neighbors: [0, 8] },          // 7: south behind shelter
  { x: -11.3, z: -1.8, neighbors: [7, 9] },         // 8: behind suya/shelter
  { x: -11.3, z: -10.2, neighbors: [8, 10] },       // 9: behind barber/POS
  { x: -11.3, z: -19.8, neighbors: [9, 6] },        // 10: north behind shops

  // Right open pavement (11..16)
  { x: 5.2, z: 5.2, neighbors: [0, 12, 17] },       // 11: near-side south crossing
  { x: 5.2, z: 2.2, neighbors: [11, 13] },          // 12: provisions kiosk front
  { x: 5.2, z: -1.8, neighbors: [12, 14, 19] },     // 13: north of provisions kiosk
  { x: 5.2, z: -6.0, neighbors: [13, 15, 3] },      // 14: mid-road crossing east
  { x: 5.2, z: -13.0, neighbors: [14, 16] },        // 15: opposite Mama Bola
  { x: 5.2, z: -19.8, neighbors: [15, 6] },         // 16: north junction crossing east

  // Right back-kiosk pedestrian route behind Aunty Bisi's Provisions Kiosk (17..19)
  { x: 10.4, z: 5.2, neighbors: [11, 18] },         // 17: south behind kiosk
  { x: 10.4, z: 2.2, neighbors: [17, 19] },         // 18: directly behind kiosk
  { x: 10.4, z: -1.8, neighbors: [18, 13] },        // 19: north behind kiosk
];

function findNearestWaypoint(x: number, z: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < CHASER_WAYPOINTS.length; i++) {
    const wp = CHASER_WAYPOINTS[i];
    const d = Math.hypot(wp.x - x, wp.z - z);
    if (d < bestDist && hasClearPath(x, z, wp.x, wp.z)) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestDist === Infinity) {
    // Fallback to absolute nearest if squeezed tightly behind a corner
    for (let i = 0; i < CHASER_WAYPOINTS.length; i++) {
      const wp = CHASER_WAYPOINTS[i];
      const d = Math.hypot(wp.x - x, wp.z - z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

/**
 * Returns the next world (x, z) target for the police chaser to move toward,
 * routing cleanly around walls, kiosks, and stalls using Dijkstra on CHASER_WAYPOINTS.
 */
export function getChaserNextTarget(
  chaserX: number,
  chaserZ: number,
  playerX: number,
  playerZ: number
): { x: number; z: number } {
  // Direct line of sight with no stall/wall in between: pursue directly
  if (hasClearPath(chaserX, chaserZ, playerX, playerZ)) {
    return { x: playerX, z: playerZ };
  }

  const startIdx = findNearestWaypoint(chaserX, chaserZ);
  const goalIdx = findNearestWaypoint(playerX, playerZ);
  if (startIdx === goalIdx) {
    return { x: CHASER_WAYPOINTS[goalIdx].x, z: CHASER_WAYPOINTS[goalIdx].z };
  }

  const n = CHASER_WAYPOINTS.length;
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const visited = new Array<boolean>(n).fill(false);
  dist[startIdx] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === goalIdx) break;
    visited[u] = true;

    const uNode = CHASER_WAYPOINTS[u];
    for (const v of uNode.neighbors) {
      if (visited[v]) continue;
      const vNode = CHASER_WAYPOINTS[v];
      const w = Math.hypot(vNode.x - uNode.x, vNode.z - uNode.z);
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  // Reconstruct first hop after startIdx
  let curr = goalIdx;
  while (prev[curr] !== -1 && prev[curr] !== startIdx) {
    curr = prev[curr];
  }
  const targetIdx =
    Math.hypot(
      CHASER_WAYPOINTS[startIdx].x - chaserX,
      CHASER_WAYPOINTS[startIdx].z - chaserZ
    ) < 0.85
      ? curr
      : startIdx;

  return {
    x: CHASER_WAYPOINTS[targetIdx].x,
    z: CHASER_WAYPOINTS[targetIdx].z,
  };
}

/** Ground elevation Y: 0.22 on raised pavements, 0.0 on the asphalt road */
export function getGroundY(x: number): number {
  return Math.abs(x) >= 4.05 ? 0.22 : 0.0;
}
