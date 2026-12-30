import * as THREE from 'three';
import { HandSocketSide, HERO_CAST_SPECS, HeroCastId, PropId } from '../types/character';
import {
  createCharacterFaceController,
  createHairPbrSet,
  createKnitWoolSet,
  createLeatherPbrSet,
  createMetalPbrSet,
  createWeatheredFabricSet,
  FaceProfile,
  makeStandardMaterial,
} from '../engine/materials';
import {
  buildBaseBlockRig,
  CharacterRigInstance,
  createHairLockMesh,
  finalizeCharacterGrounding,
  makeRoundedBox,
} from '../engine/rigBuilder';
import { applyPropSocketTransform, buildProp } from './props';

interface CommonMaterials {
  skin: THREE.MeshStandardMaterial;
  face: THREE.MeshStandardMaterial;
  faceCtrl: ReturnType<typeof createCharacterFaceController>;
  bootLeather: THREE.MeshStandardMaterial;
  bootSole: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
}

function makeCommonMaterials(
  faceProfile: FaceProfile,
  seedBase: number,
  anisotropy: number,
): CommonMaterials {
  const faceCtrl = createCharacterFaceController(faceProfile, anisotropy);
  const skin = new THREE.MeshStandardMaterial({
    color: faceProfile.skinHex,
    roughness: 0.88,
    metalness: 0.0,
    name: 'Mat_Skin',
  });
  const face = new THREE.MeshStandardMaterial({
    map: faceCtrl.texture,
    roughness: 0.88,
    metalness: 0.0,
    name: 'Mat_Face',
  });
  const bootLeather = makeStandardMaterial(
    createLeatherPbrSet('#443023', '#241810', seedBase + 1, anisotropy),
    { roughness: 0.5, metalness: 0.0, normalScale: 0.85, name: 'Mat_BootLeather' },
  );
  const bootSole = new THREE.MeshStandardMaterial({
    color: '#231e1b',
    roughness: 0.78,
    metalness: 0.0,
    name: 'Mat_BootSole',
  });
  const brass = makeStandardMaterial(
    createMetalPbrSet('#c79a4c', '#7d5b28', seedBase + 2, anisotropy),
    { roughness: 0.34, metalness: 0.86, normalScale: 0.35, name: 'Mat_BrassHardware' },
  );
  return { skin, face, faceCtrl, bootLeather, bootSole, brass };
}

/**
 * Helper building Pino-style two-tone combed hair materials (base locks + slightly richer crown dome).
 */
function makeTwoToneHairMaterials(
  baseHex: string,
  darkHex: string,
  highlightHex: string,
  seed: number,
  anisotropy: number,
  namePrefix: string,
): { hairMat: THREE.MeshStandardMaterial; hairCrownMat: THREE.MeshStandardMaterial } {
  const pbr = createHairPbrSet(baseHex, darkHex, seed, anisotropy, highlightHex);
  const hairMat = makeStandardMaterial(pbr, {
    roughness: 0.82,
    metalness: 0.0,
    normalScale: 0.95,
    name: `${namePrefix}_Locks`,
  });
  const hairCrownMat = makeStandardMaterial(pbr, {
    roughness: 0.8,
    metalness: 0.0,
    normalScale: 0.88,
    name: `${namePrefix}_Crown`,
  });
  hairCrownMat.color.set('#f4eee8');
  return { hairMat, hairCrownMat };
}

/**
 * Reusable 3D round wire spectacles parented strictly to HEAD (Innkeeper & Local 02).
 */
function addWireSpectacles(
  head: THREE.Group,
  headW: number,
  headH: number,
  headD: number,
  scale: number,
  frameMat: THREE.MeshStandardMaterial,
): void {
  const specs = new THREE.Group();
  specs.name = 'WireSpectacles';
  const y = headH * 0.49;
  const z = headD * 0.5 + 0.014 * scale;
  const eyeOffsetX = headW * 0.228;
  const lensR = 0.064 * scale;

  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(lensR, 0.0055 * scale, 8, 24),
      frameMat,
    );
    rim.position.set(sx * eyeOffsetX, y, z);
    specs.add(rim);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(lensR * 0.94, 18),
      new THREE.MeshStandardMaterial({
        color: '#dde6ee',
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    lens.position.set(sx * eyeOffsetX, y, z - 0.001 * scale);
    specs.add(lens);

    const temple = makeRoundedBox(0.006 * scale, 0.006 * scale, headD * 0.6, frameMat, 0.002 * scale, 1);
    temple.position.set(sx * (eyeOffsetX + lensR), y + 0.004 * scale, z - headD * 0.29);
    specs.add(temple);
  }

  const bridgeW = Math.max(0.012 * scale, eyeOffsetX * 2 - lensR * 1.96);
  const bridge = makeRoundedBox(bridgeW, 0.006 * scale, 0.006 * scale, frameMat, 0.002 * scale, 1);
  bridge.position.set(0, y + 0.008 * scale, z);
  specs.add(bridge);

  head.add(specs);
}

/**
 * Reusable flat cap / newsboy cap sculpted with crown shell, stitched peak visor, and top button.
 */
function addFlatCap(
  head: THREE.Group,
  headW: number,
  headH: number,
  headD: number,
  scale: number,
  capMat: THREE.MeshStandardMaterial,
  visorMat: THREE.MeshStandardMaterial,
  tiltX = 0.08,
  puffy = false,
): void {
  const cap = new THREE.Group();
  cap.name = 'FlatCap';
  cap.position.set(0, headH * 0.87, 0.01 * scale);
  cap.rotation.x = tiltX;

  const band = makeRoundedBox(headW * 1.08, 0.054 * scale, headD * 1.08, capMat, 0.018 * scale, 2);
  band.position.set(0, 0.008 * scale, 0);
  cap.add(band);

  const crownH = puffy ? 0.118 * scale : 0.086 * scale;
  const crown = makeRoundedBox(
    headW * (puffy ? 1.2 : 1.15),
    crownH,
    headD * (puffy ? 1.25 : 1.22),
    capMat,
    0.044 * scale,
    3,
  );
  crown.position.set(0, 0.056 * scale, 0.025 * scale);
  cap.add(crown);

  // Sculpted stitched seam ribs across newsboy crown
  if (puffy) {
    for (const ang of [-0.55, 0, 0.55]) {
      const seam = makeRoundedBox(0.012 * scale, crownH * 0.96, headD * 1.12, visorMat, 0.004 * scale, 1);
      seam.position.set(0, 0.062 * scale, 0.02 * scale);
      seam.rotation.y = ang;
      cap.add(seam);
    }
  }

  const brim = makeRoundedBox(headW * 0.96, 0.018 * scale, 0.12 * scale, visorMat, 0.008 * scale, 2);
  brim.position.set(0, -0.008 * scale, headD * 0.55);
  brim.rotation.x = 0.15;
  cap.add(brim);

  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * scale, 0.017 * scale, 0.013 * scale, 8), capMat);
  btn.position.set(0, crownH + 0.014 * scale, 0.02 * scale);
  cap.add(btn);

  head.add(cap);
}

/**
 * Pino-style sculpted layered hair emerging naturally beneath hats (Rule #15):
 * overlapping faceted diamond nape locks, tapered cheek-hugging sideburn ribbons,
 * and optional messy/wavy forehead bangs peeking out under the brim (zero boxy slabs!).
 */
function addPinoUnderHatHair(
  head: THREE.Group,
  headW: number,
  headH: number,
  headD: number,
  scale: number,
  hairMat: THREE.MeshStandardMaterial,
  hairCrownMat: THREE.MeshStandardMaterial,
  style: 'neat' | 'wavy' | 'messy',
): void {
  const hairGrp = new THREE.Group();
  hairGrp.name = 'SculptedUnderHatHair';
  head.add(hairGrp);

  // Subtle curved nape inner volume so zero scalp gaps show between layered locks
  const backBase = makeRoundedBox(headW * 1.03, headH * 0.52, headD * 0.34, hairMat, 0.03 * scale, 2);
  backBase.position.set(0, headH * 0.54, -headD * 0.38);
  hairGrp.add(backBase);

  // 7 overlapping Pino-style faceted diamond back nape locks
  const backLen = style === 'messy' ? 0.22 : style === 'wavy' ? 0.19 : 0.16;
  const backSpecs: Array<[number, number, number, number, number]> = [
    [-0.135, 0.72, 0.105, -0.15, 0.16],
    [-0.068, 0.75, 0.112, -0.14, 0.06],
    [0.0, 0.76, 0.116, -0.14, 0.0],
    [0.068, 0.75, 0.112, -0.14, -0.06],
    [0.135, 0.72, 0.105, -0.15, -0.16],
    [-0.092, 0.54, 0.095, -0.22, 0.14],
    [0.092, 0.54, 0.095, -0.22, -0.14],
  ];
  for (const [bx, byFrac, bw, rx, rz] of backSpecs) {
    const lock = createHairLockMesh(
      {
        width: bw * scale,
        length: backLen * scale,
        thickness: 0.044 * scale,
        curveZ: -0.022 * scale,
        bulge: 1.08,
      },
      hairMat,
    );
    lock.position.set(bx * scale, headH * byFrac, -(headD * 0.49));
    lock.rotation.set(rx, 0, rz);
    hairGrp.add(lock);
  }

  // Tapered Pino cheek sideburns + ear-framing side tufts rotated flush along the temple sides
  for (const sx of [-1, 1]) {
    const sideBurn = createHairLockMesh(
      {
        width: (style === 'wavy' ? 0.068 : 0.058) * scale,
        length: (style === 'messy' ? 0.165 : 0.145) * scale,
        thickness: 0.028 * scale,
        curveX: 0,
        curveZ: 0.012 * scale,
      },
      hairMat,
    );
    sideBurn.position.set(sx * (headW * 0.5 + 0.002 * scale), headH * 0.8, headD * 0.14);
    sideBurn.rotation.set(0.04, sx * Math.PI * 0.46, sx * 0.04);
    hairGrp.add(sideBurn);

    const earTuft = createHairLockMesh(
      {
        width: 0.072 * scale,
        length: (style === 'messy' ? 0.15 : 0.125) * scale,
        thickness: 0.032 * scale,
        curveX: 0,
        curveZ: (style === 'messy' ? 0.018 : 0.01) * scale,
      },
      hairCrownMat,
    );
    earTuft.position.set(sx * (headW * 0.505), headH * 0.78, -headD * 0.12);
    earTuft.rotation.set(-0.08, sx * Math.PI * 0.52, sx * (style === 'messy' ? 0.14 : 0.08));
    hairGrp.add(earTuft);
  }

  // Peeking layered front forehead fringe locks
  if (style === 'messy') {
    const messyBangs: Array<[number, number, number, number, number]> = [
      [-0.12, 0.14, 0.074, -0.026, -0.24],
      [-0.045, 0.125, 0.082, -0.02, -0.14],
      [0.032, 0.135, 0.078, 0.018, 0.16],
      [0.112, 0.15, 0.072, 0.028, 0.28],
    ];
    for (const [fx, flen, fw, cx, rz] of messyBangs) {
      const bang = createHairLockMesh(
        {
          width: fw * scale,
          length: flen * scale,
          thickness: 0.034 * scale,
          curveX: cx * scale,
          curveZ: 0.028 * scale,
          bulge: 1.12,
        },
        hairCrownMat,
      );
      bang.position.set(fx * scale, headH * 0.84, headD * 0.48);
      bang.rotation.set(-0.08, 0, rz);
      hairGrp.add(bang);
    }
  } else if (style === 'wavy') {
    for (const sx of [-1, 1]) {
      const curl = createHairLockMesh(
        {
          width: 0.068 * scale,
          length: 0.1 * scale,
          thickness: 0.03 * scale,
          curveX: sx * 0.024 * scale,
          curveZ: 0.024 * scale,
        },
        hairCrownMat,
      );
      curl.position.set(sx * (headW * 0.36), headH * 0.84, headD * 0.46);
      curl.rotation.set(-0.06, 0, sx * 0.26);
      hairGrp.add(curl);
    }
  }
}

/**
 * Adds Pino-style sculpted sleeve crease fold bands around elbows so sleeves look like real fabric.
 */
