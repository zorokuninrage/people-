import * as THREE from 'three';
import {
  NPC_FABRIC_SWATCHES,
  NpcCastId,
  NpcFabricSwatch,
  NpcFabricSwatchId,
  NpcVariantConfig,
} from '../types/character';
import { createPrng } from '../engine/prng';
import {
  createCharacterFaceController,
  createHairPbrSet,
  createKnitWoolSet,
  createLeatherPbrSet,
  createMetalPbrSet,
  createWeatheredFabricSet,
  makeStandardMaterial,
} from '../engine/materials';
import {
  buildBaseBlockRig,
  CharacterRigInstance,
  createHairLockMesh,
  finalizeCharacterGrounding,
  makeRoundedBox,
} from '../engine/rigBuilder';

/**
 * Deterministic seeded NPC variant generator (mulberry32 PRNG — NEVER Math.random()).
 */
export function randomizeNpcVariant(seed: number): NpcVariantConfig {
  const rand = createPrng(seed);
  const swatchIdx = Math.floor(rand() * NPC_FABRIC_SWATCHES.length) % NPC_FABRIC_SWATCHES.length;
  const hatVariant = (Math.floor(rand() * 3) % 3) as 0 | 1 | 2;
  return {
    swatchId: NPC_FABRIC_SWATCHES[swatchIdx].id,
    hatVariant,
    seed,
  };
}

export function getDefaultNpcVariant(id: NpcCastId): NpcVariantConfig {
  switch (id) {
    case 'NPC_VENDOR':
      return { swatchId: 'peatBrown', hatVariant: 0, seed: 3101 };
    case 'NPC_TOWNSMAN':
      return { swatchId: 'slateBlue', hatVariant: 0, seed: 3202 };
    case 'NPC_TOWNSWOMAN':
      return { swatchId: 'warmGrey', hatVariant: 0, seed: 3303 };
    case 'NPC_LABORER':
      return { swatchId: 'mossOlive', hatVariant: 0, seed: 3404 };
    case 'NPC_SHUTTER_CITIZEN':
      return { swatchId: 'slateBlue', hatVariant: 0, seed: 3505 };
  }
}

function getSwatch(id: NpcFabricSwatchId): NpcFabricSwatch {
  return NPC_FABRIC_SWATCHES.find((s) => s.id === id) ?? NPC_FABRIC_SWATCHES[0];
}

function createNpcSharedMaterials(swatch: NpcFabricSwatch, seed: number, anisotropy: number) {
  const primaryWool = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: swatch.baseHex,
      midHex: swatch.midHex,
      darkHex: swatch.darkHex,
      highlightHex: swatch.highlightHex,
      seed: seed + 11,
      anisotropy,
      repeat: 1.7,
      herringbone: seed % 2 === 0,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.85, name: `Mat_NpcPrimary_${swatch.id}` },
  );

  const linenShirt = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#cfc7b8',
      midHex: '#bdb3a2',
      darkHex: '#928878',
      highlightHex: '#e3dcd0',
      seed: seed + 19,
      anisotropy,
      repeat: 1.9,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.72, name: 'Mat_NpcLinenShirt' },
  );

  const canvasApron = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#b2a38a',
      midHex: '#9d8e75',
      darkHex: '#736652',
      highlightHex: '#c8ba9f',
      seed: seed + 23,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.82, name: 'Mat_NpcCanvasApron' },
  );

  const darkTrouser = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#35383c',
      midHex: '#2b2d31',
      darkHex: '#1b1d20',
      highlightHex: '#4b4f55',
      seed: seed + 29,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.78, name: 'Mat_NpcDarkTrouser' },
  );

  const knitWrap = makeStandardMaterial(createKnitWoolSet(swatch.midHex, swatch.darkHex, seed + 37, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 0.94,
    name: `Mat_NpcKnit_${swatch.id}`,
  });

  const leather = makeStandardMaterial(createLeatherPbrSet('#543b2a', '#312015', seed + 41, anisotropy), {
    roughness: 0.52,
    metalness: 0.0,
    normalScale: 0.62,
    name: 'Mat_NpcLeather',
  });

  const bootSole = new THREE.MeshStandardMaterial({
    color: '#1f1a17',
    roughness: 0.88,
    metalness: 0.0,
    name: 'Mat_NpcBootSole',
  });

  const brass = makeStandardMaterial(createMetalPbrSet('#c4984c', '#7a5c28', seed + 47, anisotropy), {
    roughness: 0.32,
    metalness: 0.88,
    normalScale: 0.32,
    name: 'Mat_NpcBrass',
  });

  const hairPalette =
    seed % 3 === 0
      ? ['#3b2c22', '#221811', '#634d3d']
      : seed % 3 === 1
        ? ['#2a2625', '#171413', '#4b4442']
        : ['#55463a', '#342921', '#7c6a5a'];

  const hairMat = makeStandardMaterial(
    createHairPbrSet(hairPalette[0], hairPalette[1], seed + 53, anisotropy, hairPalette[2]),
    { roughness: 0.82, metalness: 0.0, normalScale: 0.86, name: 'Mat_NpcHair' },
  );

  return {
    primaryWool,
    linenShirt,
    canvasApron,
    darkTrouser,
    knitWrap,
    leather,
    bootSole,
    brass,
    hairMat,
  };
}

