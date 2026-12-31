import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Séquence procédurale en boucle, style planche technique :
// 1. livre fermé en fil de fer rouge posé sur une grille ;
// 2. le livre s'ouvre et ses pages dorées se déploient en éventail ;
// 3. des pages se détachent et tourbillonnent au-dessus du livre ;
// 4. les lettres B O R D E R O apparaissent une par une ;
// 5. assemblage complet, puis fondu et reprise.
const LOOP_SECONDS = 15;
const MORPH_START = 1.35;
const MORPH_END = 2.15;
const UNFURL_START = 1.9;
const TEAR_START = 3.2;
const FLY_START = 3.15;
const LETTER_START = 4.75;
const LETTER_STEP = 0.44;
const LETTER_APPEAR = 0.55;
const FORMING_START = 4.6;
const ASSEMBLY_START = 8.3;
const CALLOUT_IN_START = 8.5;
const CALLOUT_IN_END = 9.4;
const FADE_OUT_START = 12.5;
const FADE_OUT_END = 14.7;

const PAGE_W = 1.5;
const PAGE_D = 2.0;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x) => {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,238,196,1)');
  gradient.addColorStop(0.28, 'rgba(255,200,120,0.65)');
  gradient.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLetterTexture(char) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.font = '900 210px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = 128;
  const cy = 162;

  ctx.save();
  ctx.shadowColor = 'rgba(255,170,70,0.9)';
  ctx.shadowBlur = 26;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 20;
  ctx.strokeStyle = 'rgba(255,166,64,0.55)';
  ctx.strokeText(char, cx, cy);
  ctx.restore();

  ctx.fillStyle = 'rgba(44,26,9,0.82)';
  ctx.fillText(char, cx, cy);

  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#ffc56e';
  ctx.strokeText(char, cx, cy);

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff0cf';
  ctx.strokeText(char, cx, cy);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Page en éventail : charnière sur l'épine (x = 0), la page s'étend vers ±x.
function makeFanGeometry(side, w, d, segU, segV) {
  const positions = [];
  const indices = [];
  for (let iv = 0; iv <= segV; iv++) {
    for (let iu = 0; iu <= segU; iu++) {
      positions.push(side * (iu / segU) * w, 0, (iv / segV - 0.5) * d);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + segU + 1;
      const d0 = c + 1;
      indices.push(a, c, b, b, c, d0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.userData.base = positions.slice();
  geometry.userData.w = w;
  return geometry;
}

function bendFan(geometry, curl) {
  const base = geometry.userData.base;
  const pos = geometry.attributes.position;
  const reach = geometry.userData.w;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const z = base[i * 3 + 2];
    const u = Math.abs(x) / reach;
    const y = curl * Math.pow(u, 1.8) + 0.03 * Math.sin(u * 5 + z * 2) * u;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}

// Feuille volante : plan centré, courbure en z.
function makeFlyGeometry(w, h, segU, segV) {
  const geometry = new THREE.PlaneGeometry(w, h, segU, segV);
  geometry.userData.base = geometry.attributes.position.array.slice();
  geometry.userData.w = w;
  geometry.userData.h = h;
  return geometry;
}

function bendFly(geometry, curl, wave) {
  const { w, h } = geometry.userData;
  const base = geometry.userData.base;
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const u = x / w + 0.5;
    const v = y / h + 0.5;
    const z = curl * (u * u - 0.35) + 0.05 * Math.sin(v * 6.283 + wave) * u;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}

const RED = { fill: 0x56160f, wire: 0xd83f24, edge: 0xff6a42 };
const GOLD = { fill: 0xb8843a, wire: 0xd9a657, edge: 0xffd98c };

const track = (material, opacity) => {
  material.userData.baseOpacity = opacity;
  return material;
};

const collectMats = (object) => {
  const list = [];
  object.traverse((o) => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (m.userData.baseOpacity != null) list.push(m);
    });
  });
  return list;
};

const setMats = (list, k) => {
  for (const m of list) m.opacity = m.userData.baseOpacity * k;
};

