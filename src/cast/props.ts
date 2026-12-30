import * as THREE from 'three';
import { HandSocketSide, PropId } from '../types/character';
import {
  createLeatherPbrSet,
  createMetalPbrSet,
  createTerracottaClayPbrSet,
  createWickerPbrSet,
  createWoodGrainPbrSet,
  makeStandardMaterial,
} from '../engine/materials';
import { makeRoundedBox } from '../engine/rigBuilder';

export interface BuiltPropResult {
  group: THREE.Group;
  light?: THREE.PointLight;
}

/**
 * Shared procedural material cache factory per prop build (100% MeshStandardMaterial for Blender).
 */
function createPropMaterialPalette(anisotropy: number) {
  const walnut = makeStandardMaterial(createWoodGrainPbrSet('#6a452d', '#3e2517', 7101, anisotropy), {
    roughness: 0.62,
    metalness: 0.0,
    normalScale: 0.55,
    name: 'Mat_WalnutStock',
  });
  const pine = makeStandardMaterial(createWoodGrainPbrSet('#9c7d57', '#6c5236', 7109, anisotropy), {
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.65,
    name: 'Mat_CratePineWood',
  });
  const birchStraw = makeStandardMaterial(createWoodGrainPbrSet('#9d8154', '#5c4629', 7110, anisotropy), {
    roughness: 0.9,
    metalness: 0.0,
    normalScale: 0.78,
    name: 'Mat_BirchTwigs',
  });
  const wicker = makeStandardMaterial(createWickerPbrSet(7111, anisotropy), {
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.85,
    name: 'Mat_WovenWicker',
  });
  const hempTwine = new THREE.MeshStandardMaterial({
    color: '#736148',
    roughness: 0.92,
    metalness: 0.0,
    name: 'Mat_HempTwine',
  });
  const bluedSteel = makeStandardMaterial(createMetalPbrSet('#38414a', '#20262c', 7102, anisotropy), {
    roughness: 0.34,
    metalness: 0.86,
    normalScale: 0.35,
    name: 'Mat_BluedSteel',
  });
  const darkIron = makeStandardMaterial(createMetalPbrSet('#3a3d42', '#212326', 7103, anisotropy), {
    roughness: 0.42,
    metalness: 0.82,
    normalScale: 0.5,
    name: 'Mat_WroughtIron',
  });
  const brass = makeStandardMaterial(createMetalPbrSet('#c4984c', '#7c5d2a', 7104, anisotropy), {
    roughness: 0.32,
    metalness: 0.88,
    normalScale: 0.32,
    name: 'Mat_OxidizedBrass',
  });
  const terracotta = makeStandardMaterial(createTerracottaClayPbrSet(7105, anisotropy), {
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.72,
    name: 'Mat_TerracottaClay',
  });
  const leather = makeStandardMaterial(createLeatherPbrSet('#4a3224', '#2c1c13', 7106, anisotropy), {
    roughness: 0.54,
    metalness: 0.0,
    normalScale: 0.55,
    name: 'Mat_LedgerLeather',
  });
  const parchment = new THREE.MeshStandardMaterial({
    color: '#dfd5c0',
    roughness: 0.9,
    metalness: 0.0,
    name: 'Mat_LedgerPages',
  });
  const ribbon = new THREE.MeshStandardMaterial({
    color: '#7c2e28',
    roughness: 0.88,
    metalness: 0.0,
    name: 'Mat_RibbonBookmark',
  });
  const lanternGlass = new THREE.MeshStandardMaterial({
    color: '#e6decb',
    roughness: 0.16,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    name: 'Mat_LanternGlass',
  });
  const flameCore = new THREE.MeshStandardMaterial({
    color: '#ffe5b0',
    emissive: new THREE.Color('#FFCB7D'),
    emissiveIntensity: 2.3,
    roughness: 0.4,
    metalness: 0.0,
    name: 'Mat_LanternFlameCore',
  });

  return {
    walnut,
    pine,
    birchStraw,
    wicker,
    hempTwine,
    bluedSteel,
    darkIron,
    brass,
    terracotta,
    leather,
    parchment,
    ribbon,
    lanternGlass,
    flameCore,
  };
}