function addSleeveFoldDetails(
  rig: CharacterRigInstance,
  sleeveMat: THREE.MeshStandardMaterial,
  cuffMat?: THREE.MeshStandardMaterial,
): void {
  const { joints, dims } = rig;
  const s = dims.scale;
  for (const elbow of [joints.elbowL, joints.elbowR]) {
    // Soft fabric gathering fold above elbow bend
    const fold = makeRoundedBox(dims.armW * 1.05, 0.034 * s, dims.armW * 1.06, sleeveMat, 0.012 * s, 2);
    fold.position.set(0, 0.022 * s, -0.004 * s);
    elbow.add(fold);

    if (cuffMat) {
      const cuff = makeRoundedBox(dims.armW * 1.1, 0.072 * s, dims.armW * 1.12, cuffMat, 0.013 * s, 2);
      cuff.position.set(0, -dims.forearmLen * 0.78, 0);
      elbow.add(cuff);
    }
  }
}

/**
 * Adds realistic double-folded rolled linen/cotton shirt cuffs at the elbows (Merchant & Clerk).
 */
function addDoubleRolledCuffs(
  rig: CharacterRigInstance,
  shirtMat: THREE.MeshStandardMaterial,
  garterMat?: THREE.MeshStandardMaterial,
): void {
  const { joints, dims } = rig;
  const s = dims.scale;
  for (const elbow of [joints.elbowL, joints.elbowR]) {
    const rollTop = makeRoundedBox(dims.armW * 1.13, 0.038 * s, dims.armW * 1.15, shirtMat, 0.013 * s, 2);
    rollTop.position.set(0, 0.012 * s, 0);
    elbow.add(rollTop);

    const rollBot = makeRoundedBox(dims.armW * 1.16, 0.034 * s, dims.armW * 1.18, shirtMat, 0.012 * s, 2);
    rollBot.position.set(0, -0.022 * s, 0.004 * s);
    elbow.add(rollBot);

    if (garterMat) {
      const garter = makeRoundedBox(dims.armW * 1.1, 0.016 * s, dims.armW * 1.12, garterMat, 0.004 * s, 1);
      garter.position.set(0, 0.068 * s, 0);
      elbow.add(garter);
    }
  }
}

/**
 * Adds Pino-style curved U-shaped rolled cloth collar / knitted neck cowl cleanly BELOW the chin.
 */
function addCurvedNeckCowl(
  torso: THREE.Group,
  dims: CharacterRigInstance['dims'],
  mat: THREE.MeshStandardMaterial,
  radius: number,
  yOffset: number,
  openFront = true,
): void {
  const s = dims.scale;
  const w = dims.torsoW * 0.42;
  const d = dims.torsoD * 0.56;
  // Clamp top of collar strictly below chin clearance (torsoH + 0.056 * s)
  const maxY = dims.torsoH + 0.044 * s - radius;
  const y = Math.min(dims.torsoH + yOffset, maxY);
  const pts = openFront
    ? [
        new THREE.Vector3(w * 0.62, y - 0.026 * s, d * 0.84),
        new THREE.Vector3(w * 0.94, y + 0.002 * s, d * 0.18),
        new THREE.Vector3(w * 0.8, y + 0.01 * s, -d * 0.7),
        new THREE.Vector3(0, y + 0.012 * s, -d * 0.92),
        new THREE.Vector3(-w * 0.8, y + 0.01 * s, -d * 0.7),
        new THREE.Vector3(-w * 0.94, y + 0.002 * s, d * 0.18),
        new THREE.Vector3(-w * 0.62, y - 0.026 * s, d * 0.84),
      ]
    : [
        new THREE.Vector3(0, y - 0.014 * s, d * 0.88),
        new THREE.Vector3(w * 0.8, y + 0.004 * s, d * 0.44),
        new THREE.Vector3(w * 0.84, y + 0.008 * s, -d * 0.5),
        new THREE.Vector3(0, y + 0.01 * s, -d * 0.86),
        new THREE.Vector3(-w * 0.84, y + 0.008 * s, -d * 0.5),
        new THREE.Vector3(-w * 0.8, y + 0.004 * s, d * 0.44),
        new THREE.Vector3(0, y - 0.014 * s, d * 0.88),
      ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 12, !openFront), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  torso.add(mesh);
}

/**
 * Helper to attach realistic articulated coat/skirt hem panels cleanly to the 5 skirt pivots (Rule #6).
 */
function addArticulatedCoatSkirt(
  rig: CharacterRigInstance,
  mat: THREE.MeshStandardMaterial,
  skirtLen: number,
  flareOut: number,
  opts?: {
    frontGap?: number;
    jaggedBurglar?: boolean;
    fullClosedSkirt?: boolean;
    hemTrimMat?: THREE.MeshStandardMaterial;
    petticoatMat?: THREE.MeshStandardMaterial;
  },
): void {
  const { joints, dims } = rig;
  const s = dims.scale;
  const thick = 0.026 * s;
  const gap = opts?.frontGap ?? 0.028 * s;

  if (opts?.fullClosedSkirt) {
    // Rich tailored A-line pleated highland wool dress skirt with sculpted box pleats & petticoat
    // Both front panels meet cleanly at x = 0 and swing with legs so thighs never clip (Rule #6)
    const fW = dims.torsoW * 0.58;
    const fL = makeRoundedBox(fW, skirtLen, thick * 1.12, mat, 0.014 * s, 2, 'SkirtPanel_FL');
    fL.position.set(-0.01 * s, -skirtLen * 0.5, flareOut * 0.42);
    fL.rotation.x = -0.14;
    joints.skirtFrontL.add(fL);

    const fR = makeRoundedBox(fW, skirtLen, thick * 1.12, mat, 0.014 * s, 2, 'SkirtPanel_FR');
    fR.position.set(0.01 * s, -skirtLen * 0.5, flareOut * 0.42);
    fR.rotation.x = -0.14;
    joints.skirtFrontR.add(fR);

    // Sculpted overlapping vertical dress pleats catching rim & key light realistically
    for (const [grp, sx] of [
      [joints.skirtFrontL, 1],
      [joints.skirtFrontR, -1],
    ] as const) {
      for (const px of [-0.064, 0.0, 0.064]) {
        const pleat = makeRoundedBox(0.028 * s, skirtLen * 0.97, thick * 0.92, mat, 0.009 * s, 2);
        pleat.position.set(px * s - sx * 0.01 * s, -skirtLen * 0.49, flareOut * 0.5 + 0.012 * s);
        pleat.rotation.x = -0.145;
        grp.add(pleat);
      }
    }

    // Peeking ivory linen underskirt petticoat edge slightly below dress hem
    if (opts.petticoatMat) {
      const pettiY = -skirtLen - 0.012 * s;
      for (const [grp, ox] of [
        [joints.skirtFrontL, 0.015 * s],
        [joints.skirtFrontR, -0.015 * s],
      ] as const) {
        const pet = makeRoundedBox(fW * 0.96, 0.036 * s, thick * 0.86, opts.petticoatMat, 0.006 * s, 1);
        pet.position.set(ox, pettiY, flareOut * 0.44);
        grp.add(pet);
      }
      const petBack = makeRoundedBox(dims.torsoW * 1.1, 0.036 * s, thick * 0.86, opts.petticoatMat, 0.006 * s, 1);
      petBack.position.set(0, pettiY, -flareOut * 0.44);
      joints.skirtBack.add(petBack);
    }
  } else {
    const panelW = dims.torsoW * 0.54 - gap * 0.45;
    const lenL = opts?.jaggedBurglar ? skirtLen * 1.09 : skirtLen;
    const lenR = opts?.jaggedBurglar ? skirtLen * 0.91 : skirtLen;

    const fL = makeRoundedBox(panelW, lenL, thick, mat, 0.013 * s, 2, 'CoatTail_FL');
    fL.position.set(gap * 0.35, -lenL * 0.5, flareOut * 0.36);
    fL.rotation.x = -0.09;
    if (opts?.jaggedBurglar) fL.rotation.z = 0.06;
    joints.skirtFrontL.add(fL);

    const fR = makeRoundedBox(panelW, lenR, thick, mat, 0.013 * s, 2, 'CoatTail_FR');
    fR.position.set(-gap * 0.35, -lenR * 0.5, flareOut * 0.36);
    fR.rotation.x = -0.09;
    if (opts?.jaggedBurglar) fR.rotation.z = -0.07;
    joints.skirtFrontR.add(fR);
  }

  // Back coat tail / skirt panel with tailored center vent fold
  const backLen = opts?.jaggedBurglar ? skirtLen * 1.1 : skirtLen;
  const backPanel = makeRoundedBox(dims.torsoW * 1.14, backLen, thick * 1.05, mat, 0.013 * s, 2, 'CoatTail_Back');
  backPanel.position.set(0, -backLen * 0.5, -flareOut * 0.38);
  backPanel.rotation.x = opts?.fullClosedSkirt ? 0.12 : 0.09;
  joints.skirtBack.add(backPanel);

  // Back center pleat ridge for realistic wool coat drape
  const backPleat = makeRoundedBox(0.044 * s, backLen * 0.94, thick * 0.85, mat, 0.008 * s, 1);
  backPleat.position.set(0, -backLen * 0.48, -(flareOut * 0.46 + 0.012 * s));
  backPleat.rotation.x = opts?.fullClosedSkirt ? 0.125 : 0.095;
  joints.skirtBack.add(backPleat);

  // Flared side panels closing corners smoothly
  const sideD = dims.torsoD * (opts?.fullClosedSkirt ? 1.26 : 1.16);
  const sideL = makeRoundedBox(thick * 1.05, skirtLen * 0.98, sideD, mat, 0.013 * s, 2, 'CoatTail_SideL');
  sideL.position.set(flareOut * 0.36, -skirtLen * 0.49, 0);
  sideL.rotation.z = opts?.fullClosedSkirt ? 0.125 : 0.095;
  joints.skirtSideL.add(sideL);

  const sideR = makeRoundedBox(thick * 1.05, skirtLen * 0.98, sideD, mat, 0.013 * s, 2, 'CoatTail_SideR');
  sideR.position.set(-flareOut * 0.36, -skirtLen * 0.49, 0);
  sideR.rotation.z = opts?.fullClosedSkirt ? -0.125 : -0.095;
  joints.skirtSideR.add(sideR);

  // Decorative stitched hem trim & woven highland border bands
  if (opts?.hemTrimMat) {
    const trimH = 0.03 * s;
    const bandY = -skirtLen + trimH * 2.0;
    const hemY = -skirtLen + trimH * 0.5;
    const rows = opts.fullClosedSkirt ? [hemY, bandY] : [hemY];
    for (const yPos of rows) {
      const hCur = yPos === hemY ? trimH : trimH * 0.52;
      const zOff = flareOut * 0.48 + (yPos === hemY ? 0.022 * s : 0.014 * s);
      const tL = makeRoundedBox(dims.torsoW * (opts.fullClosedSkirt ? 0.64 : 0.53), hCur, thick * 1.2, opts.hemTrimMat, 0.005 * s, 1);
      tL.position.set(opts.fullClosedSkirt ? 0.018 * s : gap * 0.35, yPos, zOff);
      joints.skirtFrontL.add(tL);

      const tR = makeRoundedBox(dims.torsoW * (opts.fullClosedSkirt ? 0.64 : 0.53), hCur, thick * 1.2, opts.hemTrimMat, 0.005 * s, 1);
      tR.position.set(opts.fullClosedSkirt ? -0.018 * s : -gap * 0.35, yPos, zOff);
      joints.skirtFrontR.add(tR);

      const tB = makeRoundedBox(dims.torsoW * 1.15, hCur, thick * 1.2, opts.hemTrimMat, 0.005 * s, 1);
      tB.position.set(0, yPos, -zOff);
      joints.skirtBack.add(tB);

      const tSL = makeRoundedBox(thick * 1.2, hCur, sideD * 1.02, opts.hemTrimMat, 0.005 * s, 1);
      tSL.position.set(flareOut * 0.46 + (yPos === hemY ? 0.022 * s : 0.014 * s), yPos, 0);
      joints.skirtSideL.add(tSL);

      const tSR = makeRoundedBox(thick * 1.2, hCur, sideD * 1.02, opts.hemTrimMat, 0.005 * s, 1);
      tSR.position.set(-(flareOut * 0.46 + (yPos === hemY ? 0.022 * s : 0.014 * s)), yPos, 0);
      joints.skirtSideR.add(tSR);
    }
  }
}