function attachCoatSkirt(
  rig: CharacterRigInstance,
  mat: THREE.MeshStandardMaterial,
  skirtH: number,
  fullDress = false,
): void {
  const { joints, dims } = rig;
  const s = dims.scale;
  const skirtT = 0.022 * s;
  const wFront = fullDress ? dims.torsoW * 0.52 : dims.torsoW * 0.46;

  const sFL = makeRoundedBox(wFront, skirtH, skirtT, mat, 0.008 * s, 1);
  sFL.position.set(0, -skirtH * 0.46, 0);
  joints.skirtFrontL.add(sFL);

  const sFR = makeRoundedBox(wFront, skirtH, skirtT, mat, 0.008 * s, 1);
  sFR.position.set(0, -skirtH * 0.46, 0);
  joints.skirtFrontR.add(sFR);

  const sBack = makeRoundedBox(dims.torsoW * 1.02, skirtH, skirtT, mat, 0.008 * s, 1);
  sBack.position.set(0, -skirtH * 0.46, 0);
  joints.skirtBack.add(sBack);

  const sSL = makeRoundedBox(skirtT, skirtH, dims.torsoD * 0.96, mat, 0.008 * s, 1);
  sSL.position.set(0, -skirtH * 0.46, 0);
  joints.skirtSideL.add(sSL);

  const sSR = makeRoundedBox(skirtT, skirtH, dims.torsoD * 0.96, mat, 0.008 * s, 1);
  sSR.position.set(0, -skirtH * 0.46, 0);
  joints.skirtSideR.add(sSR);
}

/**
 * Adds Pino-style faceted newsboy flat cap, gentleman bowler hat, highland bonnet, or sculpted hair crown.
 */
function addNewsboyCap(head: THREE.Group, headW: number, headH: number, headD: number, s: number, mat: THREE.Material, leatherMat: THREE.Material): void {
  const crown = makeRoundedBox(headW * 1.14, headH * 0.27, headD * 1.16, mat, 0.042 * s, 2, 'NpcNewsboyCap');
  crown.position.set(0, headH * 1.04, 0.008 * s);
  crown.rotation.x = 0.06;
  head.add(crown);

  const brim = makeRoundedBox(headW * 0.92, 0.022 * s, headD * 0.46, leatherMat, 0.008 * s, 1);
  brim.position.set(0, headH * 0.93, headD * 0.56);
  brim.rotation.x = 0.14;
  head.add(brim);

  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * s, 0.014 * s, 0.012 * s, 8), mat);
  button.position.set(0, headH * 1.18, 0.008 * s);
  head.add(button);
}