/**
 * 1. PROP_RIFLE (1.18m) — Walnut + Blued Steel Bolt-Action Rifle.
 * Local coordinates:
 * - +Z = Muzzle forward (z = -0.38m buttplate to z = +0.80m muzzle)
 * - +Y = Strictly upright (iron sights & barrel on top, trigger guard underneath)
 * - -X = Shooter's right side (turned bolt handle protrudes cleanly outward to -X)
 * - Origin (0, 0, 0) = Surface-flush underside contact point of RifleGrip (2mm clearance below stock).
 */
function buildRifle(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_RIFLE';

  // Buttstock (-0.365m to -0.045m along Z, gently pitched down toward buttplate)
  const butt = makeRoundedBox(0.044, 0.105, 0.32, mats.walnut, 0.012, 2, 'RifleButtstock');
  butt.position.set(0, -0.028, -0.215);
  butt.rotation.x = 0.14;
  group.add(butt);

  // Blued steel buttplate (-0.38m)
  const buttplate = makeRoundedBox(0.046, 0.112, 0.014, mats.bluedSteel, 0.004, 1, 'RifleButtplate');
  buttplate.position.set(0, -0.05, -0.372);
  buttplate.rotation.x = 0.14;
  group.add(buttplate);

  // Tapered grip wrist (bottom face at y = -0.022 before shift)
  const wrist = makeRoundedBox(0.038, 0.052, 0.14, mats.walnut, 0.012, 2, 'RifleGrip');
  wrist.position.set(0, 0.004, -0.02);
  wrist.rotation.x = 0.18;
  group.add(wrist);

  // Forend walnut stock (z = +0.04m to +0.58m; bottom face at y = -0.010 before shift)
  const forend = makeRoundedBox(0.042, 0.052, 0.54, mats.walnut, 0.01, 2, 'RifleForend');
  forend.position.set(0, 0.016, 0.31);
  group.add(forend);

  // Upper wooden handguard
  const handguard = makeRoundedBox(0.036, 0.026, 0.36, mats.walnut, 0.008, 1, 'RifleHandguard');
  handguard.position.set(0, 0.044, 0.33);
  group.add(handguard);

  // Blued steel receiver body
  const receiver = makeRoundedBox(0.04, 0.042, 0.19, mats.bluedSteel, 0.007, 1, 'RifleReceiver');
  receiver.position.set(0, 0.046, 0.14);
  group.add(receiver);

  // Bolt cylinder & turned bolt handle protruding cleanly to -X
  const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 10), mats.bluedSteel);
  boltBody.rotation.x = Math.PI * 0.5;
  boltBody.position.set(0, 0.056, 0.12);
  boltBody.castShadow = true;
  group.add(boltBody);

  const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.048, 8), mats.bluedSteel);
  boltStem.rotation.z = Math.PI * 0.5;
  boltStem.position.set(-0.026, 0.054, 0.095);
  group.add(boltStem);

  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mats.bluedSteel);
  boltKnob.position.set(-0.052, 0.046, 0.095);
  boltKnob.castShadow = true;
  group.add(boltKnob);

  // Blued steel barrel extending along +Z to muzzle at z = +0.80m
  const barrelLen = 0.62;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0155, barrelLen, 12), mats.bluedSteel);
  barrel.rotation.x = Math.PI * 0.5;
  barrel.position.set(0, 0.056, 0.49);
  barrel.castShadow = true;
  barrel.name = 'RifleBarrel';
  group.add(barrel);

  // Two brass barrel bands
  for (const bz of [0.31, 0.56]) {
    const band = makeRoundedBox(0.046, 0.058, 0.024, mats.brass, 0.005, 1);
    band.position.set(0, 0.034, bz);
    group.add(band);
  }

  // Rear tangent iron sight & front sight blade strictly upright along +Y
  const rearSight = makeRoundedBox(0.024, 0.022, 0.045, mats.bluedSteel, 0.003, 1, 'RifleRearSight');
  rearSight.position.set(0, 0.072, 0.26);
  group.add(rearSight);

  const frontSight = makeRoundedBox(0.012, 0.026, 0.02, mats.bluedSteel, 0.002, 1, 'RifleFrontSight');
  frontSight.position.set(0, 0.076, 0.76);
  group.add(frontSight);

  // Brass magazine floorplate, trigger guard & curved trigger underneath (-Y)
  const guardBase = makeRoundedBox(0.022, 0.008, 0.11, mats.brass, 0.002, 1);
  guardBase.position.set(0, -0.026, 0.095);
  group.add(guardBase);

  const guardFront = makeRoundedBox(0.02, 0.032, 0.01, mats.brass, 0.002, 1);
  guardFront.position.set(0, -0.01, 0.145);
  group.add(guardFront);

  const guardRear = makeRoundedBox(0.02, 0.032, 0.01, mats.brass, 0.002, 1);
  guardRear.position.set(0, -0.01, 0.045);
  group.add(guardRear);

  const trigger = makeRoundedBox(0.008, 0.022, 0.007, mats.bluedSteel, 0.002, 1);
  trigger.position.set(0, -0.008, 0.082);
  trigger.rotation.x = 0.25;
  group.add(trigger);

  // Forend support anchor cleanly underneath walnut forend (between brass bands at z=0.31 and z=0.56)
  const forendAnchor = new THREE.Object3D();
  forendAnchor.name = 'RIFLE_FOREND_ANCHOR';
  forendAnchor.position.set(0, -0.012, 0.42);
  group.add(forendAnchor);

  return { group };
}

