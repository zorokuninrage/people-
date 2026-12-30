import * as THREE from 'three';
import {
  createCharacterFaceController,
  createContactShadowPlane,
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
import { PoseMode } from '../types/character';

export interface KazeVehicleInstance {
  id: 'CHAR_KAZE';
  root: THREE.Group;
  contactShadow: THREE.Mesh;
  steerGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  chassisGroup: THREE.Group;
  headlightGlow: THREE.PointLight;
  updateAnimation: (poseMode: PoseMode, timeSec: number) => void;
  resetBindPose: () => void;
  dispose: () => void;
}

/**
 * Builds PINO (CHAR_PINO, 1.72m) — Faithful recreation of the user's GitHub `sensei63449-glitch/pino-`
 * traveler rig built on the shared studio BlockRig skeleton so Pino supports every pose, surface-flush
 * prop socket, lineup, and clean Blender .glb export:
 * - Weathered teal-slate expedition parka (#52737c / #426069 / #2f474f / #70939c) with folded hood cowl
 * - Warm dark-brown knitted muffler scarf (#433831) with hanging chest tail
 * - Canvas expedition backpack (#ab9677) with strapped rolled bedroll (#bfb398) & brass buckles
 * - Sculpted faceted dark charcoal-espresso hair + signature crown ahoge cowlick
 * - Calm expressive protagonist anime face
 */
export function buildPino(anisotropy = 4): CharacterRigInstance {
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#e8c5a2',
    roughness: 0.86,
    metalness: 0.0,
    name: 'Mat_PinoSkin',
  });
  const faceCtrl = createCharacterFaceController(
    {
      archetype: 'pino',
      skinHex: '#e8c5a2',
      skinShadowHex: '#cfa17d',
      browHex: '#241e1b',
    },
    anisotropy,
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceCtrl.texture,
    roughness: 0.86,
    metalness: 0.0,
    name: 'Mat_PinoFace',
  });

  const parkaMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#52737c',
      midHex: '#426069',
      darkHex: '#2f474f',
      highlightHex: '#70939c',
      seed: 1101,
      anisotropy,
      repeat: 1.6,
    }),
    { roughness: 0.86, metalness: 0.0, normalScale: 0.85, name: 'Mat_PinoParka' },
  );
  const parkaTrimMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#3b545d',
      midHex: '#2f454d',
      darkHex: '#1f2e34',
      highlightHex: '#52707a',
      seed: 1102,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.78, name: 'Mat_PinoParkaTrim' },
  );
  const scarfMat = makeStandardMaterial(createKnitWoolSet('#433831', '#2c231e', 1103, anisotropy), {
    roughness: 0.92,
    metalness: 0.0,
    normalScale: 0.95,
    name: 'Mat_PinoMufflerScarf',
  });
  const trouserMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#2c3037',
      midHex: '#23272d',
      darkHex: '#16191d',
      highlightHex: '#3f454f',
      seed: 1104,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.78, name: 'Mat_PinoTrousers' },
  );
  const canvasMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#ab9677',
      midHex: '#937f63',
      darkHex: '#6c5c46',
      highlightHex: '#c6b496',
      seed: 1105,
      anisotropy,
      repeat: 1.7,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.85, name: 'Mat_PinoBackpackCanvas' },
  );
  const bedrollMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#bfb398',
      midHex: '#a89c82',
      darkHex: '#7d725d',
      highlightHex: '#d8ceb6',
      seed: 1106,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.78, name: 'Mat_PinoBedroll' },
  );
  const leatherMat = makeStandardMaterial(createLeatherPbrSet('#66452f', '#3d2719', 1107, anisotropy), {
    roughness: 0.52,
    metalness: 0.0,
    normalScale: 0.65,
    name: 'Mat_PinoLeather',
  });
  const bootMat = makeStandardMaterial(createLeatherPbrSet('#573927', '#332014', 1108, anisotropy), {
    roughness: 0.5,
    metalness: 0.0,
    normalScale: 0.65,
    name: 'Mat_PinoBoots',
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#1e1916',
    roughness: 0.88,
    metalness: 0.0,
    name: 'Mat_PinoBootSole',
  });
  const brassMat = makeStandardMaterial(createMetalPbrSet('#c59d49', '#7d5f24', 1109, anisotropy), {
    roughness: 0.3,
    metalness: 0.88,
    normalScale: 0.35,
    name: 'Mat_PinoBrass',
  });
  const hairMat = makeStandardMaterial(createHairPbrSet('#232024', '#131114', 1110, anisotropy, '#443f48'), {
    roughness: 0.8,
    metalness: 0.0,
    normalScale: 0.88,
    name: 'Mat_PinoHair',
  });

  const rig = buildBaseBlockRig({
    id: 'CHAR_PINO',
    targetHeightM: 1.72,
    defaultPropId: 'PROP_LANTERN',
    defaultHandSide: 'left',
    blinkSeed: 1,
    torsoWidthMul: 0.98,
    torsoDepthMul: 1.0,
    armWidthMul: 0.95,
    skinMat,
    faceMat,
    faceController: faceCtrl,
    torsoMat: parkaMat,
    sleeveUpperMat: parkaMat,
    sleeveLowerMat: parkaMat,
    gloveOrHandMat: skinMat,
    trouserMat,
    bootLeatherMat: bootMat,
    bootSoleMat: soleMat,
    brassMat,
  });

  const { joints, dims } = rig;
  const s = dims.scale;
  const { torsoW, torsoH, torsoD, headW, headH, headD, armW } = dims;

  // 1. Parka outer jacket shell: storm placket, chest welt pockets, shoulder yoke & sleeve cuffs
  const frontPlacket = makeRoundedBox(0.068 * s, torsoH * 0.96, 0.022 * s, parkaTrimMat, 0.008 * s, 1, 'ParkaPlacket');
  frontPlacket.position.set(0, torsoH * 0.49, torsoD * 0.5 + 0.009 * s);
  joints.torso.add(frontPlacket);

  // 4 oxidized brass parka snap toggles down storm placket
  for (let i = 0; i < 4; i++) {
    const toggle = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.012 * s, 8), brassMat);
    toggle.rotation.x = Math.PI * 0.5;
    toggle.position.set(0, torsoH * (0.22 + i * 0.19), torsoD * 0.5 + 0.021 * s);
    joints.torso.add(toggle);
  }

  // Twin side parka pockets + chest map pocket
  for (const sx of [-1, 1]) {
    const pocket = makeRoundedBox(0.125 * s, 0.12 * s, 0.026 * s, parkaTrimMat, 0.009 * s, 1);
    pocket.position.set(sx * torsoW * 0.28, torsoH * 0.22, torsoD * 0.5 + 0.011 * s);
    joints.torso.add(pocket);

    const flap = makeRoundedBox(0.132 * s, 0.032 * s, 0.03 * s, parkaMat, 0.006 * s, 1);
    flap.position.set(sx * torsoW * 0.28, torsoH * 0.285, torsoD * 0.5 + 0.013 * s);
    joints.torso.add(flap);
  }

  // Parka waist belt with brass buckle & leather side pouch
  const belt = makeRoundedBox(torsoW + 0.028 * s, 0.056 * s, torsoD + 0.03 * s, leatherMat, 0.01 * s, 1, 'PinoBelt');
  belt.position.set(0, torsoH * 0.08, 0);
  joints.torso.add(belt);

  const buckle = makeRoundedBox(0.068 * s, 0.066 * s, 0.022 * s, brassMat, 0.006 * s, 1, 'PinoBuckle');
  buckle.position.set(0, torsoH * 0.08, torsoD * 0.5 + 0.014 * s);
  joints.torso.add(buckle);

  // Turned-back parka sleeve cuffs
  for (const elbow of [joints.elbowL, joints.elbowR]) {
    const cuff = makeRoundedBox(armW * 1.06, 0.056 * s, armW * 1.08, parkaTrimMat, 0.012 * s, 1);
    cuff.position.set(0, -dims.forearmLen * 0.8, 0);
    elbow.add(cuff);
  }

  // Articulated parka hem skirts (flush with waist)
  const skirtH = 0.21 * s;
  const skirtT = 0.024 * s;
  const sFL = makeRoundedBox(torsoW * 0.46, skirtH, skirtT, parkaMat, 0.008 * s, 1);
  sFL.position.set(0, -skirtH * 0.46, 0);
  joints.skirtFrontL.add(sFL);

  const sFR = makeRoundedBox(torsoW * 0.46, skirtH, skirtT, parkaMat, 0.008 * s, 1);
  sFR.position.set(0, -skirtH * 0.46, 0);
  joints.skirtFrontR.add(sFR);

  const sBack = makeRoundedBox(torsoW * 0.98, skirtH, skirtT, parkaMat, 0.008 * s, 1);
  sBack.position.set(0, -skirtH * 0.46, 0);
  joints.skirtBack.add(sBack);

  const sSL = makeRoundedBox(skirtT, skirtH, torsoD * 0.94, parkaMat, 0.008 * s, 1);
  sSL.position.set(0, -skirtH * 0.46, 0);
  joints.skirtSideL.add(sSL);

  const sSR = makeRoundedBox(skirtT, skirtH, torsoD * 0.94, parkaMat, 0.008 * s, 1);
  sSR.position.set(0, -skirtH * 0.46, 0);
  joints.skirtSideR.add(sSR);

  // 2. Draped folded parka hood cowl resting behind neck/shoulders
  const hoodCowl = makeRoundedBox(torsoW * 0.68, 0.14 * s, 0.145 * s, parkaTrimMat, 0.036 * s, 2, 'ParkaHoodCowl');
  hoodCowl.position.set(0, torsoH * 0.94, -(torsoD * 0.42 + 0.04 * s));
  hoodCowl.rotation.x = 0.24;
  joints.torso.add(hoodCowl);

  const hoodRim = makeRoundedBox(torsoW * 0.62, 0.068 * s, 0.11 * s, parkaMat, 0.024 * s, 2);
  hoodRim.position.set(0, torsoH * 0.99, -(torsoD * 0.36 + 0.015 * s));
  joints.torso.add(hoodRim);

  // 3. Warm dark-brown knitted muffler scarf wrapped cleanly around collar + hanging front tail
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.142 * s, 0.046 * s, 10, 20), scarfMat);
  scarfRing.rotation.x = Math.PI * 0.5;
  scarfRing.scale.set(1.08, 0.92, 0.88);
  scarfRing.position.set(0, torsoH * 0.99, 0.01 * s);
  scarfRing.castShadow = true;
  scarfRing.name = 'PinoScarfCollar';
  joints.torso.add(scarfRing);

  const scarfTail = makeRoundedBox(0.088 * s, 0.21 * s, 0.026 * s, scarfMat, 0.01 * s, 1, 'PinoScarfTail');
  scarfTail.position.set(torsoW * 0.14, torsoH * 0.78, torsoD * 0.5 + 0.024 * s);
  scarfTail.rotation.z = 0.08;
  joints.torso.add(scarfTail);

  // 4. Expedition Canvas Backpack + Rolled Bedroll + Shoulder Straps + Brass Buckles
  const packGroup = new THREE.Group();
  packGroup.name = 'PinoBackpack';
  packGroup.position.set(0, torsoH * 0.48, -(torsoD * 0.5 + 0.105 * s));
  joints.torso.add(packGroup);

  const packMain = makeRoundedBox(0.32 * s, 0.36 * s, 0.18 * s, canvasMat, 0.032 * s, 2, 'BackpackBody');
  packGroup.add(packMain);

  const packFlap = makeRoundedBox(0.335 * s, 0.11 * s, 0.195 * s, canvasMat, 0.024 * s, 2, 'BackpackFlap');
  packFlap.position.set(0, 0.145 * s, 0.005 * s);
  packGroup.add(packFlap);

  // Rolled canvas bedroll strapped cleanly atop the pack
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * s, 0.062 * s, 0.36 * s, 14), bedrollMat);
  bedroll.rotation.z = Math.PI * 0.5;
  bedroll.position.set(0, 0.225 * s, -0.005 * s);
  bedroll.castShadow = true;
  bedroll.receiveShadow = true;
  bedroll.name = 'BackpackBedroll';
  packGroup.add(bedroll);

  // Leather pack straps + brass buckles
  for (const sx of [-1, 1]) {
    const strap = makeRoundedBox(0.032 * s, 0.38 * s, 0.02 * s, leatherMat, 0.005 * s, 1);
    strap.position.set(sx * 0.092 * s, 0.04 * s, -0.092 * s);
    packGroup.add(strap);

    const pBuckle = makeRoundedBox(0.04 * s, 0.034 * s, 0.024 * s, brassMat, 0.004 * s, 1);
    pBuckle.position.set(sx * 0.092 * s, 0.05 * s, -0.095 * s);
    packGroup.add(pBuckle);

    // Shoulder harness straps wrapping over chest
    const chestStrap = makeRoundedBox(0.042 * s, torsoH * 0.88, 0.022 * s, leatherMat, 0.006 * s, 1);
    chestStrap.position.set(sx * torsoW * 0.31, torsoH * 0.52, torsoD * 0.5 + 0.01 * s);
    joints.torso.add(chestStrap);

    const topHarness = makeRoundedBox(0.042 * s, 0.022 * s, torsoD + 0.03 * s, leatherMat, 0.005 * s, 1);
    topHarness.position.set(sx * torsoW * 0.31, torsoH + 0.006 * s, 0);
    joints.torso.add(topHarness);
  }

  // 5. Sculpted Pino Faceted Hair Shell + Flowing Side/Front Bangs + Signature Crown Ahoge
  const hairGroup = new THREE.Group();
  hairGroup.name = 'PinoHair';
  joints.head.add(hairGroup);

  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(headW * 0.58, 1), hairMat);
  crown.scale.set(1.06, 0.82, 1.04);
  crown.position.set(0, headH * 0.78, -0.014 * s);
  crown.castShadow = true;
  hairGroup.add(crown);

  const backVolume = makeRoundedBox(headW * 1.09, headH * 0.76, headD * 0.42, hairMat, 0.042 * s, 2);
  backVolume.position.set(0, headH * 0.54, -(headD * 0.38));
  hairGroup.add(backVolume);

  // Layered side-swept bangs framing forehead (leaves eyes 100% clear)
  const bangSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-0.125, 0.96, 0.49, 0.088, 0.165, -0.028, 0.16],
    [-0.052, 0.98, 0.51, 0.095, 0.145, 0.014, 0.08],
    [0.032, 0.98, 0.51, 0.098, 0.155, 0.022, -0.08],
    [0.118, 0.95, 0.49, 0.086, 0.175, 0.028, -0.18],
  ];
  for (const [bx, by, bz, bw, bl, cx, rz] of bangSpecs) {
    const lock = createHairLockMesh(
      { width: bw * s, length: bl * s, thickness: 0.032 * s, curveX: cx * s, curveZ: 0.026 * s },
      hairMat,
    );
    lock.position.set(bx * s, headH * by, headD * bz);
    lock.rotation.set(-0.08, 0, rz);
    hairGroup.add(lock);
  }

  // Side temple locks & back nape locks
  for (const sx of [-1, 1]) {
    const sideLock = createHairLockMesh(
      { width: 0.085 * s, length: 0.24 * s, thickness: 0.038 * s, curveX: -sx * 0.018 * s, curveZ: 0.012 * s },
      hairMat,
    );
    sideLock.position.set(sx * (headW * 0.51), headH * 0.88, headD * 0.12);
    sideLock.rotation.y = sx * Math.PI * 0.42;
    hairGroup.add(sideLock);
  }

  for (let i = -2; i <= 2; i++) {
    const backLock = createHairLockMesh(
      { width: 0.088 * s, length: 0.24 * s, thickness: 0.04 * s, curveX: i * 0.01 * s, curveZ: -0.02 * s },
      hairMat,
    );
    backLock.position.set(i * 0.068 * s, headH * 0.82, -(headD * 0.5));
    backLock.rotation.set(0.14, 0, 0);
    hairGroup.add(backLock);
  }

  // Signature Pino crown ahoge cowlick curving playfully upward
  const ahogeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01 * s, headH * 1.03, 0.01 * s),
    new THREE.Vector3(0.035 * s, headH * 1.15, 0.025 * s),
    new THREE.Vector3(0.085 * s, headH * 1.19, 0.015 * s),
  ]);
  const ahoge = new THREE.Mesh(new THREE.TubeGeometry(ahogeCurve, 10, 0.012 * s, 6, false), hairMat);
  ahoge.castShadow = true;
  ahoge.name = 'PinoAhoge';
  hairGroup.add(ahoge);

  finalizeCharacterGrounding(rig, 1.72);
  return rig;
}