function addBowlerHat(head: THREE.Group, headW: number, headH: number, headD: number, s: number, hatMat: THREE.Material, bandMat: THREE.Material): void {
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(headW * 0.68, headW * 0.72, 0.026 * s, 20), hatMat);
  brim.scale.set(1.0, 1.0, 1.06);
  brim.position.set(0, headH * 0.96, 0);
  brim.castShadow = true;
  brim.name = 'NpcBowlerBrim';
  head.add(brim);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(headW * 0.51, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
  dome.scale.set(1.02, 0.96, 1.06);
  dome.position.set(0, headH * 0.97, 0);
  dome.castShadow = true;
  dome.name = 'NpcBowlerCrown';
  head.add(dome);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(headW * 0.525, headW * 0.53, 0.036 * s, 18), bandMat);
  band.scale.set(1.02, 1.0, 1.06);
  band.position.set(0, headH * 0.99, 0);
  head.add(band);
}

function addHighlandBonnet(head: THREE.Group, headW: number, headH: number, headD: number, s: number, bonnetMat: THREE.Material, trimMat: THREE.Material): void {
  const hood = makeRoundedBox(headW * 1.16, headH * 0.82, headD * 1.02, bonnetMat, 0.056 * s, 2, 'NpcBonnetShell');
  hood.position.set(0, headH * 0.66, -headD * 0.14);
  head.add(hood);

  const ruffle = makeRoundedBox(headW * 1.22, headH * 0.22, 0.052 * s, bonnetMat, 0.02 * s, 2, 'NpcBonnetRuffle');
  ruffle.position.set(0, headH * 1.01, headD * 0.28);
  head.add(ruffle);

  for (const sx of [-1, 1]) {
    const tie = makeRoundedBox(0.034 * s, headH * 0.44, 0.022 * s, trimMat, 0.008 * s, 1);
    tie.position.set(sx * (headW * 0.55), headH * 0.36, headD * 0.14);
    head.add(tie);
  }
}

function addFacetedHair(head: THREE.Group, headW: number, headH: number, headD: number, s: number, hairMat: THREE.Material, tousled = false): void {
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(headW * 0.57, 1), hairMat);
  crown.scale.set(1.05, 0.8, 1.04);
  crown.position.set(0, headH * 0.78, -0.012 * s);
  crown.castShadow = true;
  head.add(crown);

  const back = makeRoundedBox(headW * 1.07, headH * 0.72, headD * 0.38, hairMat, 0.036 * s, 2);
  back.position.set(0, headH * 0.56, -(headD * 0.38));
  head.add(back);

  const count = tousled ? 5 : 3;
  for (let i = 0; i < count; i++) {
    const frac = (i / (count - 1)) * 2 - 1;
    const lock = createHairLockMesh(
      {
        width: (tousled ? 0.075 : 0.09) * s,
        length: (tousled ? 0.155 + (i % 2) * 0.025 : 0.12) * s,
        thickness: 0.03 * s,
        curveX: frac * 0.02 * s,
        curveZ: 0.022 * s,
      },
      hairMat,
    );
    lock.position.set(frac * headW * 0.36, headH * 0.96, headD * 0.48);
    lock.rotation.z = -frac * 0.16;
    head.add(lock);
  }
}

/**
 * Factory for all 5 Modular Normal Town NPCs built on NPC_BASE_TALL (1.74m) & NPC_BASE_SHORT (1.62m)
 * with 4 muted highland fabric swatches & seeded variant hats/hair!
 */
