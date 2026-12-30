import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CharacterId, HandSocketSide, PropId } from '../types/character';
import { createContactShadowPlane, FaceTextureController } from './materials';

/**
 * Exact Pino-compatible articulated BlockRig R6 hierarchy with Blender hand sockets.
 * Hierarchy:
 * CHAR_ROOT (0,0,0)
 *  └── PELVIS
 *       ├── TORSO
 *       │    ├── NECK -> HEAD
 *       │    ├── ARM_L -> ELBOW_L -> WRIST_L -> HAND_L_SOCKET
 *       │    ├── ARM_R -> ELBOW_R -> WRIST_R -> HAND_R_SOCKET
 *       │    └── SKIRT_* (articulated thin outer coat/dress hem panels)
 *       ├── LEG_L -> KNEE_L
 *       └── LEG_R -> KNEE_R
 */
export interface BlockRigJoints {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  elbowL: THREE.Group;
  wristL: THREE.Group;
  handLSocket: THREE.Object3D;
  armR: THREE.Group;
  elbowR: THREE.Group;
  wristR: THREE.Group;
  handRSocket: THREE.Object3D;
  legL: THREE.Group;
  kneeL: THREE.Group;
  legR: THREE.Group;
  kneeR: THREE.Group;
  skirtFrontL: THREE.Group;
  skirtFrontR: THREE.Group;
  skirtBack: THREE.Group;
  skirtSideL: THREE.Group;
  skirtSideR: THREE.Group;
}

export interface RigDimensions {
  scale: number;
  basePelvisY: number;
  torsoH: number;
  torsoW: number;
  torsoD: number;
  headW: number;
  headH: number;
  headD: number;
  armW: number;
  upperArmLen: number;
  forearmLen: number;
  legW: number;
  upperLegLen: number;
  lowerLegLen: number;
  hipOffsetX: number;
  shoulderOffsetX: number;
  shoulderY: number;
  soleHalfX: number;
  soleFrontZ: number;
  soleBackZ: number;
  handW: number;
  handH: number;
  handD: number;
  handSocketY: number;
}

export interface CharacterRigInstance {
  id: CharacterId;
  root: THREE.Group;
  joints: BlockRigJoints;
  dims: RigDimensions;
  face: FaceTextureController;
  contactShadow: THREE.Mesh;
  jointHelpers: THREE.Group;
  defaultPropId: PropId | null;
  defaultHandSide: HandSocketSide;
  hunchBias: number;
  blinkSeed: number;
  attachedProp: THREE.Group | null;
  attachedPropId: PropId | null;
  attachedPropLight?: THREE.PointLight;
  dispose: () => void;
}

export interface BaseRigBuildConfig {
  id: CharacterId;
  targetHeightM: number;
  defaultPropId: PropId | null;
  defaultHandSide: HandSocketSide;
  hunchBias?: number;
  blinkSeed: number;
  // Silhouette tweaks (ratios around 1.0)
  torsoWidthMul?: number;
  torsoDepthMul?: number;
  armWidthMul?: number;
  headScaleMul?: number;
  // Materials
  skinMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  faceController: FaceTextureController;
  torsoMat: THREE.MeshStandardMaterial;
  sleeveUpperMat: THREE.MeshStandardMaterial;
  sleeveLowerMat: THREE.MeshStandardMaterial;
  gloveOrHandMat: THREE.MeshStandardMaterial;
  trouserMat: THREE.MeshStandardMaterial;
  bootLeatherMat: THREE.MeshStandardMaterial;
  bootSoleMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  rolledSleeves?: boolean;
  fullDressSkirt?: boolean;
}

/**
 * Softly beveled BlockRig R6 head matching Pino's exact silhouette:
 * - RoundedBoxGeometry with subtle jawline taper (NO sphere heads, NO sharp cubes)
 * - Direct front-facing face UV group so minimalist anime expressions sit seamlessly
 *   with zero Z-fighting and clean Blender .glb UVs (Rule #7).
 */
