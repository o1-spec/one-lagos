"use client";

import { StreetTextures } from "./textures";

interface CityDistrictsProps {
  textures: StreetTextures;
  nightFactor: number;
}

/** Modular Lagos residential house / compound block with distinct gate, balcony & roofline */
function ResidentialHouse({
  position,
  width,
  depth,
  height,
  wallColor,
  roofType,
  gateColor,
  hasBalcony = false,
  facing = "east",
  textures,
  nightFactor,
}: {
  position: [number, number, number];
  width: number;
  depth: number;
  height: number;
  wallColor: string;
  roofType: "pitched" | "flat" | "coral";
  gateColor: string;
  hasBalcony?: boolean;
  facing?: "east" | "west" | "south";
  textures: StreetTextures;
  nightFactor: number;
}) {
  const winEmissive = 0.04 + nightFactor * 1.15;
  const rotY =
    facing === "east" ? 0 : facing === "west" ? Math.PI : Math.PI / 2;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Main building body */}
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>

      {/* Distinct Roofline */}
      {roofType === "pitched" && (
        <mesh position={[0, height + 0.55, 0]} castShadow>
          <coneGeometry args={[Math.max(width, depth) * 0.68, 1.15, 4]} />
          <meshStandardMaterial map={textures.coralAwning} roughness={0.82} />
        </mesh>
      )}
      {roofType === "coral" && (
        <mesh position={[0.1, height + 0.14, 0]} rotation={[0, 0, -0.08]} castShadow>
          <boxGeometry args={[width + 0.6, 0.18, depth + 0.6]} />
          <meshStandardMaterial map={textures.coralAwning} roughness={0.8} />
        </mesh>
      )}
      {roofType === "flat" && (
        <mesh position={[0, height + 0.15, 0]}>
          <boxGeometry args={[width + 0.25, 0.3, depth + 0.25]} />
          <meshStandardMaterial color="#174F4B" roughness={0.85} />
        </mesh>
      )}

      {/* Compound Gate on front (+X face) */}
      <mesh position={[width / 2 + 0.04, 1.15, 0]}>
        <boxGeometry args={[0.08, 2.3, Math.min(2.4, depth * 0.45)]} />
        <meshStandardMaterial color={gateColor} roughness={0.7} />
      </mesh>
      {/* Gate pillar caps */}
      <mesh position={[width / 2 + 0.14, 2.4, -Math.min(1.3, depth * 0.25)]}>
        <boxGeometry args={[0.28, 0.24, 0.28]} />
        <meshStandardMaterial color="#FFF1D6" roughness={0.8} />
      </mesh>
      <mesh position={[width / 2 + 0.14, 2.4, Math.min(1.3, depth * 0.25)]}>
        <boxGeometry args={[0.28, 0.24, 0.28]} />
        <meshStandardMaterial color="#FFF1D6" roughness={0.8} />
      </mesh>

      {/* Optional upper balcony for 2-storey / 3-storey orientation */}
      {hasBalcony && height >= 5.0 && (
        <group position={[width / 2 + 0.42, height * 0.56, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.85, 0.16, depth * 0.64]} />
            <meshStandardMaterial color="#FFF1D6" roughness={0.85} />
          </mesh>
          <mesh position={[0.38, 0.46, 0]}>
            <boxGeometry args={[0.08, 0.78, depth * 0.64]} />
            <meshStandardMaterial color="#174F4B" roughness={0.75} />
          </mesh>
          {/* Glowing upper balcony window */}
          <mesh position={[-0.38, 0.65, 0]}>
            <boxGeometry args={[0.08, 1.15, depth * 0.38]} />
            <meshStandardMaterial
              color="#223634"
              emissive="#FFB36B"
              emissiveIntensity={winEmissive}
            />
          </mesh>
        </group>
      )}

      {/* Ground-floor window */}
      <mesh position={[width / 2 + 0.04, 1.75, depth * 0.32]}>
        <boxGeometry args={[0.06, 0.95, 1.05]} />
        <meshStandardMaterial
          color="#1d3230"
          emissive="#FFB36B"
          emissiveIntensity={winEmissive * 0.75}
        />
      </mesh>
    </group>
  );
}

/** Marked pedestrian cut-through archway so players spot shortcuts immediately */
function CutThroughArch({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-1.35, 1.4, 0]} castShadow>
        <boxGeometry args={[0.24, 2.8, 0.24]} />
        <meshStandardMaterial color="#174F4B" roughness={0.78} />
      </mesh>
      <mesh position={[1.35, 1.4, 0]} castShadow>
        <boxGeometry args={[0.24, 2.8, 0.24]} />
        <meshStandardMaterial color="#174F4B" roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.72, 0]} castShadow>
        <boxGeometry args={[3.0, 0.26, 0.28]} />
        <meshStandardMaterial color="#C96750" roughness={0.75} />
      </mesh>
    </group>
  );
}

