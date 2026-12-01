import { useEffect, useRef } from "react";
import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  Types & helpers                                                    */
/* ------------------------------------------------------------------ */

export interface SeekSignal {
  phase: number;
  nonce: number;
}

interface Props {
  styleIndex: number;
  paused: boolean;
  reducedMotion: boolean;
  seek: SeekSignal | null;
  fullBleed?: boolean;
  onPhaseChange?: (phase: number) => void;
}

const CYCLE = 16; // secondes par boucle complète
const PHASE_STARTS = [0.3, 5.3, 8.7, 11.0]; // secondes
const UP = new THREE.Vector3(0, 1, 0);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOutBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
/** progression d'un segment de la timeline, avec easing */
function seg(p: number, a: number, b: number, ease: (t: number) => number = easeOutCubic) {
  return ease(clamp01((p - a) / (b - a)));
}

/* chemin polygonal échantillonnable par longueur d'arc */
interface Path {
  pts: THREE.Vector3[];
  cum: number[];
  total: number;
}
function makePath(raw: [number, number][] , y: number): Path {
  const pts = raw.map(([x, z]) => new THREE.Vector3(x, y, z));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, cum, total: cum[cum.length - 1] };
}
const tmpV = new THREE.Vector3();
function pathPoint(path: Path, dist: number, out: THREE.Vector3) {
  const d = Math.min(path.total, Math.max(0, dist));
  let i = 1;
  while (i < path.cum.length - 1 && path.cum[i] < d) i++;
  const segLen = path.cum[i] - path.cum[i - 1] || 1;
  const t = (d - path.cum[i - 1]) / segLen;
  out.lerpVectors(path.pts[i - 1], path.pts[i], t);
  return out;
}

/** place un cylindre (hauteur 1, centrée) entre deux points */
function setLimb(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  tmpV.subVectors(b, a);
  const len = Math.max(0.001, tmpV.length());
  mesh.position.copy(a).addScaledVector(tmpV, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, tmpV.normalize());
  mesh.scale.set(1, len, 1);
}
function limbMesh(r: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 1, 10), mat);
  m.castShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/*  Textures canvas                                                    */
/* ------------------------------------------------------------------ */

function paperTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 720;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fdfbf4";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(58,125,68,0.13)";
  g.lineWidth = 1;
  for (let x = 0; x <= c.width; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
  for (let y = 0; y <= c.height; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
  g.strokeStyle = "rgba(58,125,68,0.35)";
  g.lineWidth = 2;
  g.strokeRect(26, 26, c.width - 52, c.height - 52);
  // cartouche
  g.strokeRect(c.width - 270, c.height - 86, 230, 46);
  g.fillStyle = "rgba(58,125,68,0.5)";
  g.fillRect(c.width - 250, c.height - 68, 140, 5);
  g.fillRect(c.width - 250, c.height - 52, 95, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function woodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c8a478";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${120 + Math.random() * 60},${84 + Math.random() * 30},48,${0.08 + Math.random() * 0.14})`;
    g.lineWidth = 1 + Math.random() * 2.5;
    const y = Math.random() * 256;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(150, y + (Math.random() - 0.5) * 8, 360, y + (Math.random() - 0.5) * 8, 512, y);
    g.stroke();
  }
  g.fillStyle = "rgba(90,60,30,0.25)";
  [64, 128, 192].forEach((y) => g.fillRect(0, y, 512, 2));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function sketchTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 384;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf7ec";
  g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "rgba(58,125,68,0.12)";
  for (let x = 0; x <= 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); }
  for (let y = 0; y <= 384; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = "rgba(26,58,42,0.85)";
  g.lineWidth = 3;
  g.lineCap = "round";
  if (variant === 0) {
    // élévation maison toit à deux pans
    g.beginPath();
    g.moveTo(90, 290); g.lineTo(90, 170); g.lineTo(256, 80); g.lineTo(422, 170); g.lineTo(422, 290); g.lineTo(90, 290);
    g.stroke();
    g.strokeRect(220, 220, 62, 70);
    g.strokeRect(130, 195, 48, 48);
    g.strokeRect(335, 195, 48, 48);
    g.beginPath(); g.moveTo(70, 310); g.lineTo(442, 310); g.stroke();
    g.beginPath(); g.moveTo(90, 300); g.lineTo(90, 322); g.moveTo(422, 300); g.lineTo(422, 322); g.stroke();
  } else {
    // plan masse
    g.strokeRect(120, 110, 270, 180);
    g.beginPath(); g.moveTo(255, 110); g.lineTo(255, 290); g.moveTo(120, 200); g.lineTo(255, 200); g.stroke();
    g.beginPath();
    g.arc(300, 290, 55, Math.PI, Math.PI * 1.5);
    g.stroke();
    g.beginPath(); g.moveTo(90, 320); g.lineTo(420, 320); g.stroke();
  }
  g.fillStyle = "rgba(26,58,42,0.55)";
  g.fillRect(40, 34, 150, 6);
  g.fillRect(40, 48, 100, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Configurations des maisons                                         */
/* ------------------------------------------------------------------ */

interface HouseConfig {
  w: number; d: number; wallH: number;
  wall: number; roof: "pitched" | "flat"; roofColor: number; roofH: number;
  chimney: boolean; modern: boolean; upper: boolean; wing: boolean;
  treeSpots: [number, number][];
}

const HOUSE_STYLES: HouseConfig[] = [
  {
    w: 3.3, d: 2.4, wallH: 1.3, wall: 0xf3e9d3, roof: "pitched", roofColor: 0x3a7d44,
    roofH: 0.92, chimney: true, modern: false, upper: false, wing: false,
    treeSpots: [[-2.25, 0.75], [2.15, -0.95], [1.95, 1.45]],
  },
  {
    w: 3.5, d: 2.5, wallH: 1.55, wall: 0xede6da, roof: "flat", roofColor: 0x3f454e,
    roofH: 0, chimney: false, modern: true, upper: true, wing: false,
    treeSpots: [[-2.4, 0.9], [2.35, -1.0], [-2.2, -1.15]],
  },
  {
    w: 3.1, d: 2.65, wallH: 1.22, wall: 0xe4e7d2, roof: "pitched", roofColor: 0x4c535c,
    roofH: 0.78, chimney: true, modern: false, upper: false, wing: true,
    treeSpots: [[-2.15, 1.05], [1.7, -1.35], [-2.3, -0.9]],
  },
];

/* ------------------------------------------------------------------ */
/*  Construction d'une maison (plan + volumes animables)               */
/* ------------------------------------------------------------------ */

interface HouseRefs {
  group: THREE.Group;
  planGroup: THREE.Group;
  slabs: THREE.Mesh[];
  walls: THREE.Mesh[];
  gables: THREE.Mesh[];
  roofFront: THREE.Group;
  roofBack: THREE.Group;
  roofFrontMesh: THREE.Mesh;
  roofBackMesh: THREE.Mesh;
  ridge: THREE.Mesh | null;
  flatRoof: THREE.Group | null;
  upperWalls: THREE.Mesh[];
  upperRoof: THREE.Group | null;
  wingWalls: THREE.Mesh[];
  wingRoof: THREE.Group | null;
  windows: THREE.Group[];
  glassMats: THREE.MeshStandardMaterial[];
  door: THREE.Group;
  chimney: THREE.Group | null;
  trees: THREE.Group[];
  stones: THREE.Mesh[];
  perimeter: THREE.Line;
  perimeterPath: Path;
  interiorLines: THREE.Line[];
  dimensionLine: THREE.Line;
  materials: THREE.Material[];
  finalRoofAngle: number;
}

function box(w: number, h: number, d: number, mat: THREE.Material, growFromBase = false) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (growFromBase) geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildHouse(cfg: HouseConfig): HouseRefs {
  const group = new THREE.Group();
  const planGroup = new THREE.Group();
  const { w, d, wallH } = cfg;

  const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wall, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: cfg.roofColor, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.7 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6242, roughness: 0.8 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbc, roughness: 0.95 });
  const glassMats: THREE.MeshStandardMaterial[] = [];

  /* dalle */
  const slabs: THREE.Mesh[] = [];
  const slab = box(w + 0.45, 0.09, d + 0.45, stoneMat);
  slab.position.y = 0.045;
  group.add(slab); slabs.push(slab);

  /* murs (géométrie ancrée au sol pour la croissance en Y) */
  const walls: THREE.Mesh[] = [];
  const t = 0.12;
  const front = box(w, wallH, t, wallMat, true); front.position.set(0, 0.09, d / 2 - t / 2);
  const back = box(w, wallH, t, wallMat, true); back.position.set(0, 0.09, -d / 2 + t / 2);
  const left = box(t, wallH, d, wallMat, true); left.position.set(-w / 2 + t / 2, 0.09, 0);
  const right = box(t, wallH, d, wallMat, true); right.position.set(w / 2 - t / 2, 0.09, 0);
  walls.push(front, back, left, right);
  walls.forEach((m) => group.add(m));

  /* cloisons intérieures visibles pendant l'élévation (style 2) */
  if (cfg.modern) {
    for (let i = 0; i < 5; i++) {
      const slat = box(0.07, wallH, 0.05, woodMat, true);
      slat.position.set(w * 0.08 + i * 0.17, 0.09, d / 2 + 0.035);
      walls.push(slat); group.add(slat);
    }
  }

  /* fenêtres + porte */
  const windows: THREE.Group[] = [];
  function addWindow(x: number, y: number, z: number, ww: number, wh: number, rotY = 0) {
    const g = new THREE.Group();
    const frame = box(ww + 0.14, wh + 0.14, 0.05, trimMat);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x33414e, roughness: 0.25, metalness: 0.1,
      emissive: 0xffb45e, emissiveIntensity: 0.06,
    });
    glassMats.push(glassMat);
    const glass = box(ww, wh, 0.07, glassMat);
    glass.castShadow = false;
    const muntinV = box(0.04, wh, 0.08, trimMat);
    const muntinH = box(ww, 0.04, 0.08, trimMat);
    g.add(frame, glass, muntinV, muntinH);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    group.add(g);
    windows.push(g);
    return g;
  }

  const doorX = w * 0.31;
  if (cfg.modern) {
    addWindow(-w * 0.24, wallH * 0.52, d / 2 + 0.045, 1.35, 0.95);
    addWindow(w / 2 + 0.045, wallH * 0.55, 0.15, 1.15, 0.9, Math.PI / 2);
    addWindow(-w * 0.15, wallH * 0.55, -d / 2 - 0.045, 1.1, 0.85, Math.PI);
  } else {
    addWindow(-w * 0.29, wallH * 0.55, d / 2 + 0.045, 0.58, 0.68);
    addWindow(0, wallH * 0.55, d / 2 + 0.045, 0.58, 0.68);
    addWindow(w / 2 + 0.045, wallH * 0.55, -0.2, 0.58, 0.68, Math.PI / 2);
    addWindow(-w * 0.2, wallH * 0.55, -d / 2 - 0.045, 0.58, 0.68, Math.PI);
  }

  const door = new THREE.Group();
  const doorFrame = box(0.62, 1.08, 0.06, trimMat); doorFrame.position.y = 0.54;
  const doorPanel = box(0.5, 0.98, 0.08, woodMat); doorPanel.position.y = 0.5;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xc9a24d, roughness: 0.35, metalness: 0.6 }));
  knob.position.set(-0.16, 0.52, 0.09);
  door.add(doorFrame, doorPanel, knob);
  door.position.set(doorX, 0.09, d / 2 + 0.03);
  group.add(door);

  /* pignons + toit à deux pans */
  const gables: THREE.Mesh[] = [];
  let roofFront = new THREE.Group();
  let roofBack = new THREE.Group();
  let roofFrontMesh: THREE.Mesh | null = null;
  let roofBackMesh: THREE.Mesh | null = null;
  let ridge: THREE.Mesh | null = null;
  let finalRoofAngle = 0;

  if (cfg.roof === "pitched") {
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, 0); shape.lineTo(d / 2, 0); shape.lineTo(0, cfg.roofH); shape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.06);
    [-w / 2 + 0.06, w / 2 - 0.06].forEach((x) => {
      const gm = new THREE.Mesh(gableGeo, wallMat);
      gm.rotation.y = Math.PI / 2;
      gm.position.set(x, wallH + 0.09, 0);
      gm.castShadow = true; gm.receiveShadow = true;
      group.add(gm); gables.push(gm);
    });

    const run = d / 2 + 0.3;
    const rise = cfg.roofH + 0.04;
    const slopeLen = Math.hypot(run, rise);
    finalRoofAngle = Math.atan2(rise, run);
    const ridgeY = wallH + 0.09 + cfg.roofH;

    roofFront.position.set(0, ridgeY, 0);
    const fg = new THREE.BoxGeometry(w + 0.55, 0.09, slopeLen);
    fg.translate(0, 0, slopeLen / 2 - 0.04);
    roofFrontMesh = new THREE.Mesh(fg, roofMat);
    roofFrontMesh.castShadow = true; roofFrontMesh.receiveShadow = true;
    roofFront.add(roofFrontMesh);

    roofBack.position.set(0, ridgeY, 0);
    const bg = new THREE.BoxGeometry(w + 0.55, 0.09, slopeLen);
    bg.translate(0, 0, -slopeLen / 2 + 0.04);
    roofBackMesh = new THREE.Mesh(bg, roofMat);
    roofBackMesh.castShadow = true; roofBackMesh.receiveShadow = true;
    roofBack.add(roofBackMesh);
    group.add(roofFront, roofBack);

    const ridgeGeo = new THREE.CylinderGeometry(0.055, 0.055, w + 0.55, 10);
    ridge = new THREE.Mesh(ridgeGeo, roofMat);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(0, ridgeY + 0.02, 0);
    ridge.castShadow = true;
    group.add(ridge);
  }

  /* toit plat + volume supérieur (cube moderne) */
  let flatRoof: THREE.Group | null = null;
  const upperWalls: THREE.Mesh[] = [];
  let upperRoof: THREE.Group | null = null;

  function flatRoofGroup(fw: number, fd: number, baseY: number, withParapet: boolean) {
    const g = new THREE.Group();
    g.position.y = baseY;
    const slabTop = box(fw + 0.3, 0.13, fd + 0.3, roofMat);
    slabTop.position.y = 0.065;
    g.add(slabTop);
    if (withParapet) {
      const ph = 0.16;
      const p1 = box(fw + 0.3, ph, 0.07, wallMat); p1.position.set(0, 0.13 + ph / 2, fd / 2 + 0.115);
      const p2 = box(fw + 0.3, ph, 0.07, wallMat); p2.position.set(0, 0.13 + ph / 2, -fd / 2 - 0.115);
      const p3 = box(0.07, ph, fd + 0.3, wallMat); p3.position.set(fw / 2 + 0.115, 0.13 + ph / 2, 0);
      const p4 = box(0.07, ph, fd + 0.3, wallMat); p4.position.set(-fw / 2 - 0.115, 0.13 + ph / 2, 0);
      g.add(p1, p2, p3, p4);
    }
    group.add(g);
    return g;
  }

  if (cfg.roof === "flat") {
    flatRoof = flatRoofGroup(w, d, wallH + 0.09, true);
  }
  if (cfg.upper) {
    const uw = 1.75, ud = 1.5, uh = 0.82, baseY = wallH + 0.22;
    const ux = -w * 0.2, uz = -0.18;
    const uwallMat = new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.85 });
    const uFront = box(uw, uh, 0.11, uwallMat, true); uFront.position.set(ux, baseY, uz + ud / 2 - 0.055);
    const uBack = box(uw, uh, 0.11, uwallMat, true); uBack.position.set(ux, baseY, uz - ud / 2 + 0.055);
    const uLeft = box(0.11, uh, ud, uwallMat, true); uLeft.position.set(ux - uw / 2 + 0.055, baseY, uz);
    const uRight = box(0.11, uh, ud, uwallMat, true); uRight.position.set(ux + uw / 2 - 0.055, baseY, uz);
    upperWalls.push(uFront, uBack, uLeft, uRight);
    upperWalls.forEach((m) => group.add(m));
    // fenêtre bandeau du volume haut
    const ug = new THREE.Group();
    const uGlassMat = new THREE.MeshStandardMaterial({
      color: 0x33414e, roughness: 0.25, emissive: 0xffb45e, emissiveIntensity: 0.06,
    });
    glassMats.push(uGlassMat);
    const uGlass = box(uw * 0.72, 0.42, 0.06, uGlassMat);
    ug.add(uGlass);
    ug.position.set(ux, baseY + uh * 0.55, uz + ud / 2 + 0.03);
    group.add(ug); windows.push(ug);
    upperRoof = flatRoofGroup(uw, ud, baseY + uh, false);
    upperRoof.position.x = ux; upperRoof.position.z = uz;
  }

  /* aile latérale (maison en L) */
  const wingWalls: THREE.Mesh[] = [];
  let wingRoof: THREE.Group | null = null;
  if (cfg.wing) {
    const ww2 = 1.15, wd2 = 1.7, wh2 = 0.92;
    const wx = w / 2 + ww2 / 2 - 0.04, wz = d / 2 - wd2 / 2 - 0.05;
    const wSlab = box(ww2 + 0.4, 0.09, wd2 + 0.4, stoneMat);
    wSlab.position.set(wx, 0.045, wz);
    group.add(wSlab); slabs.push(wSlab);
    const wFront = box(ww2, wh2, 0.11, wallMat, true); wFront.position.set(wx, 0.09, wz + wd2 / 2 - 0.055);
    const wBack = box(ww2, wh2, 0.11, wallMat, true); wBack.position.set(wx, 0.09, wz - wd2 / 2 + 0.055);
    const wOuter = box(0.11, wh2, wd2, wallMat, true); wOuter.position.set(wx + ww2 / 2 - 0.055, 0.09, wz);
    wingWalls.push(wFront, wBack, wOuter);
    wingWalls.forEach((m) => group.add(m));
    const wgMat = new THREE.MeshStandardMaterial({
      color: 0x33414e, roughness: 0.25, emissive: 0xffb45e, emissiveIntensity: 0.06,
    });
    glassMats.push(wgMat);
    const wg = new THREE.Group();
    const wGlass = box(0.85, 0.5, 0.06, wgMat);
    wg.add(wGlass);
    wg.position.set(wx, wh2 * 0.55, wz + wd2 / 2 + 0.03);
    group.add(wg); windows.push(wg);
    wingRoof = flatRoofGroup(ww2, wd2, wh2 + 0.09, false);
    wingRoof.position.x = wx; wingRoof.position.z = wz;
  }

  /* cheminée */
  let chimney: THREE.Group | null = null;
  if (cfg.chimney) {
    chimney = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcbb59a, roughness: 0.9 });
    const body = box(0.34, 0.85, 0.34, bodyMat); body.position.y = 0.42;
    const cap = box(0.46, 0.1, 0.46, stoneMat); cap.position.y = 0.88;
    chimney.add(body, cap);
    chimney.position.set(w * 0.26, wallH + cfg.roofH * 0.52, -d * 0.16);
    group.add(chimney);
  }

  /* arbres */
  const trees: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a3e, roughness: 0.9 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x7d9070, roughness: 0.95, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x93a37e, roughness: 0.95, flatShading: true }),
  ];
  cfg.treeSpots.forEach(([tx, tz], i) => {
    const tg = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.42, 8), trunkMat);
    trunk.position.y = 0.21; trunk.castShadow = true;
    tg.add(trunk);
    const blobs = [[0, 0.62, 0, 0.3], [0.16, 0.5, 0.08, 0.2], [-0.15, 0.52, -0.06, 0.22]];
    blobs.forEach(([bx, by, bz, br], j) => {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br as number, 1), leafMats[(i + j) % 2]);
      b.position.set(bx as number, by as number, bz as number);
      b.castShadow = true;
      tg.add(b);
    });
    tg.position.set(tx, 0, tz);
    group.add(tg); trees.push(tg);
  });

  /* pas japonais devant la porte */
  const stones: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.045, 18), stoneMat);
    s.position.set(doorX + (i % 2 === 0 ? -0.06 : 0.08), 0.025, Math.min(d / 2 + 0.28 + i * 0.26, 1.88));
    s.receiveShadow = true; s.castShadow = true;
    group.add(s); stones.push(s);
  }

  /* ---------- traits du plan (au sol, dessinés par le crayon) ---------- */
  const lineMat = () => new THREE.LineBasicMaterial({ color: 0x1a3a2a, transparent: true, opacity: 0.95 });
  const hw = w / 2, hd = d / 2;
  const cornerPts: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]];
  const perimeterPath = makePath(cornerPts, 0.035);
  const perimGeo = new THREE.BufferGeometry().setFromPoints(perimeterPath.pts);
  const perimeter = new THREE.Line(perimGeo, lineMat());
  planGroup.add(perimeter);

  const interiorDefs: [number, number][][] = [
    [[0.35, -hd], [0.35, hd]],
    [[-hw, 0.08], [0.35, 0.08]],
    [[-0.95, 0.08], [-0.95, hd]],
    [[-hw + 0.02, hd - 0.55], [-0.95, hd - 0.55]],
  ];
  const interiorLines = interiorDefs.map((def) => {
    const geo = new THREE.BufferGeometry().setFromPoints(
      def.map(([x, z]) => new THREE.Vector3(x, 0.035, z)));
    const l = new THREE.Line(geo, lineMat());
    planGroup.add(l);
    return l;
  });
  // arc de porte
  const arcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.5 + (i / 14) * 0.5);
    arcPts.push(new THREE.Vector3(doorX - 0.28 + Math.cos(a) * 0.5, 0.035, hd - 0.5 + Math.sin(a) * 0.5));
  }
  const doorArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts), lineMat());
  planGroup.add(doorArc);
  interiorLines.push(doorArc);

  // contour de l'aile au plan (maison en L)
  if (cfg.wing) {
    const ww2 = 1.15, wd2 = 1.7;
    const wx = w / 2 + ww2 / 2 - 0.04, wz = d / 2 - wd2 / 2 - 0.05;
    const wingRect: [number, number][] = [
      [wx - ww2 / 2, wz - wd2 / 2], [wx + ww2 / 2, wz - wd2 / 2],
      [wx + ww2 / 2, wz + wd2 / 2], [wx - ww2 / 2, wz + wd2 / 2], [wx - ww2 / 2, wz - wd2 / 2],
    ];
    const wingLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(wingRect.map(([x, z]) => new THREE.Vector3(x, 0.035, z))),
      lineMat());
    planGroup.add(wingLine);
    interiorLines.push(wingLine);
  }

  // cote sous la maison
  const dimPts: [number, number][] = [
    [-hw, hd + 0.62], [-hw, hd + 0.34], [-hw, hd + 0.62], [hw, hd + 0.62], [hw, hd + 0.34], [hw, hd + 0.62],
  ];
  const dimensionLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(dimPts.map(([x, z]) => new THREE.Vector3(x, 0.035, z))),
    lineMat());
  planGroup.add(dimensionLine);

  /* collecte des matériaux pour le fondu de fin de boucle */
  const matSet = new Set<THREE.Material>();
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.material) {
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => matSet.add(m));
    }
  });
  planGroup.traverse((o) => {
    const l = o as THREE.Line;
    if (l.material) matSet.add(l.material as THREE.Material);
  });
  const materials = [...matSet];
  materials.forEach((m) => { m.transparent = true; });

  return {
    group, planGroup, slabs, walls, gables,
    roofFront, roofBack,
    roofFrontMesh: roofFrontMesh ?? new THREE.Mesh(),
    roofBackMesh: roofBackMesh ?? new THREE.Mesh(),
    ridge, flatRoof, upperWalls, upperRoof, wingWalls, wingRoof,
    windows, glassMats, door, chimney, trees, stones,
    perimeter, perimeterPath, interiorLines, dimensionLine,
    materials, finalRoofAngle,
  };
}

