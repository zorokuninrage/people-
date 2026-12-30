export type LeadCastId = 'CHAR_PINO' | 'CHAR_KAZE';

export type HeroCastId =
  | 'CHAR_GUARD'
  | 'CHAR_MERCHANT'
  | 'CHAR_INNKEEPER'
  | 'CHAR_BURGLAR'
  | 'CHAR_LOCAL_01'
  | 'CHAR_LOCAL_02'
  | 'CHAR_LOCAL_03';

export type NpcCastId =
  | 'NPC_VENDOR'
  | 'NPC_TOWNSMAN'
  | 'NPC_TOWNSWOMAN'
  | 'NPC_LABORER'
  | 'NPC_SHUTTER_CITIZEN';

export type CharacterId = LeadCastId | HeroCastId | NpcCastId;

export type CastGroup = 'leads' | 'hero' | 'npc';

export type PropId =
  | 'PROP_RIFLE'
  | 'PROP_LANTERN'
  | 'PROP_ROOM_KEY'
  | 'PROP_LEDGER'
  | 'PROP_AMPHORA'
  | 'PROP_CROWBAR'
  | 'PROP_BASKET'
  | 'PROP_BROOM'
  | 'PROP_CRATE';

export type NpcFabricSwatchId = 'slateBlue' | 'peatBrown' | 'mossOlive' | 'warmGrey';

export interface NpcFabricSwatch {
  id: NpcFabricSwatchId;
  label: string;
  baseHex: string;
  midHex: string;
  darkHex: string;
  highlightHex: string;
}

export interface NpcVariantConfig {
  swatchId: NpcFabricSwatchId;
  hatVariant: 0 | 1 | 2;
  seed: number;
}

export type PoseMode = 'idle' | 'politeBow' | 'rifleAim' | 'nervousGlance' | 'bindPose';

export type ViewMode = 'single' | 'lineup' | 'prop';

export type HandSocketSide = 'left' | 'right' | 'twoHanded' | 'none';

export interface ExportOptions {
  useBindPose: boolean;
  includeProp: boolean;
}

export interface CastSpec {
  id: CharacterId;
  group: CastGroup;
  isVehicle?: boolean;
  shortLabel: string;
  displayName: string;
  role: string;
  heightM: number;
  defaultProp: PropId | null;
  handSide: HandSocketSide;
  summary: string;
  palette: [string, string, string];
  baseRigClass?: 'NPC_BASE_TALL' | 'NPC_BASE_SHORT';
}

export type HeroCastSpec = CastSpec & { id: HeroCastId };

export interface PropSpec {
  id: PropId;
  shortLabel: string;
  displayName: string;
  dimensionLabel: string;
  category: 'Weapon' | 'Tool' | 'Story Prop' | 'Town Prop';
  summary: string;
}

export const NPC_FABRIC_SWATCHES: readonly NpcFabricSwatch[] = [
  {
    id: 'slateBlue',
    label: 'Slate Blue',
    baseHex: '#4E5861',
    midHex: '#424B53',
    darkHex: '#2E353C',
    highlightHex: '#66727C',
  },
  {
    id: 'peatBrown',
    label: 'Peat Brown',
    baseHex: '#5A4A3E',
    midHex: '#4C3E33',
    darkHex: '#352A22',
    highlightHex: '#746152',
  },
  {
    id: 'mossOlive',
    label: 'Moss Olive',
    baseHex: '#4B5446',
    midHex: '#3E473A',
    darkHex: '#2B3228',
    highlightHex: '#636E5C',
  },
  {
    id: 'warmGrey',
    label: 'Warm Grey',
    baseHex: '#6E6960',
    midHex: '#5E5951',
    darkHex: '#44403A',
    highlightHex: '#888277',
  },
] as const;

export const LEAD_CAST_SPECS: readonly CastSpec[] = [
  {
    id: 'CHAR_PINO',
    group: 'leads',
    shortLabel: 'Pino',
    displayName: 'Pino — The Traveler',
    role: 'Protagonist',
    heightM: 1.72,
    defaultProp: 'PROP_LANTERN',
    handSide: 'left',
    summary: 'Weathered teal hooded parka, folded hood cowl, knitted muffler, canvas backpack with bedroll, faceted dark hair & ahoge.',
    palette: ['#52737c', '#ab9677', '#433831'],
  },
  {
    id: 'CHAR_KAZE',
    group: 'leads',
    isVehicle: true,
    shortLabel: 'Kaze',
    displayName: 'Kaze — Expedition Scrambler',
    role: 'Traveler Motorcycle',
    heightM: 1.16,
    defaultProp: null,
    handSide: 'none',
    summary: '2.15m vintage cream & terracotta expedition scrambler with canvas side panniers, rear bedroll, ribbed leather seat & caged headlamp.',
    palette: ['#dfd6c3', '#c25835', '#7c4c2f'],
  },
] as const;