/**
 * Builds KAZE (CHAR_KAZE, 1.16m tall x 2.15m long) — Vintage Expedition Scrambler Motorcycle
 * faithfully adapted from user's GitHub `sensei63449-glitch/pino-` (`src/cast/expeditionBike.ts`):
 * - 100% MeshStandardMaterial (Blender Principled BSDF compatible), strictly grounded minY = 0.00m,
 *   facing +Z, zero negative scale mirroring, articulated steering & spinning knobby wheels.
 */
export function buildKaze(anisotropy = 4): KazeVehicleInstance {
  const root = new THREE.Group();
  root.name = 'CHAR_KAZE';

  const creamPaintMat = new THREE.MeshStandardMaterial({
    color: '#dfd6c3',
    roughness: 0.42,
    metalness: 0.08,
    name: 'Mat_KazeCreamEnamel',
  });
  const terracottaStripeMat = new THREE.MeshStandardMaterial({
    color: '#c25835',
    roughness: 0.48,
    metalness: 0.05,
    name: 'Mat_KazeTerracottaStripe',
  });
  const crimsonAccentMat = new THREE.MeshStandardMaterial({
    color: '#b83c2c',
    roughness: 0.46,
    metalness: 0.06,
    name: 'Mat_KazeCrimsonAccent',
  });
  const frameDarkMat = makeStandardMaterial(createMetalPbrSet('#2c3036', '#181b1f', 1201, anisotropy), {
    roughness: 0.45,
    metalness: 0.72,
    normalScale: 0.35,
    name: 'Mat_KazeFrameSteel',
  });
  const engineIronMat = makeStandardMaterial(createMetalPbrSet('#636972', '#3a3f46', 1202, anisotropy), {
    roughness: 0.42,
    metalness: 0.82,
    normalScale: 0.55,
    name: 'Mat_KazeCastIron',
  });
  const chromeExhaustMat = makeStandardMaterial(createMetalPbrSet('#b2b8bf', '#7c828a', 1203, anisotropy), {
    roughness: 0.28,
    metalness: 0.9,
    normalScale: 0.25,
    name: 'Mat_KazeBrushedExhaust',
  });
  const brassMat = makeStandardMaterial(createMetalPbrSet('#c29a47', '#7b5e24', 1204, anisotropy), {
    roughness: 0.3,
    metalness: 0.88,
    normalScale: 0.3,
    name: 'Mat_KazeBrass',
  });
  const rubberTireMat = new THREE.MeshStandardMaterial({
    color: '#232629',
    roughness: 0.9,
    metalness: 0.0,
    name: 'Mat_KazeTireRubber',
  });
  const leatherSeatMat = makeStandardMaterial(createLeatherPbrSet('#7c4c2f', '#4b2c1a', 1205, anisotropy), {
    roughness: 0.54,
    metalness: 0.0,
    normalScale: 0.65,
    name: 'Mat_KazeLeatherSeat',
  });
  const canvasPannierMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#ab9676',
      midHex: '#927e62',
      darkHex: '#6c5c46',
      highlightHex: '#c6b496',
      seed: 1206,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.88, metalness: 0.0, normalScale: 0.85, name: 'Mat_KazeCanvasPannier' },
  );
  const bedrollMat = makeStandardMaterial(
    createWeatheredFabricSet({
      baseHex: '#bdb093',
      midHex: '#a4987d',
      darkHex: '#7a705b',
      highlightHex: '#d5c9af',
      seed: 1207,
      anisotropy,
      repeat: 1.8,
    }),
    { roughness: 0.9, metalness: 0.0, normalScale: 0.78, name: 'Mat_KazeBedroll' },
  );
  const headlampLensMat = new THREE.MeshStandardMaterial({
    color: '#fff5d8',
    emissive: new THREE.Color('#ffda96'),
    emissiveIntensity: 1.65,
    roughness: 0.22,
    metalness: 0.0,
    name: 'Mat_KazeHeadlampLens',
  });
  const tailLampMat = new THREE.MeshStandardMaterial({
    color: '#b83c2c',
    emissive: new THREE.Color('#8f2418'),
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.0,
    name: 'Mat_KazeTailLamp',
  });

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'KAZE_CHASSIS';
  root.add(chassisGroup);

  const wheelR = 0.33;
  const frontZ = 0.72;
  const rearZ = -0.68;

  // Helper: Knobby spoked scrambler wheel (facing +Z, axle along X)
  const buildKnobbyWheel = (name: string): THREE.Group => {
    const wg = new THREE.Group();
    wg.name = name;

    const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.055, 0.064, 12, 28), rubberTireMat);
    tire.rotation.y = Math.PI * 0.5;
    tire.castShadow = true;
    tire.receiveShadow = true;
    wg.add(tire);

    // Knobby expedition tread lugs
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const lug = makeRoundedBox(0.118, 0.028, 0.044, rubberTireMat, 0.005, 1);
      lug.position.set(0, Math.cos(ang) * (wheelR - 0.008), Math.sin(ang) * (wheelR - 0.008));
      lug.rotation.x = ang;
      wg.add(lug);
    }

    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.11, 0.02, 10, 24), chromeExhaustMat);
    rim.rotation.y = Math.PI * 0.5;
    wg.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.13, 14), engineIronMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.castShadow = true;
    wg.add(hub);

    // 10 crisp steel spokes
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, (wheelR - 0.11) * 1.95, 6), chromeExhaustMat);
      spoke.rotation.x = ang;
      wg.add(spoke);
    }
    return wg;
  };

  // Rear wheel & swingarm
  const rearWheel = buildKnobbyWheel('KAZE_WHEEL_REAR');
  rearWheel.position.set(0, wheelR, rearZ);
  chassisGroup.add(rearWheel);

  for (const sx of [-1, 1]) {
    const swingarm = makeRoundedBox(0.032, 0.046, 0.54, frameDarkMat, 0.008, 1);
    swingarm.position.set(sx * 0.105, wheelR + 0.02, rearZ + 0.26);
    chassisGroup.add(swingarm);

    // Twin coiled rear shock absorbers
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 10), chromeExhaustMat);
    shock.position.set(sx * 0.12, wheelR + 0.18, rearZ + 0.1);
    shock.rotation.x = 0.28;
    chassisGroup.add(shock);
  }

  // Tubular cradle frame & cast-iron finned engine block
  const engineBlock = makeRoundedBox(0.24, 0.28, 0.34, engineIronMat, 0.024, 2, 'KazeEngineBlock');
  engineBlock.position.set(0, 0.44, -0.02);
  chassisGroup.add(engineBlock);

  // Air-cooled cylinder barrel + cooling fins
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.24, 14), engineIronMat);
  cylinder.position.set(0, 0.62, 0.05);
  cylinder.rotation.x = 0.16;
  cylinder.castShadow = true;
  chassisGroup.add(cylinder);

  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.012, 14), frameDarkMat);
    fin.position.set(0, 0.54 + f * 0.036, 0.04 + f * 0.006);
    fin.rotation.x = 0.16;
    chassisGroup.add(fin);
  }

  // Twin side crankcases & brass oil cap
  for (const sx of [-1, 1]) {
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.055, 14), chromeExhaustMat);
    crank.rotation.z = Math.PI * 0.5;
    crank.position.set(sx * 0.135, 0.38, -0.03);
    chassisGroup.add(crank);
  }

  // High-mount scrambler exhaust pipe along right (-X) side
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, 0.62, 0.16),
    new THREE.Vector3(-0.17, 0.48, 0.24),
    new THREE.Vector3(-0.185, 0.36, -0.08),
    new THREE.Vector3(-0.175, 0.44, -0.58),
    new THREE.Vector3(-0.165, 0.52, -0.84),
  ]);
  const exhaust = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 22, 0.026, 10, false), chromeExhaustMat);
  exhaust.castShadow = true;
  exhaust.name = 'KazeExhaust';
  chassisGroup.add(exhaust);

  // Vintage Cream Teardrop Fuel Tank with Terracotta & Crimson Racing Stripes
  const tankMain = makeRoundedBox(0.32, 0.22, 0.52, creamPaintMat, 0.072, 2, 'KazeFuelTank');
  tankMain.position.set(0, 0.84, 0.18);
  tankMain.rotation.x = -0.08;
  chassisGroup.add(tankMain);

  const stripeCenter = makeRoundedBox(0.33, 0.054, 0.44, terracottaStripeMat, 0.014, 1, 'KazeTankStripe');
  stripeCenter.position.set(0, 0.845, 0.18);
  stripeCenter.rotation.x = -0.08;
  chassisGroup.add(stripeCenter);

  const stripeAccent = makeRoundedBox(0.334, 0.018, 0.44, crimsonAccentMat, 0.006, 1);
  stripeAccent.position.set(0, 0.808, 0.18);
  stripeAccent.rotation.x = -0.08;
  chassisGroup.add(stripeAccent);

  // Brass fuel filler cap
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.022, 12), brassMat);
  fuelCap.position.set(0, 0.96, 0.22);
  chassisGroup.add(fuelCap);

  // Distressed Ribbed Saddle-Brown Leather Seat
  const seatBase = makeRoundedBox(0.28, 0.105, 0.58, leatherSeatMat, 0.034, 2, 'KazeLeatherSeat');
  seatBase.position.set(0, 0.775, -0.35);
  chassisGroup.add(seatBase);

  for (let i = 0; i < 6; i++) {
    const rib = makeRoundedBox(0.275, 0.018, 0.056, leatherSeatMat, 0.008, 1);
    rib.position.set(0, 0.825, -0.15 - i * 0.078);
    chassisGroup.add(rib);
  }

  // Rear cream fender + crimson tail lamp
  const rearFender = makeRoundedBox(0.18, 0.038, 0.42, creamPaintMat, 0.014, 1, 'KazeRearFender');
  rearFender.position.set(0, 0.68, -0.78);
  rearFender.rotation.x = 0.28;
  chassisGroup.add(rearFender);

  const tailLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.042, 10), tailLampMat);
  tailLamp.rotation.x = Math.PI * 0.5;
  tailLamp.position.set(0, 0.67, -0.98);
  chassisGroup.add(tailLamp);

  // Rear Expedition Luggage Rack + Twin Canvas Side Panniers + Rolled Bedroll
  const rack = makeRoundedBox(0.26, 0.024, 0.34, frameDarkMat, 0.006, 1, 'KazeRearRack');
  rack.position.set(0, 0.76, -0.79);
  chassisGroup.add(rack);

  const rearBedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.42, 14), bedrollMat);
  rearBedroll.rotation.z = Math.PI * 0.5;
  rearBedroll.position.set(0, 0.855, -0.78);
  rearBedroll.castShadow = true;
  rearBedroll.name = 'KazeRearBedroll';
  chassisGroup.add(rearBedroll);

  for (const sx of [-1, 1]) {
    const pannier = makeRoundedBox(0.145, 0.26, 0.34, canvasPannierMat, 0.024, 2, `KazePannier_${sx > 0 ? 'L' : 'R'}`);
    pannier.position.set(sx * 0.225, 0.58, -0.68);
    chassisGroup.add(pannier);

    const pFlap = makeRoundedBox(0.155, 0.068, 0.35, canvasPannierMat, 0.016, 1);
    pFlap.position.set(sx * 0.225, 0.685, -0.68);
    chassisGroup.add(pFlap);

    for (const sz of [-0.08, 0.08]) {
      const pStrap = makeRoundedBox(0.018, 0.25, 0.028, leatherSeatMat, 0.004, 1);
      pStrap.position.set(sx * 0.298, 0.58, -0.68 + sz);
      chassisGroup.add(pStrap);

      const pBuckle = makeRoundedBox(0.022, 0.028, 0.032, brassMat, 0.004, 1);
      pBuckle.position.set(sx * 0.302, 0.61, -0.68 + sz);
      chassisGroup.add(pBuckle);
    }
  }

  // Retracted side kickstand on left (+X) side
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.34, 8), frameDarkMat);
  stand.position.set(0.16, 0.17, -0.14);
  stand.rotation.z = -0.34;
  chassisGroup.add(stand);

  // Articulated Front Fork, Handlebars, Caged Headlamp & Front Wheel (steers around headtube!)
  const steerGroup = new THREE.Group();
  steerGroup.name = 'KAZE_STEER_FORK';
  steerGroup.position.set(0, 0.88, 0.52);
  chassisGroup.add(steerGroup);

  const forkTilt = new THREE.Group();
  forkTilt.rotation.x = -0.34;
  steerGroup.add(forkTilt);

  // Triple-tree clamp + twin telescopic fork tubes
  const tripleClamp = makeRoundedBox(0.24, 0.038, 0.08, frameDarkMat, 0.008, 1);
  forkTilt.add(tripleClamp);

  for (const sx of [-1, 1]) {
    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.64, 10), chromeExhaustMat);
    forkTube.position.set(sx * 0.095, -0.28, 0);
    forkTube.castShadow = true;
    forkTilt.add(forkTube);

    // Rubber fork gaiter boots
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 10), rubberTireMat);
    gaiter.position.set(sx * 0.095, -0.22, 0);
    forkTilt.add(gaiter);
  }

  // Wide Scrambler Handlebars + Leather Grips + Brass Speedo Gauge
  const barCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 10), chromeExhaustMat);
  barCenter.rotation.z = Math.PI * 0.5;
  barCenter.position.set(0, 0.14, -0.04);
  forkTilt.add(barCenter);

  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 10), leatherSeatMat);
    grip.rotation.z = Math.PI * 0.5;
    grip.position.set(sx * 0.31, 0.14, -0.04);
    forkTilt.add(grip);

    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.14, 8), frameDarkMat);
    riser.position.set(sx * 0.065, 0.07, -0.02);
    forkTilt.add(riser);
  }

  // Round Brass Speedometer Dial
  const speedo = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.048, 14), brassMat);
  speedo.rotation.x = 0.6;
  speedo.position.set(0, 0.11, 0.05);
  forkTilt.add(speedo);

  // Vintage Round Caged Headlamp with Warm Glowing Lens
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.065, 0.13, 16), frameDarkMat);
  lampHousing.rotation.x = Math.PI * 0.5;
  lampHousing.position.set(0, -0.04, 0.12);
  lampHousing.castShadow = true;
  forkTilt.add(lampHousing);

  const lampBezel = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 8, 20), brassMat);
  lampBezel.position.set(0, -0.04, 0.185);
  forkTilt.add(lampBezel);

  const lampLens = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.018, 16), headlampLensMat);
  lampLens.rotation.x = Math.PI * 0.5;
  lampLens.position.set(0, -0.04, 0.184);
  forkTilt.add(lampLens);

  // Protective wire grille over headlamp
  for (const gy of [-0.036, 0, 0.036]) {
    const bar = makeRoundedBox(0.16, 0.006, 0.006, frameDarkMat, 0.002, 1);
    bar.position.set(0, -0.04 + gy, 0.198);
    forkTilt.add(bar);
  }

  const headlightGlow = new THREE.PointLight(0xffdf9e, 0.32, 2.8, 1.5);
  headlightGlow.position.set(0, -0.04, 0.28);
  headlightGlow.userData.excludeFromGlbExport = true;
  forkTilt.add(headlightGlow);

  // High-mount cream front fender
  const frontFender = makeRoundedBox(0.165, 0.032, 0.44, creamPaintMat, 0.014, 1, 'KazeFrontFender');
  frontFender.position.set(0, -0.22, 0.06);
  frontFender.rotation.x = 0.2;
  forkTilt.add(frontFender);

  // Front wheel placed at exact front axle height
  const frontWheel = buildKnobbyWheel('KAZE_WHEEL_FRONT');
  frontWheel.position.set(0, -0.585, 0.015);
  forkTilt.add(frontWheel);

  // Ground Kaze strictly so both tires rest cleanly at y = 0.000m (Rule #1)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.excludeFromGlbExport) {
      box.expandByObject(obj);
    }
  });
  if (!box.isEmpty()) {
    chassisGroup.position.y -= box.min.y;
  }
  const baseChassisY = chassisGroup.position.y;

  const contactShadow = createContactShadowPlane(0.56, 1.24, 0.46);
  root.add(contactShadow);

  const resetBindPose = () => {
    chassisGroup.position.set(0, baseChassisY, 0);
    chassisGroup.rotation.set(0, 0, 0);
    steerGroup.rotation.set(0, 0, 0);
    frontWheel.rotation.set(0, 0, 0);
    rearWheel.rotation.set(0, 0, 0);
  };

  const updateAnimation = (poseMode: PoseMode, timeSec: number) => {
    if (poseMode === 'bindPose') {
      resetBindPose();
      return;
    }
    // Subtle vintage thumper engine purr + gentle handlebar inspection turn
    const purr = Math.sin(timeSec * 26) * 0.0018;
    const steerSweep = Math.sin(timeSec * 0.85) * 0.22;
    chassisGroup.position.y = baseChassisY + Math.abs(purr);
    chassisGroup.rotation.z = poseMode === 'politeBow' ? 0.06 : Math.sin(timeSec * 0.85) * 0.018;
    steerGroup.rotation.y = poseMode === 'rifleAim' ? 0 : steerSweep;

    if (poseMode === 'rifleAim') {
      // Road cruise wheel rotation preview
      frontWheel.rotation.x = timeSec * 4.2;
      rearWheel.rotation.x = timeSec * 4.2;
    } else {
      frontWheel.rotation.x = 0;
      rearWheel.rotation.x = 0;
    }
  };

  const dispose = () => {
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
    id: 'CHAR_KAZE',
    root,
    contactShadow,
    steerGroup,
    frontWheel,
    rearWheel,
    chassisGroup,
    headlightGlow,
    updateAnimation,
    resetBindPose,
    dispose,
  };
}