export function buildBeveledHeadGeometry(
  w: number,
  h: number,
  d: number,
  radius: number,
): THREE.BufferGeometry {
  const src = new RoundedBoxGeometry(w, h, d, 3, radius);
  const nonIdx = src.index ? src.toNonIndexed() : src;
  src.dispose();

  const posAttr = nonIdx.getAttribute('position');
  const halfH = h * 0.5;
  for (let i = 0; i < posAttr.count; i++) {
    let vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    let vz = posAttr.getZ(i);
    const yNorm = THREE.MathUtils.clamp((vy + halfH) / h, 0, 1);
    const jawTaper = yNorm < 0.4 ? 0.965 + (yNorm / 0.4) * 0.035 : 1.0;
    vx *= jawTaper;
    vz *= 0.98 + yNorm * 0.02;
    posAttr.setXYZ(i, vx, vy, vz);
  }
  nonIdx.computeVertexNormals();

  const normAttr = nonIdx.getAttribute('normal');
  const uvAttr = nonIdx.getAttribute('uv');
  const triCount = posAttr.count / 3;

  const skinVerts: number[] = [];
  const skinNorms: number[] = [];
  const skinUvs: number[] = [];
  const faceVerts: number[] = [];
  const faceNorms: number[] = [];
  const faceUvs: number[] = [];

  const uvSpanW = w * 0.78;
  const uvSpanH = h * 0.78;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const nz = (normAttr.getZ(i0) + normAttr.getZ(i1) + normAttr.getZ(i2)) / 3;
    const az = (posAttr.getZ(i0) + posAttr.getZ(i1) + posAttr.getZ(i2)) / 3;
    const isFrontFace = nz > 0.58 && az > d * 0.28;

    for (let k = 0; k < 3; k++) {
      const idx = i0 + k;
      const vx = posAttr.getX(idx);
      const vy = posAttr.getY(idx);
      const vz = posAttr.getZ(idx);
      const nx = normAttr.getX(idx);
      const ny = normAttr.getY(idx);
      const nzk = normAttr.getZ(idx);
      if (isFrontFace) {
        faceVerts.push(vx, vy, vz);
        faceNorms.push(nx, ny, nzk);
        const u = THREE.MathUtils.clamp(vx / uvSpanW + 0.5, 0.005, 0.995);
        const v = THREE.MathUtils.clamp(vy / uvSpanH + 0.5, 0.005, 0.995);
        faceUvs.push(u, v);
      } else {
        skinVerts.push(vx, vy, vz);
        skinNorms.push(nx, ny, nzk);
        skinUvs.push(uvAttr.getX(idx), uvAttr.getY(idx));
      }
    }
  }
  nonIdx.dispose();

  const mergedPos = new Float32Array(skinVerts.length + faceVerts.length);
  mergedPos.set(skinVerts, 0);
  mergedPos.set(faceVerts, skinVerts.length);

  const mergedNorm = new Float32Array(skinNorms.length + faceNorms.length);
  mergedNorm.set(skinNorms, 0);
  mergedNorm.set(faceNorms, skinNorms.length);

  const mergedUv = new Float32Array(skinUvs.length + faceUvs.length);
  mergedUv.set(skinUvs, 0);
  mergedUv.set(faceUvs, skinUvs.length);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
  const skinCount = skinVerts.length / 3;
  const faceCount = faceVerts.length / 3;
  geo.addGroup(0, skinCount, 0);
  geo.addGroup(skinCount, faceCount, 1);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Custom lofted anime hair-ribbon geometry matching Pino's sculpted faceted hair locks:
 * 4-point diamond cross-section (front crisp ridge, side edges, back ridge), smooth Bezier
 * curvature, natural bulge past root, sharp tapered tip, and strand-aligned UVs.
 * Pivot at root (0,0,0), extends downward (-Y). Zero negative-scale mirroring.
 */
