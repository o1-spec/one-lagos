export type NeighbourhoodId = "market" | "residential" | "lagoon";
export type PlayRole = "thief" | "police";

export interface RectObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  kind: "main" | "side" | "cutthrough" | "promenade";
  neighbourhood: NeighbourhoodId;
}

export interface TokenDef {
  id: string;
  label: string;
  x: number;
  z: number;
}

export interface NeighbourhoodConfig {
  id: NeighbourhoodId;
  name: string;
  tagline: string;
  finishLabel: string;
  mapFocus: { x: number; z: number };
  playerStart: { x: number; z: number };
  policeStart: { x: number; z: number };
  finishPoint: { x: number; z: number; radius: number };
  tokens: readonly TokenDef[];
}

export const CITY_BOUNDS = {
  minX: -50,
  maxX: 41.2, // Lagoon seawall edge at x = 41.5
  minZ: -48,
  maxZ: 14,
};

export const ROUND_DURATION_SECONDS = 75;
export const NIGHT_TRIGGER_REMAINING = 38;
export const HEAD_START_SECONDS = 2.4;
export const POLICE_MODE_HEAD_START_SECONDS = 1.9;
export const PLAYER_SPEED = 6.65;
export const POLICE_SPEED = 5.45;
export const AI_THIEF_SPEED = 5.55;
export const TAG_DISTANCE = 1.05;
export const TOKEN_PICKUP_DISTANCE = 1.35;

/**
 * Single source of truth for the connected road & pedestrian shortcut network.
 * Used identically by the 3D world, the cartographic City Map, and the compact Minimap.
 */
export const CITY_ROADS: readonly RoadSegment[] = [
  // Market Junction (Center)
  { id: "market-spine", x1: 0, z1: 14, x2: 0, z2: -46, width: 8.2, kind: "main", neighbourhood: "market" },
  { id: "market-cross", x1: -44, z1: -28, x2: 36, z2: -28, width: 7.4, kind: "main", neighbourhood: "market" },
  { id: "market-south", x1: -44, z1: 8, x2: 34, z2: 8, width: 6.8, kind: "main", neighbourhood: "market" },
  { id: "market-back-alley", x1: -12.4, z1: 8, x2: -12.4, z2: -28, width: 2.6, kind: "cutthrough", neighbourhood: "market" },
  { id: "market-east-alley", x1: 11.2, z1: 8, x2: 11.2, z2: -6, width: 2.4, kind: "cutthrough", neighbourhood: "market" },

  // Residential Blocks (West)
  { id: "res-palm-north", x1: -44, z1: -44, x2: 36, z2: -44, width: 6.4, kind: "side", neighbourhood: "residential" },
  { id: "res-inner-st", x1: -24, z1: 8, x2: -24, z2: -44, width: 6.2, kind: "side", neighbourhood: "residential" },
  { id: "res-outer-st", x1: -42, z1: 8, x2: -42, z2: -44, width: 6.2, kind: "side", neighbourhood: "residential" },
  { id: "res-cut-ew", x1: -42, z1: -10, x2: -12.4, z2: -10, width: 3.0, kind: "cutthrough", neighbourhood: "residential" },
  { id: "res-cut-ns", x1: -33, z1: -28, x2: -33, z2: -10, width: 2.8, kind: "cutthrough", neighbourhood: "residential" },

  // Lagoon Road (East Waterfront)
  { id: "lagoon-drive", x1: 34, z1: 8, x2: 34, z2: -44, width: 7.2, kind: "main", neighbourhood: "lagoon" },
  { id: "lagoon-inland-st", x1: 18, z1: 8, x2: 18, z2: -44, width: 5.8, kind: "side", neighbourhood: "lagoon" },
  { id: "lagoon-promenade", x1: 39.5, z1: 8, x2: 39.5, z2: -44, width: 3.2, kind: "promenade", neighbourhood: "lagoon" },
  { id: "lagoon-cut-ew", x1: 18, z1: -10, x2: 39.5, z2: -10, width: 2.8, kind: "cutthrough", neighbourhood: "lagoon" },
];