/**
 * Renders the connected road surfaces, Residential Blocks (West),
 * Lagoon Road waterfront, Bus Turnaround, Seawall Promenade, and Lagoon Bridge (East).
 */
export function CityDistricts({ textures, nightFactor }: CityDistrictsProps) {
  return (
    <group>
      {/* ==================== CONNECTED ROAD NETWORK ==================== */}
      {/* South Connector Road (z = +8, linking Residential <-> Market <-> Lagoon Turnaround) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-4, 0.006, 8]} receiveShadow>
        <planeGeometry args={[6.8, 82]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* North Palm Avenue (z = -44, linking Residential <-> Market <-> Lagoon Drive) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-4, 0.006, -44]} receiveShadow>
        <planeGeometry args={[6.4, 84]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* Extended Market Cross Avenue (z = -28, spanning x = -46 to +38) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-4, 0.007, -28]} receiveShadow>
        <planeGeometry args={[7.4, 84]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* Residential Side Streets (x = -24 and x = -42) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24, 0.005, -18]} receiveShadow>
        <planeGeometry args={[6.2, 56]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-42, 0.005, -18]} receiveShadow>
        <planeGeometry args={[6.2, 56]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* Lagoon Inland Street (x = +18) & Lagoon Drive (x = +34) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0.005, -18]} receiveShadow>
        <planeGeometry args={[5.8, 56]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, 0.006, -18]} receiveShadow>
        <planeGeometry args={[7.2, 56]} />
        <meshStandardMaterial map={textures.road} roughness={0.88} />
      </mesh>

      {/* Wide Sand-Paved District Base (covers pavements & marked pedestrian cut-throughs) */}
      <mesh position={[-30, 0.11, -18]} receiveShadow>
        <boxGeometry args={[38, 0.22, 62]} />
        <meshStandardMaterial map={textures.pavement} roughness={0.92} />
      </mesh>
      <mesh position={[26, 0.11, -18]} receiveShadow>
        <boxGeometry args={[31, 0.22, 62]} />
        <meshStandardMaterial map={textures.pavement} roughness={0.92} />
      </mesh>

      {/* Marked Pedestrian Cut-Through Strips (warm terracotta-sand paving + teal/coral arches) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-27.2, 0.228, -10]}>
        <planeGeometry args={[30, 2.8]} />
        <meshStandardMaterial color="#C96750" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-33, 0.228, -19]}>
        <planeGeometry args={[2.6, 18]} />
        <meshStandardMaterial color="#C96750" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[28.5, 0.228, -10]}>
        <planeGeometry args={[21, 2.6]} />
        <meshStandardMaterial color="#C96750" roughness={0.9} />
      </mesh>

      {/* Cut-through entrance arches so shortcuts read clearly from afar */}
      <CutThroughArch position={[-13.5, 0.22, -10]} rotationY={Math.PI / 2} />
      <CutThroughArch position={[-20.8, 0.22, -10]} rotationY={Math.PI / 2} />
      <CutThroughArch position={[-33, 0.22, -12.6]} />
      <CutThroughArch position={[21.5, 0.22, -10]} rotationY={Math.PI / 2} />

      {/* ==================== RESIDENTIAL BLOCKS (WEST: x = -49..-14) ==================== */}
      <ResidentialHouse
        position={[-17.4, 0.22, -2.1]}
        width={5.4}
        depth={10.4}
        height={5.8}
        wallColor="#D8B894"
        roofType="coral"
        gateColor="#174F4B"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[-17.4, 0.22, -18.1]}
        width={5.4}
        depth={10.4}
        height={4.2}
        wallColor="#C96750"
        roofType="pitched"
        gateColor="#FFF1D6"
        facing="west"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[-33.0, 0.22, -2.1]}
        width={9.8}
        depth={10.4}
        height={6.6}
        wallColor="#D8B894"
        roofType="flat"
        gateColor="#C96750"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      {/* Two houses split by the N-S cut-through at x = -33 */}
      <ResidentialHouse
        position={[-36.7, 0.22, -18.1]}
        width={3.2}
        depth={10.4}
        height={4.8}
        wallColor="#FFF1D6"
        roofType="coral"
        gateColor="#174F4B"
        facing="west"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[-29.3, 0.22, -18.1]}
        width={3.2}
        depth={10.4}
        height={5.6}
        wallColor="#C96750"
        roofType="flat"
        gateColor="#174F4B"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      {/* North Residential blocks (between Market Cross & Palm Ave) */}
      <ResidentialHouse
        position={[-33.1, 0.22, -36.3]}
        width={10.0}
        depth={7.2}
        height={7.4}
        wallColor="#D8B894"
        roofType="flat"
        gateColor="#174F4B"
        hasBalcony
        facing="south"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[-17.4, 0.22, -36.3]}
        width={5.4}
        depth={7.2}
        height={5.2}
        wallColor="#C96750"
        roofType="coral"
        gateColor="#FFF1D6"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      {/* West skyline compound row */}
      <ResidentialHouse
        position={[-47.4, 0.22, -9.5]}
        width={3.4}
        depth={24.5}
        height={6.0}
        wallColor="#D8B894"
        roofType="coral"
        gateColor="#174F4B"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[-47.4, 0.22, -36.2]}
        width={3.4}
        depth={7.4}
        height={7.8}
        wallColor="#C96750"
        roofType="flat"
        gateColor="#FFF1D6"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />

      {/* ==================== LAGOON ROAD (EAST WATERFRONT: x = +18..+52) ==================== */}
      {/* Inland Lagoon blocks */}
      <ResidentialHouse
        position={[25.8, 0.22, -2.0]}
        width={7.4}
        depth={10.2}
        height={6.2}
        wallColor="#D8B894"
        roofType="coral"
        gateColor="#174F4B"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[25.8, 0.22, -18.0]}
        width={7.4}
        depth={10.2}
        height={8.2}
        wallColor="#C96750"
        roofType="flat"
        gateColor="#FFF1D6"
        hasBalcony
        facing="east"
        textures={textures}
        nightFactor={nightFactor}
      />
      <ResidentialHouse
        position={[25.8, 0.22, -36.3]}
        width={7.4}
        depth={7.2}
        height={7.0}
        wallColor="#FFF1D6"
        roofType="coral"
        gateColor="#174F4B"
        hasBalcony
        facing="west"
        textures={textures}
        nightFactor={nightFactor}
      />

      {/* Waterfront Bus Turnaround at (34, 8) with central coral/teal planter island */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, 0.015, 8]} receiveShadow>
        <circleGeometry args={[5.4, 24]} />
        <meshStandardMaterial color="#2b3836" roughness={0.88} />
      </mesh>
      <group position={[34, 0.22, 8]}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.35, 1.45, 0.5, 16]} />
          <meshStandardMaterial color="#C96750" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[1.15, 1.15, 0.14, 16]} />
          <meshStandardMaterial color="#255c52" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.14, 1.8, 7]} />
          <meshStandardMaterial color="#594132" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.45, 0]} castShadow>
          <dodecahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial color="#2d6b5e" roughness={0.85} />
        </mesh>
      </group>

      {/* Seawall Promenade concrete parapet along x = +41.6 */}
      <mesh position={[41.65, 0.52, -18]} castShadow receiveShadow>
        <boxGeometry args={[0.45, 0.65, 68]} />
        <meshStandardMaterial color="#FFF1D6" roughness={0.88} />
      </mesh>
      {/* Promenade bollards */}
      {[-40, -32, -24, -16, -8, 0, 8].map((bz, idx) => (
        <mesh key={idx} position={[38.0, 0.55, bz]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.72, 8]} />
          <meshStandardMaterial color="#174F4B" roughness={0.8} />
        </mesh>
      ))}

      {/* Shimmering Deep Petrol-Teal Lagos Lagoon Water (x > 41.8) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[72, -0.35, -18]}>
        <planeGeometry args={[62, 130]} />
        <meshStandardMaterial
          color="#174F4B"
          roughness={0.28}
          metalness={0.22}
        />
      </mesh>
      {/* Subtle sunlit/moonlit lagoon shimmer bands */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[52, -0.32, -22]}>
        <planeGeometry args={[2.2, 74]} />
        <meshBasicMaterial
          color={nightFactor > 0.5 ? "#FFB36B" : "#FFF1D6"}
          transparent
          opacity={0.14}
        />
      </mesh>

      {/* Iconic Lagos Lagoon Bridge spanning across the water in the north-east skyline */}
      <group position={[56, 0, -44]}>
        {/* Bridge deck */}
        <mesh position={[0, 3.2, 0]} castShadow>
          <boxGeometry args={[36, 0.65, 5.2]} />
          <meshStandardMaterial color="#D8B894" roughness={0.85} />
        </mesh>
        {/* Terracotta coral cable-stayed / truss bridge pylons */}
        {[-8, 6].map((px, i) => (
          <group key={i} position={[px, 0, 0]}>
            <mesh position={[0, 5.4, -2.2]} castShadow>
              <boxGeometry args={[0.75, 11.4, 0.75]} />
              <meshStandardMaterial color="#C96750" roughness={0.78} />
            </mesh>
            <mesh position={[0, 5.4, 2.2]} castShadow>
              <boxGeometry args={[0.75, 11.4, 0.75]} />
              <meshStandardMaterial color="#C96750" roughness={0.78} />
            </mesh>
            <mesh position={[0, 10.6, 0]}>
              <boxGeometry args={[0.75, 0.7, 5.2]} />
              <meshStandardMaterial color="#FFF1D6" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