export const HERO_CAST_SPECS: readonly HeroCastSpec[] = [
  {
    id: 'CHAR_GUARD',
    group: 'hero',
    shortLabel: 'Guard',
    displayName: 'West Gate Guard',
    role: 'Gatekeeper',
    heightM: 1.78,
    defaultProp: 'PROP_LANTERN',
    handSide: 'left',
    summary: 'Double-breasted slate wool greatcoat, brass-badged peaked cap, leather duty belt.',
    palette: ['#43515e', '#3a2d24', '#c99b4f'],
  },
  {
    id: 'CHAR_MERCHANT',
    group: 'hero',
    shortLabel: 'Merchant',
    displayName: 'Pottery Merchant',
    role: 'Market Artisan',
    heightM: 1.72,
    defaultProp: 'PROP_AMPHORA',
    handSide: 'left',
    summary: 'Rolled linen sleeves, clay-smudged canvas apron, brown newsboy cap, trimmed beard.',
    palette: ['#b7aa94', '#7e6f5c', '#9c6244'],
  },
  {
    id: 'CHAR_INNKEEPER',
    group: 'hero',
    shortLabel: 'Innkeeper',
    displayName: 'The Innkeeper',
    role: 'Host of Room 101',
    heightM: 1.68,
    defaultProp: 'PROP_ROOM_KEY',
    handSide: 'left',
    summary: 'Moss-brown waistcoat, crisp shirt & bow tie, waist apron, wire spectacles, grey hair.',
    palette: ['#5c5346', '#d9d3c7', '#c7a454'],
  },
  {
    id: 'CHAR_BURGLAR',
    group: 'hero',
    shortLabel: 'Burglar',
    displayName: 'The Intruder',
    role: 'Night Burglar',
    heightM: 1.74,
    defaultProp: 'PROP_CROWBAR',
    handSide: 'right',
    summary: 'Hunched charcoal frayed trench coat, low-pulled flat cap, knitted dark face wrap.',
    palette: ['#323539', '#453e38', '#525860'],
  },
  {
    id: 'CHAR_LOCAL_01',
    group: 'hero',
    shortLabel: 'Local 01',
    displayName: 'Armed Local — Leader',
    role: 'Town Militia Lead',
    heightM: 1.82,
    defaultProp: 'PROP_RIFLE',
    handSide: 'twoHanded',
    summary: 'Broad olive-peat heavy wool overcoat, layered knit neck wrap, weathered flat cap.',
    palette: ['#5c5442', '#4a4d52', '#6a4b35'],
  },
  {
    id: 'CHAR_LOCAL_02',
    group: 'hero',
    shortLabel: 'Local 02',
    displayName: 'Armed Local — Clerk',
    role: 'Town Militia Clerk',
    heightM: 1.80,
    defaultProp: 'PROP_RIFLE',
    handSide: 'twoHanded',
    summary: 'Gaunt silhouette, round wire spectacles, rolled shirt, knit tie, leather suspenders.',
    palette: ['#c8c1b4', '#6b5c4d', '#48433e'],
  },
  {
    id: 'CHAR_LOCAL_03',
    group: 'hero',
    shortLabel: 'Local 03',
    displayName: 'Armed Local — Matron',
    role: 'Town Militia Matron',
    heightM: 1.64,
    defaultProp: 'PROP_RIFLE',
    handSide: 'twoHanded',
    summary: 'Plum-grey wool coat & long skirt, knotted knit highland shawl, tidy low hair bun.',
    palette: ['#675d5e', '#887b69', '#575d58'],
  },
] as const;

export const NPC_CAST_SPECS: readonly CastSpec[] = [
  {
    id: 'NPC_VENDOR',
    group: 'npc',
    baseRigClass: 'NPC_BASE_TALL',
    shortLabel: 'Vendor',
    displayName: 'Market Stallkeeper',
    role: 'Town Vendor',
    heightM: 1.74,
    defaultProp: 'PROP_CRATE',
    handSide: 'left',
    summary: 'Rolled linen shirt, canvas stallkeeper apron, newsboy cap, slatted wooden produce crate.',
    palette: ['#5A4A3E', '#b7aa94', '#7e6348'],
  },
  {
    id: 'NPC_TOWNSMAN',
    group: 'npc',
    baseRigClass: 'NPC_BASE_TALL',
    shortLabel: 'Townsman',
    displayName: 'Courteous Townsman',
    role: 'Street Walker',
    heightM: 1.74,
    defaultProp: null,
    handSide: 'none',
    summary: 'Highland tailored wool overcoat, crisp collar & tie, trimmed mustache, dark bowler hat with polite nod loop.',
    palette: ['#4E5861', '#2c3035', '#d9d3c7'],
  },
  {
    id: 'NPC_TOWNSWOMAN',
    group: 'npc',
    baseRigClass: 'NPC_BASE_SHORT',
    shortLabel: 'Townswoman',
    displayName: 'Market Shopper',
    role: 'Town Citizen',
    heightM: 1.62,
    defaultProp: 'PROP_BASKET',
    handSide: 'left',
    summary: 'Cream highland bonnet, knotted knit shoulder shawl, pleated wool skirt & waist apron with wicker basket.',
    palette: ['#6E6960', '#c8beae', '#8d6e4c'],
  },
  {
    id: 'NPC_LABORER',
    group: 'npc',
    baseRigClass: 'NPC_BASE_TALL',
    shortLabel: 'Laborer',
    displayName: 'Town Porter & Sweeper',
    role: 'Street Laborer',
    heightM: 1.74,
    defaultProp: 'PROP_BROOM',
    handSide: 'right',
    summary: 'Tousled dark hair, rolled-sleeve work shirt, leather suspenders, heavy twill trousers, birch street broom.',
    palette: ['#4B5446', '#c4bbb0', '#5c412e'],
  },
  {
    id: 'NPC_SHUTTER_CITIZEN',
    group: 'npc',
    baseRigClass: 'NPC_BASE_SHORT',
    shortLabel: 'Shutter',
    displayName: 'Shutter Watcher',
    role: 'Dusk Lockdown Citizen',
    heightM: 1.62,
    defaultProp: 'PROP_LANTERN',
    handSide: 'left',
    summary: 'Cautious upper-window observer in buttoned wool cardigan, warm shoulder wrap & watchful dusk gaze.',
    palette: ['#4E5861', '#6E6960', '#c7a454'],
  },
] as const;