export const NEIGHBOURHOODS: Record<NeighbourhoodId, NeighbourhoodConfig> = {
  market: {
    id: "market",
    name: "Market Junction",
    tagline: "Barber, bus shelter, suya grill & tight market lanes",
    finishLabel: "Suya Stand",
    mapFocus: { x: -2, z: -8 },
    playerStart: { x: -4.8, z: -2.2 },
    policeStart: { x: -4.8, z: -14.8 },
    finishPoint: { x: -4.85, z: -2.2, radius: 1.85 },
    tokens: [
      { id: "m1", label: "Barber’s shop", x: -5.3, z: -6.1 },
      { id: "m2", label: "Residential cut-through", x: -24.0, z: -10.0 },
      { id: "m3", label: "Provisions & Lagoon link", x: 18.0, z: 2.2 },
    ],
  },
  residential: {
    id: "residential",
    name: "Residential Blocks",
    tagline: "Gated compounds, balconies & marked pedestrian shortcuts",
    finishLabel: "Compound Square",
    mapFocus: { x: -32, z: -16 },
    playerStart: { x: -24.0, z: -10.0 },
    policeStart: { x: -24.0, z: -24.5 },
    finishPoint: { x: -24.0, z: -10.0, radius: 2.0 },
    tokens: [
      { id: "r1", label: "West compound gate", x: -42.0, z: 2.0 },
      { id: "r2", label: "Palm Avenue north", x: -24.0, z: -41.5 },
      { id: "r3", label: "Market Junction corner", x: -4.8, z: -6.1 },
    ],
  },
  lagoon: {
    id: "lagoon",
    name: "Lagoon Road",
    tagline: "Waterfront promenade, bus turnaround & inland link",
    finishLabel: "Bus Turnaround",
    mapFocus: { x: 29, z: -12 },
    playerStart: { x: 34.0, z: 8.0 },
    policeStart: { x: 34.0, z: -7.5 },
    finishPoint: { x: 34.0, z: 8.0, radius: 2.2 },
    tokens: [
      { id: "l1", label: "Waterfront promenade", x: 39.4, z: -16.0 },
      { id: "l2", label: "Market Cross Avenue", x: 4.8, z: -28.0 },
      { id: "l3", label: "Aunty Bisi’s kiosk", x: 5.3, z: 2.2 },
    ],
  },
};

export const NEIGHBOURHOOD_LIST: readonly NeighbourhoodConfig[] = [
  NEIGHBOURHOODS.market,
  NEIGHBOURHOODS.residential,
  NEIGHBOURHOODS.lagoon,
];

/**
 * Solid AABB obstacles matching EVERY building, compound, kiosk, and stall in the 3D city.
 * All road corridors, pavements, and pedestrian cut-throughs remain cleanly open.
 */
