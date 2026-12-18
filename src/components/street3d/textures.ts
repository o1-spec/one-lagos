import * as THREE from "three";

const PALETTE = {
  coral: "#C96750",
  coralDark: "#9A4A38",
  coralLight: "#DA816B",
  teal: "#174F4B",
  tealDark: "#0F3835",
  tealLight: "#246B66",
  sand: "#D8B894",
  sandDark: "#B4936F",
  cream: "#FFF1D6",
  greenBlack: "#142B29",
  peachAmber: "#FFB36B",
  danfoYellow: "#F0B422",
};

function makeCanvas(
  width: number,
  height: number
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface StreetTextures {
  road: THREE.CanvasTexture;
  pavement: THREE.CanvasTexture;
  curbYellowBlack: THREE.CanvasTexture;
  curbWhiteBlack: THREE.CanvasTexture;
  shutter: THREE.CanvasTexture;
  coralAwning: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  barberWall: THREE.CanvasTexture;
  cornerShopWall: THREE.CanvasTexture;
  oppositeWall: THREE.CanvasTexture;
  barberSign: THREE.CanvasTexture;
  suyaSign: THREE.CanvasTexture;
  shopSign: THREE.CanvasTexture;
  kioskSign: THREE.CanvasTexture;
  posSign: THREE.CanvasTexture;
  stripedAwning: THREE.CanvasTexture;
  busStopSign: THREE.CanvasTexture;
  umbrella: THREE.CanvasTexture;
  danfoSide: THREE.CanvasTexture;
  hoursCard: THREE.CanvasTexture;
  dispose: () => void;
}

function createRoadTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#263130";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 512) * 31) % 512;
    const shade = 34 + (i % 22);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle worn tire tracks
  ctx.fillStyle = "rgba(18, 30, 29, 0.3)";
  ctx.fillRect(92, 0, 52, 512);
  ctx.fillRect(184, 0, 52, 512);
  ctx.fillRect(284, 0, 52, 512);
  ctx.fillRect(376, 0, 52, 512);

  // Outer shoulder lines in warm cream
  ctx.fillStyle = "rgba(255, 241, 214, 0.52)";
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);

  // Center dashed lane markings in warm cream
  ctx.fillStyle = PALETTE.cream;
  for (let y = 18; y < 512; y += 96) {
    ctx.fillRect(250, y, 12, 54);
  }

  return finalizeTexture(canvas, 1, 6);
}

/** Warm sand (#D8B894) concrete pavement slabs */
function createPavementTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1400; i++) {
    const x = (i * 53) % 256;
    const y = (i * 131) % 256;
    const v = 188 + (i % 34);
    ctx.fillStyle = `rgba(${v}, ${v - 26}, ${v - 52}, 0.36)`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Concrete slab expansion joints
  ctx.strokeStyle = "rgba(92, 72, 54, 0.38)";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);

  return finalizeTexture(canvas, 2, 12);
}

function createCurbTexture(yellow: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  const stripeW = 64;
  for (let i = 0; i < 4; i++) {
    const isLight = i % 2 === 0;
    ctx.fillStyle = isLight
      ? yellow
        ? PALETTE.danfoYellow
        : PALETTE.cream
      : PALETTE.greenBlack;
    ctx.fillRect(i * stripeW, 0, stripeW, 64);
  }
  const grad = ctx.createLinearGradient(0, 32, 0, 64);
  grad.addColorStop(0, "rgba(20, 43, 41, 0)");
  grad.addColorStop(1, "rgba(20, 43, 41, 0.42)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 32, 256, 32);

  return finalizeTexture(canvas, 8, 1);
}

/** Deep petrol teal (#174F4B) corrugated rolling shutters */
function createCorrugatedShutterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = PALETTE.tealLight;
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = PALETTE.tealDark;
    ctx.fillRect(0, y + 8, 256, 4);
  }

  // Subtle warm sand dust near bottom of shutter
  const dust = ctx.createLinearGradient(0, 190, 0, 256);
  dust.addColorStop(0, "rgba(216, 184, 148, 0)");
  dust.addColorStop(1, "rgba(216, 184, 148, 0.24)");
  ctx.fillStyle = dust;
  ctx.fillRect(0, 190, 256, 66);

  // Center lock handle
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillRect(108, 226, 40, 10);

  return finalizeTexture(canvas, 1, 1);
}