export function createHairRibbonGeometry(opts: {
  width: number;
  length: number;
  thickness: number;
  curveX?: number;
  curveZ?: number;
  bulge?: number;
  segments?: number;
}): THREE.BufferGeometry {
  const segs = opts.segments ?? 5;
  const curveX = opts.curveX ?? 0;
  const curveZ = opts.curveZ ?? 0.022;
  const bulge = opts.bulge ?? 1.08;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringVerts = 4;

  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const y = -t * opts.length;
    const wProfile =
      t === 1
        ? 0.018
        : t < 0.25
          ? THREE.MathUtils.lerp(0.84, bulge, t / 0.25)
          : bulge * Math.pow(1 - (t - 0.25) / 0.75, 0.85);
    const thProfile = t === 1 ? 0.018 : Math.pow(1 - t, 0.75);
    const hw = opts.width * 0.5 * wProfile;
    const ht = opts.thickness * 0.5 * thProfile;
    const cx = curveX * t * t;
    const cz = curveZ * Math.sin(t * Math.PI * 0.85) + curveZ * 0.35 * t * t;

    const ring: Array<[number, number, number, number]> = [
      [cx, y, cz + ht, 0.5],
      [cx + hw, y, cz - ht * 0.15, 1.0],
      [cx, y, cz - ht * 0.85, 0.5],
      [cx - hw, y, cz - ht * 0.15, 0.0],
    ];
    for (const [px, py, pz, u] of ring) {
      positions.push(px, py, pz);
      uvs.push(u, 1 - t);
    }
  }

  for (let s = 0; s < segs; s++) {
    const r0 = s * ringVerts;
    const r1 = (s + 1) * ringVerts;
    for (let k = 0; k < ringVerts; k++) {
      const kn = (k + 1) % ringVerts;
      const a = r0 + k;
      const b = r0 + kn;
      const c = r1 + kn;
      const d = r1 + k;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }
  indices.push(0, 1, 2, 0, 2, 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const faceted = indexed.toNonIndexed();
  indexed.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

/**
 * Convenience helper creating a shadow-casting Pino-style faceted hair lock mesh.
 */
export function createHairLockMesh(
  opts: Parameters<typeof createHairRibbonGeometry>[0],
  mat: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(createHairRibbonGeometry(opts), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to create a shadow-casting RoundedBox Mesh cleanly.
 */
export function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  radius = 0.018,
  segments = 2,
  name = '',
): THREE.Mesh {
  const safeRad = Math.min(radius, Math.min(w, h, d) * 0.38);
  const geo = new RoundedBoxGeometry(w, h, d, segments, safeRad);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  return mesh;
}

/**
 * Builds a chunky stylized highland laced boot (sole, toe box, ankle cuff, tongue, brass lace bars).
 * Built with strictly positive scales (Rule #3). Origin at boot bottom center (y=0).
 */
function buildChunkyBoot(
  bootW: number,
  bootH: number,
  bootD: number,
  leatherMat: THREE.MeshStandardMaterial,
  soleMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  sideName: string,
): THREE.Group {
  const boot = new THREE.Group();
  boot.name = `Boot_${sideName}`;

  const soleH = bootH * 0.24;
  const sole = makeRoundedBox(bootW * 1.08, soleH, bootD * 1.14, soleMat, 0.008, 1, `Sole_${sideName}`);
  sole.position.set(0, soleH * 0.5, bootD * 0.14);
  boot.add(sole);

  // Rear heel lift block
  const heel = makeRoundedBox(bootW * 1.06, soleH * 0.55, bootD * 0.42, soleMat, 0.006, 1);
  heel.position.set(0, soleH * 0.28, -bootD * 0.24);
  boot.add(heel);

  // Upper ankle shaft
  const shaftH = bootH - soleH;
  const shaft = makeRoundedBox(bootW, shaftH, bootD * 0.86, leatherMat, 0.016, 2, `Shaft_${sideName}`);
  shaft.position.set(0, soleH + shaftH * 0.5, 0);
  boot.add(shaft);

  // Chunky protruding rounded toe box
  const toeH = shaftH * 0.56;
  const toe = makeRoundedBox(bootW * 0.96, toeH, bootD * 0.58, leatherMat, 0.022, 2, `Toe_${sideName}`);
  toe.position.set(0, soleH + toeH * 0.48, bootD * 0.34);
  boot.add(toe);

  // Padded ankle cuff collar
  const cuff = makeRoundedBox(bootW * 1.08, bootH * 0.16, bootD * 0.94, leatherMat, 0.012, 1);
  cuff.position.set(0, bootH - bootH * 0.06, 0);
  boot.add(cuff);

  // 3 raised lace bars + brass eyelets on front instep
  for (let i = 0; i < 3; i++) {
    const ly = soleH + toeH * 0.72 + i * (shaftH * 0.16);
    const lz = bootD * 0.44 - i * 0.005;
    const lace = makeRoundedBox(bootW * 0.44, 0.009, 0.01, soleMat, 0.003, 1);
    lace.position.set(0, ly, lz);
    boot.add(lace);

    for (const sx of [-1, 1]) {
      const eyelet = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6), brassMat);
      eyelet.rotation.x = Math.PI * 0.5;
      eyelet.position.set(sx * bootW * 0.24, ly, lz);
      boot.add(eyelet);
    }
  }

  return boot;
}

/**
 * Lightweight joint pivot & hand socket visualizers (strictly excluded from GLB export, Rule #8).
 */
function buildJointHelpers(joints: BlockRigJoints): THREE.Group {
  const group = new THREE.Group();
  group.name = 'JointDebugHelpers';
  group.userData.excludeFromGlbExport = true;
  group.visible = false;

  const pivotGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const pivotMat = new THREE.MeshBasicMaterial({ color: 0xd9a45b, depthTest: false, transparent: true, opacity: 0.9 });
  const socketGeo = new THREE.OctahedronGeometry(0.032, 0);
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x5cc8ff, wireframe: true, depthTest: false });

  const addPivotDot = (target: THREE.Object3D, isSocket = false) => {
    const marker = new THREE.Mesh(isSocket ? socketGeo : pivotGeo, isSocket ? socketMat : pivotMat);
    marker.renderOrder = 20;
    marker.userData.excludeFromGlbExport = true;
    target.add(marker);
    marker.visible = false;
    group.userData.markers = group.userData.markers || [];
    (group.userData.markers as THREE.Object3D[]).push(marker);
  };

  addPivotDot(joints.pelvis);
  addPivotDot(joints.torso);
  addPivotDot(joints.head);
  addPivotDot(joints.armL);
  addPivotDot(joints.elbowL);
  addPivotDot(joints.armR);
  addPivotDot(joints.elbowR);
  addPivotDot(joints.legL);
  addPivotDot(joints.kneeL);
  addPivotDot(joints.legR);
  addPivotDot(joints.kneeR);
  addPivotDot(joints.handLSocket, true);
  addPivotDot(joints.handRSocket, true);

  return group;
}