export function buildTownNpc(
  id: NpcCastId,
  variant: NpcVariantConfig,
  anisotropy = 4,
): CharacterRigInstance {
  const swatch = getSwatch(variant.swatchId);
  const mats = createNpcSharedMaterials(swatch, variant.seed, anisotropy);

  const skinHex =
    id === 'NPC_TOWNSWOMAN' || id === 'NPC_SHUTTER_CITIZEN'
      ? '#ebd0b6'
      : id === 'NPC_LABORER'
        ? '#deb998'
        : '#e5c4a6';
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.86,
    metalness: 0.0,
    name: `Mat_Skin_${id}`,
  });

  if (id === 'NPC_VENDOR') {
    const faceCtrl = createCharacterFaceController(
      { archetype: 'vendor', skinHex, skinShadowHex: '#c89b79', browHex: '#3b2b20' },
      anisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({ map: faceCtrl.texture, roughness: 0.86, metalness: 0.0 });
    const rig = buildBaseBlockRig({
      id,
      targetHeightM: 1.74, // NPC_BASE_TALL
      defaultPropId: 'PROP_CRATE',
      defaultHandSide: 'left',
      blinkSeed: 21,
      torsoWidthMul: 1.04,
      rolledSleeves: true,
      skinMat,
      faceMat,
      faceController: faceCtrl,
      torsoMat: mats.linenShirt,
      sleeveUpperMat: mats.linenShirt,
      sleeveLowerMat: skinMat,
      gloveOrHandMat: skinMat,
      trouserMat: mats.primaryWool,
      bootLeatherMat: mats.leather,
      bootSoleMat: mats.bootSole,
      brassMat: mats.brass,
    });
    const { joints, dims } = rig;
    const s = dims.scale;

    // Heavy stallkeeper bib apron + waist tie + pocket (Sheet LD-105)
    const bib = makeRoundedBox(dims.torsoW * 0.78, dims.torsoH * 0.84, 0.026 * s, mats.canvasApron, 0.008 * s, 1, 'VendorApronBib');
    bib.position.set(0, dims.torsoH * 0.44, dims.torsoD * 0.5 + 0.011 * s);
    joints.torso.add(bib);

    const apronPocket = makeRoundedBox(dims.torsoW * 0.46, 0.11 * s, 0.018 * s, mats.primaryWool, 0.006 * s, 1);
    apronPocket.position.set(0, dims.torsoH * 0.24, dims.torsoD * 0.5 + 0.025 * s);
    joints.torso.add(apronPocket);

    const neckStrap = makeRoundedBox(dims.torsoW * 0.42, 0.024 * s, dims.torsoD + 0.032 * s, mats.leather, 0.005 * s, 1);
    neckStrap.position.set(0, dims.torsoH * 0.94, 0);
    joints.torso.add(neckStrap);

    const waistTie = makeRoundedBox(dims.torsoW + 0.028 * s, 0.045 * s, dims.torsoD + 0.032 * s, mats.canvasApron, 0.008 * s, 1);
    waistTie.position.set(0, dims.torsoH * 0.08, 0);
    joints.torso.add(waistTie);

    // Apron front skirt flap
    const apronSkirt = makeRoundedBox(dims.torsoW * 0.44, 0.26 * s, 0.022 * s, mats.canvasApron, 0.008 * s, 1);
    apronSkirt.position.set(0, -0.12 * s, 0);
    joints.skirtFrontL.add(apronSkirt);
    const apronSkirtR = makeRoundedBox(dims.torsoW * 0.44, 0.26 * s, 0.022 * s, mats.canvasApron, 0.008 * s, 1);
    apronSkirtR.position.set(0, -0.12 * s, 0);
    joints.skirtFrontR.add(apronSkirtR);

    addFacetedHair(joints.head, dims.headW, dims.headH, dims.headD, s, mats.hairMat, false);
    if (variant.hatVariant !== 2) {
      addNewsboyCap(joints.head, dims.headW, dims.headH, dims.headD, s, mats.primaryWool, mats.leather);
    }

    finalizeCharacterGrounding(rig, 1.74);
    return rig;
  }

  if (id === 'NPC_TOWNSMAN') {
    const faceCtrl = createCharacterFaceController(
      { archetype: 'townsman', skinHex, skinShadowHex: '#c69a78', browHex: '#2c221b' },
      anisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({ map: faceCtrl.texture, roughness: 0.86, metalness: 0.0 });
    const darkHatMat = new THREE.MeshStandardMaterial({ color: '#272a2f', roughness: 0.84, metalness: 0.0, name: 'Mat_BowlerFelt' });
    const rig = buildBaseBlockRig({
      id,
      targetHeightM: 1.74, // NPC_BASE_TALL
      defaultPropId: null,
      defaultHandSide: 'none',
      blinkSeed: 22,
      torsoWidthMul: 1.02,
      skinMat,
      faceMat,
      faceController: faceCtrl,
      torsoMat: mats.primaryWool,
      sleeveUpperMat: mats.primaryWool,
      sleeveLowerMat: mats.primaryWool,
      gloveOrHandMat: skinMat,
      trouserMat: mats.darkTrouser,
      bootLeatherMat: mats.leather,
      bootSoleMat: mats.bootSole,
      brassMat: mats.brass,
    });
    const { joints, dims } = rig;
    const s = dims.scale;

    // Crisp shirt V-front, necktie, tailored lapels & brass coat buttons (Sheet LD-105)
    const shirtV = makeRoundedBox(dims.torsoW * 0.28, dims.torsoH * 0.36, 0.022 * s, mats.linenShirt, 0.006 * s, 1);
    shirtV.position.set(0, dims.torsoH * 0.8, dims.torsoD * 0.5 + 0.006 * s);
    joints.torso.add(shirtV);

    const tie = makeRoundedBox(0.036 * s, dims.torsoH * 0.32, 0.016 * s, darkHatMat, 0.004 * s, 1);
    tie.position.set(0, dims.torsoH * 0.78, dims.torsoD * 0.5 + 0.016 * s);
    joints.torso.add(tie);

    for (const sx of [-1, 1]) {
      const lapel = makeRoundedBox(0.072 * s, dims.torsoH * 0.44, 0.022 * s, mats.primaryWool, 0.006 * s, 1);
      lapel.position.set(sx * dims.torsoW * 0.16, dims.torsoH * 0.74, dims.torsoD * 0.5 + 0.012 * s);
      lapel.rotation.z = -sx * 0.24;
      joints.torso.add(lapel);
    }

    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.01 * s, 8), mats.brass);
      btn.rotation.x = Math.PI * 0.5;
      btn.position.set(0.025 * s, dims.torsoH * (0.22 + i * 0.14), dims.torsoD * 0.5 + 0.014 * s);
      joints.torso.add(btn);
    }

    attachCoatSkirt(rig, mats.primaryWool, 0.24 * s, false);
    addFacetedHair(joints.head, dims.headW, dims.headH, dims.headD, s, mats.hairMat, false);
    if (variant.hatVariant === 1) {
      addNewsboyCap(joints.head, dims.headW, dims.headH, dims.headD, s, mats.primaryWool, mats.leather);
    } else {
      addBowlerHat(joints.head, dims.headW, dims.headH, dims.headD, s, darkHatMat, mats.primaryWool);
    }

    finalizeCharacterGrounding(rig, 1.74);
    return rig;
  }

  if (id === 'NPC_TOWNSWOMAN') {
    const faceCtrl = createCharacterFaceController(
      { archetype: 'townswoman', skinHex, skinShadowHex: '#d2a584', browHex: '#3e2d22' },
      anisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({ map: faceCtrl.texture, roughness: 0.86, metalness: 0.0 });
    const rig = buildBaseBlockRig({
      id,
      targetHeightM: 1.62, // NPC_BASE_SHORT
      defaultPropId: 'PROP_BASKET',
      defaultHandSide: 'left',
      blinkSeed: 23,
      torsoWidthMul: 0.94,
      armWidthMul: 0.9,
      skinMat,
      faceMat,
      faceController: faceCtrl,
      torsoMat: mats.primaryWool,
      sleeveUpperMat: mats.primaryWool,
      sleeveLowerMat: mats.primaryWool,
      gloveOrHandMat: skinMat,
      trouserMat: mats.primaryWool,
      bootLeatherMat: mats.leather,
      bootSoleMat: mats.bootSole,
      brassMat: mats.brass,
      fullDressSkirt: true,
    });
    const { joints, dims } = rig;
    const s = dims.scale;

    // Knotted highland knit shoulder shawl (Sheet LD-105)
    const shawlCape = makeRoundedBox(dims.torsoW * 1.12, dims.torsoH * 0.34, dims.torsoD * 1.18, mats.knitWrap, 0.032 * s, 2, 'TownswomanShawl');
    shawlCape.position.set(0, dims.torsoH * 0.84, 0);
    joints.torso.add(shawlCape);

    const shawlKnot = makeRoundedBox(0.088 * s, 0.072 * s, 0.044 * s, mats.knitWrap, 0.02 * s, 2);
    shawlKnot.position.set(0, dims.torsoH * 0.72, dims.torsoD * 0.5 + 0.024 * s);
    joints.torso.add(shawlKnot);

    // Tidy waist apron & full articulated wool skirt
    const waistBand = makeRoundedBox(dims.torsoW + 0.026 * s, 0.044 * s, dims.torsoD + 0.028 * s, mats.canvasApron, 0.008 * s, 1);
    waistBand.position.set(0, dims.torsoH * 0.08, 0);
    joints.torso.add(waistBand);

    attachCoatSkirt(rig, mats.primaryWool, 0.44 * s, true);

    // Bright linen apron panel layered cleanly on front skirt
    for (const sk of [joints.skirtFrontL, joints.skirtFrontR]) {
      const apronFront = makeRoundedBox(dims.torsoW * 0.4, 0.36 * s, 0.016 * s, mats.canvasApron, 0.006 * s, 1);
      apronFront.position.set(0, -0.18 * s, 0.015 * s);
      sk.add(apronFront);
    }

    addFacetedHair(joints.head, dims.headW, dims.headH, dims.headD, s, mats.hairMat, false);
    if (variant.hatVariant !== 2) {
      addHighlandBonnet(joints.head, dims.headW, dims.headH, dims.headD, s, mats.linenShirt, mats.knitWrap);
    } else {
      // Tidy low bun when bonnet variant is off
      const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(dims.headW * 0.25, 1), mats.hairMat);
      bun.position.set(0, dims.headH * 0.46, -(dims.headD * 0.56));
      bun.castShadow = true;
      joints.head.add(bun);
    }

    finalizeCharacterGrounding(rig, 1.62);
    return rig;
  }

  if (id === 'NPC_LABORER') {
    const faceCtrl = createCharacterFaceController(
      { archetype: 'laborer', skinHex, skinShadowHex: '#be9170', browHex: '#2f241c' },
      anisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({ map: faceCtrl.texture, roughness: 0.86, metalness: 0.0 });
    const rig = buildBaseBlockRig({
      id,
      targetHeightM: 1.74, // NPC_BASE_TALL
      defaultPropId: 'PROP_BROOM',
      defaultHandSide: 'right',
      blinkSeed: 24,
      torsoWidthMul: 1.04,
      rolledSleeves: true,
      skinMat,
      faceMat,
      faceController: faceCtrl,
      torsoMat: mats.linenShirt,
      sleeveUpperMat: mats.linenShirt,
      sleeveLowerMat: skinMat,
      gloveOrHandMat: skinMat,
      trouserMat: mats.primaryWool,
      bootLeatherMat: mats.leather,
      bootSoleMat: mats.bootSole,
      brassMat: mats.brass,
    });
    const { joints, dims } = rig;
    const s = dims.scale;

    // Open work shirt collar + leather suspenders + brass clips + work belt (Sheet LD-105)
    for (const sx of [-1, 1]) {
      const suspFront = makeRoundedBox(0.036 * s, dims.torsoH * 0.92, 0.018 * s, mats.leather, 0.005 * s, 1, 'LaborerSuspender');
      suspFront.position.set(sx * dims.torsoW * 0.25, dims.torsoH * 0.5, dims.torsoD * 0.5 + 0.009 * s);
      joints.torso.add(suspFront);

      const suspBack = makeRoundedBox(0.036 * s, dims.torsoH * 0.92, 0.018 * s, mats.leather, 0.005 * s, 1);
      suspBack.position.set(sx * dims.torsoW * 0.25, dims.torsoH * 0.5, -(dims.torsoD * 0.5 + 0.009 * s));
      joints.torso.add(suspBack);

      const clip = makeRoundedBox(0.042 * s, 0.03 * s, 0.022 * s, mats.brass, 0.004 * s, 1);
      clip.position.set(sx * dims.torsoW * 0.25, dims.torsoH * 0.14, dims.torsoD * 0.5 + 0.011 * s);
      joints.torso.add(clip);
    }

    const workBelt = makeRoundedBox(dims.torsoW + 0.026 * s, 0.052 * s, dims.torsoD + 0.028 * s, mats.leather, 0.008 * s, 1);
    workBelt.position.set(0, dims.torsoH * 0.07, 0);
    joints.torso.add(workBelt);

    const buckle = makeRoundedBox(0.062 * s, 0.058 * s, 0.02 * s, mats.brass, 0.005 * s, 1);
    buckle.position.set(0, dims.torsoH * 0.07, dims.torsoD * 0.5 + 0.014 * s);
    joints.torso.add(buckle);

    addFacetedHair(joints.head, dims.headW, dims.headH, dims.headD, s, mats.hairMat, true);
    if (variant.hatVariant === 1) {
      addNewsboyCap(joints.head, dims.headW, dims.headH, dims.headD, s, mats.primaryWool, mats.leather);
    }

    finalizeCharacterGrounding(rig, 1.74);
    return rig;
  }

  // NPC_SHUTTER_CITIZEN (Dusk Lockdown upper-window watcher, NPC_BASE_SHORT 1.62m)
  const faceCtrl = createCharacterFaceController(
    { archetype: 'shutter', skinHex, skinShadowHex: '#cca07e', browHex: '#352a24' },
    anisotropy,
  );
  const faceMat = new THREE.MeshStandardMaterial({ map: faceCtrl.texture, roughness: 0.86, metalness: 0.0 });
  const rig = buildBaseBlockRig({
    id,
    targetHeightM: 1.62, // NPC_BASE_SHORT
    defaultPropId: 'PROP_LANTERN',
    defaultHandSide: 'left',
    hunchBias: 0.16,
    blinkSeed: 25,
    torsoWidthMul: 0.96,
    armWidthMul: 0.92,
    skinMat,
    faceMat,
    faceController: faceCtrl,
    torsoMat: mats.primaryWool,
    sleeveUpperMat: mats.primaryWool,
    sleeveLowerMat: mats.primaryWool,
    gloveOrHandMat: skinMat,
    trouserMat: mats.darkTrouser,
    bootLeatherMat: mats.leather,
    bootSoleMat: mats.bootSole,
    brassMat: mats.brass,
  });
  const { joints, dims } = rig;
  const s = dims.scale;

  // Buttoned dusk wool cardigan + warm knit collar wrap + hem skirt
  const cardiganPlacket = makeRoundedBox(0.058 * s, dims.torsoH * 0.94, 0.02 * s, mats.knitWrap, 0.006 * s, 1);
  cardiganPlacket.position.set(0, dims.torsoH * 0.48, dims.torsoD * 0.5 + 0.008 * s);
  joints.torso.add(cardiganPlacket);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.01 * s, 0.01 * s, 0.01 * s, 8), mats.brass);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(0, dims.torsoH * (0.2 + i * 0.18), dims.torsoD * 0.5 + 0.019 * s);
    joints.torso.add(btn);
  }

  const collarWrap = new THREE.Mesh(new THREE.TorusGeometry(0.145 * s, 0.042 * s, 10, 20), mats.knitWrap);
  collarWrap.rotation.x = Math.PI * 0.5;
  collarWrap.position.set(0, dims.torsoH * 0.96, 0.008 * s);
  collarWrap.castShadow = true;
  joints.torso.add(collarWrap);

  attachCoatSkirt(rig, mats.primaryWool, 0.28 * s, false);
  addFacetedHair(joints.head, dims.headW, dims.headH, dims.headD, s, mats.hairMat, false);
  if (variant.hatVariant === 1) {
    addHighlandBonnet(joints.head, dims.headW, dims.headH, dims.headD, s, mats.linenShirt, mats.knitWrap);
  } else if (variant.hatVariant === 2) {
    addNewsboyCap(joints.head, dims.headW, dims.headH, dims.headD, s, mats.primaryWool, mats.leather);
  }

  finalizeCharacterGrounding(rig, 1.62);
  return rig;
}