/* ------------------------------------------------------------------ */
/*  Mannequin d'architecte (style mannequin d'artiste en bois)         */
/* ------------------------------------------------------------------ */

interface Mannequin {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  shoulderA: THREE.Object3D;
  shoulderB: THREE.Object3D;
  handAnchorB: THREE.Object3D;
}

function buildMannequin(sweater: number, hair: number, bun = false): Mannequin {
  const wood = new THREE.MeshStandardMaterial({ color: 0xd9b48c, roughness: 0.65 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0xb08b5f, roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ color: sweater, roughness: 0.95 });
  const trouser = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 });

  const root = new THREE.Group();

  // jambes
  [-0.14, 0.14].forEach((x) => {
    const hip = new THREE.Group();
    hip.position.set(x, 1.04, 0);
    const legGeo = new THREE.CylinderGeometry(0.065, 0.05, 0.92, 10);
    legGeo.translate(0, -0.46, 0);
    const leg = new THREE.Mesh(legGeo, trouser);
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.26), woodDark);
    shoe.position.set(0, -0.96, 0.07);
    shoe.castShadow = true;
    hip.add(leg, shoe);
    root.add(hip);
  });

  // bassin
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), trouser);
  hips.scale.set(1.15, 0.75, 0.85);
  hips.position.y = 1.08;
  hips.castShadow = true;
  root.add(hips);

  // torse penché
  const torso = new THREE.Group();
  torso.position.y = 1.1;
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.255, 0.42, 6, 16), cloth);
  chest.scale.set(1.12, 1, 0.78);
  chest.position.y = 0.36;
  chest.castShadow = true;
  torso.add(chest);
  // col
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 18), cloth);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.68;
  torso.add(collar);

  const shoulderA = new THREE.Object3D(); shoulderA.position.set(0.3, 0.6, 0.02);
  const shoulderB = new THREE.Object3D(); shoulderB.position.set(-0.3, 0.6, 0.02);
  const handAnchorB = new THREE.Object3D(); handAnchorB.position.set(-0.44, -0.28, 0.1);
  torso.add(shoulderA, shoulderB, handAnchorB);

  // articulations d'épaule en bois
  [shoulderA, shoulderB].forEach((s) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), wood);
    ball.castShadow = true;
    s.add(ball);
  });

  // tête
  const head = new THREE.Group();
  head.position.y = 0.86;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), wood);
  skull.scale.set(0.92, 1.12, 0.98);
  skull.castShadow = true;
  head.add(skull);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.192, 20, 16), hairMat);
  hairCap.scale.set(0.94, 1.1, 0.98);
  hairCap.position.set(0, 0.045, -0.035);
  head.add(hairCap);
  if (bun) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), hairMat);
    b.position.set(0, 0.16, -0.16);
    head.add(b);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 8), wood);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.19);
  head.add(nose);
  torso.add(head);
  root.add(torso);

  return { root, torso, head, shoulderA, shoulderB, handAnchorB };
}