export const CITY_OBSTACLES: readonly RectObstacle[] = [
  // --- Market Junction core stalls & shops ---
  { id: "suyaStand", minX: -6.95, maxX: -5.25, minZ: -3.05, maxZ: -0.75 },
  { id: "busShelter", minX: -7.15, maxX: -5.7, minZ: -0.25, maxZ: 3.45 },
  { id: "barberShop", minX: -10.55, maxX: -7.05, minZ: -8.35, maxZ: -3.25 },
  { id: "posKiosk", minX: -9.05, maxX: -6.55, minZ: -11.65, maxZ: -8.75 },
  { id: "mamaBolaShop", minX: -10.75, maxX: -7.05, minZ: -18.15, maxZ: -12.65 },
  { id: "provisionsKiosk", minX: 6.2, maxX: 9.2, minZ: 0.2, maxZ: 4.15 },
  { id: "nearBuilding", minX: 7.0, maxX: 10.6, minZ: -16.4, maxZ: -8.6 },

  // --- Market Junction north-of-cross blocks (z = -40..-32) ---
  { id: "juncNorthWest", minX: -13.6, maxX: -6.8, minZ: -39.2, maxZ: -32.8 },
  { id: "juncNorthEast", minX: 6.2, maxX: 14.0, minZ: -39.6, maxZ: -33.2 },

  // --- Residential Blocks (West: x = -48..-14, cleanly respecting cut-throughs at z=-10 & x=-33) ---
  // Block R1: between x=-20..-14.5, z=-7..+3
  { id: "resHouse1", minX: -20.2, maxX: -14.6, minZ: -7.4, maxZ: 3.2 },
  // Block R2: between x=-20..-14.5, z=-23..-13
  { id: "resHouse2", minX: -20.2, maxX: -14.6, minZ: -23.4, maxZ: -12.8 },
  // Block R3: between x=-38.2..-28.0, z=-7..+3 (south of EW cut-through)
  { id: "resCompoundSW", minX: -38.0, maxX: -28.0, minZ: -7.4, maxZ: 3.2 },
  // Block R4a & R4b: split by NS cut-through at x = -33 (between z=-23..-13)
  { id: "resHouseMidW", minX: -38.4, maxX: -35.0, minZ: -23.4, maxZ: -12.8 },
  { id: "resHouseMidE", minX: -31.0, maxX: -27.6, minZ: -23.4, maxZ: -12.8 },
  // Block R5 & R6: north of Market Cross Avenue (z = -40..-32)
  { id: "resNorthW", minX: -38.2, maxX: -28.0, minZ: -40.0, maxZ: -32.6 },
  { id: "resNorthE", minX: -20.2, maxX: -14.6, minZ: -40.0, maxZ: -32.6 },
  // Far-west skyline edge houses (x = -49..-45.6)
  { id: "resEdgeS", minX: -49.2, maxX: -45.6, minZ: -22.0, maxZ: 3.0 },
  { id: "resEdgeN", minX: -49.2, maxX: -45.6, minZ: -40.0, maxZ: -32.4 },

  // --- Lagoon Road (East: x = +14..+39, cleanly respecting cut-through at z=-10 & turnaround at (34, 8)) ---
  { id: "lagoonBlockS", minX: 22.0, maxX: 29.6, minZ: -7.2, maxZ: 3.2 },
  { id: "lagoonBlockM", minX: 22.0, maxX: 29.6, minZ: -23.2, maxZ: -12.8 },
  { id: "lagoonBlockN", minX: 22.0, maxX: 29.6, minZ: -40.0, maxZ: -32.6 },
  // Central roundabout planter at Lagoon Bus Turnaround (x=34, z=8)
  { id: "turnaroundIsland", minX: 32.8, maxX: 35.2, minZ: 6.8, maxZ: 9.2 },
];