/**
 * 2. PROP_LANTERN (0.32m) — Wrought-Iron Oil Lantern with warm #FFCB7D core.
 * Surface-flush origin strictly at TOP outer apex of wire bail handle (y = 0.3205 + 0.0005),
 * so entire lantern hangs strictly in local y <= 0 below Hand_L with ZERO penetration.
 */
function buildLantern(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_LANTERN';

  const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.024, 12), mats.darkIron);
  baseFoot.position.y = 0.012;
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;
  group.add(baseFoot);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.05, 12), mats.darkIron);
  tank.position.y = 0.048;
  tank.castShadow = true;
  group.add(tank);

  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.024, 10), mats.brass);
  burner.position.y = 0.084;
  group.add(burner);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 8), mats.brass);
  cap.position.set(0.046, 0.072, 0.02);
  group.add(cap);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.046, 10), mats.flameCore);
  flame.position.y = 0.125;
  flame.name = 'LanternWickCore';
  group.add(flame);

  const emberOrb = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mats.flameCore);
  emberOrb.position.y = 0.112;
  group.add(emberOrb);

  const globePts = [
    new THREE.Vector2(0.038, 0.082),
    new THREE.Vector2(0.062, 0.115),
    new THREE.Vector2(0.064, 0.155),
    new THREE.Vector2(0.042, 0.195),
  ];
  const globeGeo = new THREE.LatheGeometry(globePts, 16);
  const globe = new THREE.Mesh(globeGeo, mats.lanternGlass);
  globe.renderOrder = 3;
  group.add(globe);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.066, 0.068, Math.sin(ang) * 0.066),
      new THREE.Vector3(Math.cos(ang) * 0.078, 0.135, Math.sin(ang) * 0.078),
      new THREE.Vector3(Math.cos(ang) * 0.056, 0.205, Math.sin(ang) * 0.056),
    ]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0045, 6, false), mats.darkIron);
    rib.castShadow = true;
    group.add(rib);
  }

  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.068, 0.032, 12), mats.darkIron);
  hood.position.y = 0.212;
  hood.castShadow = true;
  group.add(hood);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.034, 12), mats.darkIron);
  chimney.position.y = 0.242;
  chimney.castShadow = true;
  group.add(chimney);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.044, 0.016, 12), mats.darkIron);
  topCap.position.y = 0.264;
  group.add(topCap);

  // Wire carrying bail arch: apex centerline at y = 0.316, tube radius = 0.0045 => outer top y = 0.3205
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, 0.21, 0),
    new THREE.Vector3(-0.048, 0.295, 0),
    new THREE.Vector3(0, 0.316, 0),
    new THREE.Vector3(0.048, 0.295, 0),
    new THREE.Vector3(0.058, 0.21, 0),
  ]);
  const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 16, 0.0045, 6, false), mats.darkIron);
  bail.castShadow = true;
  bail.name = 'LanternBail';
  group.add(bail);

  const light = new THREE.PointLight(0xffcb7d, 0.28, 2.2, 1.5);
  light.position.set(0, 0.135, 0);
  light.userData.excludeFromGlbExport = true;
  group.add(light);

  // Exact surface-flush origin at TOP outer apex of wire bail handle (y = 0.321)
  group.children.forEach((child) => {
    child.position.y -= 0.321;
  });

  return { group, light };
}