/* bras en deux segments, mis à jour par IK simplifiée */
class Arm {
  upper: THREE.Mesh;
  fore: THREE.Mesh;
  elbowBall: THREE.Mesh;
  handBall: THREE.Mesh;
  constructor(sleeveMat: THREE.Material, woodMat: THREE.Material) {
    this.upper = limbMesh(0.062, sleeveMat);
    this.fore = limbMesh(0.052, sleeveMat);
    this.elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), woodMat);
    this.handBall = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), woodMat);
    this.elbowBall.castShadow = true;
    this.handBall.castShadow = true;
  }
  addTo(parent: THREE.Object3D) {
    parent.add(this.upper, this.fore, this.elbowBall, this.handBall);
  }
  update(shoulder: THREE.Vector3, hand: THREE.Vector3, elbowOffset: THREE.Vector3) {
    const elbow = new THREE.Vector3()
      .addVectors(shoulder, hand).multiplyScalar(0.5)
      .add(elbowOffset);
    setLimb(this.upper, shoulder, elbow);
    setLimb(this.fore, elbow, hand);
    this.elbowBall.position.copy(elbow);
    this.handBall.position.copy(hand);
  }
}

/* crayon : origine = pointe */
function buildPencil(bodyColor: number, len = 0.95) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xe8cf9f, roughness: 0.8 });
  const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.4 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 12), woodMat);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.08;
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 8), graphiteMat);
  lead.rotation.x = Math.PI;
  lead.position.y = 0.02;
  const bodyGeo = new THREE.CylinderGeometry(0.034, 0.034, len, 6);
  bodyGeo.translate(0, len / 2 + 0.14, 0);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.07, 12),
    new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.35, metalness: 0.7 }));
  band.position.y = len + 0.15;
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 12),
    new THREE.MeshStandardMaterial({ color: 0xe8a0a8, roughness: 0.9 }));
  eraser.position.y = len + 0.22;
  [tip, lead, body, band, eraser].forEach((m) => { m.castShadow = true; g.add(m); });
  const mats = [bodyMat, woodMat, graphiteMat, band.material as THREE.Material, eraser.material as THREE.Material];
  mats.forEach((m) => { m.transparent = true; });
  return { group: g, mats };
}

/* ------------------------------------------------------------------ */
/*  Composant principal                                                */
/* ------------------------------------------------------------------ */

const PAPER_CENTER = new THREE.Vector3(-0.35, 0, -0.1);
const TABLE_Y = 1.14;
const PAPER_Y = TABLE_Y + 0.1;