/** Terracotta coral (#C96750) corrugated awning & shopfront metal roof */
function createCoralAwningTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 14) {
    ctx.fillStyle = PALETTE.coralLight;
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = PALETTE.coralDark;
    ctx.fillRect(x + 9, 0, 5, 256);
  }

  return finalizeTexture(canvas, 2, 2);
}

function createCorrugatedRoofTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#4d5956";
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 14) {
    ctx.fillStyle = "#667470";
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = "#333d3b";
    ctx.fillRect(x + 9, 0, 5, 256);
  }

  // Terracotta weathering streaks
  ctx.fillStyle = "rgba(201, 103, 80, 0.28)";
  ctx.fillRect(30, 0, 46, 256);
  ctx.fillRect(148, 0, 54, 256);

  return finalizeTexture(canvas, 2, 2);
}

function createPlasterWallTexture(
  baseColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = (i * 67) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.08 + (i % 5) * 0.02;
    ctx.fillRect(x, y, 8 + (i % 10), 6 + (i % 8));
  }
  ctx.globalAlpha = 1;

  // Lower street splash weathering
  const splash = ctx.createLinearGradient(0, 192, 0, 256);
  splash.addColorStop(0, "rgba(20, 43, 41, 0)");
  splash.addColorStop(1, "rgba(20, 43, 41, 0.26)");
  ctx.fillStyle = splash;
  ctx.fillRect(0, 192, 256, 64);

  return finalizeTexture(canvas, 1, 1);
}

/**
 * Original Barber Sign — upright hand-painted lettering matching the landing title:
 * deep petrol teal (#174F4B) board, warm cream (#FFF1D6) upright lettering, terracotta coral (#C96750) accents.
 */
function createBarberSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 512, 160);

  // Terracotta coral & cream hand-painted side trim
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(0, 0, 24, 160);
  ctx.fillRect(488, 0, 24, 160);

  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  // Upright bold hand-painted lettering with dark green-black offset shadow
  ctx.font = "800 54px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillText("TUNDE CUTS", 259, 61);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText("TUNDE CUTS", 256, 58);

  // Terracotta coral painted rule
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(146, 92, 220, 6);

  ctx.fillStyle = PALETTE.cream;
  ctx.font = "700 22px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("BARBER SHOP · FADES & SHAVES", 256, 122);

  return finalizeTexture(canvas, 1, 1);
}

/**
 * Original Suya Sign — same upright hand-painted treatment as the title & barber sign:
 * deep petrol teal (#174F4B) board, warm cream (#FFF1D6) lettering, terracotta coral (#C96750) bar.
 */
function createSuyaSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 144);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 384, 144);

  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(0, 0, 384, 14);
  ctx.fillRect(0, 130, 384, 14);

  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 20, 368, 104);

  ctx.font = "800 44px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillText("MUSA SUYA", 195, 61);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText("MUSA SUYA", 192, 58);

  ctx.fillStyle = PALETTE.peachAmber;
  ctx.font = "700 21px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("HOT GRILL · FRESH YAJI", 192, 102);

  return finalizeTexture(canvas, 1, 1);
}

function createShopSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 144);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 512, 144);

  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 134);

  ctx.font = "800 44px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillText("MAMA BOLA STORES", 259, 57);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText("MAMA BOLA STORES", 256, 54);

  ctx.fillStyle = PALETTE.peachAmber;
  ctx.font = "700 22px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("COLD DRINKS · PROVISIONS", 256, 102);

  return finalizeTexture(canvas, 1, 1);
}

function createKioskSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 128);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 384, 128);

  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 376, 120);

  ctx.font = "800 38px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillText("BISI PROVISIONS", 195, 50);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText("BISI PROVISIONS", 192, 47);

  ctx.fillStyle = PALETTE.peachAmber;
  ctx.font = "700 20px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("BREAD · DRINKS · SNACKS", 192, 92);

  return finalizeTexture(canvas, 1, 1);
}

function createPosSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(320, 128);
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(0, 0, 320, 128);

  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 308, 116);

  ctx.font = "800 44px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.greenBlack;
  ctx.fillText("FAST POS", 163, 50);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText("FAST POS", 160, 47);

  ctx.fillStyle = PALETTE.tealDark;
  ctx.fillRect(36, 78, 248, 28);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = "700 18px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("CASH · TRANSFER", 160, 93);

  return finalizeTexture(canvas, 1, 1);
}

function createStripedAwningTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const stripes = [PALETTE.coral, PALETTE.cream, PALETTE.teal, PALETTE.cream];
  const w = 32;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = stripes[i % stripes.length];
    ctx.fillRect(i * w, 0, w, 256);
  }
  return finalizeTexture(canvas, 1, 1);
}

function createBusStopSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 8;
  ctx.strokeRect(5, 5, 246, 118);

  ctx.fillStyle = PALETTE.cream;
  ctx.font = "800 38px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BUS STOP", 128, 50);

  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(42, 74, 172, 5);

  ctx.fillStyle = PALETTE.cream;
  ctx.font = "700 18px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("ONE STREET CORNER", 128, 98);

  return finalizeTexture(canvas, 1, 1);
}

function createUmbrellaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const colors = [PALETTE.coral, PALETTE.cream, PALETTE.teal, PALETTE.sand];
  const stripeW = 32;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * stripeW, 0, stripeW, 256);
  }
  return finalizeTexture(canvas, 1, 1);
}

/** Iconic yellow Lagos danfo kept as a recognisable accent inside the teal/coral street */
function createDanfoSideTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = PALETTE.danfoYellow;
  ctx.fillRect(0, 0, 512, 256);

  const grime = ctx.createLinearGradient(0, 196, 0, 256);
  grime.addColorStop(0, "rgba(20, 43, 41, 0)");
  grime.addColorStop(1, "rgba(20, 43, 41, 0.3)");
  ctx.fillStyle = grime;
  ctx.fillRect(0, 196, 512, 60);

  ctx.fillStyle = "#192024";
  ctx.fillRect(0, 124, 512, 14);
  ctx.fillRect(0, 148, 512, 10);

  ctx.strokeStyle = "rgba(25, 32, 36, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(170, 20);
  ctx.lineTo(170, 240);
  ctx.moveTo(345, 20);
  ctx.lineTo(345, 240);
  ctx.stroke();

  return finalizeTexture(canvas, 1, 1);
}

function createHoursCardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);

  ctx.fillStyle = PALETTE.cream;
  ctx.font = "800 22px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("OPEN", 64, 44);
  ctx.fillStyle = PALETTE.peachAmber;
  ctx.font = "800 22px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("6AM–8PM", 64, 86);

  return finalizeTexture(canvas, 1, 1);
}

export function createStreetTextures(): StreetTextures {
  const road = createRoadTexture();
  const pavement = createPavementTexture();
  const curbYellowBlack = createCurbTexture(true);
  const curbWhiteBlack = createCurbTexture(false);
  const shutter = createCorrugatedShutterTexture();
  const coralAwning = createCoralAwningTexture();
  const roof = createCorrugatedRoofTexture();
  const barberWall = createPlasterWallTexture(PALETTE.sand, PALETTE.sandDark);
  const cornerShopWall = createPlasterWallTexture(PALETTE.coral, PALETTE.coralDark);
  const oppositeWall = createPlasterWallTexture(PALETTE.coral, PALETTE.sand);
  const barberSign = createBarberSignTexture();
  const suyaSign = createSuyaSignTexture();
  const shopSign = createShopSignTexture();
  const kioskSign = createKioskSignTexture();
  const posSign = createPosSignTexture();
  const stripedAwning = createStripedAwningTexture();
  const busStopSign = createBusStopSignTexture();
  const umbrella = createUmbrellaTexture();
  const danfoSide = createDanfoSideTexture();
  const hoursCard = createHoursCardTexture();

  const all = [
    road,
    pavement,
    curbYellowBlack,
    curbWhiteBlack,
    shutter,
    coralAwning,
    roof,
    barberWall,
    cornerShopWall,
    oppositeWall,
    barberSign,
    suyaSign,
    shopSign,
    kioskSign,
    posSign,
    stripedAwning,
    busStopSign,
    umbrella,
    danfoSide,
    hoursCard,
  ];

  return {
    road,
    pavement,
    curbYellowBlack,
    curbWhiteBlack,
    shutter,
    coralAwning,
    roof,
    barberWall,
    cornerShopWall,
    oppositeWall,
    barberSign,
    suyaSign,
    shopSign,
    kioskSign,
    posSign,
    stripedAwning,
    busStopSign,
    umbrella,
    danfoSide,
    hoursCard,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