// ============================================================================
// 1. CHAR_GUARD (1.78m) — West Gate Guard
// ============================================================================
function buildGuard(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_GUARD')!;
  const common = makeCommonMaterials(
    {
      archetype: 'guard',
      skinHex: '#e4c2a2',
      skinShadowHex: '#be9574',
      browHex: '#2a2420',
    },
    1010,
    anisotropy,
  );

  const coatMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#44525f',
      midHex: '#394552',
      darkHex: '#28323c',
      highlightHex: '#5c6d7d',
      seed: 1011,
      anisotropy,
      normalStrength: 2.5,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 1.0, name: 'Mat_GuardGreatcoat' },
  );
  const trimMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#2d3640',
      midHex: '#252d36',
      darkHex: '#1b2229',
      highlightHex: '#3f4b58',
      seed: 1012,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.9, name: 'Mat_GuardTrousers' },
  );
  const beltLeather = makeStandardMaterial(
    createLeatherPbrSet('#3d2c21', '#221710', 1013, anisotropy),
    { roughness: 0.48, metalness: 0.0, normalScale: 0.9, name: 'Mat_GuardDutyBelt' },
  );
  const gloveMat = makeStandardMaterial(
    createLeatherPbrSet('#292c30', '#181a1d', 1014, anisotropy),
    { roughness: 0.54, metalness: 0.0, normalScale: 0.8, name: 'Mat_GuardGloves' },
  );
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#2f2a27',
    '#1b1715',
    '#524841',
    1015,
    anisotropy,
    'Mat_GuardHair',
  );

  const rig = buildBaseBlockRig({
    id: 'CHAR_GUARD',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 1,
    torsoWidthMul: 1.06,
    torsoDepthMul: 1.06,
    armWidthMul: 1.04,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: trimMat, // Recessed dark tunic shows cleanly at collar V!
    sleeveUpperMat: coatMat,
    sleeveLowerMat: coatMat,
    gloveOrHandMat: gloveMat,
    trouserMat: trimMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Pino-style layered 3D greatcoat torso shell: sculpted back + split double-breasted front panels
  const coatBack = makeRoundedBox(dims.torsoW * 0.99, dims.torsoH * 0.98, dims.torsoD * 0.64, coatMat, 0.022 * s, 3);
  coatBack.position.set(0, dims.torsoH * 0.5, -dims.torsoD * 0.2);
  joints.torso.add(coatBack);

  for (const sx of [-1, 1]) {
    const frontPanel = makeRoundedBox(dims.torsoW * 0.48, dims.torsoH * 0.97, dims.torsoD * 0.54, coatMat, 0.02 * s, 3);
    frontPanel.position.set(sx * dims.torsoW * 0.24, dims.torsoH * 0.5, dims.torsoD * 0.26);
    joints.torso.add(frontPanel);
  }

  // Double-breasted front overlap placket + stitched vertical piping
  const frontPlacard = makeRoundedBox(dims.torsoW * 0.62, dims.torsoH * 0.88, 0.026 * s, coatMat, 0.01 * s, 2);
  frontPlacard.position.set(0, dims.torsoH * 0.45, dims.torsoD * 0.54);
  joints.torso.add(frontPlacard);

  const seamLine = makeRoundedBox(0.012 * s, dims.torsoH * 0.86, 0.028 * s, trimMat, 0.004 * s, 1);
  seamLine.position.set(-0.048 * s, dims.torsoH * 0.45, dims.torsoD * 0.55);
  joints.torso.add(seamLine);

  // Curved rolled high military collar + gold piping + notched lapels
  addCurvedNeckCowl(joints.torso, dims, coatMat, 0.036 * s, 0.018 * s, true);
  addCurvedNeckCowl(joints.torso, dims, common.brass, 0.01 * s, 0.05 * s, true);

  for (const sx of [-1, 1]) {
    const lapel = makeRoundedBox(0.098 * s, 0.17 * s, 0.028 * s, coatMat, 0.01 * s, 2);
    lapel.position.set(sx * 0.098 * s, dims.torsoH * 0.83, dims.torsoD * 0.55);
    lapel.rotation.z = -sx * 0.26;
    joints.torso.add(lapel);

    const ep = makeRoundedBox(0.12 * s, 0.024 * s, 0.072 * s, trimMat, 0.007 * s, 1);
    ep.position.set(sx * (dims.torsoW * 0.36), dims.torsoH + 0.01 * s, 0);
    joints.torso.add(ep);

    const epBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.012 * s, 8), common.brass);
    epBtn.position.set(sx * (dims.torsoW * 0.26), dims.torsoH + 0.022 * s, 0);
    joints.torso.add(epBtn);

    // Lower coat patch pockets with buttoned storm flaps
    const pocket = makeRoundedBox(0.125 * s, 0.115 * s, 0.028 * s, coatMat, 0.009 * s, 2);
    pocket.position.set(sx * (dims.torsoW * 0.31), dims.torsoH * 0.15, dims.torsoD * 0.56);
    joints.torso.add(pocket);

    const pFlap = makeRoundedBox(0.132 * s, 0.032 * s, 0.034 * s, trimMat, 0.006 * s, 1);
    pFlap.position.set(sx * (dims.torsoW * 0.31), dims.torsoH * 0.25, dims.torsoD * 0.565);
    joints.torso.add(pFlap);
  }

  // Two vertical rows of brass greatcoat buttons
  for (let row = 0; row < 4; row++) {
    const by = dims.torsoH * (0.28 + row * 0.145);
    for (const sx of [-1, 1]) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0135 * s, 0.0135 * s, 0.014 * s, 10), common.brass);
      btn.rotation.x = Math.PI * 0.5;
      btn.position.set(sx * 0.072 * s, by, dims.torsoD * 0.565);
      joints.torso.add(btn);
    }
  }

  // Full-grain leather duty belt, brass buckle, Sam Browne diagonal strap & front-right dispatch pouch
  const belt = makeRoundedBox(dims.torsoW * 1.05, 0.068 * s, dims.torsoD * 1.18, beltLeather, 0.012 * s, 2, 'DutyBelt');
  belt.position.set(0, dims.torsoH * 0.23, 0);
  joints.torso.add(belt);

  const buckle = makeRoundedBox(0.088 * s, 0.076 * s, 0.028 * s, common.brass, 0.006 * s, 1, 'BeltBuckle');
  buckle.position.set(0, dims.torsoH * 0.23, dims.torsoD * 0.6);
  joints.torso.add(buckle);

  const crossFront = makeRoundedBox(0.044 * s, dims.torsoH * 0.92, 0.018 * s, beltLeather, 0.005 * s, 1);
  crossFront.position.set(0.02 * s, dims.torsoH * 0.56, dims.torsoD * 0.575);
  crossFront.rotation.z = -0.44;
  joints.torso.add(crossFront);

  const crossBack = makeRoundedBox(0.044 * s, dims.torsoH * 0.92, 0.018 * s, beltLeather, 0.005 * s, 1);
  crossBack.position.set(0.02 * s, dims.torsoH * 0.56, -(dims.torsoD * 0.57));
  crossBack.rotation.z = 0.44;
  joints.torso.add(crossBack);

  const chestBuckle = makeRoundedBox(0.056 * s, 0.044 * s, 0.024 * s, common.brass, 0.004 * s, 1);
  chestBuckle.position.set(0.075 * s, dims.torsoH * 0.68, dims.torsoD * 0.585);
  chestBuckle.rotation.z = -0.44;
  joints.torso.add(chestBuckle);

  // Dispatch pouch mounted cleanly on front-right waist (zero collision with Forearm_R!)
  const pouch = makeRoundedBox(0.086 * s, 0.095 * s, 0.048 * s, beltLeather, 0.012 * s, 1, 'DutyPouch');
  pouch.position.set(-dims.torsoW * 0.34, dims.torsoH * 0.22, dims.torsoD * 0.58);
  joints.torso.add(pouch);

  const pouchSnap = new THREE.Mesh(new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.012 * s, 8), common.brass);
  pouchSnap.rotation.x = Math.PI * 0.5;
  pouchSnap.position.set(-dims.torsoW * 0.34, dims.torsoH * 0.21, dims.torsoD * 0.58 + 0.026 * s);
  joints.torso.add(pouchSnap);

  // Realistic sleeve elbow folds + turned cuffs + brass cuff buttons
  addSleeveFoldDetails(rig, coatMat, coatMat);
  for (const [elbow, sx] of [
    [joints.elbowL, 1],
    [joints.elbowR, -1],
  ] as const) {
    const cuffPipe = makeRoundedBox(dims.armW * 1.12, 0.013 * s, dims.armW * 1.14, trimMat, 0.004 * s, 1);
    cuffPipe.position.set(0, -dims.forearmLen * 0.65, 0);
    elbow.add(cuffPipe);
    for (const dy of [-0.014, 0.014]) {
      const cBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.01 * s, 8), common.brass);
      cBtn.rotation.z = Math.PI * 0.5;
      cBtn.position.set(sx * dims.armW * 0.57, -dims.forearmLen * 0.78 + dy * s, -0.02 * s);
      elbow.add(cBtn);
    }
  }

  addArticulatedCoatSkirt(rig, coatMat, 0.35 * s, 0.03 * s, {
    frontGap: 0.02 * s,
    hemTrimMat: trimMat,
  });

  // Peaked Officer Cap + Pino-style layered under-hat hair
  const cap = new THREE.Group();
  cap.name = 'PeakedCap';
  cap.position.set(0, dims.headH * 0.87, 0);

  const capBand = makeRoundedBox(dims.headW * 1.09, 0.066 * s, dims.headD * 1.09, trimMat, 0.016 * s, 2);
  capBand.position.set(0, 0.014 * s, 0);
  cap.add(capBand);

  const capCrown = makeRoundedBox(dims.headW * 1.25, 0.096 * s, dims.headD * 1.24, coatMat, 0.03 * s, 3);
  capCrown.position.set(0, 0.088 * s, -0.008 * s);
  capCrown.rotation.x = -0.07;
  cap.add(capCrown);

  const visor = makeRoundedBox(dims.headW * 1.02, 0.02 * s, 0.135 * s, gloveMat, 0.008 * s, 2);
  visor.position.set(0, -0.012 * s, dims.headD * 0.56);
  visor.rotation.x = 0.22;
  cap.add(visor);

  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.025 * s, 0.015 * s, 10), common.brass);
  badge.rotation.x = Math.PI * 0.5;
  badge.position.set(0, 0.082 * s, dims.headD * 0.62);
  cap.add(badge);

  const cord = makeRoundedBox(dims.headW * 1.05, 0.012 * s, 0.014 * s, common.brass, 0.004 * s, 1);
  cord.position.set(0, 0.005 * s, dims.headD * 0.55);
  cap.add(cord);

  joints.head.add(cap);
  addPinoUnderHatHair(joints.head, dims.headW, dims.headH, dims.headD, s, hairMat, hairCrownMat, 'neat');

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 2. CHAR_MERCHANT (1.72m) — Pottery Merchant
// ============================================================================
function buildMerchant(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_MERCHANT')!;
  const common = makeCommonMaterials(
    {
      archetype: 'merchant',
      skinHex: '#e0b996',
      skinShadowHex: '#b88d6b',
      browHex: '#4b3628',
    },
    2010,
    anisotropy,
  );

  const linenMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#cec3b0',
      midHex: '#beb29c',
      darkHex: '#9d907b',
      highlightHex: '#e0d7c7',
      seed: 2011,
      anisotropy,
      normalStrength: 2.3,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.92, name: 'Mat_MerchantLinen' },
  );
  const apronMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#a59580',
      midHex: '#8d7d69',
      darkHex: '#6f6150',
      highlightHex: '#bcad98',
      seed: 2012,
      anisotropy,
      claySmudges: true,
      normalStrength: 2.7,
    }),
    { roughness: 0.92, metalness: 0.0, normalScale: 1.08, name: 'Mat_ClaySmudgedApron' },
  );
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#5c4738',
      midHex: '#4d3b2e',
      darkHex: '#3b2c22',
      highlightHex: '#705847',
      seed: 2013,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.95, name: 'Mat_MerchantTrousers' },
  );
  const capMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#6b533f',
      midHex: '#594433',
      darkHex: '#453426',
      highlightHex: '#80664f',
      seed: 2014,
      anisotropy,
      herringbone: true,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.98, name: 'Mat_MerchantCap' },
  );
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#503a2a',
    '#2e1f15',
    '#7c5e47',
    2015,
    anisotropy,
    'Mat_MerchantHair',
  );

  const rig = buildBaseBlockRig({
    id: 'CHAR_MERCHANT',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 2,
    torsoWidthMul: 1.05,
    torsoDepthMul: 1.06,
    armWidthMul: 1.02,
    rolledSleeves: true,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: linenMat,
    sleeveUpperMat: linenMat,
    sleeveLowerMat: common.skin,
    gloveOrHandMat: common.skin,
    trouserMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Realistic double-folded rolled linen shirt cuffs at elbows
  addDoubleRolledCuffs(rig, linenMat);

  // Relaxed rolled linen Henley collar + open V-neck skin inset + laced placket
  addCurvedNeckCowl(joints.torso, dims, linenMat, 0.028 * s, 0.004 * s, true);
  const throatV = makeRoundedBox(0.08 * s, 0.11 * s, 0.018 * s, common.skin, 0.008 * s, 1);
  throatV.position.set(0, dims.torsoH * 0.91, dims.torsoD * 0.5 + 0.001 * s);
  joints.torso.add(throatV);

  const placket = makeRoundedBox(0.052 * s, 0.14 * s, 0.016 * s, linenMat, 0.005 * s, 1);
  placket.position.set(0, dims.torsoH * 0.78, dims.torsoD * 0.5 + 0.004 * s);
  joints.torso.add(placket);

  // Physical heavy clay-smudged canvas potter's apron bib + leather harness straps + brass rings
  const bib = makeRoundedBox(dims.torsoW * 0.78, dims.torsoH * 0.84, 0.028 * s, apronMat, 0.013 * s, 3, 'ApronBib');
  bib.position.set(0, dims.torsoH * 0.42, dims.torsoD * 0.5 + 0.014 * s);
  joints.torso.add(bib);

  for (const sx of [-1, 1]) {
    const strapFront = makeRoundedBox(0.04 * s, 0.19 * s, 0.022 * s, common.bootLeather, 0.006 * s, 1);
    strapFront.position.set(sx * dims.torsoW * 0.27, dims.torsoH * 0.88, dims.torsoD * 0.5 + 0.012 * s);
    joints.torso.add(strapFront);

    const strapBack = makeRoundedBox(0.04 * s, dims.torsoH * 0.92, 0.018 * s, common.bootLeather, 0.006 * s, 1);
    strapBack.position.set(sx * dims.torsoW * 0.22, dims.torsoH * 0.52, -(dims.torsoD * 0.5 + 0.01 * s));
    strapBack.rotation.z = sx * 0.24; // Crossed back harness straps!
    joints.torso.add(strapBack);

    const strapTop = makeRoundedBox(0.042 * s, 0.022 * s, dims.torsoD * 1.08, common.bootLeather, 0.006 * s, 1);
    strapTop.position.set(sx * dims.torsoW * 0.27, dims.torsoH + 0.01 * s, 0);
    joints.torso.add(strapTop);

    const clasp = makeRoundedBox(0.05 * s, 0.032 * s, 0.028 * s, common.brass, 0.004 * s, 1);
    clasp.position.set(sx * dims.torsoW * 0.27, dims.torsoH * 0.79, dims.torsoD * 0.5 + 0.02 * s);
    joints.torso.add(clasp);
  }

  // Leather waist belt + draped canvas apron tie ribbons + divided pottery pocket with tools
  const waistBelt = makeRoundedBox(dims.torsoW * 1.08, 0.056 * s, dims.torsoD * 1.12, common.bootLeather, 0.01 * s, 2);
  waistBelt.position.set(0, dims.torsoH * 0.09, 0);
  joints.torso.add(waistBelt);

  // Curved apron waist tie tails hanging on left hip
  for (const offset of [-0.02, 0.02]) {
    const tieCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dims.torsoW * 0.52, dims.torsoH * 0.09, offset * s),
      new THREE.Vector3(dims.torsoW * 0.58, dims.torsoH * 0.01, (offset + 0.02) * s),
      new THREE.Vector3(dims.torsoW * 0.56, -0.09 * s, (offset + 0.01) * s),
    ]);
    const tieMesh = new THREE.Mesh(new THREE.TubeGeometry(tieCurve, 10, 0.009 * s, 6, false), apronMat);
    joints.torso.add(tieMesh);
  }

  const pocket = makeRoundedBox(dims.torsoW * 0.54, 0.145 * s, 0.028 * s, apronMat, 0.01 * s, 2);
  pocket.position.set(0, dims.torsoH * 0.26, dims.torsoD * 0.5 + 0.03 * s);
  joints.torso.add(pocket);

  const pocketTrim = makeRoundedBox(dims.torsoW * 0.56, 0.02 * s, 0.03 * s, trouserMat, 0.004 * s, 1);
  pocketTrim.position.set(0, dims.torsoH * 0.375, dims.torsoD * 0.5 + 0.032 * s);
  joints.torso.add(pocketTrim);

  // Wooden pottery modeling rib + sea sponge tucked inside divided apron pocket
  const clayTool = makeRoundedBox(0.022 * s, 0.12 * s, 0.012 * s, capMat, 0.005 * s, 1);
  clayTool.position.set(0.062 * s, dims.torsoH * 0.4, dims.torsoD * 0.5 + 0.026 * s);
  clayTool.rotation.z = -0.22;
  joints.torso.add(clayTool);

  const sponge = makeRoundedBox(0.056 * s, 0.044 * s, 0.032 * s, linenMat, 0.016 * s, 1);
  sponge.position.set(-0.056 * s, dims.torsoH * 0.39, dims.torsoD * 0.5 + 0.028 * s);
  joints.torso.add(sponge);

  // Articulated clay-smudged apron skirt panels with heavy stitched hem
  const apronLen = 0.32 * s;
  for (const [grp, ox] of [
    [joints.skirtFrontL, -0.02 * s],
    [joints.skirtFrontR, 0.02 * s],
  ] as const) {
    const panel = makeRoundedBox(dims.torsoW * 0.5, apronLen, 0.024 * s, apronMat, 0.01 * s, 2, 'ApronSkirt');
    panel.position.set(ox, -apronLen * 0.5, 0.015 * s);
    panel.rotation.x = -0.07;
    grp.add(panel);

    const hem = makeRoundedBox(dims.torsoW * 0.51, 0.024 * s, 0.028 * s, trouserMat, 0.004 * s, 1);
    hem.position.set(ox, -apronLen + 0.014 * s, 0.029 * s);
    grp.add(hem);
  }

  // Puffy stitched herringbone newsboy cap + Pino-style wavy rustic hair tufts
  addFlatCap(joints.head, dims.headW, dims.headH, dims.headD, s, capMat, common.bootLeather, 0.04, true);
  addPinoUnderHatHair(joints.head, dims.headW, dims.headH, dims.headD, s, hairMat, hairCrownMat, 'wavy');

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 3. CHAR_INNKEEPER (1.68m) — The Innkeeper
// ============================================================================
function buildInnkeeper(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_INNKEEPER')!;
  const common = makeCommonMaterials(
    {
      archetype: 'innkeeper',
      skinHex: '#e6c5a7',
      skinShadowHex: '#be9878',
      browHex: '#8d8a84',
    },
    3010,
    anisotropy,
  );

  const shirtMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#e5dfd3',
      midHex: '#d6cfc2',
      darkHex: '#b9b1a3',
      highlightHex: '#f2ede3',
      seed: 3011,
      anisotropy,
      normalStrength: 2.0,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.78, name: 'Mat_InnkeeperShirt' },
  );
  const vestMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#5e5446',
      midHex: '#4f463a',
      darkHex: '#3c342b',
      highlightHex: '#736757',
      seed: 3012,
      anisotropy,
      pinStripe: true,
      normalStrength: 2.5,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 1.0, name: 'Mat_InnkeeperWaistcoat' },
  );
  const apronMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#e0dad0',
      midHex: '#cfc8ba',
      darkHex: '#b2aa9a',
      highlightHex: '#f0ebe2',
      seed: 3013,
      anisotropy,
      normalStrength: 2.3,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.88, name: 'Mat_InnkeeperApron' },
  );
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#3b3b3f',
      midHex: '#313135',
      darkHex: '#252529',
      highlightHex: '#4a4a50',
      seed: 3014,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.9, name: 'Mat_InnkeeperTrousers' },
  );
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#b8b5ae',
    '#86837c',
    '#dedbd4',
    3015,
    anisotropy,
    'Mat_InnkeeperGreyHair',
  );
  const bowTieMat = new THREE.MeshStandardMaterial({
    color: '#2c2e32',
    roughness: 0.85,
    metalness: 0.0,
    name: 'Mat_BowTie',
  });

  const rig = buildBaseBlockRig({
    id: 'CHAR_INNKEEPER',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 3,
    torsoWidthMul: 1.02,
    torsoDepthMul: 1.08,
    armWidthMul: 0.94,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: shirtMat,
    sleeveUpperMat: shirtMat,
    sleeveLowerMat: shirtMat,
    gloveOrHandMat: common.skin,
    trouserMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Tailored 3D moss pinstripe waistcoat shell leaving recessed pleated shirt V-front & sleeves
  const vestBack = makeRoundedBox(dims.torsoW * 1.05, dims.torsoH * 0.97, dims.torsoD * 0.64, vestMat, 0.018 * s, 3);
  vestBack.position.set(0, dims.torsoH * 0.49, -dims.torsoD * 0.22);
  joints.torso.add(vestBack);

  for (const sx of [-1, 1]) {
    const vestSide = makeRoundedBox(dims.torsoW * 0.48, dims.torsoH * 0.92, dims.torsoD * 0.58, vestMat, 0.016 * s, 3);
    vestSide.position.set(sx * dims.torsoW * 0.28, dims.torsoH * 0.46, dims.torsoD * 0.28);
    joints.torso.add(vestSide);

    const vLapel = makeRoundedBox(0.056 * s, 0.23 * s, 0.026 * s, vestMat, 0.008 * s, 2);
    vLapel.position.set(sx * 0.088 * s, dims.torsoH * 0.78, dims.torsoD * 0.5 + 0.02 * s);
    vLapel.rotation.z = -sx * 0.28;
    joints.torso.add(vLapel);

    const pkt = makeRoundedBox(0.115 * s, 0.026 * s, 0.028 * s, trouserMat, 0.004 * s, 1);
    pkt.position.set(sx * dims.torsoW * 0.28, dims.torsoH * 0.26, dims.torsoD * 0.565);
    joints.torso.add(pkt);
  }

  // Draped gold pocket-watch chain + dangling brass fob charm
  const watchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, dims.torsoH * 0.34, dims.torsoD * 0.5 + 0.028 * s),
    new THREE.Vector3(-dims.torsoW * 0.14, dims.torsoH * 0.23, dims.torsoD * 0.5 + 0.036 * s),
    new THREE.Vector3(-dims.torsoW * 0.28, dims.torsoH * 0.26, dims.torsoD * 0.5 + 0.028 * s),
  ]);
  const watchChain = new THREE.Mesh(
    new THREE.TubeGeometry(watchCurve, 14, 0.0055 * s, 6, false),
    common.brass,
  );
  joints.torso.add(watchChain);

  const vestCenter = makeRoundedBox(dims.torsoW * 0.28, dims.torsoH * 0.64, 0.03 * s, vestMat, 0.009 * s, 2);
  vestCenter.position.set(0, dims.torsoH * 0.34, dims.torsoD * 0.5 + 0.01 * s);
  joints.torso.add(vestCenter);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0115 * s, 0.0115 * s, 0.013 * s, 8), common.brass);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(0, dims.torsoH * (0.2 + i * 0.13), dims.torsoD * 0.5 + 0.026 * s);
    joints.torso.add(btn);
  }

  // Realistic shirt sleeve folds + folded cuffs with brass cufflinks
  addSleeveFoldDetails(rig, shirtMat, shirtMat);
  for (const [elbow, sx] of [
    [joints.elbowL, 1],
    [joints.elbowR, -1],
  ] as const) {
    const link = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * s, 8, 6), common.brass);
    link.position.set(sx * dims.armW * 0.56, -dims.forearmLen * 0.78, 0);
    elbow.add(link);
  }

  // Curved crisp dress shirt collar + 3D winged bow tie
  addCurvedNeckCowl(joints.torso, dims, shirtMat, 0.024 * s, 0.008 * s, true);

  const bowKnot = makeRoundedBox(0.032 * s, 0.03 * s, 0.026 * s, bowTieMat, 0.007 * s, 1, 'BowTie');
  bowKnot.position.set(0, dims.torsoH * 0.91, dims.torsoD * 0.5 + 0.022 * s);
  joints.torso.add(bowKnot);

  for (const sx of [-1, 1]) {
    const wing = makeRoundedBox(0.06 * s, 0.048 * s, 0.018 * s, bowTieMat, 0.009 * s, 1);
    wing.position.set(sx * 0.042 * s, dims.torsoH * 0.91, dims.torsoD * 0.5 + 0.022 * s);
    wing.rotation.z = sx * 0.16;
    joints.torso.add(wing);
  }

  // Pleated white innkeeper half-apron tied at waist + curved rear bow ribbons
  const apronBand = makeRoundedBox(dims.torsoW * 1.09, 0.06 * s, dims.torsoD * 1.15, apronMat, 0.01 * s, 2);
  apronBand.position.set(0, dims.torsoH * 0.06, 0);
  joints.torso.add(apronBand);

  const backKnot = makeRoundedBox(0.072 * s, 0.052 * s, 0.038 * s, apronMat, 0.014 * s, 2);
  backKnot.position.set(0, dims.torsoH * 0.05, -(dims.torsoD * 0.58));
  joints.torso.add(backKnot);

  for (const sx of [-1, 1]) {
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, dims.torsoH * 0.05, -(dims.torsoD * 0.59)),
      new THREE.Vector3(sx * 0.065 * s, dims.torsoH * 0.0, -(dims.torsoD * 0.62)),
      new THREE.Vector3(sx * 0.095 * s, -0.14 * s, -(dims.torsoD * 0.6)),
    ]);
    const ribMesh = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 12, 0.012 * s, 6, false), apronMat);
    ribMesh.castShadow = true;
    joints.torso.add(ribMesh);
  }

  const apronLen = 0.36 * s;
  for (const [grp, ox] of [
    [joints.skirtFrontL, -0.022 * s],
    [joints.skirtFrontR, 0.022 * s],
  ] as const) {
    const panel = makeRoundedBox(dims.torsoW * 0.52, apronLen, 0.024 * s, apronMat, 0.01 * s, 2);
    panel.position.set(ox, -apronLen * 0.5, 0.015 * s);
    panel.rotation.x = -0.068;
    grp.add(panel);
  }
  const apronPocket = makeRoundedBox(0.135 * s, 0.115 * s, 0.02 * s, apronMat, 0.007 * s, 1);
  apronPocket.position.set(0.01 * s, -0.11 * s, 0.036 * s);
  joints.skirtFrontR.add(apronPocket);

  const apronSideL = makeRoundedBox(0.022 * s, apronLen * 0.96, dims.torsoD * 0.9, apronMat, 0.007 * s, 1);
  apronSideL.position.set(0.014 * s, -apronLen * 0.48, 0.02 * s);
  joints.skirtSideL.add(apronSideL);

  const apronSideR = makeRoundedBox(0.022 * s, apronLen * 0.96, dims.torsoD * 0.9, apronMat, 0.007 * s, 1);
  apronSideR.position.set(-0.014 * s, -apronLen * 0.48, 0.02 * s);
  joints.skirtSideR.add(apronSideR);

  // Pino-style sculpted elderly balding hair wreath: feathered silver-grey temple wings + layered nape locks!
  const hairGrp = new THREE.Group();
  hairGrp.name = 'InnkeeperSculptedHair';
  joints.head.add(hairGrp);

  const backBase = makeRoundedBox(dims.headW * 1.03, dims.headH * 0.36, dims.headD * 0.36, hairMat, 0.03 * s, 2);
  backBase.position.set(0, dims.headH * 0.5, -dims.headD * 0.36);
  hairGrp.add(backBase);

  // 7 layered silver-grey nape hair ribbons wrapping around the back
  for (let i = -3; i <= 3; i++) {
    const lock = createHairLockMesh(
      {
        width: 0.078 * s,
        length: (0.145 - Math.abs(i) * 0.008) * s,
        thickness: 0.038 * s,
        curveZ: -0.022 * s,
        bulge: 1.08,
      },
      i % 2 === 0 ? hairMat : hairCrownMat,
    );
    lock.position.set(i * 0.048 * s, dims.headH * 0.64, -dims.headD * 0.48);
    lock.rotation.set(-0.18, 0, -i * 0.08);
    hairGrp.add(lock);
  }

  // Fluffy sculpted silver-grey side tufts flaring gently above both ears (Pino faceted ribbons!)
  for (const sx of [-1, 1]) {
    const upperWing = createHairLockMesh(
      {
        width: 0.088 * s,
        length: 0.145 * s,
        thickness: 0.048 * s,
        curveX: sx * 0.032 * s,
        curveZ: 0.014 * s,
        bulge: 1.15,
      },
      hairCrownMat,
    );
    upperWing.position.set(sx * (dims.headW * 0.49), dims.headH * 0.7, -0.01 * s);
    upperWing.rotation.set(-0.08, sx * 0.14, sx * 0.56);
    hairGrp.add(upperWing);

    const midWing = createHairLockMesh(
      {
        width: 0.082 * s,
        length: 0.155 * s,
        thickness: 0.044 * s,
        curveX: sx * 0.024 * s,
        curveZ: 0.02 * s,
      },
      hairMat,
    );
    midWing.position.set(sx * (dims.headW * 0.5), dims.headH * 0.64, 0.035 * s);
    midWing.rotation.set(0.06, sx * -0.18, sx * 0.28);
    hairGrp.add(midWing);

    const sideBurn = createHairLockMesh(
      {
        width: 0.062 * s,
        length: 0.13 * s,
        thickness: 0.032 * s,
        curveX: sx * -0.01 * s,
        curveZ: 0.018 * s,
      },
      hairMat,
    );
    sideBurn.position.set(sx * (dims.headW * 0.5), dims.headH * 0.6, 0.082 * s);
    sideBurn.rotation.set(0.05, sx * -0.25, sx * -0.04);
    hairGrp.add(sideBurn);
  }

  // Two delicate wispy silver forehead strands across crown edge
  for (const [wx, rz] of [
    [-0.035, -0.35],
    [0.025, 0.28],
  ] as const) {
    const wisp = createHairLockMesh(
      { width: 0.036 * s, length: 0.085 * s, thickness: 0.018 * s, curveX: wx * s, curveZ: 0.022 * s },
      hairCrownMat,
    );
    wisp.position.set(wx * s, dims.headH * 0.96, dims.headD * 0.32);
    wisp.rotation.set(-0.22, 0, rz);
    hairGrp.add(wisp);
  }

  addWireSpectacles(joints.head, dims.headW, dims.headH, dims.headD, s, common.brass);

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 4. CHAR_BURGLAR (1.74m) — The Intruder
// ============================================================================
function buildBurglar(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_BURGLAR')!;
  const common = makeCommonMaterials(
    {
      archetype: 'burglar',
      skinHex: '#d9b595',
      skinShadowHex: '#ad8668',
      browHex: '#201c1a',
      coveredLowerFace: true,
    },
    4010,
    anisotropy,
  );

  const trenchMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#35383c',
      midHex: '#2a2d31',
      darkHex: '#1d1f23',
      highlightHex: '#4b4f56',
      seed: 4011,
      anisotropy,
      normalStrength: 2.7,
    }),
    { roughness: 0.92, metalness: 0.0, normalScale: 1.08, name: 'Mat_BurglarTrench' },
  );
  const wrapMat = makeStandardMaterial(createKnitWoolSet('#2c2e32', '#17191c', 4012, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 1.15,
    name: 'Mat_BurglarFaceWrap',
  });
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#242629',
      midHex: '#1c1e21',
      darkHex: '#141619',
      highlightHex: '#35383d',
      seed: 4013,
      anisotropy,
    }),
    { roughness: 0.92, metalness: 0.0, normalScale: 0.95, name: 'Mat_BurglarTrousers' },
  );
  const gloveMat = makeStandardMaterial(
    createLeatherPbrSet('#252629', '#141517', 4014, anisotropy),
    { roughness: 0.54, metalness: 0.0, normalScale: 0.85, name: 'Mat_BurglarGloves' },
  );
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#24201e',
    '#12100f',
    '#433c38',
    4015,
    anisotropy,
    'Mat_BurglarHair',
  );

  const rig = buildBaseBlockRig({
    id: 'CHAR_BURGLAR',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    hunchBias: 0.42,
    blinkSeed: 4,
    torsoWidthMul: 0.96,
    torsoDepthMul: 1.0,
    armWidthMul: 0.92,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: trouserMat, // Dark knit undershirt recessed inside trench fronts
    sleeveUpperMat: trenchMat,
    sleeveLowerMat: trenchMat,
    gloveOrHandMat: gloveMat,
    trouserMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Layered asymmetric dark weathered trench shell + storm-flap shoulder capelet
  const coatBack = makeRoundedBox(dims.torsoW * 1.06, dims.torsoH * 0.99, dims.torsoD * 0.66, trenchMat, 0.022 * s, 3);
  coatBack.position.set(0, dims.torsoH * 0.5, -dims.torsoD * 0.22);
  joints.torso.add(coatBack);

  for (const sx of [-1, 1]) {
    const frontPanel = makeRoundedBox(dims.torsoW * 0.52, dims.torsoH * 0.96, dims.torsoD * 0.56, trenchMat, 0.02 * s, 3);
    frontPanel.position.set(sx * dims.torsoW * 0.27, dims.torsoH * 0.49, dims.torsoD * 0.28);
    joints.torso.add(frontPanel);

    const lapel = makeRoundedBox(0.118 * s, 0.28 * s, 0.032 * s, trenchMat, 0.011 * s, 2);
    lapel.position.set(sx * 0.112 * s, dims.torsoH * 0.72, dims.torsoD * 0.55);
    lapel.rotation.z = -sx * 0.2;
    joints.torso.add(lapel);
  }

  // Sculpted popped trench collar cowl cleanly below chin + storm cape capped inside shoulder clearance
  addCurvedNeckCowl(joints.torso, dims, trenchMat, 0.022 * s, -0.028 * s, true);

  const stormCape = makeRoundedBox(dims.torsoW * 1.02, 0.13 * s, dims.torsoD * 1.14, trenchMat, 0.024 * s, 3, 'TrenchStormFlap');
  stormCape.position.set(0, dims.torsoH * 0.87, -0.012 * s);
  joints.torso.add(stormCape);

  // Diagonal worn leather utility bandolier + cinched knit sash & iron buckle
  const diagStrap = makeRoundedBox(0.038 * s, dims.torsoH * 0.9, 0.018 * s, common.bootLeather, 0.005 * s, 1);
  diagStrap.position.set(-0.01 * s, dims.torsoH * 0.54, dims.torsoD * 0.57);
  diagStrap.rotation.z = 0.42;
  joints.torso.add(diagStrap);

  const sash = makeRoundedBox(dims.torsoW * 1.04, 0.068 * s, dims.torsoD * 1.15, wrapMat, 0.014 * s, 2);
  sash.position.set(0, dims.torsoH * 0.16, 0);
  joints.torso.add(sash);

  const beltBuckle = makeRoundedBox(0.058 * s, 0.06 * s, 0.024 * s, gloveMat, 0.004 * s, 1);
  beltBuckle.position.set(-0.03 * s, dims.torsoH * 0.16, dims.torsoD * 0.585);
  joints.torso.add(beltBuckle);

  // Realistic sleeve creases + stitched dark knit elbow patches
  addSleeveFoldDetails(rig, trenchMat);
  for (const elbow of [joints.elbowL, joints.elbowR]) {
    const patch = makeRoundedBox(dims.armW * 1.06, 0.08 * s, dims.armW * 1.08, wrapMat, 0.014 * s, 2);
    patch.position.set(0, -0.022 * s, -0.006 * s);
    elbow.add(patch);
  }

  // Ragged/frayed asymmetric articulated trench coat tails
  addArticulatedCoatSkirt(rig, trenchMat, 0.39 * s, 0.036 * s, {
    frontGap: 0.055 * s,
    jaggedBurglar: true,
    hemTrimMat: trouserMat,
  });

  // Sculpted knitted wool face mask cleanly positioned on lower face (zero collision with torso collar!)
  const faceWrap = makeRoundedBox(
    dims.headW * 1.07,
    dims.headH * 0.36,
    dims.headD * 1.07,
    wrapMat,
    0.03 * s,
    3,
    'BurglarFaceWrap',
  );
  faceWrap.position.set(0, dims.headH * 0.28, 0.012 * s);
  joints.head.add(faceWrap);

  // Sculpted upper knit wrap ridge hugging jawline cleanly above neck pivot
  const coilPts = [
    new THREE.Vector3(0, dims.headH * 0.18, dims.headD * 0.54),
    new THREE.Vector3(dims.headW * 0.53, dims.headH * 0.19, 0.02 * s),
    new THREE.Vector3(0, dims.headH * 0.19, -dims.headD * 0.54),
    new THREE.Vector3(-dims.headW * 0.53, dims.headH * 0.19, 0.02 * s),
  ];
  const coil = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts, true), 28, 0.019 * s, 10, true),
    wrapMat,
  );
  coil.castShadow = true;
  joints.head.add(coil);

  // Low-pulled dark flat cap + messy jagged Pino hair locks peeking aggressively around brow & temples
  addFlatCap(joints.head, dims.headW, dims.headH, dims.headD, s, trenchMat, gloveMat, 0.16, false);
  addPinoUnderHatHair(joints.head, dims.headW, dims.headH, dims.headD, s, hairMat, hairCrownMat, 'messy');

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 5. CHAR_LOCAL_01 (1.82m) — Armed Local — Leader
// ============================================================================
function buildLocalLeader(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_LOCAL_01')!;
  const common = makeCommonMaterials(
    {
      archetype: 'leader',
      skinHex: '#dfbc9c',
      skinShadowHex: '#b48d6d',
      browHex: '#2f231a',
    },
    5010,
    anisotropy,
  );

  const coatMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#5d5443',
      midHex: '#4f4738',
      darkHex: '#3c3529',
      highlightHex: '#746954',
      seed: 5011,
      anisotropy,
      herringbone: true,
      normalStrength: 2.7,
    }),
    { roughness: 0.92, metalness: 0.0, normalScale: 1.08, name: 'Mat_Local01Overcoat' },
  );
  const sweaterMat = makeStandardMaterial(createKnitWoolSet('#3d3832', '#26221e', 5016, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 1.0,
    name: 'Mat_Local01Sweater',
  });
  const scarfMat = makeStandardMaterial(createKnitWoolSet('#6e4e3a', '#483123', 5012, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 1.15,
    name: 'Mat_Local01Scarf',
  });
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#484d52',
      midHex: '#3d4247',
      darkHex: '#2f3438',
      highlightHex: '#595f66',
      seed: 5013,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.95, name: 'Mat_Local01Trousers' },
  );
  const capMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#52493b',
      midHex: '#433c30',
      darkHex: '#332d23',
      highlightHex: '#665c4b',
      seed: 5014,
      anisotropy,
      herringbone: true,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 1.0, name: 'Mat_Local01FlatCap' },
  );
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#3b2c22',
    '#221812',
    '#5e4838',
    5015,
    anisotropy,
    'Mat_Local01Hair',
  );

  const rig = buildBaseBlockRig({
    id: 'CHAR_LOCAL_01',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 5,
    torsoWidthMul: 1.12,
    torsoDepthMul: 1.08,
    armWidthMul: 1.08,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: sweaterMat, // Recessed dark knit sweater inside heavy herringbone tweed overcoat!
    sleeveUpperMat: coatMat,
    sleeveLowerMat: coatMat,
    gloveOrHandMat: common.skin,
    trouserMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Heavy herringbone tweed overcoat layered shells (back + split front panels + notched lapels)
  const coatBack = makeRoundedBox(dims.torsoW * 0.98, dims.torsoH * 0.98, dims.torsoD * 0.64, coatMat, 0.022 * s, 3);
  coatBack.position.set(0, dims.torsoH * 0.5, -dims.torsoD * 0.2);
  joints.torso.add(coatBack);

  for (const sx of [-1, 1]) {
    const frontPanel = makeRoundedBox(dims.torsoW * 0.43, dims.torsoH * 0.97, dims.torsoD * 0.54, coatMat, 0.02 * s, 3);
    frontPanel.position.set(sx * dims.torsoW * 0.265, dims.torsoH * 0.5, dims.torsoD * 0.25);
    joints.torso.add(frontPanel);

    const lapel = makeRoundedBox(0.125 * s, 0.3 * s, 0.03 * s, coatMat, 0.012 * s, 2);
    lapel.position.set(sx * 0.13 * s, dims.torsoH * 0.72, dims.torsoD * 0.52);
    lapel.rotation.z = -sx * 0.24;
    joints.torso.add(lapel);

    const pocket = makeRoundedBox(0.13 * s, 0.13 * s, 0.026 * s, coatMat, 0.01 * s, 2);
    pocket.position.set(sx * dims.torsoW * 0.29, dims.torsoH * 0.18, dims.torsoD * 0.53);
    joints.torso.add(pocket);

    const flap = makeRoundedBox(0.135 * s, 0.032 * s, 0.03 * s, capMat, 0.006 * s, 1);
    flap.position.set(sx * dims.torsoW * 0.29, dims.torsoH * 0.28, dims.torsoD * 0.535);
    joints.torso.add(flap);

    const ammoPouch = makeRoundedBox(0.08 * s, 0.08 * s, 0.036 * s, common.bootLeather, 0.009 * s, 1);
    ammoPouch.position.set(sx * dims.torsoW * 0.23, dims.torsoH * 0.14, dims.torsoD * 0.545);
    joints.torso.add(ammoPouch);
  }

  // Pino-style curved rolled collar + chunky fisherman-rib knit wool neck scarf tucked cleanly below chin
  addCurvedNeckCowl(joints.torso, dims, coatMat, 0.03 * s, 0.006 * s, true);
  addCurvedNeckCowl(joints.torso, dims, scarfMat, 0.034 * s, -0.022 * s, false);

  const scarfTuck = makeRoundedBox(0.13 * s, 0.22 * s, 0.032 * s, scarfMat, 0.014 * s, 2);
  scarfTuck.position.set(0, dims.torsoH * 0.72, dims.torsoD * 0.5 + 0.008 * s);
  joints.torso.add(scarfTuck);

  // Heavy field leather waist belt (capped inside shoulder clearance) + brass buckle
  const fieldBelt = makeRoundedBox(dims.torsoW * 1.01, 0.06 * s, dims.torsoD * 1.1, common.bootLeather, 0.01 * s, 2);
  fieldBelt.position.set(0, dims.torsoH * 0.14, 0);
  joints.torso.add(fieldBelt);

  const beltBuckle = makeRoundedBox(0.074 * s, 0.068 * s, 0.026 * s, common.brass, 0.005 * s, 1);
  beltBuckle.position.set(0, dims.torsoH * 0.14, dims.torsoD * 0.6);
  joints.torso.add(beltBuckle);

  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * s, 0.014 * s, 0.014 * s, 8), common.bootLeather);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(0.045 * s, dims.torsoH * (0.28 + i * 0.15), dims.torsoD * 0.57);
    joints.torso.add(btn);
  }

  addSleeveFoldDetails(rig, coatMat, capMat);

  addArticulatedCoatSkirt(rig, coatMat, 0.35 * s, 0.032 * s, {
    frontGap: 0.04 * s,
    hemTrimMat: capMat,
  });

  addFlatCap(joints.head, dims.headW, dims.headH, dims.headD, s, capMat, common.bootLeather, 0.06, false);
  addPinoUnderHatHair(joints.head, dims.headW, dims.headH, dims.headD, s, hairMat, hairCrownMat, 'neat');

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 6. CHAR_LOCAL_02 (1.80m) — Armed Local — Clerk
// ============================================================================
function buildLocalClerk(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_LOCAL_02')!;
  const common = makeCommonMaterials(
    {
      archetype: 'clerk',
      skinHex: '#e5c6a8',
      skinShadowHex: '#be9a7c',
      browHex: '#3c2c22',
    },
    6010,
    anisotropy,
  );

  const shirtMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#d8d1c4',
      midHex: '#c8c1b4',
      darkHex: '#aaa294',
      highlightHex: '#e8e2d7',
      seed: 6011,
      anisotropy,
      normalStrength: 2.1,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.82, name: 'Mat_Local02Shirt' },
  );
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#635648',
      midHex: '#54483c',
      darkHex: '#42382e',
      highlightHex: '#766757',
      seed: 6012,
      anisotropy,
      pinStripe: true,
      normalStrength: 2.4,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.96, name: 'Mat_Local02Trousers' },
  );
  const suspenderMat = makeStandardMaterial(
    createLeatherPbrSet('#4b3a2d', '#2b2017', 6013, anisotropy),
    { roughness: 0.5, metalness: 0.0, normalScale: 0.88, name: 'Mat_Suspenders' },
  );
  const tieMat = makeStandardMaterial(createKnitWoolSet('#5a4b3d', '#3a2f25', 6014, anisotropy), {
    roughness: 0.9,
    metalness: 0.0,
    normalScale: 1.05,
    name: 'Mat_ClerkTie',
  });
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#433126',
    '#251912',
    '#6e5442',
    6015,
    anisotropy,
    'Mat_Local02Hair',
  );
  const pearlBtnMat = new THREE.MeshStandardMaterial({
    color: '#ede7db',
    roughness: 0.52,
    metalness: 0.0,
    name: 'Mat_ShirtButtons',
  });

  const rig = buildBaseBlockRig({
    id: 'CHAR_LOCAL_02',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 6,
    torsoWidthMul: 0.9,
    torsoDepthMul: 0.92,
    armWidthMul: 0.88,
    rolledSleeves: true,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: shirtMat,
    sleeveUpperMat: shirtMat,
    sleeveLowerMat: common.skin,
    gloveOrHandMat: common.skin,
    trouserMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Double-folded rolled shirt sleeves + classic clerk arm-garter bands
  addDoubleRolledCuffs(rig, shirtMat, suspenderMat);

  // High-waisted pinstripe wool trousers waistband + leather belt + brass buckle
  const waistband = makeRoundedBox(dims.torsoW * 1.06, 0.115 * s, dims.torsoD * 1.08, trouserMat, 0.013 * s, 2);
  waistband.position.set(0, 0.056 * s, 0);
  joints.torso.add(waistband);

  const belt = makeRoundedBox(dims.torsoW * 1.09, 0.044 * s, dims.torsoD * 1.13, suspenderMat, 0.007 * s, 1);
  belt.position.set(0, 0.072 * s, 0);
  joints.torso.add(belt);

  const beltBuckle = makeRoundedBox(0.056 * s, 0.05 * s, 0.02 * s, common.brass, 0.004 * s, 1);
  beltBuckle.position.set(0, 0.072 * s, dims.torsoD * 0.58);
  joints.torso.add(beltBuckle);

  // Shirt button-down front placket + crisp curved dress collar + pointed collar leaves
  const placket = makeRoundedBox(0.044 * s, dims.torsoH * 0.84, 0.012 * s, shirtMat, 0.003 * s, 1);
  placket.position.set(0, dims.torsoH * 0.52, dims.torsoD * 0.5 + 0.003 * s);
  joints.torso.add(placket);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.008 * s, 8), pearlBtnMat);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(0, dims.torsoH * (0.28 + i * 0.15), dims.torsoD * 0.5 + 0.01 * s);
    joints.torso.add(btn);
  }

  addCurvedNeckCowl(joints.torso, dims, shirtMat, 0.024 * s, 0.008 * s, true);
  for (const sx of [-1, 1]) {
    const collarPoint = makeRoundedBox(0.07 * s, 0.056 * s, 0.018 * s, shirtMat, 0.006 * s, 1);
    collarPoint.position.set(sx * 0.068 * s, dims.torsoH * 0.94, dims.torsoD * 0.5 + 0.01 * s);
    collarPoint.rotation.z = -sx * 0.34;
    joints.torso.add(collarPoint);
  }

  // Breast pocket with tucked brass fountain pen
  const breastPocket = makeRoundedBox(0.098 * s, 0.108 * s, 0.018 * s, shirtMat, 0.006 * s, 1);
  breastPocket.position.set(dims.torsoW * 0.25, dims.torsoH * 0.64, dims.torsoD * 0.5 + 0.008 * s);
  joints.torso.add(breastPocket);

  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.076 * s, 8), common.brass);
  pen.position.set(dims.torsoW * 0.21, dims.torsoH * 0.72, dims.torsoD * 0.5 + 0.014 * s);
  joints.torso.add(pen);

  // Sculpted 3D knitted wool necktie + brass tie bar
  const tieKnot = makeRoundedBox(0.048 * s, 0.048 * s, 0.026 * s, tieMat, 0.009 * s, 2);
  tieKnot.position.set(0, dims.torsoH * 0.9, dims.torsoD * 0.5 + 0.016 * s);
  joints.torso.add(tieKnot);

  const tieBlade = makeRoundedBox(0.06 * s, dims.torsoH * 0.68, 0.019 * s, tieMat, 0.007 * s, 2, 'Necktie');
  tieBlade.position.set(0, dims.torsoH * 0.54, dims.torsoD * 0.5 + 0.016 * s);
  joints.torso.add(tieBlade);

  const tieClip = makeRoundedBox(0.068 * s, 0.012 * s, 0.024 * s, common.brass, 0.002 * s, 1);
  tieClip.position.set(0, dims.torsoH * 0.56, dims.torsoD * 0.5 + 0.02 * s);
  joints.torso.add(tieClip);

  // Full-grain leather suspenders with brass slide adjusters & clips
  for (const sx of [-1, 1]) {
    const ox = sx * dims.torsoW * 0.27;
    const frontStrap = makeRoundedBox(0.038 * s, dims.torsoH * 0.9, 0.018 * s, suspenderMat, 0.005 * s, 1);
    frontStrap.position.set(ox, dims.torsoH * 0.52, dims.torsoD * 0.5 + 0.014 * s);
    joints.torso.add(frontStrap);

    const backStrap = makeRoundedBox(0.038 * s, dims.torsoH * 0.9, 0.018 * s, suspenderMat, 0.005 * s, 1);
    backStrap.position.set(ox * 0.65, dims.torsoH * 0.52, -(dims.torsoD * 0.5 + 0.014 * s));
    backStrap.rotation.z = -sx * 0.14;
    joints.torso.add(backStrap);

    const topStrap = makeRoundedBox(0.04 * s, 0.022 * s, dims.torsoD * 1.1, suspenderMat, 0.005 * s, 1);
    topStrap.position.set(ox, dims.torsoH + 0.009 * s, 0);
    joints.torso.add(topStrap);

    const adjuster = makeRoundedBox(0.046 * s, 0.028 * s, 0.024 * s, common.brass, 0.004 * s, 1);
    adjuster.position.set(ox, dims.torsoH * 0.66, dims.torsoD * 0.5 + 0.02 * s);
    joints.torso.add(adjuster);

    const clasp = makeRoundedBox(0.046 * s, 0.036 * s, 0.024 * s, common.brass, 0.004 * s, 1);
    clasp.position.set(ox, dims.torsoH * 0.14, dims.torsoD * 0.5 + 0.02 * s);
    joints.torso.add(clasp);
  }

  // FULL PINO-STYLE SCULPTED FACETED HAIR (Rule #15):
  // Faceted Icosahedron crown dome + swept side-parted front wave + 7 back locks + cheek sideburns!
  const hairGroup = new THREE.Group();
  hairGroup.name = 'ClerkSculptedHair';
  hairGroup.position.set(0, dims.headH * 0.52, 0.006 * s);
  joints.head.add(hairGroup);

  const crownGeo = new THREE.IcosahedronGeometry(dims.headW * 0.64, 1);
  crownGeo.scale(1.03, 0.54, 0.96);
  const crownFaceted = crownGeo.toNonIndexed();
  crownGeo.dispose();
  crownFaceted.computeVertexNormals();
  const crownDome = new THREE.Mesh(crownFaceted, hairCrownMat);
  crownDome.position.set(0, dims.headH * 0.44, -0.014 * s);
  crownDome.castShadow = true;
  crownDome.receiveShadow = true;
  hairGroup.add(crownDome);

  const frontCap = makeRoundedBox(dims.headW * 1.04, 0.088 * s, dims.headD * 0.62, hairCrownMat, 0.034 * s, 2);
  frontCap.position.set(0, dims.headH * 0.44, 0.038 * s);
  frontCap.rotation.x = 0.06;
  hairGroup.add(frontCap);

  const backWall = makeRoundedBox(dims.headW * 1.05, dims.headH * 0.64, dims.headD * 0.34, hairMat, 0.032 * s, 2);
  backWall.position.set(0, 0.03 * s, -dims.headD * 0.38);
  hairGroup.add(backWall);

  // 7 layered faceted back nape locks (Pino technique)
  const clerkBackLocks: Array<[number, number, number, number, number, number]> = [
    [-0.13, 0.14, 0.11, 0.21, -0.15, 0.16],
    [-0.046, 0.16, 0.12, 0.22, -0.14, 0.05],
    [0.046, 0.16, 0.12, 0.22, -0.14, -0.05],
    [0.13, 0.14, 0.11, 0.21, -0.15, -0.16],
    [-0.09, 0.02, 0.1, 0.14, -0.22, 0.18],
    [0.0, 0.015, 0.11, 0.145, -0.24, 0.0],
    [0.09, 0.02, 0.1, 0.14, -0.22, -0.18],
  ];
  for (const [bx, by, bw, blen, rx, rz] of clerkBackLocks) {
    const lock = createHairLockMesh(
      { width: bw * s, length: blen * s, thickness: 0.052 * s, curveZ: -0.026 * s, bulge: 1.08 },
      hairMat,
    );
    lock.position.set(bx * s, by * s, -dims.headD * 0.5);
    lock.rotation.set(rx, 0, rz);
    hairGroup.add(lock);
  }

  // Swept side-parted crown crest wave + 6 sculpted diamond front bangs framing forehead & temples
  const partWave = createHairLockMesh(
    { width: 0.125 * s, length: 0.19 * s, thickness: 0.056 * s, curveX: 0.048 * s, curveZ: 0.036 * s, bulge: 1.15 },
    hairCrownMat,
  );
  partWave.position.set(-0.075 * s, dims.headH * 0.48, dims.headD * 0.36);
  partWave.rotation.set(-0.28, 0.12, 0.62);
  hairGroup.add(partWave);

  const clerkBangs: Array<[number, number, number, number, number, number]> = [
    [-0.135, 0.165, 0.092, -0.024, 0.18, -0.24],
    [-0.068, 0.135, 0.096, -0.032, 0.08, -0.28],
    [0.008, 0.145, 0.102, -0.028, 0, -0.18],
    [0.076, 0.125, 0.09, 0.022, -0.08, 0.24],
    [0.138, 0.17, 0.092, 0.028, -0.18, 0.26],
  ];
  for (const [fx, flen, fw, cx, ry, rz] of clerkBangs) {
    const bang = createHairLockMesh(
      { width: fw * s, length: flen * s, thickness: 0.044 * s, curveX: cx * s, curveZ: 0.032 * s, bulge: 1.1 },
      fx < 0.02 ? hairCrownMat : hairMat,
    );
    bang.position.set(fx * s, dims.headH * 0.45, dims.headD * 0.48);
    bang.rotation.set(-0.08, ry, rz);
    hairGroup.add(bang);
  }

  // Sculpted side temple walls & sharp cheek-hugging sideburn ribbons (Pino technique)
  for (const sx of [-1, 1]) {
    const sideWall = makeRoundedBox(0.056 * s, dims.headH * 0.56, dims.headD * 0.64, hairMat, 0.022 * s, 2);
    sideWall.position.set(sx * (dims.headW * 0.5 + 0.004 * s), 0.04 * s, -0.03 * s);
    hairGroup.add(sideWall);

    const cheekBurn = createHairLockMesh(
      { width: 0.074 * s, length: 0.21 * s, thickness: 0.042 * s, curveX: sx * -0.015 * s, curveZ: 0.024 * s },
      hairMat,
    );
    cheekBurn.position.set(sx * (dims.headW * 0.5 + 0.006 * s), dims.headH * 0.34, dims.headD * 0.26);
    cheekBurn.rotation.set(0.04, sx * -0.18, sx * -0.04);
    hairGroup.add(cheekBurn);

    const earTuck = createHairLockMesh(
      { width: 0.082 * s, length: 0.145 * s, thickness: 0.044 * s, curveX: sx * 0.022 * s, curveZ: 0.012 * s },
      hairCrownMat,
    );
    earTuck.position.set(sx * (dims.headW * 0.5 + 0.004 * s), dims.headH * 0.36, -0.01 * s);
    earTuck.rotation.set(-0.08, sx * 0.12, sx * 0.38);
    hairGroup.add(earTuck);
  }

  addWireSpectacles(joints.head, dims.headW, dims.headH, dims.headD, s, common.brass);

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