export const ALL_CAST_SPECS: readonly CastSpec[] = [
  ...LEAD_CAST_SPECS,
  ...HERO_CAST_SPECS,
  ...NPC_CAST_SPECS,
] as const;

export function getCastSpec(id: CharacterId): CastSpec {
  return ALL_CAST_SPECS.find((c) => c.id === id) ?? HERO_CAST_SPECS[0];
}

export function isNpcCastId(id: CharacterId): id is NpcCastId {
  return id.startsWith('NPC_');
}

export function isHeroCastId(id: CharacterId): id is HeroCastId {
  return HERO_CAST_SPECS.some((c) => c.id === id);
}

export const PROP_SPECS: readonly PropSpec[] = [
  {
    id: 'PROP_RIFLE',
    shortLabel: 'Rifle',
    displayName: 'Bolt-Action Rifle',
    dimensionLabel: '1.18m',
    category: 'Weapon',
    summary: 'Oiled walnut stock, blued steel barrel & receiver, brass trigger guard, turned bolt handle.',
  },
  {
    id: 'PROP_LANTERN',
    shortLabel: 'Lantern',
    displayName: 'Oil Lantern',
    dimensionLabel: '0.32m',
    category: 'Tool',
    summary: 'Wrought-iron protective cage, beveled glass chimney, warm #FFCB7D glowing wick core.',
  },
  {
    id: 'PROP_ROOM_KEY',
    shortLabel: 'Room Key',
    displayName: 'Room 101 Key',
    dimensionLabel: '0.14m',
    category: 'Story Prop',
    summary: 'Oxidized brass skeleton key with trefoil bow and notched bit for the inn guest room.',
  },
  {
    id: 'PROP_LEDGER',
    shortLabel: 'Ledger',
    displayName: 'Guestbook Ledger',
    dimensionLabel: '0.28m',
    category: 'Story Prop',
    summary: 'Stitched dark-leather bound inn register with brass corner clasps and cream paper block.',
  },
  {
    id: 'PROP_AMPHORA',
    shortLabel: 'Amphora',
    displayName: 'Clay Amphora',
    dimensionLabel: '0.45m',
    category: 'Story Prop',
    summary: 'Wheel-thrown terracotta earthenware jar with twin loop handles and dusty kiln mottling.',
  },
  {
    id: 'PROP_CROWBAR',
    shortLabel: 'Crowbar',
    displayName: 'Iron Crowbar',
    dimensionLabel: '0.65m',
    category: 'Tool',
    summary: 'Forged octagonal dark iron pry bar with curved gooseneck claw and chamfered chisel tip.',
  },
  {
    id: 'PROP_BASKET',
    shortLabel: 'Basket',
    displayName: 'Wicker Market Basket',
    dimensionLabel: '0.34m',
    category: 'Town Prop',
    summary: 'Hand-woven reed & willow market basket with braided rim and arched carrying bail.',
  },
  {
    id: 'PROP_BROOM',
    shortLabel: 'Broom',
    displayName: 'Birch Street Broom',
    dimensionLabel: '1.38m',
    category: 'Town Prop',
    summary: 'Ash-wood pole handle lashed with hemp twine to a flared highland birch-twig sweeping fan.',
  },
  {
    id: 'PROP_CRATE',
    shortLabel: 'Crate',
    displayName: 'Wooden Market Crate',
    dimensionLabel: '0.36m',
    category: 'Town Prop',
    summary: 'Slatted rough-sawn pine stall crate with corner cleats and side hand-grip slats.',
  },
] as const;

export const POSE_LABELS: ReadonlyArray<{ id: PoseMode; label: string }> = [
  { id: 'idle', label: 'Lively Idle' },
  { id: 'politeBow', label: 'Polite Bow' },
  { id: 'rifleAim', label: 'Rifle Aim' },
  { id: 'nervousGlance', label: 'Nervous Glance' },
  { id: 'bindPose', label: 'Bind / T-Pose' },
];