/**
 * 3. PROP_ROOM_KEY (0.14m) — Oxidized Brass Room 101 Skeleton Key + Tag Ring.
 * Surface-flush origin strictly at TOP outer edge of brass bow/trefoil lobes (y = 0.141),
 * so entire brass ring, tag & blade hang cleanly below bottom-front palm edge (ZERO burial).
 */
function buildRoomKey(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_ROOM_KEY';

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0048, 8, 18), mats.brass);
  bow.position.set(0, 0.114, 0);
  bow.castShadow = true;
  bow.name = 'KeyBow';
  group.add(bow);

  // Decorative trefoil crown lobes: outer top edge = 0.128 + 0.009 + 0.0035 = 0.1405
  for (const dx of [-0.014, 0.014]) {
    const lobe = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0035, 6, 12), mats.brass);
    lobe.position.set(dx, 0.128, 0);
    group.add(lobe);
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 10), mats.brass);
  collar.position.set(0, 0.088, 0);
  group.add(collar);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.082, 10), mats.brass);
  shaft.position.set(0, 0.046, 0);
  shaft.castShadow = true;
  group.add(shaft);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), mats.brass);
  tip.position.set(0, 0.006, 0);
  group.add(tip);

  const bitMain = makeRoundedBox(0.026, 0.022, 0.006, mats.brass, 0.0015, 1);
  bitMain.position.set(0.014, 0.022, 0);
  group.add(bitMain);

  const bitTooth = makeRoundedBox(0.01, 0.014, 0.006, mats.brass, 0.0015, 1);
  bitTooth.position.set(0.024, 0.014, 0);
  group.add(bitTooth);

  const tagRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 12), mats.brass);
  tagRing.rotation.y = Math.PI * 0.5;
  tagRing.position.set(-0.022, 0.114, 0);
  group.add(tagRing);

  const tagPlate = makeRoundedBox(0.026, 0.044, 0.005, mats.brass, 0.003, 1, 'Room101Tag');
  tagPlate.position.set(-0.032, 0.082, 0.006);
  tagPlate.rotation.z = 0.22;
  group.add(tagPlate);

  // Exact surface-flush origin at TOP outer edge of brass bow/trefoil (y = 0.141)
  group.children.forEach((child) => {
    child.position.y -= 0.141;
  });

  return { group };
}

/**
 * 4. PROP_LEDGER (0.28m) — Stitched Leather Inn Guestbook Ledger.
 * Surface-flush origin strictly at TOP outer leather edge (y = 0.281), so ledger hangs cleanly
 * from bottom exterior palm edge with ZERO hand-cube penetration.
 */
function buildLedger(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_LEDGER';

  const w = 0.21;
  const h = 0.28;
  const t = 0.046;

  const coverFront = makeRoundedBox(w, h, 0.007, mats.leather, 0.0025, 1, 'LedgerFrontCover');
  coverFront.position.set(0, h * 0.5, t * 0.5 - 0.0035);
  group.add(coverFront);

  const coverBack = makeRoundedBox(w, h, 0.007, mats.leather, 0.0025, 1, 'LedgerBackCover');
  coverBack.position.set(0, h * 0.5, -(t * 0.5 - 0.0035));
  group.add(coverBack);

  const spine = makeRoundedBox(0.016, h, t, mats.leather, 0.006, 2, 'LedgerSpine');
  spine.position.set(-w * 0.5 + 0.004, h * 0.5, 0);
  group.add(spine);

  for (let i = 0; i < 4; i++) {
    const ry = h * (0.18 + i * 0.21);
    const rib = makeRoundedBox(0.019, 0.009, t * 1.04, mats.leather, 0.003, 1);
    rib.position.set(-w * 0.5 + 0.003, ry, 0);
    group.add(rib);
  }

  const pages = makeRoundedBox(w - 0.016, h - 0.014, t - 0.012, mats.parchment, 0.002, 1, 'LedgerPages');
  pages.position.set(0.004, h * 0.5, 0);
  group.add(pages);

  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const corner = makeRoundedBox(0.026, 0.026, 0.009, mats.brass, 0.002, 1);
      corner.position.set(w * 0.5 - 0.012, h * 0.5 + sy * (h * 0.5 - 0.012), sz * (t * 0.5 - 0.003));
      group.add(corner);
    }
  }

  const clasp = makeRoundedBox(0.018, 0.032, t + 0.006, mats.brass, 0.003, 1);
  clasp.position.set(w * 0.5 - 0.002, h * 0.5, 0);
  group.add(clasp);

  const bookmark = makeRoundedBox(0.014, 0.042, 0.003, mats.ribbon, 0.001, 1);
  bookmark.position.set(0.02, 0.008, 0.006);
  bookmark.rotation.z = 0.14;
  group.add(bookmark);

  // Surface-flush origin on top outer leather edge (y = h + 0.001) so entire book lies strictly in y <= 0
  group.children.forEach((child) => {
    child.position.y -= h + 0.001;
  });

  return { group };
}