// ============================================================================
// 7. CHAR_LOCAL_03 (1.64m) — Armed Local — Matron
// ============================================================================
function buildLocalMatron(anisotropy: number): CharacterRigInstance {
  const spec = HERO_CAST_SPECS.find((c) => c.id === 'CHAR_LOCAL_03')!;
  const common = makeCommonMaterials(
    {
      archetype: 'matron',
      skinHex: '#e4c2a4',
      skinShadowHex: '#ba9274',
      browHex: '#43352c',
    },
    7010,
    anisotropy,
  );

  const blouseMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#e4ddd0',
      midHex: '#d5cdbf',
      darkHex: '#b8b0a1',
      highlightHex: '#f1ece2',
      seed: 7015,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.8, name: 'Mat_MatronBlouse' },
  );
  const coatMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#695e60',
      midHex: '#594f51',
      darkHex: '#443c3e',
      highlightHex: '#807376',
      seed: 7011,
      anisotropy,
      normalStrength: 2.5,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 1.0, name: 'Mat_MatronPlumCoat' },
  );
  const skirtMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#5b625d',
      midHex: '#4d544f',
      darkHex: '#3a403c',
      highlightHex: '#717a73',
      seed: 7012,
      anisotropy,
      herringbone: true,
      normalStrength: 2.6,
    }),
    { roughness: 0.92, metalness: 0.0, normalScale: 1.05, name: 'Mat_MatronSkirt' },
  );
  const skirtTrimMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#454a46',
      midHex: '#3a3f3b',
      darkHex: '#2c302d',
      highlightHex: '#585f59',
      seed: 7016,
      anisotropy,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.9, name: 'Mat_SkirtHemTrim' },
  );
  const shawlMat = makeStandardMaterial(createKnitWoolSet('#948671', '#665b4b', 7013, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 1.18,
    name: 'Mat_MatronShawl',
  });
  const { hairMat, hairCrownMat } = makeTwoToneHairMaterials(
    '#4a3b31',
    '#2a2019',
    '#745f50',
    7014,
    anisotropy,
    'Mat_MatronHair',
  );

  const rig = buildBaseBlockRig({
    id: 'CHAR_LOCAL_03',
    targetHeightM: spec.heightM,
    defaultPropId: spec.defaultProp,
    defaultHandSide: spec.handSide,
    blinkSeed: 7,
    torsoWidthMul: 0.96,
    torsoDepthMul: 1.0,
    armWidthMul: 0.92,
    skinMat: common.skin,
    faceMat: common.face,
    faceController: common.faceCtrl,
    torsoMat: blouseMat, // Cream linen blouse peeks cleanly inside fitted plum bodice collar!
    sleeveUpperMat: coatMat,
    sleeveLowerMat: coatMat,
    gloveOrHandMat: common.skin,
    trouserMat: skirtMat,
    bootLeatherMat: common.bootLeather,
    bootSoleMat: common.bootSole,
    brassMat: common.brass,
    fullDressSkirt: true,
  });

  const { joints, dims } = rig;
  const s = dims.scale;

  // Tailored plum wool jacket bodice layered over cream blouse + buttoned center placket
  const bodiceBack = makeRoundedBox(dims.torsoW * 1.05, dims.torsoH * 0.96, dims.torsoD * 0.66, coatMat, 0.02 * s, 3);
  bodiceBack.position.set(0, dims.torsoH * 0.48, -dims.torsoD * 0.22);
  joints.torso.add(bodiceBack);

  for (const sx of [-1, 1]) {
    const bodiceFront = makeRoundedBox(dims.torsoW * 0.5, dims.torsoH * 0.93, dims.torsoD * 0.56, coatMat, 0.018 * s, 3);
    bodiceFront.position.set(sx * dims.torsoW * 0.27, dims.torsoH * 0.46, dims.torsoD * 0.28);
    joints.torso.add(bodiceFront);
  }

  const bodicePlacket = makeRoundedBox(0.08 * s, dims.torsoH * 0.84, 0.024 * s, coatMat, 0.008 * s, 2);
  bodicePlacket.position.set(0, dims.torsoH * 0.43, dims.torsoD * 0.545);
  joints.torso.add(bodicePlacket);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0115 * s, 0.0115 * s, 0.013 * s, 8), common.brass);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(0, dims.torsoH * (0.18 + i * 0.14), dims.torsoD * 0.562);
    joints.torso.add(btn);
  }

  // Cream linen ruffled collar peeking cleanly above shawl
  addCurvedNeckCowl(joints.torso, dims, blouseMat, 0.022 * s, 0.02 * s, false);

  // Realistic sleeve creases + turned plum cuffs with cream linen wrist ruffles
  addSleeveFoldDetails(rig, coatMat, coatMat);
  for (const elbow of [joints.elbowL, joints.elbowR]) {
    const laceTrim = makeRoundedBox(dims.armW * 1.06, 0.024 * s, dims.armW * 1.08, blouseMat, 0.007 * s, 1);
    laceTrim.position.set(0, -dims.forearmLen * 0.9, 0);
    elbow.add(laceTrim);
  }

  // Sculpted chunky highland knitted shawl: torso yoke strictly inside shoulder clearance + articulated arm caps!
  addCurvedNeckCowl(joints.torso, dims, shawlMat, 0.036 * s, -0.022 * s, false);

  const shawlShoulders = makeRoundedBox(
    dims.torsoW * 0.98,
    0.135 * s,
    dims.torsoD * 1.22,
    shawlMat,
    0.034 * s,
    3,
    'KnittedShawl',
  );
  shawlShoulders.position.set(0, dims.torsoH * 0.87, 0);
  joints.torso.add(shawlShoulders);

  // Articulated knitted shawl shoulder caps parented onto ARM_L & ARM_R, offset cleanly outward
  for (const [arm, sx] of [
    [joints.armL, 1],
    [joints.armR, -1],
  ] as const) {
    const capDrape = makeRoundedBox(dims.armW * 0.92, 0.1 * s, dims.armW * 1.08, shawlMat, 0.022 * s, 2, 'ShawlArmCap');
    capDrape.position.set(sx * 0.024 * s, -0.012 * s, 0);
    arm.add(capDrape);
  }

  const shawlBack = makeRoundedBox(dims.torsoW * 1.02, 0.28 * s, 0.04 * s, shawlMat, 0.02 * s, 3);
  shawlBack.position.set(0, dims.torsoH * 0.66, -(dims.torsoD * 0.5 + 0.024 * s));
  shawlBack.rotation.x = 0.095;
  joints.torso.add(shawlBack);

  // Woven shawl fringe tassels along back cape edge
  for (let i = -4; i <= 4; i++) {
    const tassel = makeRoundedBox(0.018 * s, 0.045 * s, 0.016 * s, skirtTrimMat, 0.005 * s, 1);
    tassel.position.set(i * 0.044 * s, dims.torsoH * 0.41, -(dims.torsoD * 0.5 + 0.038 * s));
    joints.torso.add(tassel);
  }

  // Draped diagonal V-front shawl folds meeting at a knotted wool bow + hanging fringed ends
  for (const sx of [-1, 1]) {
    const drapeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * dims.torsoW * 0.42, dims.torsoH * 0.92, dims.torsoD * 0.36),
      new THREE.Vector3(sx * dims.torsoW * 0.22, dims.torsoH * 0.82, dims.torsoD * 0.55),
      new THREE.Vector3(0, dims.torsoH * 0.71, dims.torsoD * 0.56),
    ]);
    const drapeTube = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 14, 0.032 * s, 10, false), shawlMat);
    drapeTube.castShadow = true;
    joints.torso.add(drapeTube);
  }

  const knot = makeRoundedBox(0.088 * s, 0.076 * s, 0.06 * s, shawlMat, 0.024 * s, 2);
  knot.position.set(0, dims.torsoH * 0.71, dims.torsoD * 0.57);
  joints.torso.add(knot);

  for (const sx of [-1, 1]) {
    const tail = makeRoundedBox(0.068 * s, 0.18 * s, 0.026 * s, shawlMat, 0.012 * s, 2);
    tail.position.set(sx * 0.056 * s, dims.torsoH * 0.54, dims.torsoD * 0.56);
    tail.rotation.z = sx * 0.22;
    joints.torso.add(tail);
  }

  // Contoured leather waist belt + brass clasp + tailored plum jacket peplum flare (capped inside arm clearance)
  const waistBelt = makeRoundedBox(dims.torsoW * 1.05, 0.056 * s, dims.torsoD * 1.14, common.bootLeather, 0.01 * s, 2);
  waistBelt.position.set(0, dims.torsoH * 0.09, 0);
  joints.torso.add(waistBelt);

  const waistClasp = makeRoundedBox(0.058 * s, 0.054 * s, 0.024 * s, common.brass, 0.005 * s, 1);
  waistClasp.position.set(0, dims.torsoH * 0.09, dims.torsoD * 0.59);
  joints.torso.add(waistClasp);

  const peplum = makeRoundedBox(dims.torsoW * 1.05, 0.11 * s, dims.torsoD * 1.16, coatMat, 0.018 * s, 3, 'CoatPeplum');
  peplum.position.set(0, 0.01 * s, 0);
  joints.torso.add(peplum);

  // Full A-line box-pleated highland wool dress skirt with woven trim bands & cream linen petticoat hem!
  addArticulatedCoatSkirt(rig, skirtMat, 0.46 * s, 0.054 * s, {
    fullClosedSkirt: true,
    hemTrimMat: skirtTrimMat,
    petticoatMat: blouseMat,
  });

  // FULL PINO-STYLE SCULPTED MATRON HAIRDO (Rule #15):
  // Faceted Icosahedron crown + sweeping center-parted temple curtains + layered back sweeps
  // pulled cleanly into a twisted braided chignon bun with ornate brass hairpin + stray nape wisps!
  const hairGroup = new THREE.Group();
  hairGroup.name = 'MatronSculptedHair';
  hairGroup.position.set(0, dims.headH * 0.52, 0.004 * s);
  joints.head.add(hairGroup);

  const crownGeo = new THREE.IcosahedronGeometry(dims.headW * 0.64, 1);
  crownGeo.scale(1.04, 0.54, 0.98);
  const crownFaceted = crownGeo.toNonIndexed();
  crownGeo.dispose();
  crownFaceted.computeVertexNormals();
  const crownDome = new THREE.Mesh(crownFaceted, hairCrownMat);
  crownDome.position.set(0, dims.headH * 0.43, -0.012 * s);
  crownDome.castShadow = true;
  crownDome.receiveShadow = true;
  hairGroup.add(crownDome);

  const backBase = makeRoundedBox(dims.headW * 1.06, dims.headH * 0.68, dims.headD * 0.36, hairMat, 0.032 * s, 2);
  backBase.position.set(0, 0.01 * s, -dims.headD * 0.38);
  hairGroup.add(backBase);

  // Sculpted center-parted sweeping curtain waves & face-framing temple locks
  for (const sx of [-1, 1]) {
    const curtainMain = createHairLockMesh(
      { width: 0.13 * s, length: 0.21 * s, thickness: 0.056 * s, curveX: sx * 0.058 * s, curveZ: 0.034 * s, bulge: 1.15 },
      hairCrownMat,
    );
    curtainMain.position.set(sx * 0.034 * s, dims.headH * 0.46, dims.headD * 0.44);
    curtainMain.rotation.set(-0.08, sx * -0.14, sx * 0.46);
    hairGroup.add(curtainMain);

    const curtainOuter = createHairLockMesh(
      { width: 0.105 * s, length: 0.22 * s, thickness: 0.048 * s, curveX: sx * 0.024 * s, curveZ: 0.022 * s, bulge: 1.1 },
      hairMat,
    );
    curtainOuter.position.set(sx * 0.125 * s, dims.headH * 0.4, dims.headD * 0.38);
    curtainOuter.rotation.set(-0.04, sx * -0.26, sx * 0.18);
    hairGroup.add(curtainOuter);

    // Swept side hair panels curving cleanly back toward the chignon bun
    const sideSweep = createHairLockMesh(
      { width: 0.115 * s, length: 0.24 * s, thickness: 0.052 * s, curveX: sx * -0.02 * s, curveZ: -0.045 * s },
      hairMat,
    );
    sideSweep.position.set(sx * (dims.headW * 0.51), dims.headH * 0.34, 0.05 * s);
    sideSweep.rotation.set(0.38, sx * -0.2, sx * -0.06);
    hairGroup.add(sideSweep);

    // Soft stray cheek wisp framing face gently
    const wisp = createHairLockMesh(
      { width: 0.042 * s, length: 0.16 * s, thickness: 0.022 * s, curveX: sx * -0.014 * s, curveZ: 0.02 * s },
      hairCrownMat,
    );
    wisp.position.set(sx * (dims.headW * 0.48), dims.headH * 0.2, dims.headD * 0.34);
    wisp.rotation.set(0.06, sx * -0.22, sx * -0.08);
    hairGroup.add(wisp);
  }

  // Layered back locks sweeping inward into the braided chignon bun
  for (let i = -2; i <= 2; i++) {
    const lock = createHairLockMesh(
      { width: 0.092 * s, length: 0.19 * s, thickness: 0.046 * s, curveZ: -0.024 * s },
      hairMat,
    );
    lock.position.set(i * 0.058 * s, dims.headH * 0.36, -dims.headD * 0.48);
    lock.rotation.set(-0.14, 0, -i * 0.14);
    hairGroup.add(lock);
  }

  // Sculpted twisted braided chignon bun (layered braided coils + faceted core + ornate brass hairpin)
  const bunCoreGeo = new THREE.IcosahedronGeometry(0.082 * s, 1);
  bunCoreGeo.scale(1.12, 0.96, 0.85);
  const bunCore = new THREE.Mesh(bunCoreGeo.toNonIndexed(), hairMat);
  bunCoreGeo.dispose();
  bunCore.geometry.computeVertexNormals();
  bunCore.name = 'MatronHairBun';
  bunCore.position.set(0, dims.headH * 0.1, -(dims.headD * 0.5 + 0.048 * s));
  bunCore.castShadow = true;
  hairGroup.add(bunCore);

  const braidCoil = new THREE.Mesh(
    new THREE.TorusGeometry(0.066 * s, 0.028 * s, 8, 16),
    hairCrownMat,
  );
  braidCoil.position.set(0, dims.headH * 0.1, -(dims.headD * 0.5 + 0.044 * s));
  braidCoil.castShadow = true;
  hairGroup.add(braidCoil);

  const hairpin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.24 * s, 8),
    common.brass,
  );
  hairpin.rotation.z = Math.PI * 0.42;
  hairpin.position.set(0, dims.headH * 0.12, -(dims.headD * 0.5 + 0.065 * s));
  hairGroup.add(hairpin);

  const pinBead = new THREE.Mesh(new THREE.SphereGeometry(0.017 * s, 10, 8), common.brass);
  pinBead.position.set(0.115 * s, dims.headH * 0.15, -(dims.headD * 0.5 + 0.065 * s));
  hairGroup.add(pinBead);

  finalizeCharacterGrounding(rig, spec.heightM);
  return rig;
}