export function setRigJointHelpersVisible(rig: CharacterRigInstance, visible: boolean): void {
  rig.jointHelpers.visible = visible;
  const markers = (rig.jointHelpers.userData.markers as THREE.Object3D[] | undefined) ?? [];
  for (const m of markers) {
    m.visible = visible;
  }
}

/**
 * Builds the shared Pino-compatible articulated BlockRig R6 base body for a given character spec.
 * Additional 3D coats, collars, hats, hair, spectacles, belts, and aprons are parented directly
 * onto `joints.torso`, `joints.head`, `joints.armL/R`, and `joints.skirt*`.
 */
export function buildBaseBlockRig(config: BaseRigBuildConfig): CharacterRigInstance {
  // Reference baseline is 1.72m (Pino scale)
  const scale = config.targetHeightM / 1.72;
  const torsoWidthMul = config.torsoWidthMul ?? 1.0;
  const torsoDepthMul = config.torsoDepthMul ?? 1.0;
  const armWidthMul = config.armWidthMul ?? 1.0;
  const headScaleMul = config.headScaleMul ?? 1.0;

  // Classic chunky R6 proportions matching Sheet LD-105 & Pino
  const legLength = 0.64 * scale;
  const upperLegLen = legLength * 0.48;
  const lowerLegLen = legLength * 0.52;
  const torsoH = 0.57 * scale;
  const torsoW = 0.48 * scale * torsoWidthMul;
  const torsoD = 0.25 * scale * torsoDepthMul;
  const headW = 0.34 * scale * headScaleMul;
  const headH = 0.34 * scale * headScaleMul;
  const headD = 0.31 * scale * headScaleMul;
  const armW = 0.175 * scale * armWidthMul;
  const upperArmLen = 0.275 * scale;
  const forearmLen = 0.275 * scale;
  const legW = 0.195 * scale * (0.94 + torsoWidthMul * 0.06);
  const legD = 0.205 * scale * torsoDepthMul;
  const hipOffsetX = Math.max(legW * 0.58, torsoW * 0.265);
  // Flush R6 BlockRig shoulder seam (zero floating air gap between torso and upper arms)
  const shoulderOffsetX = torsoW * 0.5 + armW * 0.48;
  const shoulderY = torsoH * 0.86;

  const bootW = legW * 0.98;
  const bootD = legD * 1.12;
  const handW = armW * 0.84;
  const handH = 0.115 * scale;
  const handD = armW * 0.86;
  // Exterior bottom-palm surface (handMinY = -handH * 0.96) + 2mm clearance so props touch flush with ZERO clipping
  const handSocketY = handH * 0.96 + 0.002 * scale;
  const dims: RigDimensions = {
    scale,
    basePelvisY: legLength,
    torsoH,
    torsoW,
    torsoD,
    headW,
    headH,
    headD,
    armW,
    upperArmLen,
    forearmLen,
    legW,
    upperLegLen,
    lowerLegLen,
    hipOffsetX,
    shoulderOffsetX,
    shoulderY,
    soleHalfX: bootW * 1.08 * 0.5,
    soleFrontZ: bootD * (0.14 + 0.57),
    soleBackZ: bootD * (0.14 - 0.57),
    handW,
    handH,
    handD,
    handSocketY,
  };

  // Exact named Blender hierarchy
  const root = new THREE.Group();
  root.name = config.id;

  const pelvis = new THREE.Group();
  pelvis.name = 'PELVIS';
  pelvis.position.set(0, legLength, 0);
  root.add(pelvis);

  // Subtle pelvis bridge block so waist bends never reveal gaps
  const pelvisBridge = makeRoundedBox(
    torsoW * 0.94,
    0.11 * scale,
    torsoD * 0.94,
    config.trouserMat,
    0.016 * scale,
    2,
    'PelvisBridge',
  );
  pelvisBridge.position.set(0, -0.02 * scale, 0);
  pelvis.add(pelvisBridge);

  const torso = new THREE.Group();
  torso.name = 'TORSO';
  torso.position.set(0, 0.02 * scale, 0);
  pelvis.add(torso);

  // Base torso block
  const torsoMesh = makeRoundedBox(
    torsoW,
    torsoH,
    torsoD,
    config.torsoMat,
    0.02 * scale,
    2,
    'TorsoBody',
  );
  torsoMesh.position.set(0, torsoH * 0.5, 0);
  torso.add(torsoMesh);

  // Neck & Head pivot strictly at neck base
  const neck = new THREE.Group();
  neck.name = 'NECK';
  neck.position.set(0, torsoH + 0.005 * scale, 0);
  torso.add(neck);

  const neckCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * scale, 0.078 * scale, 0.095 * scale, 10),
    config.skinMat,
  );
  neckCyl.position.set(0, 0.042 * scale, 0);
  neckCyl.castShadow = true;
  neckCyl.receiveShadow = true;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.name = 'HEAD';
  head.position.set(0, 0.066 * scale, 0);
  neck.add(head);

  const headGeo = buildBeveledHeadGeometry(headW, headH, headD, 0.052 * scale);
  const headMesh = new THREE.Mesh(headGeo, [config.skinMat, config.faceMat]);
  headMesh.name = 'HeadMesh';
  headMesh.position.set(0, headH * 0.5, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Stylized blocky ears (positive scale only)
  for (const sx of [-1, 1]) {
    const ear = makeRoundedBox(0.028 * scale, 0.068 * scale, 0.042 * scale, config.skinMat, 0.01 * scale, 1);
    ear.position.set(sx * (headW * 0.5 + 0.005 * scale), headH * 0.48, -0.01 * scale);
    head.add(ear);
  }

  // Articulated Arms (Left = +X, Right = -X when facing +Z)
  const buildArmSide = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const suffix = isLeft ? 'L' : 'R';

    const arm = new THREE.Group();
    arm.name = `ARM_${suffix}`;
    arm.position.set(sign * shoulderOffsetX, shoulderY, 0);
    torso.add(arm);

    // Seamless inner shoulder socket cap so arm rotations never open an air gap at the armpit
    const shoulderCap = makeRoundedBox(
      armW * 0.92,
      armW * 0.9,
      armW * 0.94,
      config.sleeveUpperMat,
      armW * 0.34,
      2,
      `ShoulderCap_${suffix}`,
    );
    shoulderCap.position.set(-sign * armW * 0.14, 0, 0);
    arm.add(shoulderCap);

    // Shoulder cap rounding
    const upper = makeRoundedBox(
      armW,
      upperArmLen + 0.03 * scale,
      armW * 1.04,
      config.sleeveUpperMat,
      0.02 * scale,
      2,
      `UpperArm_${suffix}`,
    );
    upper.position.set(0, -upperArmLen * 0.44, 0);
    arm.add(upper);

    const elbow = new THREE.Group();
    elbow.name = `ELBOW_${suffix}`;
    elbow.position.set(0, -upperArmLen, 0);
    arm.add(elbow);

    // Seamless rounded elbow bridge so 90-degree bends never reveal a hollow crack
    const elbowBridge = makeRoundedBox(
      armW * 0.86,
      armW * 0.78,
      armW * 0.88,
      config.rolledSleeves ? config.skinMat : config.sleeveLowerMat,
      armW * 0.3,
      2,
      `ElbowCap_${suffix}`,
    );
    elbowBridge.position.set(0, 0, 0);
    elbow.add(elbowBridge);

    // Optional rolled cuff collar at elbow for rolled-sleeve characters (Merchant, Local 02)
    if (config.rolledSleeves) {
      const cuff = makeRoundedBox(
        armW * 1.12,
        0.055 * scale,
        armW * 1.14,
        config.sleeveUpperMat,
        0.014 * scale,
        1,
        `RolledCuff_${suffix}`,
      );
      cuff.position.set(0, -0.012 * scale, 0);
      elbow.add(cuff);
    }

    const forearmMat = config.rolledSleeves ? config.skinMat : config.sleeveLowerMat;
    const foreW = config.rolledSleeves ? armW * 0.86 : armW * 0.96;
    const fore = makeRoundedBox(
      foreW,
      forearmLen,
      foreW * 1.02,
      forearmMat,
      0.018 * scale,
      2,
      `Forearm_${suffix}`,
    );
    fore.position.set(0, -forearmLen * 0.46, 0);
    elbow.add(fore);

    const wrist = new THREE.Group();
    wrist.name = `WRIST_${suffix}`;
    wrist.position.set(0, -forearmLen * 0.94, 0);
    elbow.add(wrist);

    // Chunky stylized rectangular block hand (NO 5-fingered realistic hands)
    const handBlock = makeRoundedBox(
      handW,
      handH,
      handD,
      config.gloveOrHandMat,
      0.018 * scale,
      2,
      `Hand_${suffix}`,
    );
    handBlock.position.set(0, -handH * 0.46, 0);
    wrist.add(handBlock);

    // Stylized forward-offset thumb nub on inner-palm side creating a visible palm-thumb grip crease
    // Strictly stays above handMinY (-handH * 0.96) so thin handles & rings never intersect the thumb
    const thumb = makeRoundedBox(
      handW * 0.32,
      handH * 0.44,
      handD * 0.34,
      config.gloveOrHandMat,
      0.01 * scale,
      1,
      `Thumb_${suffix}`,
    );
    thumb.position.set(-sign * handW * 0.45, -handH * 0.48, handD * 0.36);
    wrist.add(thumb);

    // Blender Socket Empty strictly on exterior bottom-front palm surface (handMinY - 2mm), always visible = true
    const socket = new THREE.Object3D();
    socket.name = `HAND_${suffix}_SOCKET`;
    socket.visible = true;
    socket.position.set(0, -handSocketY, handD * 0.22);
    wrist.add(socket);

    return { arm, elbow, wrist, socket };
  };

  const leftArmRig = buildArmSide(true);
  const rightArmRig = buildArmSide(false);

  // Articulated Legs (Left = +X, Right = -X)
  const buildLegSide = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const suffix = isLeft ? 'L' : 'R';

    const leg = new THREE.Group();
    leg.name = `LEG_${suffix}`;
    leg.position.set(sign * hipOffsetX, 0, 0);
    pelvis.add(leg);

    const thigh = makeRoundedBox(
      legW,
      upperLegLen + 0.03 * scale,
      legD,
      config.trouserMat,
      0.018 * scale,
      2,
      `Thigh_${suffix}`,
    );
    thigh.position.set(0, -upperLegLen * 0.48, 0);
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.name = `KNEE_${suffix}`;
    knee.position.set(0, -upperLegLen, 0);
    leg.add(knee);

    const bootH = lowerLegLen * 0.62;
    const shinH = lowerLegLen - bootH + 0.03 * scale;
    const shin = makeRoundedBox(
      legW * 0.94,
      shinH,
      legD * 0.94,
      config.trouserMat,
      0.016 * scale,
      2,
      `Shin_${suffix}`,
    );
    shin.position.set(0, -shinH * 0.45, 0);
    knee.add(shin);

    const boot = buildChunkyBoot(
      legW * 0.98,
      bootH,
      legD * 1.12,
      config.bootLeatherMat,
      config.bootSoleMat,
      config.brassMat,
      suffix,
    );
    boot.position.set(0, -lowerLegLen, 0);
    knee.add(boot);

    return { leg, knee };
  };

  const leftLegRig = buildLegSide(true);
  const rightLegRig = buildLegSide(false);

  // Articulated coat skirt / dress hem pivots seated flush against coat waist (Rule #6)
  const skirtFrontL = new THREE.Group();
  skirtFrontL.name = 'SKIRT_FRONT_L';
  skirtFrontL.position.set(torsoW * 0.25, 0.035 * scale, torsoD * 0.5 + 0.008 * scale);
  torso.add(skirtFrontL);

  const skirtFrontR = new THREE.Group();
  skirtFrontR.name = 'SKIRT_FRONT_R';
  skirtFrontR.position.set(-torsoW * 0.25, 0.035 * scale, torsoD * 0.5 + 0.008 * scale);
  torso.add(skirtFrontR);

  const skirtBack = new THREE.Group();
  skirtBack.name = 'SKIRT_BACK';
  skirtBack.position.set(0, 0.035 * scale, -(torsoD * 0.5 + 0.008 * scale));
  torso.add(skirtBack);

  const skirtSideL = new THREE.Group();
  skirtSideL.name = 'SKIRT_SIDE_L';
  skirtSideL.position.set(torsoW * 0.5 + 0.008 * scale, 0.035 * scale, 0);
  torso.add(skirtSideL);

  const skirtSideR = new THREE.Group();
  skirtSideR.name = 'SKIRT_SIDE_R';
  skirtSideR.position.set(-(torsoW * 0.5 + 0.008 * scale), 0.035 * scale, 0);
  torso.add(skirtSideR);

  const joints: BlockRigJoints = {
    root,
    pelvis,
    torso,
    neck,
    head,
    armL: leftArmRig.arm,
    elbowL: leftArmRig.elbow,
    wristL: leftArmRig.wrist,
    handLSocket: leftArmRig.socket,
    armR: rightArmRig.arm,
    elbowR: rightArmRig.elbow,
    wristR: rightArmRig.wrist,
    handRSocket: rightArmRig.socket,
    legL: leftLegRig.leg,
    kneeL: leftLegRig.knee,
    legR: rightLegRig.leg,
    kneeR: rightLegRig.knee,
    skirtFrontL,
    skirtFrontR,
    skirtBack,
    skirtSideL,
    skirtSideR,
  };

  const contactShadow = createContactShadowPlane(0.38 * scale, 0.34 * scale, 0.42);
  root.add(contactShadow);

  const jointHelpers = buildJointHelpers(joints);
  root.add(jointHelpers);

  const dispose = () => {
    config.faceController.dispose();
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        seenGeo.add(obj.geometry);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          seenMat.add(m);
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) seenTex.add(std.map);
          if (std.normalMap) seenTex.add(std.normalMap);
          if (std.roughnessMap) seenTex.add(std.roughnessMap);
        }
      }
    });
    seenGeo.forEach((g) => g.dispose());
    seenMat.forEach((m) => m.dispose());
    seenTex.forEach((t) => t.dispose());
  };

  return {
    id: config.id,
    root,
    joints,
    dims,
    face: config.faceController,
    contactShadow,
    jointHelpers,
    defaultPropId: config.defaultPropId,
    defaultHandSide: config.defaultHandSide,
    hunchBias: config.hunchBias ?? 0,
    blinkSeed: config.blinkSeed,
    attachedProp: null,
    attachedPropId: null,
    dispose,
  };
}