/**
 * 5. PROP_AMPHORA (0.45m) — Wheel-Thrown Terracotta Clay Jar.
 * Surface-flush origin at the top outer arch of the -X clay loop handle, offset strictly outward
 * so 100% of the rim, neck, belly, and BOTH handles stay outside the hand cube (ZERO penetration).
 */
function buildAmphora(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_AMPHORA';

  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.078, 0.02),
    new THREE.Vector2(0.104, 0.085),
    new THREE.Vector2(0.122, 0.175),
    new THREE.Vector2(0.118, 0.265),
    new THREE.Vector2(0.086, 0.338),
    new THREE.Vector2(0.06, 0.374),
    new THREE.Vector2(0.062, 0.422),
    new THREE.Vector2(0.08, 0.44),
    new THREE.Vector2(0.076, 0.45),
    new THREE.Vector2(0.056, 0.446),
    new THREE.Vector2(0.052, 0.396),
  ];
  const vesselGeo = new THREE.LatheGeometry(profile, 22);
  vesselGeo.computeVertexNormals();
  const vessel = new THREE.Mesh(vesselGeo, mats.terracotta);
  vessel.castShadow = true;
  vessel.receiveShadow = true;
  vessel.name = 'AmphoraVessel';
  group.add(vessel);

  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.062, 0.404, 0),
      new THREE.Vector3(sx * 0.11, 0.398, 0),
      new THREE.Vector3(sx * 0.124, 0.344, 0),
      new THREE.Vector3(sx * 0.102, 0.296, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.012, 8, false), mats.terracotta);
    handle.castShadow = true;
    handle.receiveShadow = true;
    handle.name = sx < 0 ? 'AmphoraHandle_L' : 'AmphoraHandle_R';
    group.add(handle);
  }

  // Shift so top outer surface of the -X loop handle sits cleanly at (0, -0.001, 0) while the
  // flared lip (radius 0.080) starts strictly outside Hand_L (+X >= 0.080 > handW * 0.5)
  group.children.forEach((child) => {
    child.position.x += 0.162;
    child.position.y -= 0.418;
  });

  return { group };
}

/**
 * 6. PROP_CROWBAR (0.65m) — Forged Iron Pry Bar with gooseneck claw & chisel end.
 * Shaft radius = 0.0145m; socket transform offsets shaft strictly outward by radius + 0.002m.
 */
function buildCrowbar(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_CROWBAR';

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0.022),
    new THREE.Vector3(0, 0.09, 0.0),
    new THREE.Vector3(0, 0.2, 0.0),
    new THREE.Vector3(0, 0.42, 0.0),
    new THREE.Vector3(0, 0.52, 0.0),
    new THREE.Vector3(0, 0.615, 0.028),
    new THREE.Vector3(0, 0.635, 0.088),
    new THREE.Vector3(0, 0.59, 0.13),
  ]);
  const shaft = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 28, 0.0145, 8, false), mats.darkIron);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  shaft.name = 'CrowbarShaft';
  group.add(shaft);

  for (const sx of [-1, 1]) {
    const prong = makeRoundedBox(0.012, 0.036, 0.016, mats.darkIron, 0.003, 1);
    prong.position.set(sx * 0.011, 0.578, 0.136);
    prong.rotation.x = 0.65;
    prong.castShadow = true;
    group.add(prong);
  }

  const chisel = makeRoundedBox(0.034, 0.056, 0.011, mats.darkIron, 0.003, 1);
  chisel.position.set(0, 0.024, 0.024);
  chisel.rotation.x = -0.32;
  chisel.castShadow = true;
  group.add(chisel);

  // Shift local origin to shaft grip midpoint (y = 0.30)
  group.children.forEach((child) => {
    child.position.y -= 0.3;
  });

  return { group };
}