/**
 * Factory creating any of the 7 Episode 1 Hero Story Cast characters (Sheet LD-105).
 */
export function buildHeroCharacter(castId: HeroCastId, anisotropy = 4): CharacterRigInstance {
  switch (castId) {
    case 'CHAR_GUARD':
      return buildGuard(anisotropy);
    case 'CHAR_MERCHANT':
      return buildMerchant(anisotropy);
    case 'CHAR_INNKEEPER':
      return buildInnkeeper(anisotropy);
    case 'CHAR_BURGLAR':
      return buildBurglar(anisotropy);
    case 'CHAR_LOCAL_01':
      return buildLocalLeader(anisotropy);
    case 'CHAR_LOCAL_02':
      return buildLocalClerk(anisotropy);
    case 'CHAR_LOCAL_03':
      return buildLocalMatron(anisotropy);
  }
}

/**
 * Detaches and disposes any currently socketed prop on a character rig.
 */
export function detachPropFromCharacter(rig: CharacterRigInstance): void {
  if (!rig.attachedProp) return;
  rig.attachedProp.removeFromParent();
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();
  rig.attachedProp.traverse((obj) => {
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
  rig.attachedProp = null;
  rig.attachedPropId = null;
  rig.attachedPropLight = undefined;
}

/**
 * Attaches a standalone unmerged prop cleanly to HAND_L_SOCKET or HAND_R_SOCKET.
 */
export function attachPropToCharacter(
  rig: CharacterRigInstance,
  propId: PropId,
  handSide: HandSocketSide,
  anisotropy = 4,
): void {
  detachPropFromCharacter(rig);
  if (handSide === 'none') return;

  const built = buildProp(propId, anisotropy, false);
  const socket =
    propId === 'PROP_RIFLE' || handSide === 'right' || handSide === 'twoHanded'
      ? rig.joints.handRSocket
      : rig.joints.handLSocket;

  applyPropSocketTransform(built.group, propId, handSide);
  socket.add(built.group);

  rig.attachedProp = built.group;
  rig.attachedPropId = propId;
  rig.attachedPropLight = built.light;
}