/**
 * Verifies exact grounding (minY = 0.00m) and exact Sheet LD-105 height while keeping
 * CHAR_ROOT at clean (0, 0, 0) position and (1, 1, 1) scale for Blender .glb export (Rule #1).
 */
export function finalizeCharacterGrounding(rig: CharacterRigInstance, targetHeightM: number): void {
  // Temporarily hide studio helpers so Box3 measures pure character geometry only
  const prevShadow = rig.contactShadow.visible;
  rig.contactShadow.visible = false;
  rig.root.updateMatrixWorld(true);

  const box = new THREE.Box3();
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.excludeFromGlbExport) {
      box.expandByObject(obj);
    }
  });

  if (!box.isEmpty()) {
    const currentH = box.max.y - box.min.y;
    // Shift pelvis vertically so boot soles sit strictly at y = 0.000m
    const dy = -box.min.y;
    rig.joints.pelvis.position.y += dy;
    rig.dims.basePelvisY = rig.joints.pelvis.position.y;

    // Fine-tune pelvis scale only if headwear pushed height significantly off Sheet LD-105 target
    if (currentH > 0.1 && Math.abs(currentH - targetHeightM) > 0.015) {
      const k = targetHeightM / currentH;
      rig.joints.pelvis.scale.setScalar(k);
      rig.root.updateMatrixWorld(true);
      const box2 = new THREE.Box3();
      rig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !obj.userData.excludeFromGlbExport) {
          box2.expandByObject(obj);
        }
      });
      if (!box2.isEmpty()) {
        rig.joints.pelvis.position.y -= box2.min.y;
        rig.dims.basePelvisY = rig.joints.pelvis.position.y;
      }
    }
  }

  rig.contactShadow.visible = prevShadow;
  rig.root.updateMatrixWorld(true);
}