export function resolveCityMovement(
  x: number,
  z: number,
  radius = 0.44
): { x: number; z: number } {
  let rx = Math.max(CITY_BOUNDS.minX + radius, Math.min(CITY_BOUNDS.maxX - radius, x));
  let rz = Math.max(CITY_BOUNDS.minZ + radius, Math.min(CITY_BOUNDS.maxZ - radius, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const obs of CITY_OBSTACLES) {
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

export function hasClearCityPath(
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  for (const obs of CITY_OBSTACLES) {
    if (segmentIntersectsRect(x1, z1, x2, z2, obs, 0.08)) {
      return false;
    }
  }
  return true;
}

/**
 * Connected city-wide waypoint graph spanning Market Junction, Residential Blocks,
 * Lagoon Road, all junctions, and pedestrian cut-throughs.
 */
interface WaypointNode {
  x: number;
  z: number;
  neighbors: number[];
}

export const CITY_WAYPOINTS: readonly WaypointNode[] = [
  // Market Spine (0..7)
  { x: -4.8, z: 8.0, neighbors: [1, 8, 12, 16] },     // 0: South Market Junction W
  { x: -4.8, z: 1.8, neighbors: [0, 2] },             // 1: Bus Shelter
  { x: -4.8, z: -2.2, neighbors: [1, 3] },            // 2: Suya Stand
  { x: -4.8, z: -6.0, neighbors: [2, 4, 14] },        // 3: Barber Shop
  { x: -4.8, z: -10.2, neighbors: [3, 5] },           // 4: POS Kiosk
  { x: -4.8, z: -15.4, neighbors: [4, 6] },           // 5: Mama Bola
  { x: -4.8, z: -28.0, neighbors: [5, 7, 11, 15, 19] },// 6: Market Cross Junction W
  { x: -4.8, z: -44.0, neighbors: [6, 20, 29] },      // 7: Palm Ave Junction W

  // Market Back Alley (8..11)
  { x: -12.4, z: 8.0, neighbors: [0, 9, 16] },        // 8: Back Alley South
  { x: -12.4, z: -10.0, neighbors: [8, 10, 17] },     // 9: Back Alley Mid (connects Res cut-through!)
  { x: -12.4, z: -20.5, neighbors: [9, 11] },         // 10: Back Alley North
  { x: -12.4, z: -28.0, neighbors: [10, 6, 19] },     // 11: Back Alley Cross

  // Market East Pavement (12..15)
  { x: 5.2, z: 8.0, neighbors: [0, 13, 25] },         // 12: South Market East
  { x: 5.2, z: 2.2, neighbors: [12, 14] },            // 13: Provisions Kiosk Front
  { x: 5.2, z: -6.0, neighbors: [13, 15, 3] },        // 14: Mid Market East
  { x: 5.2, z: -28.0, neighbors: [14, 6, 27] },       // 15: Market Cross East

  // Residential Inner Street x = -24 (16..20)
  { x: -24.0, z: 8.0, neighbors: [8, 17, 21] },       // 16: Res Inner South
  { x: -24.0, z: -10.0, neighbors: [16, 18, 9, 24] }, // 17: Compound Gate Square (cut-through hub!)
  { x: -24.0, z: -19.0, neighbors: [17, 19] },        // 18: Res Inner Mid
  { x: -24.0, z: -28.0, neighbors: [18, 20, 11, 23] },// 19: Res Inner Cross
  { x: -24.0, z: -44.0, neighbors: [19, 7, 23] },     // 20: Res Inner Palm North

  // Residential Outer Street x = -42 & Cut-Through x = -33 (21..24)
  { x: -42.0, z: 8.0, neighbors: [16, 22] },          // 21: Res Outer South
  { x: -42.0, z: -10.0, neighbors: [21, 23, 24] },    // 22: Res Outer Cut-Through
  { x: -42.0, z: -28.0, neighbors: [22, 19, 20] },    // 23: Res Outer Cross
  { x: -33.0, z: -10.0, neighbors: [17, 22, 19] },    // 24: Mid-Block Cut-Through

  // Lagoon Inland Street x = +18 (25..29)
  { x: 18.0, z: 8.0, neighbors: [12, 26, 30] },       // 25: Lagoon Inland South
  { x: 18.0, z: -10.0, neighbors: [25, 27, 31] },     // 26: Lagoon Inland Cut-Through
  { x: 18.0, z: -28.0, neighbors: [26, 28, 15, 32] }, // 27: Lagoon Inland Cross
  { x: 18.0, z: -44.0, neighbors: [27, 29, 33] },     // 28: Lagoon Inland North
  { x: 5.2, z: -44.0, neighbors: [7, 28] },           // 29: Palm Ave East

  // Lagoon Drive x = +34 & Waterfront Promenade x = +39.4 (30..35)
  { x: 34.0, z: 4.5, neighbors: [25, 31, 34] },       // 30: Bus Turnaround Approach
  { x: 34.0, z: -10.0, neighbors: [30, 32, 26, 35] }, // 31: Lagoon Drive Mid
  { x: 34.0, z: -28.0, neighbors: [31, 33, 27, 35] }, // 32: Lagoon Drive Cross
  { x: 34.0, z: -44.0, neighbors: [32, 28] },         // 33: Lagoon Drive North
  { x: 39.4, z: 4.5, neighbors: [30, 35] },           // 34: Promenade South
  { x: 39.4, z: -16.0, neighbors: [34, 31, 32] },     // 35: Promenade North
];

function findNearestCityWaypoint(x: number, z: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < CITY_WAYPOINTS.length; i++) {
    const wp = CITY_WAYPOINTS[i];
    const d = Math.hypot(wp.x - x, wp.z - z);
    if (d < bestDist && hasClearCityPath(x, z, wp.x, wp.z)) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestDist === Infinity) {
    for (let i = 0; i < CITY_WAYPOINTS.length; i++) {
      const wp = CITY_WAYPOINTS[i];
      const d = Math.hypot(wp.x - x, wp.z - z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

export function getCityChaserNextTarget(
  chaserX: number,
  chaserZ: number,
  playerX: number,
  playerZ: number
): { x: number; z: number } {
  if (hasClearCityPath(chaserX, chaserZ, playerX, playerZ)) {
    return { x: playerX, z: playerZ };
  }

  const startIdx = findNearestCityWaypoint(chaserX, chaserZ);
  const goalIdx = findNearestCityWaypoint(playerX, playerZ);
  if (startIdx === goalIdx) {
    return { x: CITY_WAYPOINTS[goalIdx].x, z: CITY_WAYPOINTS[goalIdx].z };
  }

  const n = CITY_WAYPOINTS.length;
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

    const uNode = CITY_WAYPOINTS[u];
    for (const v of uNode.neighbors) {
      if (visited[v]) continue;
      const vNode = CITY_WAYPOINTS[v];
      const w = Math.hypot(vNode.x - uNode.x, vNode.z - uNode.z);
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  let curr = goalIdx;
  while (prev[curr] !== -1 && prev[curr] !== startIdx) {
    curr = prev[curr];
  }
  const targetIdx =
    Math.hypot(
      CITY_WAYPOINTS[startIdx].x - chaserX,
      CITY_WAYPOINTS[startIdx].z - chaserZ
    ) < 1.1
      ? curr
      : startIdx;

  return {
    x: CITY_WAYPOINTS[targetIdx].x,
    z: CITY_WAYPOINTS[targetIdx].z,
  };
}

/**
 * Computes a multi-waypoint street path from (fromX, fromZ) to (toX, toZ).
 * When (avoidX, avoidZ) is provided, waypoints near the Police officer receive a
 * cost penalty so the AI Thief chooses an alternate side street or cut-through.
 */
export function computeCityRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  avoidX?: number,
  avoidZ?: number
): { x: number; z: number }[] {
  const startIdx = findNearestCityWaypoint(fromX, fromZ);
  const goalIdx = findNearestCityWaypoint(toX, toZ);
  if (startIdx === goalIdx) {
    return [{ x: toX, z: toZ }];
  }

  const n = CITY_WAYPOINTS.length;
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

    const uNode = CITY_WAYPOINTS[u];
    for (const v of uNode.neighbors) {
      if (visited[v]) continue;
      const vNode = CITY_WAYPOINTS[v];
      let w = Math.hypot(vNode.x - uNode.x, vNode.z - uNode.z);
      if (avoidX !== undefined && avoidZ !== undefined) {
        const threatDist = Math.hypot(vNode.x - avoidX, vNode.z - avoidZ);
        if (threatDist < 9.5) {
          w += (9.5 - threatDist) * 3.8;
        }
      }
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  const indices: number[] = [];
  let curr = goalIdx;
  while (curr !== -1) {
    indices.push(curr);
    if (curr === startIdx) break;
    curr = prev[curr];
  }
  indices.reverse();

  const route: { x: number; z: number }[] = [];
  for (let i = 0; i < indices.length; i++) {
    const wp = CITY_WAYPOINTS[indices[i]];
    if (i === 0 && Math.hypot(wp.x - fromX, wp.z - fromZ) < 1.2) continue;
    route.push({ x: wp.x, z: wp.z });
  }
  route.push({ x: toX, z: toZ });
  return route;
}

/** Ground elevation: 0.0 on main asphalt lanes, 0.22 on pavements & cut-throughs */
export function getCityGroundY(x: number, z: number): number {
  const onMainNS = Math.abs(x) < 4.05 || Math.abs(x - 34) < 3.55;
  const onCrossEW =
    Math.abs(z + 28) < 3.65 ||
    Math.abs(z - 8) < 3.35 ||
    Math.abs(z + 44) < 3.15;
  const onSideNS =
    Math.abs(x + 24) < 3.05 ||
    Math.abs(x + 42) < 3.05 ||
    Math.abs(x - 18) < 2.85;
  return onMainNS || onCrossEW || onSideNS ? 0.0 : 0.22;
}