const addWireBox = (parent, w, h, d, palette, opts = {}) => {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const group = new THREE.Group();
  const fillOpacity = opts.fillOpacity ?? 0.5;
  const wireOpacity = opts.wireOpacity ?? 0.45;
  const edgeOpacity = opts.edgeOpacity ?? 0.9;
  const fill = new THREE.Mesh(geometry, track(new THREE.MeshBasicMaterial({
    color: palette.fill,
    transparent: true,
    opacity: fillOpacity,
    depthWrite: false,
  }), fillOpacity));
  const wire = new THREE.Mesh(geometry, track(new THREE.MeshBasicMaterial({
    color: palette.wire,
    wireframe: true,
    transparent: true,
    opacity: wireOpacity,
    depthWrite: false,
  }), wireOpacity));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), track(new THREE.LineBasicMaterial({
    color: palette.edge,
    transparent: true,
    opacity: edgeOpacity,
  }), edgeOpacity));
  fill.renderOrder = 1;
  wire.renderOrder = 2;
  edges.renderOrder = 3;
  group.add(fill, wire, edges);
  parent.add(group);
  return group;
};

const addWireGrid = (parent, w, h, segX, segY, color, opacity, position) => {
  const geometry = new THREE.PlaneGeometry(w, h, segX, segY);
  const mesh = new THREE.Mesh(geometry, track(new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
    depthWrite: false,
  }), opacity));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
};

// Feuille dorée en fil de fer : maillage commun pour le fond et la grille.
const makeSheet = (geometry, fillOpacity, wireOpacity) => {
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xd9a24e,
    transparent: true,
    opacity: fillOpacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xffcf82,
    wireframe: true,
    transparent: true,
    opacity: wireOpacity,
    depthWrite: false,
  });
  const group = new THREE.Group();
  const fill = new THREE.Mesh(geometry, fillMat);
  const wire = new THREE.Mesh(geometry, wireMat);
  fill.renderOrder = 1;
  wire.renderOrder = 2;
  group.add(fill, wire);
  return { group, fillMat, wireMat, fillOpacity, wireOpacity };
};

const PHASES = [
  [0, '01 · INITIAL STATE'],
  [MORPH_START, '02 · BOOK UNFURLS'],
  [FLY_START, '03 · PAGES TEARING & FLYING'],
  [FORMING_START, '04 · FORMING BORDERO'],
  [ASSEMBLY_START, '05 · COMPLETE ASSEMBLY'],
];