export default function ArchitectScene({ styleIndex, paused, reducedMotion, seek, onPhaseChange, fullBleed = false }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ styleIndex, paused, reducedMotion });
  stateRef.current = { styleIndex, paused, reducedMotion };
  const phaseCbRef = useRef(onPhaseChange);
  phaseCbRef.current = onPhaseChange;
  const seekRef = useRef<SeekSignal | null>(null);
  const vtRef = useRef(0);
  const builtStyleRef = useRef(-1);

  // stocké par la scène, lu par les effets React
  useEffect(() => {
    if (seek) seekRef.current = seek;
  }, [seek]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    /* ---------- renderer / caméra ---------- */
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch (error) {
      console.error("Impossible d'initialiser la scène 3D du hero Plans :", error);
      return;
    }
    vtRef.current = reducedMotion ? 12 : 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const camTarget = new THREE.Vector3(0.1, 1.25, 0);

    /* ---------- lumières ---------- */
    scene.add(new THREE.HemisphereLight(0xfff6e6, 0xd8c5a8, 0.95));
    const sun = new THREE.DirectionalLight(0xffeeda, 2.0);
    sun.position.set(6, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdfeadd, 0.45);
    fill.position.set(-6, 4, -3);
    scene.add(fill);

    /* ---------- matériaux d'atelier ---------- */
    const woodTex = woodTexture();
    const tableMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3c, roughness: 0.8 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.9 });

    /* ---------- sol, tapis, mur d'atelier ---------- */
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 48),
      new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(5.6, 48),
      new THREE.MeshStandardMaterial({ color: 0xe7dbc4, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.012;
    rug.receiveShadow = true;
    scene.add(rug);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xe9ddc7, roughness: 1 }));
    wall.position.set(0, 2.2, -3.95);
    wall.receiveShadow = true;
    scene.add(wall);
    const wallTrim = new THREE.Mesh(new THREE.BoxGeometry(20, 0.12, 0.12), darkWoodMat);
    wallTrim.position.set(0, 4.42, -3.95);
    scene.add(wallTrim);

    // esquisses épinglées au mur
    [0, 1].forEach((v) => {
      const tex = sketchTexture(v);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.42),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
      panel.position.set(v === 0 ? -2.5 : 2.7, v === 0 ? 2.75 : 2.6, -3.88);
      panel.rotation.z = v === 0 ? -0.02 : 0.025;
      panel.receiveShadow = true;
      scene.add(panel);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.4 }));
      pin.position.set(panel.position.x - 0.8, panel.position.y + 0.6, -3.84);
      scene.add(pin);
      const pin2 = pin.clone();
      pin2.position.x = panel.position.x + 0.8;
      scene.add(pin2);
    });

    /* ---------- table à dessin ---------- */
    const table = new THREE.Group();
    const top = box(7.4, 0.16, 5.0, tableMat);
    top.position.y = TABLE_Y - 0.08;
    table.add(top);
    [[-3.3, -2.1], [3.3, -2.1], [-3.3, 2.1], [3.3, 2.1]].forEach(([x, z]) => {
      const leg = box(0.16, TABLE_Y - 0.1, 0.16, darkWoodMat);
      leg.position.set(x, (TABLE_Y - 0.1) / 2, z);
      leg.rotation.z = x > 0 ? -0.06 : 0.06;
      leg.rotation.x = z > 0 ? 0.06 : -0.06;
      table.add(leg);
    });
    const shelf = box(6.4, 0.07, 4.0, darkWoodMat);
    shelf.position.y = 0.32;
    table.add(shelf);
    // rouleaux sous la tablette
    for (let i = 0; i < 3; i++) {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 14), creamMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(-1.5 + i * 0.35, 0.46, -1.2 + i * 0.18);
      roll.castShadow = true;
      table.add(roll);
    }
    scene.add(table);

    /* feuille de papier */
    const paper = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.035, 4.0), creamMat);
    paper.position.set(PAPER_CENTER.x, TABLE_Y + 0.02, PAPER_CENTER.z);
    paper.receiveShadow = true;
    scene.add(paper);
    const paperTop = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 4.0),
      new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.95 }));
    paperTop.rotation.x = -Math.PI / 2;
    paperTop.position.set(PAPER_CENTER.x, PAPER_Y - 0.012, PAPER_CENTER.z);
    paperTop.receiveShadow = true;
    scene.add(paperTop);

    /* ---------- lampe d'atelier ---------- */
    const lampGroup = new THREE.Group();
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x37424a, roughness: 0.45, metalness: 0.55 });
    const lampBasePos = new THREE.Vector3(-3.05, TABLE_Y, -1.85);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.09, 20), lampMat);
    lampBase.position.set(lampBasePos.x, TABLE_Y + 0.045, lampBasePos.z);
    lampBase.castShadow = true;
    lampGroup.add(lampBase);
    const elbow1 = new THREE.Vector3(-3.05, TABLE_Y + 1.05, -1.85);
    const shadePos = new THREE.Vector3(-1.85, PAPER_Y + 1.5, -1.15);
    const armA = limbMesh(0.04, lampMat); setLimb(armA, new THREE.Vector3(-3.05, TABLE_Y + 0.08, -1.85), elbow1);
    const armB = limbMesh(0.04, lampMat); setLimb(armB, elbow1, shadePos);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), lampMat);
    joint.position.copy(elbow1);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x37424a, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide }));
    const lampTargetPos = new THREE.Vector3(PAPER_CENTER.x + 0.2, PAPER_Y + 0.3, PAPER_CENTER.z);
    shade.position.copy(shadePos);
    shade.quaternion.setFromUnitVectors(UP, new THREE.Vector3().subVectors(shadePos, lampTargetPos).normalize());
    shade.castShadow = true;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc26e, emissiveIntensity: 3.2 }));
    bulb.position.copy(shadePos).addScaledVector(
      new THREE.Vector3().subVectors(lampTargetPos, shadePos).normalize(), 0.16);
    lampGroup.add(armA, armB, joint, shade, bulb);
    scene.add(lampGroup);

    const spot = new THREE.SpotLight(0xffd9a0, 30, 14, 0.62, 0.85, 1.6);
    spot.position.copy(bulb.position);
    spot.target.position.copy(lampTargetPos);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0003;
    scene.add(spot, spot.target);

    /* ---------- accessoires sur la table ---------- */
    // maquette miniature au fond à droite
    const mini = new THREE.Group();
    const miniWall = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.85 });
    const miniRoof = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.9 });
    const miniBase = box(1.05, 0.05, 0.8, darkWoodMat); miniBase.position.y = 0.025;
    const miniBody = box(0.78, 0.42, 0.58, miniWall); miniBody.position.y = 0.26;
    mini.add(miniBase, miniBody);
    const miniRoofShape = new THREE.Shape();
    miniRoofShape.moveTo(-0.34, 0); miniRoofShape.lineTo(0.34, 0); miniRoofShape.lineTo(0, 0.24); miniRoofShape.closePath();
    const miniRoofGeo = new THREE.ExtrudeGeometry(miniRoofShape, { depth: 0.9, bevelEnabled: false });
    miniRoofGeo.translate(0, 0, -0.45);
    const miniRoofMesh = new THREE.Mesh(miniRoofGeo, miniRoof);
    miniRoofMesh.rotation.y = Math.PI / 2;
    miniRoofMesh.position.y = 0.47;
    miniRoofMesh.castShadow = true;
    mini.add(miniRoofMesh);
    mini.position.set(2.95, TABLE_Y, -1.95);
    mini.rotation.y = -0.5;
    scene.add(mini);

    // rouleaux de plans à droite
    const rollBandMat = new THREE.MeshStandardMaterial({ color: 0x1a3a2a, roughness: 0.6 });
    [[2.75, 1.55, 0.35], [2.95, 1.32, 0.15], [2.6, 1.78, 0.55]].forEach(([x, z, r]) => {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.7, 14), creamMat);
      roll.rotation.set(Math.PI / 2, 0, r);
      roll.position.set(x, TABLE_Y + 0.08, z);
      roll.castShadow = true; roll.receiveShadow = true;
      scene.add(roll);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.016, 8, 20), rollBandMat);
      band.position.copy(roll.position);
      band.rotation.set(0, r, Math.PI / 2);
      scene.add(band);
    });

    // tasse
    const mug = new THREE.Group();
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.5 }));
    mugBody.position.y = 0.11; mugBody.castShadow = true;
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 18, Math.PI),
      mugBody.material as THREE.Material);
    mugHandle.rotation.z = -Math.PI / 2;
    mugHandle.position.set(0.13, 0.11, 0);
    mug.add(mugBody, mugHandle);
    mug.position.set(3.35, TABLE_Y, 0.55);
    scene.add(mug);

    // équerre translucide
    const triShape = new THREE.Shape();
    triShape.moveTo(0, 0); triShape.lineTo(0.85, 0); triShape.lineTo(0, 0.55); triShape.closePath();
    const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.025, bevelEnabled: false });
    const tri = new THREE.Mesh(triGeo, new THREE.MeshStandardMaterial({
      color: 0xb8d7bd, roughness: 0.15, transparent: true, opacity: 0.45,
    }));
    tri.rotation.x = -Math.PI / 2;
    tri.rotation.z = 0.4;
    tri.position.set(1.15, PAPER_Y + 0.01, 1.55);
    tri.castShadow = true;
    scene.add(tri);

    // pile de feuilles + livres à gauche
    for (let i = 0; i < 3; i++) {
      const sheet = box(1.25, 0.018, 0.92, creamMat);
      sheet.position.set(-3.05 + i * 0.03, TABLE_Y + 0.03 + i * 0.02, 1.35 - i * 0.04);
      sheet.rotation.y = -0.12 + i * 0.09;
      scene.add(sheet);
    }
    const book1 = box(0.85, 0.09, 0.62, new THREE.MeshStandardMaterial({ color: 0x1a3a2a, roughness: 0.8 }));
    book1.position.set(-3.25, TABLE_Y + 0.1, -0.55); book1.rotation.y = 0.18;
    const book2 = box(0.75, 0.08, 0.55, new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.8 }));
    book2.position.set(-3.22, TABLE_Y + 0.19, -0.52); book2.rotation.y = -0.08;
    scene.add(book1, book2);

    // pot à crayons
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 16),
      new THREE.MeshStandardMaterial({ color: 0x7d9070, roughness: 0.7 }));
    cup.position.set(-2.85, TABLE_Y + 0.13, -1.15);
    cup.castShadow = true;
    scene.add(cup);
    [0x3a7d44, 0x1a3a2a, 0xd9a441].forEach((col, i) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
      p.position.set(-2.85 + (i - 1) * 0.045, TABLE_Y + 0.42, -1.15 + (i % 2) * 0.04);
      p.rotation.z = (i - 1) * 0.16;
      p.castShadow = true;
      scene.add(p);
    });

    // plante d'atelier au sol à droite
    const plant = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 18),
      new THREE.MeshStandardMaterial({ color: 0xb87a52, roughness: 0.9 }));
    pot.position.y = 0.28; pot.castShadow = true;
    plant.add(pot);
    const leafMatP = new THREE.MeshStandardMaterial({ color: 0x71855f, roughness: 0.95, flatShading: true });
    [[0, 1.15, 0, 0.52], [0.32, 0.9, 0.12, 0.36], [-0.3, 0.95, -0.1, 0.38], [0.05, 1.45, -0.15, 0.34]].forEach(([x, y, z, r]) => {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r as number, 1), leafMatP);
      b.position.set(x as number, y as number, z as number);
      b.castShadow = true;
      plant.add(b);
    });
    plant.position.set(-4.65, 0, -2.3);
    scene.add(plant);

    /* ---------- maison + plan (reconstruits selon le style) ---------- */
    const holder = new THREE.Group();
    holder.position.set(PAPER_CENTER.x, PAPER_Y, PAPER_CENTER.z);
    scene.add(holder);

    let house: HouseRefs | null = null;
    const disposeGroup = (g: THREE.Group) => {
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    };
    const rebuildHouse = (idx: number) => {
      if (house) {
        holder.remove(house.group, house.planGroup);
        disposeGroup(house.group);
        disposeGroup(house.planGroup);
      }
      house = buildHouse(HOUSE_STYLES[idx]);
      holder.add(house.group, house.planGroup);
      builtStyleRef.current = idx;
    };
    rebuildHouse(stateRef.current.styleIndex);

    /* ---------- crayon principal (dessine le plan) ---------- */
    const mainPencil = buildPencil(0x3a7d44, 1.0);
    scene.add(mainPencil.group);
    const pencilMats = [...mainPencil.mats];

    /* ---------- esquisse d'élévation (coin avant-gauche du papier) ---------- */
    const sketchCenter = new THREE.Vector3(-2.45, PAPER_Y + 0.03, 1.42);
    const sketchRaw: [number, number][] = [
      [-0.55, 0.34], [-0.55, -0.24], [0, -0.54], [0.55, -0.24], [0.55, 0.34],
      [0.32, 0.34], [0.32, -0.02], [0.05, -0.02], [0.05, 0.34],
      [-0.2, 0.34], [-0.2, 0.12], [-0.2, -0.12], [-0.48, -0.12], [-0.48, 0.12], [-0.48, 0.34], [-0.55, 0.34],
    ];
    const SK = 0.82;
    const sketchPath = makePath(sketchRaw.map(([x, z]) => [x * SK, z * SK] as [number, number]), 0);
    const sketchGeo = new THREE.BufferGeometry().setFromPoints(
      sketchRaw.map(([x, z]) => new THREE.Vector3(sketchCenter.x + x * SK, sketchCenter.y, sketchCenter.z + z * SK)));
    const sketchMat = new THREE.LineBasicMaterial({ color: 0x1a3a2a, transparent: true, opacity: 0.95 });
    const sketchLine = new THREE.Line(sketchGeo, sketchMat);
    scene.add(sketchLine);

    const drawerPencil = buildPencil(0x1a3a2a, 0.62);
    scene.add(drawerPencil.group);

    /* ---------- les deux architectes ---------- */
    const woodLight = new THREE.MeshStandardMaterial({ color: 0xd9b48c, roughness: 0.65 });

    // architecte qui dessine (avant-gauche, face à la table)
    const drawer = buildMannequin(0x1a3a2a, 0x3a2e26, false);
    const drawerBase = new THREE.Vector3(-2.15, 0, 2.88);
    drawer.root.position.copy(drawerBase);
    drawer.root.rotation.y = Math.PI; // face -Z (vers la table)
    scene.add(drawer.root);
    const drawerSweater = new THREE.MeshStandardMaterial({ color: 0x1a3a2a, roughness: 0.95 });
    const drawerArmR = new Arm(drawerSweater, woodLight);
    const drawerArmL = new Arm(drawerSweater, woodLight);
    drawerArmR.addTo(scene); drawerArmL.addTo(scene);

    // architecte qui présente (à droite, rouleau sous le bras)
    const presenter = buildMannequin(0x3a7d44, 0x584438, true);
    const presenterBase = new THREE.Vector3(4.3, 0, 1.35);
    presenter.root.position.copy(presenterBase);
    presenter.root.rotation.y = Math.atan2(PAPER_CENTER.x - presenterBase.x, PAPER_CENTER.z - presenterBase.z);
    scene.add(presenter.root);
    const presSweater = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.95 });
    const presArmR = new Arm(presSweater, woodLight);
    const presArmL = new Arm(presSweater, woodLight);
    presArmR.addTo(scene); presArmL.addTo(scene);

    // rouleau tenu par le présentateur
    const heldRoll = new THREE.Group();
    const heldRollBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.05, 14), creamMat);
    heldRollBody.castShadow = true;
    const heldBand = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 20), rollBandMat);
    heldBand.rotation.x = Math.PI / 2;
    heldBand.position.y = 0.18;
    heldRoll.add(heldRollBody, heldBand);
    scene.add(heldRoll);

    /* ---------- poussière dans la lumière ---------- */
    const dustCount = 130;
    const dustBase = new Float32Array(dustCount * 3);
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustBase[i * 3] = -3 + Math.random() * 6;
      dustBase[i * 3 + 1] = PAPER_Y + Math.random() * 2.4;
      dustBase[i * 3 + 2] = -2 + Math.random() * 4;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xffe2ae, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    scene.add(dust);

    /* ---------- interaction souris (parallaxe caméra) ---------- */
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMouse = (e: MouseEvent) => {
      if (stateRef.current.reducedMotion) return;
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMouse);

    /* ---------- redimensionnement ---------- */
    const resize = () => {
      const w = mount.clientWidth || 800;
      const h = mount.clientHeight || 600;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    /* ---------- boucle d'animation ---------- */
    let raf = 0;
    let lastFrameTime = performance.now();
    let lastPhase = -1;
    let lastReducedMotion = reducedMotion;
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const shoulderW = new THREE.Vector3();
    const handW = new THREE.Vector3();
    const elbowOff = new THREE.Vector3();
    const quatY = new THREE.Quaternion();

    const phaseOf = (p: number) => (p < 0.3 ? 0 : p < 0.54 ? 1 : p < 0.72 ? 2 : 3);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const currentTime = performance.now();
      const delta = Math.min((currentTime - lastFrameTime) * 0.001, 0.05);
      lastFrameTime = currentTime;
      const st = stateRef.current;

      // changement de style -> reconstruction + retour au début
      if (builtStyleRef.current !== st.styleIndex) {
        rebuildHouse(st.styleIndex);
        vtRef.current = st.reducedMotion ? 12 : 0;
        lastPhase = -1;
      }
      if (lastReducedMotion !== st.reducedMotion) {
        vtRef.current = st.reducedMotion ? 12 : 0;
        lastReducedMotion = st.reducedMotion;
        lastPhase = -1;
        if (st.reducedMotion) {
          mouse.x = 0;
          mouse.y = 0;
          mouse.tx = 0;
          mouse.ty = 0;
        }
      }
      // saut demandé par l'UI
      if (seekRef.current) {
        vtRef.current = PHASE_STARTS[seekRef.current.phase] + 0.05;
        seekRef.current = null;
        lastPhase = -1;
      }

      if (!st.paused && !st.reducedMotion) vtRef.current += delta;
      const vt = vtRef.current;
      const p = (vt % CYCLE) / CYCLE;
      const phase = phaseOf(p);
      if (phase !== lastPhase) {
        lastPhase = phase;
        phaseCbRef.current?.(phase);
      }
      if (!house) return;
      const H = house;

      /* ----- plan : le crayon trace ----- */
      const drawProg = seg(p, 0.015, 0.26, easeInOut);
      const perimCount = Math.max(0, Math.floor(drawProg * H.perimeterPath.pts.length));
      H.perimeter.geometry.setDrawRange(0, perimCount);
      H.interiorLines.forEach((l, i) => {
        const ip = seg(p, 0.17 + i * 0.022, 0.27 + i * 0.012, easeInOut);
        l.geometry.setDrawRange(0, Math.floor(ip * l.geometry.getAttribute("position").count));
      });
      const dimProg = seg(p, 0.24, 0.3, easeInOut);
      H.dimensionLine.geometry.setDrawRange(0, Math.floor(dimProg * 6));

      /* ----- crayon principal : pose dessin / pose repos ----- */
      const lift = seg(p, 0.275, 0.335, easeInOut);
      const fadeOut = seg(p, 0.955, 0.995, easeInOut);
      pathPoint(H.perimeterPath, drawProg * H.perimeterPath.total, v1);
      v1.x += PAPER_CENTER.x; v1.z += PAPER_CENTER.z; v1.y += PAPER_Y;
      const restTip = new THREE.Vector3(1.35, PAPER_Y + 0.055, 1.62);
      const startTip = new THREE.Vector3();
      pathPoint(H.perimeterPath, 0, startTip);
      startTip.x += PAPER_CENTER.x; startTip.z += PAPER_CENTER.z; startTip.y += PAPER_Y;
      const pencilPos = v1.clone().lerp(restTip, lift);
      if (p > 0.94) pencilPos.lerp(startTip, seg(p, 0.95, 1.0, easeInOut));
      mainPencil.group.position.copy(pencilPos);
      const drawRot = new THREE.Euler(0.42 + Math.sin(vt * 9) * 0.02, 0.3, -0.34);
      const restRot = new THREE.Euler(0, 0.45, -Math.PI / 2 + 0.06);
      mainPencil.group.rotation.set(
        lerp(drawRot.x, restRot.x, lift),
        lerp(drawRot.y, restRot.y, lift),
        lerp(drawRot.z, restRot.z, lift));
      if (p > 0.94) mainPencil.group.rotation.set(
        lerp(restRot.x, drawRot.x, seg(p, 0.95, 1.0, easeInOut)),
        lerp(restRot.y, drawRot.y, seg(p, 0.95, 1.0, easeInOut)),
        lerp(restRot.z, drawRot.z, seg(p, 0.95, 1.0, easeInOut)));
      pencilMats.forEach((m) => { m.opacity = 1 - fadeOut; });

      /* ----- dalle + murs ----- */
      const slabP = seg(p, 0.3, 0.37);
      H.slabs.forEach((s) => {
        const sc = Math.max(0.001, slabP);
        s.scale.set(sc, 1, sc);
        s.visible = slabP > 0.01;
      });
      H.walls.forEach((wm, i) => {
        const wp = seg(p, 0.325 + i * 0.028, 0.475 + i * 0.028);
        wm.scale.y = Math.max(0.001, wp);
        wm.visible = wp > 0.005;
      });

      /* ----- toit ----- */
      const roofP = seg(p, 0.53, 0.7, easeInOut);
      if (H.roofFrontMesh) {
        H.roofFront.rotation.x = H.finalRoofAngle * roofP;
        H.roofBack.rotation.x = -H.finalRoofAngle * roofP;
        H.roofFrontMesh.scale.z = Math.max(0.001, roofP);
        H.roofBackMesh.scale.z = Math.max(0.001, roofP);
        H.roofFront.visible = H.roofBack.visible = roofP > 0.01;
      }
      if (H.ridge) {
        H.ridge.scale.y = Math.max(0.001, roofP);
        H.ridge.visible = roofP > 0.05;
      }
      H.gables.forEach((gm) => {
        const gp = seg(p, 0.51, 0.63);
        gm.scale.y = Math.max(0.001, gp);
        gm.visible = gp > 0.005;
      });
      const applyFlat = (g: THREE.Group | null, a: number, b: number) => {
        if (!g) return;
        const fp = seg(p, a, b, easeInOut);
        const xz = lerp(0.55, 1, fp);
        g.scale.set(Math.max(0.001, xz), Math.max(0.001, fp), Math.max(0.001, xz));
        g.visible = fp > 0.01;
      };
      applyFlat(H.flatRoof, 0.53, 0.66);
      applyFlat(H.upperRoof, 0.72, 0.81);
      applyFlat(H.wingRoof, 0.6, 0.72);

      H.upperWalls.forEach((wm, i) => {
        const wp = seg(p, 0.63 + i * 0.02, 0.74 + i * 0.02);
        wm.scale.y = Math.max(0.001, wp);
        wm.visible = wp > 0.005;
      });
      H.wingWalls.forEach((wm, i) => {
        const wp = seg(p, 0.38 + i * 0.025, 0.52 + i * 0.025);
        wm.scale.y = Math.max(0.001, wp);
        wm.visible = wp > 0.005;
      });

      /* ----- finitions : fenêtres, porte, cheminée, arbres ----- */
      H.windows.forEach((wg, i) => {
        const wp = seg(p, 0.68 + i * 0.022, 0.78 + i * 0.022, easeOutBack);
        const sc = Math.max(0.001, wp);
        wg.scale.set(sc, sc, sc);
        wg.visible = wp > 0.02;
      });
      const doorP = seg(p, 0.69, 0.8, easeOutCubic);
      H.door.scale.y = Math.max(0.001, doorP);
      H.door.visible = doorP > 0.01;
      if (H.chimney) {
        const cp = seg(p, 0.71, 0.82);
        H.chimney.scale.y = Math.max(0.001, cp);
        H.chimney.visible = cp > 0.01;
      }
      H.trees.forEach((tg, i) => {
        const tp = seg(p, 0.76 + i * 0.035, 0.87 + i * 0.035, easeOutBack);
        const sc = Math.max(0.001, tp);
        tg.scale.set(sc, sc, sc);
        tg.visible = tp > 0.02;
      });
      H.stones.forEach((sm, i) => {
        const sp = seg(p, 0.8 + i * 0.03, 0.89 + i * 0.03, easeOutBack);
        const sc = Math.max(0.001, sp);
        sm.scale.set(sc, 1, sc);
        sm.visible = sp > 0.02;
      });

      /* lumière chaude aux fenêtres à la révélation */
      const glow = seg(p, 0.72, 0.9);
      H.glassMats.forEach((gm) => { gm.emissiveIntensity = 0.06 + glow * 1.5; });

      /* rotation douce de la maquette à la révélation */
      const holdP = seg(p, 0.83, 0.96, easeInOut);
      H.group.rotation.y = -0.17 * holdP + Math.sin(vt * 0.5) * 0.012 * holdP;

      /* fondu de fin de boucle */
      const opacity = 1 - fadeOut;
      H.materials.forEach((m) => {
        m.opacity = opacity;
        m.depthWrite = opacity > 0.6;
      });
      sketchMat.opacity = 0.95 * (1 - seg(p, 0.3, 0.34)) * (p > 0.94 ? 1 - fadeOut : 1);

      /* ----- architecte qui dessine ----- */
      const sketchProg = seg(p, 0.02, 0.27, easeInOut);
      sketchGeo.setDrawRange(0, Math.floor(sketchProg * sketchRaw.length));

      // sa main suit le tracé de l'élévation, puis se lève pour présenter la maison
      pathPoint(sketchPath, sketchProg * sketchPath.total, v2);
      const sketchTip = new THREE.Vector3(sketchCenter.x + v2.x, sketchCenter.y + 0.01, sketchCenter.z + v2.z);
      drawer.root.position.x = drawerBase.x + (sketchTip.x - sketchCenter.x) * 0.32;
      drawer.root.position.z = drawerBase.z - clamp01((1.7 - sketchTip.z) / 0.75) * 0.16;
      drawer.root.position.y = Math.abs(Math.sin(vt * 1.7)) * 0.012 * (p < 0.3 ? 1 : 0.3);

      const drawing = p < 0.3;
      drawer.torso.rotation.x = lerp(0.5, 0.16, seg(p, 0.29, 0.4)) + (drawing ? Math.sin(vt * 2.2) * 0.015 : 0);
      drawer.torso.rotation.y = (sketchTip.x - sketchCenter.x) * 0.18;
      drawer.root.updateMatrixWorld(true);

      // pointe du crayon de l'architecte : il se redresse et présente la maison
      drawer.shoulderA.getWorldPosition(shoulderW);
      const pointTip = new THREE.Vector3(0.15, -0.22, 0.62)
        .applyAxisAngle(UP, drawer.root.rotation.y).add(shoulderW);
      const handTransition = seg(p, 0.295, 0.38, easeInOut);
      const pencilTipPos = sketchTip.clone().lerp(pointTip, handTransition);
      if (p > 0.94) pencilTipPos.lerp(sketchTip, seg(p, 0.95, 1, easeInOut));
      drawerPencil.group.position.copy(pencilTipPos);
      drawerPencil.group.rotation.set(
        lerp(0.55, 0.25, handTransition), 0.15, lerp(-0.15, 0.3, handTransition));
      const pencilOp = 1 - fadeOut;
      drawerPencil.mats.forEach((m) => { m.opacity = pencilOp; });

      // main = prise du crayon (le long de son axe)
      handW.set(0, 0.34, 0).applyEuler(drawerPencil.group.rotation).add(pencilTipPos);
      drawer.shoulderA.getWorldPosition(shoulderW);
      elbowOff.set(0.34, -0.1, -0.24).applyAxisAngle(UP, drawer.root.rotation.y);
      drawerArmR.update(shoulderW, handW.clone(), elbowOff);

      // bras gauche relâché
      drawer.shoulderB.getWorldPosition(v1);
      drawer.handAnchorB.getWorldPosition(v2);
      handW.copy(v2).add(new THREE.Vector3(0, -0.42, 0));
      elbowOff.set(-0.3, -0.08, -0.2).applyAxisAngle(UP, drawer.root.rotation.y);
      drawerArmL.update(v1, handW.clone(), elbowOff);

      // regard vers la pointe, puis vers la maison
      const lookTarget = p < 0.3
        ? sketchTip
        : new THREE.Vector3(PAPER_CENTER.x, PAPER_Y + 0.4 + seg(p, 0.5, 0.8) * 1.1, PAPER_CENTER.z);
      drawer.head.lookAt(lookTarget);

      /* ----- architecte qui présente ----- */
      presenter.root.position.y = Math.sin(vt * 0.9) * 0.008;
      presenter.torso.rotation.x = 0.1 + Math.sin(vt * 0.7) * 0.02;
      presenter.torso.rotation.z = Math.sin(vt * 0.55) * 0.025;
      presenter.root.updateMatrixWorld(true);
      quatY.setFromAxisAngle(UP, presenter.root.rotation.y);

      // main droite : geste de présentation qui monte avec les phases
      presenter.shoulderB.getWorldPosition(shoulderW);
      const presentLift = seg(p, 0.3, 0.85, easeInOut);
      const presLocal = new THREE.Vector3(-0.12, lerp(-0.62, 0.18, presentLift), lerp(0.22, 0.78, presentLift));
      handW.copy(presLocal).applyQuaternion(quatY).add(shoulderW);
      handW.y += Math.sin(vt * 1.6) * 0.02 * presentLift;
      elbowOff.set(-0.3, -0.14, -0.18).applyQuaternion(quatY);
      presArmR.update(shoulderW.clone(), handW.clone(), elbowOff);

      // main gauche : tient le rouleau le long du corps
      presenter.shoulderA.getWorldPosition(v1);
      const holdLocal = new THREE.Vector3(0.22, -0.72, 0.3);
      v2.copy(holdLocal).applyQuaternion(quatY).add(v1);
      elbowOff.set(0.3, -0.1, -0.16).applyQuaternion(quatY);
      presArmL.update(v1.clone(), v2.clone(), elbowOff);
      heldRoll.position.copy(v2).add(new THREE.Vector3(0, 0.12, 0));
      heldRoll.rotation.set(0.28, presenter.root.rotation.y, 0.12);
      heldRoll.visible = true;

      // regard vers la maison, acquiesce pendant la toiture
      const presLook = new THREE.Vector3(
        PAPER_CENTER.x,
        PAPER_Y + 0.35 + seg(p, 0.45, 0.8) * 1.35 + Math.sin(vt * 2.4) * 0.03 * seg(p, 0.55, 0.65) * (1 - seg(p, 0.68, 0.78)),
        PAPER_CENTER.z);
      presenter.head.lookAt(presLook);

      /* ----- poussière ----- */
      const posAttr = dustGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = dustBase[i * 3] + Math.sin(vt * 0.3 + i) * 0.15;
        dustPos[i * 3 + 1] = PAPER_Y + ((dustBase[i * 3 + 1] - PAPER_Y + vt * 0.045 + Math.sin(vt * 0.5 + i * 1.7) * 0.08) % 2.4);
        dustPos[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(vt * 0.25 + i * 2.1) * 0.12;
      }
      posAttr.needsUpdate = true;

      /* ----- caméra : orbite lente + parallaxe souris + dolly révélation ----- */
      if (!st.reducedMotion) {
        mouse.x += (mouse.tx - mouse.x) * 0.04;
        mouse.y += (mouse.ty - mouse.y) * 0.04;
      }
      const targetX = fullBleed ? (camera.aspect < 0.9 ? -0.5 : -3.2) : camTarget.x;
      const azimuth = 0.78 + Math.sin(vt * 0.06) * 0.07 + mouse.x * 0.14;
      const elevation = 0.62 - mouse.y * 0.06 - holdP * 0.05;
      const fit = camera.aspect < 1.3 ? Math.min(1.6, Math.pow(1.3 / Math.max(0.55, camera.aspect), 0.6)) : 1;
      const radius = (10.6 - holdP * 1.1 + fadeOut * 0.5) * fit;
      camera.position.set(
        targetX + radius * Math.cos(elevation) * Math.sin(azimuth),
        camTarget.y + radius * Math.sin(elevation),
        camTarget.z + radius * Math.cos(elevation) * Math.cos(azimuth));
      camera.lookAt(targetX + mouse.x * 0.35, camTarget.y - mouse.y * 0.18, camTarget.z);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMouse);
      ro.disconnect();
      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        const materials = Array.isArray(mat) ? mat : mat ? [mat] : [];
        materials.forEach((material) => {
          const texture = (material as THREE.MeshStandardMaterial).map;
          if (texture && !disposedTextures.has(texture)) {
            texture.dispose();
            disposedTextures.add(texture);
          }
          material.dispose();
        });
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className="absolute inset-0" aria-label="Animation 3D : des architectes dessinent une maison qui se construit en boucle" />;
}