/**
 * 7. PROP_BASKET (0.34m) — Hand-Woven Highland Wicker Market Basket (NPC_TOWNSWOMAN).
 * Surface-flush origin strictly at TOP outer apex of braided carrying bail (y = 0.341),
 * so entire basket hangs strictly in y <= 0 below Hand_L with ZERO penetration.
 */
function buildBasket(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_BASKET';

  // Tapered woven basket body (y = 0.00 -> 0.195m)
  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.092, 0.0),
    new THREE.Vector2(0.105, 0.024),
    new THREE.Vector2(0.132, 0.12),
    new THREE.Vector2(0.146, 0.188),
    new THREE.Vector2(0.134, 0.192),
    new THREE.Vector2(0.118, 0.115),
    new THREE.Vector2(0.088, 0.016),
    new THREE.Vector2(0.001, 0.016),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 22);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, mats.wicker);
  body.castShadow = true;
  body.receiveShadow = true;
  body.name = 'BasketBody';
  group.add(body);

  // Thick braided rim collar
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.012, 8, 24), mats.wicker);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.19;
  rim.castShadow = true;
  group.add(rim);

  // Wrapped linen cloth lining peeking softly inside basket
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.105, 0.055, 16), mats.parchment);
  cloth.position.y = 0.15;
  cloth.receiveShadow = true;
  group.add(cloth);

  // Arched braided carrying bail: apex centerline y = 0.331, tube radius = 0.009 => outer top y = 0.340
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.188, -0.14),
    new THREE.Vector3(0, 0.295, -0.11),
    new THREE.Vector3(0, 0.331, 0),
    new THREE.Vector3(0, 0.295, 0.11),
    new THREE.Vector3(0, 0.188, 0.14),
  ]);
  const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 20, 0.009, 8, false), mats.wicker);
  bail.castShadow = true;
  bail.name = 'BasketBail';
  group.add(bail);

  // Exact surface-flush origin at TOP outer apex of braided handle (y = 0.341)
  group.children.forEach((child) => {
    child.position.y -= 0.341;
  });

  return { group };
}

/**
 * 8. PROP_BROOM (1.38m) — Highland Birch-Twig Street Broom (NPC_LABORER).
 * Shaft cylinder radius = 0.0155m; socket transform offsets shaft strictly outward by radius + 0.002m.
 */
function buildBroom(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_BROOM';

  // Flared birch-twig sweeping bundle (y = 0.00 -> 0.35m)
  const bristleHead = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.118, 0.34, 14), mats.birchStraw);
  bristleHead.position.y = 0.17;
  bristleHead.castShadow = true;
  bristleHead.receiveShadow = true;
  bristleHead.name = 'BroomBristles';
  group.add(bristleHead);

  // Sculpted outer birch twig clusters for rich silhouette
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tuft = makeRoundedBox(0.026, 0.32, 0.024, mats.birchStraw, 0.006, 1);
    tuft.position.set(Math.cos(ang) * 0.072, 0.165, Math.sin(ang) * 0.072);
    tuft.rotation.y = -ang;
    tuft.rotation.z = 0.22;
    group.add(tuft);
  }

  // Twin hemp twine lashings around upper broom collar
  for (const ly of [0.26, 0.325]) {
    const rad = ly < 0.3 ? 0.062 : 0.046;
    const band = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0085, 8, 16), mats.hempTwine);
    band.rotation.x = Math.PI * 0.5;
    band.position.y = ly;
    group.add(band);
  }

  // Hardwood ash handle pole (radius 0.0155m, 16 height segments for clean shading & surface contact)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 1.08, 12, 16), mats.pine);
  pole.position.y = 0.84;
  pole.castShadow = true;
  pole.receiveShadow = true;
  pole.name = 'BroomShaft';
  group.add(pole);

  // Rounded pole cap
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mats.pine);
  pommel.position.y = 1.38;
  group.add(pommel);

  // Shift local origin to comfortable mid-upper shaft grip height (y = 0.88m)
  group.children.forEach((child) => {
    child.position.y -= 0.88;
  });

  return { group };
}