export default function HeroGrimoire() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const veilRef = useRef(null);
  const phaseRef = useRef(null);
  const leftCalloutRef = useRef(null);
  const rightCalloutRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return undefined;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const veil = veilRef.current;
    if (!wrap || !canvas) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return undefined;
    }

    const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const rand = makeRandom(20261231);
    const rand2 = makeRandom(77);
    const rand3 = makeRandom(4242);

    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111010);
    scene.fog = new THREE.FogExp2(0x111010, 0.034);

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 120);
    const CAMERA_TARGET = new THREE.Vector3(0, 1.02, 0);
    const CAMERA_OFFSET = new THREE.Vector3(0.85, 1.55, 5.15);

    const glowTex = makeGlowTexture();

    // Sol quadrillé
    const grid = new THREE.GridHelper(40, 40, 0x7c2618, 0x351511);
    grid.material.transparent = true;
    grid.material.opacity = 0.72;
    grid.position.y = 0.001;
    scene.add(grid);

    // Halos
    const redHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x8a1f12,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    redHalo.position.set(0, 0.15, -1.2);
    redHalo.scale.set(7.5, 5.5, 1);
    redHalo.renderOrder = 0;
    scene.add(redHalo);

    const goldHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffb04a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    goldHalo.position.set(0, 1.95, -0.45);
    goldHalo.scale.set(7, 5.5, 1);
    goldHalo.renderOrder = 4;
    scene.add(goldHalo);

    // Livre fermé (fil de fer rouge, pages dorées)
    const closedGroup = new THREE.Group();
    scene.add(closedGroup);
    const closedCover = addWireBox(closedGroup, PAGE_W, 0.42, PAGE_D, RED, { fillOpacity: 0.55, wireOpacity: 0.5, edgeOpacity: 0.95 });
    closedCover.position.y = 0.21;
    const closedPages = addWireBox(closedGroup, PAGE_W * 0.92, 0.3, PAGE_D * 0.92, GOLD, { fillOpacity: 0.18, wireOpacity: 0.5, edgeOpacity: 0.7 });
    closedPages.position.y = 0.21;
    addWireGrid(closedGroup, PAGE_W, PAGE_D, 8, 8, GOLD.edge, 0.3, [0, 0.432, 0]);
    const closedBaseMats = collectMats(closedGroup);

    // Livre ouvert, posé à plat
    const openGroup = new THREE.Group();
    scene.add(openGroup);
    const leftCover = addWireBox(openGroup, PAGE_W, 0.05, PAGE_D, RED, { fillOpacity: 0.5, wireOpacity: 0.45, edgeOpacity: 0.9 });
    leftCover.position.set(-PAGE_W / 2, 0.03, 0);
    const rightCover = addWireBox(openGroup, PAGE_W, 0.05, PAGE_D, RED, { fillOpacity: 0.5, wireOpacity: 0.45, edgeOpacity: 0.9 });
    rightCover.position.set(PAGE_W / 2, 0.03, 0);

    const leftStack = addWireBox(openGroup, PAGE_W * 0.93, 0.1, PAGE_D * 0.93, GOLD, { fillOpacity: 0.2, wireOpacity: 0.45, edgeOpacity: 0.65 });
    leftStack.position.set((-PAGE_W / 2) * 0.985, 0.1, 0);
    const rightStack = addWireBox(openGroup, PAGE_W * 0.93, 0.1, PAGE_D * 0.93, GOLD, { fillOpacity: 0.2, wireOpacity: 0.45, edgeOpacity: 0.65 });
    rightStack.position.set((PAGE_W / 2) * 0.985, 0.1, 0);

    addWireGrid(openGroup, PAGE_W * 0.9, PAGE_D * 0.9, 9, 9, GOLD.wire, 0.3, [(-PAGE_W / 2) * 0.985, 0.156, 0]);
    addWireGrid(openGroup, PAGE_W * 0.9, PAGE_D * 0.9, 9, 9, GOLD.wire, 0.3, [(PAGE_W / 2) * 0.985, 0.156, 0]);

    const gutter = addWireBox(openGroup, 0.07, 0.17, PAGE_D * 0.95, RED, { fillOpacity: 0.6, wireOpacity: 0.5, edgeOpacity: 0.9 });
    gutter.position.set(0, 0.085, 0);
    const openBaseMats = collectMats(openGroup);

    // Pages en éventail
    const fanSheets = [];
    const FAN_PER_SIDE = 5;
    [-1, 1].forEach((side) => {
      for (let k = 0; k < FAN_PER_SIDE; k++) {
        const geometry = makeFanGeometry(side, PAGE_W * 0.9, PAGE_D * 0.88, 9, 6);
        const sheet = makeSheet(geometry, 0.16, 0.62);
        sheet.group.position.set(0, 0.14, 0);
        openGroup.add(sheet.group);
        fanSheets.push({
          ...sheet,
          geometry,
          side,
          k,
          finalAngle: 0.14 + k * 0.26,
          delay: UNFURL_START + k * 0.075 + (side === 1 ? 0.04 : 0),
          tearAt: k >= 3 ? TEAR_START + (k - 3) * 0.16 + (side === 1 ? 0.12 : 0) : null,
        });
      }
    });

    // Pages qui se détachent et tourbillonnent
    const flySheets = [];
    for (let j = 0; j < 10; j++) {
      const w = 0.56 + 0.1 * rand2();
      const h = 0.72 + 0.12 * rand2();
      const geometry = makeFlyGeometry(w, h, 7, 5);
      const sheet = makeSheet(geometry, 0.16, 0.62);
      sheet.group.visible = false;
      scene.add(sheet.group);
      const side = j % 2 === 0 ? 1 : -1;
      flySheets.push({
        ...sheet,
        geometry,
        t0: FLY_START + j * 0.09,
        start: new THREE.Vector3(side * (0.35 + rand2() * 0.55), 0.55 + rand2() * 0.4, (rand2() - 0.5) * 1.3),
        rx: 1.55 + rand2() * 0.6,
        rz: 0.8 + rand2() * 0.4,
        midY: 1.65 + rand2() * 0.5,
        amp: 0.4 + rand2() * 0.35,
        omega: 0.5 + rand2() * 0.35,
        phase: rand2() * Math.PI * 2,
        curl: 0.22 + rand2() * 0.18,
        fadeOut: 11.6 + rand2() * 0.5,
      });
    }

    // Petits éclats de pages
    const scraps = [];
    for (let s = 0; s < 16; s++) {
      const geometry = makeFlyGeometry(0.2, 0.26, 3, 2);
      const scrap = makeSheet(geometry, 0.16, 0.62);
      scrap.group.visible = false;
      scene.add(scrap.group);
      scraps.push({
        ...scrap,
        geometry,
        t0: 3.1 + rand3() * 1.0,
        life: 2.2 + rand3() * 0.8,
        start: new THREE.Vector3((rand3() - 0.5) * 1.6, 0.35 + rand3() * 0.6, (rand3() - 0.5) * 1.2),
        drift: new THREE.Vector3((rand3() - 0.5) * 0.8, 0.9 + rand3() * 0.9, (rand3() - 0.5) * 0.8),
        swirlR: 0.2 + rand3() * 0.45,
        swirlW: 2.2 + rand3() * 2.2,
        phase: rand3() * 6.283,
        spinX: 1.2 + rand3() * 2.2,
        spinY: 1.0 + rand3() * 2.0,
        spinZ: 0.8 + rand3() * 1.8,
      });
    }

    // Lettres B O R D E R O
    const WORD = ['B', 'O', 'R', 'D', 'E', 'R', 'O'];
    const letterTextures = new Map();
    const letters = [];
    WORD.forEach((char, i) => {
      if (!letterTextures.has(char)) letterTextures.set(char, makeLetterTexture(char));
      const planeMat = new THREE.MeshBasicMaterial({
        map: letterTextures.get(char),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.975), planeMat);
      plane.renderOrder = 6;
      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffb24d,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      });
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(1.7, 1.8, 1);
      glow.renderOrder = 5;
      const holder = new THREE.Group();
      holder.add(glow, plane);
      holder.position.set((i - 3) * 0.63, 1.98, 0.2);
      holder.visible = false;
      scene.add(holder);
      letters.push({
        holder,
        planeMat,
        glowMat,
        baseX: (i - 3) * 0.63,
        baseY: 1.98,
        t0: LETTER_START + i * LETTER_STEP,
        index: i,
      });
    });

    // Étincelles qui montent autour du livre
    const SPARK_COUNT = 170;
    const sparkData = [];
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparkData.push({
        a0: rand() * Math.PI * 2,
        w: (0.18 + rand() * 0.55) * (i % 5 === 0 ? -1 : 1),
        r: 0.35 + rand() * 2.15,
        y0: rand() * 2.6,
        vy: 0.16 + rand() * 0.34,
      });
    }
    const sparkPositions = new Float32Array(SPARK_COUNT * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      map: glowTex,
      color: 0xffbe6a,
      size: 0.1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    sparks.renderOrder = 3;
    scene.add(sparks);

    let lastPhaseLabel = '';

    const update = (t) => {
      // Livre fermé -> livre ouvert
      const closedIn = smoothstep(0.2, 1.05, t);
      const morph = smoothstep(MORPH_START, MORPH_END, t);
      const closedK = closedIn * (1 - smoothstep(MORPH_START, MORPH_START + 0.5, t));
      const s0 = 0.86 + 0.14 * closedIn;
      closedGroup.scale.set(s0 * (1 + 0.95 * morph), s0 * (1 - 0.8 * morph), s0);
      closedGroup.visible = closedK > 0.002;
      setMats(closedBaseMats, closedK);

      const openK = smoothstep(MORPH_START + 0.1, MORPH_END + 0.1, t);
      openGroup.visible = openK > 0.002;
      openGroup.scale.set(0.55 + 0.45 * morph, 1, 1);
      setMats(openBaseMats, openK);

      // Éventail de pages dorées
      for (const sheet of fanSheets) {
        const p = clamp01((t - sheet.delay) / 0.95);
        const e = p > 0 ? easeOutBack(p) : 0;
        const tearP = sheet.tearAt != null ? clamp01((t - sheet.tearAt) / 0.75) : 0;
        sheet.group.rotation.z = sheet.side * (sheet.finalAngle * e + 0.85 * tearP);
        sheet.group.position.set(
          sheet.side * 0.35 * tearP * tearP,
          0.14 + 0.55 * Math.pow(tearP, 1.6),
          0,
        );
        const curl = (0.12 + 0.3 * smoothstep(0, 1, p)) * (0.85 + 0.15 * Math.sin(sheet.k * 1.3))
          + 0.03 * Math.sin(t * 1.6 + sheet.k + sheet.side);
        bendFan(sheet.geometry, curl);
        const k = openK * (1 - smoothstep(0, 0.9, tearP));
        sheet.fillMat.opacity = sheet.fillOpacity * k;
        sheet.wireMat.opacity = sheet.wireOpacity * k;
        sheet.group.visible = k > 0.002;
      }

      // Pages volantes autour des lettres
      for (const sheet of flySheets) {
        const ts = t - sheet.t0;
        const pOut = 1 - smoothstep(sheet.fadeOut, sheet.fadeOut + 0.8, t);
        const visible = ts > 0 && pOut > 0.002;
        sheet.group.visible = visible;
        if (!visible) continue;
        const pIn = smoothstep(0, 0.35, ts);
        const e = easeOutCubic(clamp01(ts / 1.5));
        const a = sheet.phase + sheet.omega * ts;
        const ox = Math.cos(a) * sheet.rx;
        const oy = sheet.midY + sheet.amp * Math.sin(a + sheet.phase * 0.7);
        const oz = 0.05 + Math.sin(a) * sheet.rz;
        sheet.group.position.set(
          sheet.start.x + (ox - sheet.start.x) * e,
          sheet.start.y + (oy - sheet.start.y) * e + 0.35 * Math.sin(Math.PI * e),
          sheet.start.z + (oz - sheet.start.z) * e,
        );
        sheet.group.rotation.set(
          0.45 * Math.sin(ts * 0.9 + sheet.phase),
          0.75 * Math.sin(ts * 0.75 + sheet.phase * 1.3),
          0.55 * Math.cos(ts * 0.8 + sheet.phase),
        );
        bendFly(sheet.geometry, sheet.curl + 0.08 * Math.sin(ts * 1.3 + sheet.phase), ts * 1.2 + sheet.phase);
        const k = pIn * pOut;
        sheet.fillMat.opacity = sheet.fillOpacity * k;
        sheet.wireMat.opacity = sheet.wireOpacity * k;
      }

      // Éclats de pages
      for (const scrap of scraps) {
        const ts = t - scrap.t0;
        const p = ts / scrap.life;
        const visible = p > 0 && p < 1;
        scrap.group.visible = visible;
        if (!visible) continue;
        const sw = Math.sin(ts * scrap.swirlW + scrap.phase) * scrap.swirlR * p;
        const cw = Math.cos(ts * scrap.swirlW + scrap.phase) * scrap.swirlR * p;
        scrap.group.position.set(
          scrap.start.x + scrap.drift.x * p + sw,
          scrap.start.y + scrap.drift.y * Math.pow(p, 0.85),
          scrap.start.z + scrap.drift.z * p + cw * 0.7,
        );
        scrap.group.rotation.set(ts * scrap.spinX, ts * scrap.spinY, ts * scrap.spinZ);
        bendFly(scrap.geometry, 0.06, ts * 2 + scrap.phase);
        const k = Math.pow(Math.sin(Math.PI * p), 0.6);
        scrap.fillMat.opacity = scrap.fillOpacity * k;
        scrap.wireMat.opacity = scrap.wireOpacity * k;
      }

      // Lettres
      for (const letter of letters) {
        const p = clamp01((t - letter.t0) / LETTER_APPEAR);
        letter.holder.visible = p > 0;
        if (p <= 0) continue;
        const e = easeOutBack(p);
        const formed = smoothstep(0.5, 1, p);
        letter.holder.scale.setScalar(0.45 + 0.55 * e);
        letter.holder.position.set(
          letter.baseX,
          letter.baseY + 0.24 * (1 - e) + 0.035 * Math.sin(t * 1.3 + letter.index * 0.8) * formed,
          0.2,
        );
        letter.planeMat.opacity = smoothstep(0, 0.45, p);
        letter.glowMat.opacity = smoothstep(0, 0.3, p) * (0.2 + 0.55 * Math.exp(-4.5 * p) + 0.05 * Math.sin(t * 2.1 + letter.index));
      }

      // Étincelles
      const sparkFade = smoothstep(1.4, 2.3, t);
      sparkMat.opacity = sparkFade * 0.8 * (0.75 + 0.25 * Math.sin(t * 3.1));
      sparks.visible = sparkFade > 0.002;
      if (sparks.visible) {
        for (let i = 0; i < SPARK_COUNT; i++) {
          const sp = sparkData[i];
          const y = ((sp.y0 + sp.vy * t) % 2.9) + 0.06;
          const spread = 0.7 + 0.3 * (y / 2.9);
          const a = sp.a0 + sp.w * t;
          sparkPositions[i * 3] = Math.cos(a) * sp.r * spread;
          sparkPositions[i * 3 + 1] = y;
          sparkPositions[i * 3 + 2] = Math.sin(a) * sp.r * 0.62 * spread;
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }

      goldHalo.material.opacity = 0.26 * smoothstep(4.5, 6.2, t) * (0.85 + 0.15 * Math.sin(t * 1.6));

      // Repère de phase et annotations
      let label = PHASES[0][1];
      for (const [at, name] of PHASES) if (t >= at) label = name;
      if (phaseRef.current && label !== lastPhaseLabel) {
        phaseRef.current.textContent = label;
        lastPhaseLabel = label;
      }
      const callout = smoothstep(CALLOUT_IN_START, CALLOUT_IN_END, t)
        * (1 - smoothstep(FADE_OUT_START, FADE_OUT_START + 0.8, t));
      if (leftCalloutRef.current) leftCalloutRef.current.style.opacity = callout.toFixed(3);
      if (rightCalloutRef.current) rightCalloutRef.current.style.opacity = callout.toFixed(3);

      if (veil) {
        const veilOpacity = reducedMotion
          ? 0
          : Math.max(1 - smoothstep(0, 0.8, t), smoothstep(FADE_OUT_START, FADE_OUT_END, t));
        veil.style.opacity = veilOpacity.toFixed(3);
      }
    };

    const placeCamera = () => {
      const scale = Math.max(1, 1.6 / camera.aspect);
      camera.position.copy(CAMERA_TARGET).addScaledVector(CAMERA_OFFSET, scale);
      camera.lookAt(CAMERA_TARGET);
    };

    let elapsed = 0;
    let last = performance.now();
    let visible = true;
    let raf = 0;
    let currentTime = 0;

    const renderAt = (t) => {
      currentTime = t;
      update(t);
      renderer.render(scene, camera);
    };

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      elapsed += dt;
      renderAt(elapsed % LOOP_SECONDS);
    };

    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      placeCamera();
      renderAt(currentTime);
    };

    const onContextLost = (event) => {
      event.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrap);

    let intersectionObserver = null;
    const onVisibility = () => {
      last = performance.now();
    };
    if (!reducedMotion) {
      intersectionObserver = new IntersectionObserver((entries) => {
        visible = entries[0] ? entries[0].isIntersecting : true;
        if (visible) last = performance.now();
      }, { threshold: 0.02 });
      intersectionObserver.observe(wrap);
      document.addEventListener('visibilitychange', onVisibility);
    }

    resize();
    if (reducedMotion) {
      renderAt(10.6);
    } else {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      glowTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [failed]);

  if (failed) {
    return (
      <img
        src="/images/beta/hero-grimoire.webp"
        alt=""
        width="1280"
        height="691"
        className="block h-full w-full object-cover"
      />
    );
  }

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#111010]">
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />

      <div ref={veilRef} className="pointer-events-none absolute inset-0 z-[5] bg-[#111010]" style={{ opacity: 1 }} />

      <div className="pointer-events-none absolute inset-0 z-10 select-none font-mono text-[9px] uppercase tracking-[0.2em] text-[#ffcf9a]/55">
        <span className="absolute left-4 top-3 hidden sm:inline">bordero_formation() // wireframe</span>
        <span ref={phaseRef} className="absolute left-4 top-7 hidden text-[#ffb584]/80 sm:inline">01 · INITIAL STATE</span>
        <span className="absolute right-4 top-3 hidden items-center gap-1.5 sm:flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ffb584]" />
          S01 · Bordero
        </span>
        <span className="absolute bottom-3 left-4 hidden sm:inline">Grid 0.10 · Edge 1.0</span>
        <span className="absolute bottom-3 right-4 hidden sm:inline">Format · Grimoire</span>
        <span ref={leftCalloutRef} className="absolute left-[5%] top-[40%] hidden items-center gap-2 sm:flex" style={{ opacity: 0 }}>
          <span className="h-px w-9 bg-current" />
          Edge contour lines
        </span>
        <span ref={rightCalloutRef} className="absolute right-[5%] top-[52%] hidden items-center gap-2 sm:flex" style={{ opacity: 0 }}>
          Letters · 7 / 7
          <span className="h-px w-9 bg-current" />
        </span>
        <span className="absolute left-2.5 top-2.5 h-4 w-4 border-l border-t border-[#ffb584]/45" />
        <span className="absolute right-2.5 top-2.5 h-4 w-4 border-r border-t border-[#ffb584]/45" />
        <span className="absolute bottom-2.5 left-2.5 h-4 w-4 border-b border-l border-[#ffb584]/45" />
        <span className="absolute bottom-2.5 right-2.5 h-4 w-4 border-b border-r border-[#ffb584]/45" />
      </div>
    </div>
  );
}