/**
 * 9. PROP_CRATE (0.36m x 0.23m x 0.24m) — Slatted Pine Market Crate (NPC_VENDOR).
 * Surface-flush origin strictly on the exterior +X (left) side wall surface (x = +0.181),
 * so when rotated by +90deg Z in HAND_L_SOCKET, 100% of the crate lies strictly in socket y <= -0.001
 * while CRATE_RIGHT_ANCHOR sits strictly 2mm outside the -X right wall for Hand_R contact!
 */
function buildCrate(mats: ReturnType<typeof createPropMaterialPalette>): BuiltPropResult {
  const group = new THREE.Group();
  group.name = 'PROP_CRATE';

  const w = 0.36;
  const h = 0.23;
  const d = 0.24;
  const slatT = 0.014;

  // 4 vertical interior corner cleats
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = makeRoundedBox(0.026, h - 0.006, 0.026, mats.walnut, 0.003, 1);
      post.position.set(sx * (w * 0.5 - 0.024), h * 0.5, sz * (d * 0.5 - 0.024));
      group.add(post);
    }
  }

  // Bottom floor planks
  for (let i = -1; i <= 1; i++) {
    const plank = makeRoundedBox(w - 0.012, slatT, d * 0.29, mats.pine, 0.002, 1);
    plank.position.set(0, slatT * 0.5, i * d * 0.32);
    group.add(plank);
  }

  // 3 horizontal front & back slats
  const slatYs = [0.042, 0.115, 0.188];
  for (const sy of slatYs) {
    for (const sz of [-1, 1]) {
      const slat = makeRoundedBox(w, 0.056, slatT, mats.pine, 0.0025, 1, 'CrateSlatFB');
      slat.position.set(0, sy, sz * (d * 0.5 - slatT * 0.5));
      group.add(slat);
    }
  }

  // 3 horizontal left (+X) & right (-X) side wall slats
  for (const sy of slatYs) {
    for (const sx of [-1, 1]) {
      const sideSlat = makeRoundedBox(slatT, 0.056, d - slatT * 2, mats.pine, 0.0025, 1, 'CrateSlatSide');
      sideSlat.position.set(sx * (w * 0.5 - slatT * 0.5), sy, 0);
      group.add(sideSlat);
    }
  }

  // Right-hand exterior surface anchor strictly 2mm outside the -X right wall for two-handed Vendor carry
  const rightAnchor = new THREE.Object3D();
  rightAnchor.name = 'CRATE_RIGHT_ANCHOR';
  rightAnchor.position.set(-(w * 0.5 + 0.002), h * 0.5, 0);
  group.add(rightAnchor);

  // Shift local origin onto the exterior +X (left) side wall (x = +w*0.5 + 0.001) so entire crate has x <= -0.001
  group.children.forEach((child) => {
    child.position.x -= w * 0.5 + 0.001;
    child.position.y -= h * 0.5;
  });

  return { group };
}

/**
 * Factory for all 9 Shared & Town Props.
 * When `standalone = true`, snaps bottom-center strictly to y = 0.00m for turntable & Blender export.
 */
export function buildProp(
  propId: PropId,
  anisotropy = 4,
  standalone = false,
): BuiltPropResult {
  const mats = createPropMaterialPalette(anisotropy);
  let built: BuiltPropResult;
  switch (propId) {
    case 'PROP_RIFLE':
      built = buildRifle(mats);
      break;
    case 'PROP_LANTERN':
      built = buildLantern(mats);
      break;
    case 'PROP_ROOM_KEY':
      built = buildRoomKey(mats);
      break;
    case 'PROP_LEDGER':
      built = buildLedger(mats);
      break;
    case 'PROP_AMPHORA':
      built = buildAmphora(mats);
      break;
    case 'PROP_CROWBAR':
      built = buildCrowbar(mats);
      break;
    case 'PROP_BASKET':
      built = buildBasket(mats);
      break;
    case 'PROP_BROOM':
      built = buildBroom(mats);
      break;
    case 'PROP_CRATE':
      built = buildCrate(mats);
      break;
  }

  if (standalone) {
    if (propId === 'PROP_RIFLE') {
      built.group.rotation.y = Math.PI * 0.5;
    }
    built.group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    built.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.excludeFromGlbExport) {
        box.expandByObject(obj);
      }
    });
    if (!box.isEmpty()) {
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      if (propId === 'PROP_RIFLE') {
        built.group.rotation.y = 0;
        built.group.updateMatrixWorld(true);
        const rawBox = new THREE.Box3();
        built.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && !obj.userData.excludeFromGlbExport) {
            rawBox.expandByObject(obj);
          }
        });
        const rcx = (rawBox.min.x + rawBox.max.x) * 0.5;
        const rcz = (rawBox.min.z + rawBox.max.z) * 0.5;
        built.group.children.forEach((child) => {
          child.position.x -= rcx;
          child.position.y -= rawBox.min.y;
          child.position.z -= rcz;
        });
        built.group.rotation.y = Math.PI * 0.5;
      } else {
        built.group.children.forEach((child) => {
          child.position.x -= cx;
          child.position.y -= box.min.y;
          child.position.z -= cz;
        });
      }
    }
  }

  return built;
}

/**
 * Applies the exact surface-flush hand-socket local offset/rotation when parenting a prop
 * into HAND_L_SOCKET or HAND_R_SOCKET (which sit strictly at y = -handSocketY = -(handH*0.96 + 2mm)).
 * Every prop lies strictly in socket y <= 0 (or offset outward by exact handle radius + 2mm)
 * so ZERO prop geometry ever penetrates Hand_L, Hand_R, Thumb_L, or Thumb_R.
 */
export function applyPropSocketTransform(
  propGroup: THREE.Group,
  propId: PropId,
  handSide: HandSocketSide,
): void {
  propGroup.position.set(0, 0, 0);
  propGroup.rotation.set(0, 0, 0);

  switch (propId) {
    case 'PROP_RIFLE':
      // In Bind Pose (arms hanging straight down), rest rifle cleanly below Hand_R with zero hand overlap
      // (Active poses override transform via orientRifleInSocket for exact surface-flush two-handed grip)
      propGroup.position.set(0, -0.095, 0);
      propGroup.rotation.set(0, 0, 0);
      break;
    case 'PROP_LANTERN':
      // Top outer apex of wire bail sits at y=0 (2mm below Hand_L bottom face); pure Y yaw prevents any upward swing
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, 0.16, 0);
      break;
    case 'PROP_ROOM_KEY':
      // Top outer edge of brass key bow sits at y=0 (2mm below Hand_L bottom face); pure Y yaw keeps entire key visible below
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, 0.26, 0);
      break;
    case 'PROP_LEDGER':
      // Top outer leather edge sits at y=0 (2mm below Hand_L bottom face); zero upward penetration
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, handSide === 'left' ? -0.18 : 0.18, 0);
      break;
    case 'PROP_AMPHORA':
      // Top outer arch of -X clay handle sits flush below Hand_L while tilted cleanly outward (+X) so rim & belly stay 100% outside Hand_L
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, 0.04, -0.24);
      break;
    case 'PROP_CROWBAR':
      // Iron shaft (radius 0.0145m) rotated horizontally along +Z and offset downward by -(0.0145 + 0.0025) = -0.017m
      // so top of shaft rests 2.5mm flush against Hand_R bottom palm surface with gooseneck claw pointing forward-down
      propGroup.position.set(0, -0.017, 0);
      propGroup.rotation.set(Math.PI * 0.5, 0, 0);
      break;
    case 'PROP_BASKET':
      // Top outer apex of braided wicker bail sits at y=0 (2mm below Hand_L bottom face); pure Y yaw
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, 0.14, 0);
      break;
    case 'PROP_BROOM':
      // Wooden pole shaft (radius 0.0155m) offset strictly outward by -(0.0155 + 0.002) = -0.0175m;
      // rotated +90deg X so when forearm bends forward, pole stands straight vertical with bristles at floor!
      propGroup.position.set(0, -0.0175, 0);
      propGroup.rotation.set(Math.PI * 0.5, 0, 0);
      break;
    case 'PROP_CRATE':
      // +90deg Z maps crate's x <= -0.001 strictly into socket y <= -0.001 so Hand_L presses flush against the left outer crate wall!
      propGroup.position.set(0, 0, 0);
      propGroup.rotation.set(0, 0, Math.PI * 0.5);
      break;
  }
}
