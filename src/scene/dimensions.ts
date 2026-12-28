/**
 * Single source of truth for Cedar Ridge Cottage architectural dimensions.
 * Coordinate system: +X = Right, +Y = Up, +Z = Front (street elevation).
 * Units: 1 unit = 1 meter.
 */

export const HOUSE = {
  // Foundation & Floor levels
  gradeY: 0,
  floorY: 0.34, // Finished interior & porch deck top elevation
  wallH: 2.86, // Interior wall height (ceiling underside at 3.20m)
  get wallTopY() {
    return this.floorY + this.wallH;
  },

  // Wall thicknesses
  extT: 0.2,
  intT: 0.12,

  // Overall footprint
  // Left wing (Living + Dining + Kitchen) projects forward flush with porch front
  leftX0: -5.2,
  leftX1: -1.2, // Shared partition line between left wing & center zone
  rightX1: 5.2,

  backZ: -4.2,
  porchWallZ: 2.15, // Recessed front wall for Entry & Bedroom
  frontZ: 4.25, // Front face of Left Wing gable & front edge of Covered Porch

  // Interior partition coordinates
  bathRightX: 1.4, // Centerline separating Bathroom/Hallway from Bedroom
  bathFrontZ: -0.95, // Front wall of bathroom
  utilityFrontZ: -0.15, // Small washer/laundry closet beside bathroom door

  // Left Wing interior zones (X: -5.0 to -1.26)
  livingSplitZ: -0.55,
  diningSplitZ: 1.75,

  // Roof geometry
  gableRidgeX: -3.2,
  gableRidgeY: 4.78, // Front gable peak
  mainRidgeZ: -0.85,
  mainRidgeY: 4.46, // Main terracotta roof ridge height
  eaveOverhang: 0.38,

  // Front Porch
  porchStepZ0: 4.25,
  porchStepZ1: 4.95,
  porchStepX0: -1.2,
  porchStepX1: 1.4,
} as const;

export type FinishPresetId = 'greige' | 'limestone' | 'sage' | 'charcoal';

export interface FinishPreset {
  id: FinishPresetId;
  label: string;
  swatch: string;
  stuccoColor: string;
  trimBandColor: string;
  gableColor: string;
  roofTileTint: string;
  windowFrameColor: string;
  postColor: string;
}

export const FINISH_PRESETS: FinishPreset[] = [
  {
    id: 'greige',
    label: 'Warm Greige',
    swatch: '#cabcb1',
    stuccoColor: '#cec0b5',
    trimBandColor: '#dfd5cc',
    gableColor: '#cfc1b6',
    roofTileTint: '#ffffff',
    windowFrameColor: '#3a3028',
    postColor: '#7a4f34',
  },
  {
    id: 'limestone',
    label: 'Limestone',
    swatch: '#e0d8cc',
    stuccoColor: '#e4ddd2',
    trimBandColor: '#f1ece4',
    gableColor: '#e6dfd4',
    roofTileTint: '#f2e0d4',
    windowFrameColor: '#484038',
    postColor: '#8d6446',
  },
  {
    id: 'sage',
    label: 'Coastal Sage',
    swatch: '#a7b2a4',
    stuccoColor: '#aeb9ab',
    trimBandColor: '#e7e6de',
    gableColor: '#b5c0b1',
    roofTileTint: '#e8d8cd',
    windowFrameColor: '#2f3831',
    postColor: '#70513b',
  },
  {
    id: 'charcoal',
    label: 'Modern Slate',
    swatch: '#575b60',
    stuccoColor: '#5c6066',
    trimBandColor: '#d7d5d0',
    gableColor: '#666a70',
    roofTileTint: '#b8aaa2',
    windowFrameColor: '#232629',
    postColor: '#8f5d3c',
  },
];

export type LightingPresetId = 'morning' | 'daylight' | 'golden' | 'evening';

export interface LightingPreset {
  id: LightingPresetId;
  label: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  practicalIntensity: number; // Interior lamps + exterior coach sconces
  envIntensity: number;
}

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: 'morning',
    label: 'Morning',
    skyTop: '#7fa8cf',
    skyHorizon: '#e5ecf2',
    fogColor: '#dee7ef',
    fogNear: 28,
    fogFar: 92,
    sunColor: '#fff1dc',
    sunIntensity: 2.35,
    sunPos: [15, 13, 14],
    hemiSky: '#a8cbe8',
    hemiGround: '#5f694e',
    hemiIntensity: 0.78,
    fillColor: '#c7dcf2',
    fillIntensity: 0.55,
    rimColor: '#e4eef8',
    rimIntensity: 0.45,
    exposure: 1.06,
    practicalIntensity: 0.25,
    envIntensity: 0.55,
  },
  {
    id: 'daylight',
    label: 'Daylight',
    skyTop: '#2f6aa6',
    skyHorizon: '#cbdde9',
    fogColor: '#cddde8',
    fogNear: 34,
    fogFar: 108,
    sunColor: '#fff4e2',
    sunIntensity: 2.25,
    sunPos: [12, 16, 14],
    hemiSky: '#8cb8de',
    hemiGround: '#4a5738',
    hemiIntensity: 0.68,
    fillColor: '#a8c6e6',
    fillIntensity: 0.45,
    rimColor: '#dce8f4',
    rimIntensity: 0.34,
    exposure: 0.94,
    practicalIntensity: 0.14,
    envIntensity: 0.48,
  },
  {
    id: 'golden',
    label: 'Golden Hour',
    skyTop: '#4e6c96',
    skyHorizon: '#eab98c',
    fogColor: '#d9b597',
    fogNear: 26,
    fogFar: 86,
    sunColor: '#ffc580',
    sunIntensity: 3.1,
    sunPos: [-16, 7.2, 13],
    hemiSky: '#b0b8d1',
    hemiGround: '#61503c',
    hemiIntensity: 0.68,
    fillColor: '#9fb6d8',
    fillIntensity: 0.5,
    rimColor: '#ffd4a3',
    rimIntensity: 0.7,
    exposure: 1.05,
    practicalIntensity: 1.15,
    envIntensity: 0.48,
  },
  {
    id: 'evening',
    label: 'Twilight',
    skyTop: '#162138',
    skyHorizon: '#3c4d6b',
    fogColor: '#26334d',
    fogNear: 24,
    fogFar: 82,
    sunColor: '#8baad9',
    sunIntensity: 0.72,
    sunPos: [-12, 10, -10],
    hemiSky: '#465d85',
    hemiGround: '#242922',
    hemiIntensity: 0.52,
    fillColor: '#5c75a1',
    fillIntensity: 0.38,
    rimColor: '#89a7d6',
    rimIntensity: 0.35,
    exposure: 1.08,
    practicalIntensity: 3.4,
    envIntensity: 0.28,
  },
];

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'rear'
  | 'side'
  | 'porch'
  | 'plan'
  | 'living'
  | 'kitchen'
  | 'bedroom'
  | 'bathroom';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  group: 'exterior' | 'interior';
  pos: [number, number, number];
  target: [number, number, number];
  suggestedRoofMode?: 'full' | 'cutaway';
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'hero',
    label: '3/4 Hero',
    group: 'exterior',
    pos: [11.6, 5.3, 15.8],
    target: [1.55, 1.85, 0.2],
    suggestedRoofMode: 'full',
  },
  {
    id: 'front',
    label: 'Front View',
    group: 'exterior',
    pos: [0.1, 2.35, 14.5],
    target: [0.0, 2.0, 1.4],
    suggestedRoofMode: 'full',
  },
  {
    id: 'porch',
    label: 'Porch & Entry',
    group: 'exterior',
    pos: [4.2, 2.1, 7.6],
    target: [0.4, 1.75, 2.3],
    suggestedRoofMode: 'full',
  },
  {
    id: 'side',
    label: 'Left Wing',
    group: 'exterior',
    pos: [-13.2, 4.4, 7.8],
    target: [-1.2, 1.85, 0.0],
    suggestedRoofMode: 'full',
  },
  {
    id: 'rear',
    label: 'Garden Rear',
    group: 'exterior',
    pos: [-8.5, 5.0, -13.5],
    target: [0.0, 1.75, -0.5],
    suggestedRoofMode: 'full',
  },
  {
    id: 'plan',
    label: 'Floor Plan',
    group: 'interior',
    pos: [0.0, 14.8, 3.6],
    target: [0.0, 0.6, 0.0],
    suggestedRoofMode: 'cutaway',
  },
  {
    id: 'living',
    label: 'Living Room',
    group: 'interior',
    pos: [-2.9, 6.2, 2.9],
    target: [-3.2, 0.9, -2.2],
    suggestedRoofMode: 'cutaway',
  },
  {
    id: 'kitchen',
    label: 'Kitchen & Dining',
    group: 'interior',
    pos: [-0.2, 5.8, 6.2],
    target: [-3.3, 1.0, 1.9],
    suggestedRoofMode: 'cutaway',
  },
  {
    id: 'bedroom',
    label: 'Bedroom',
    group: 'interior',
    pos: [4.4, 6.6, 5.2],
    target: [3.2, 0.9, -1.6],
    suggestedRoofMode: 'cutaway',
  },
  {
    id: 'bathroom',
    label: 'Bathroom',
    group: 'interior',
    pos: [0.1, 6.1, 2.4],
    target: [0.1, 0.95, -2.5],
    suggestedRoofMode: 'cutaway',
  },
];

export interface RoomInfo {
  id: CameraPresetId;
  name: string;
  dimensions: string;
  areaSqm: string;
  summary: string;
}

export const ROOM_INFO: Record<string, RoomInfo> = {
  living: {
    id: 'living',
    name: 'Living Room',
    dimensions: '3.8 × 3.5 m',
    areaSqm: '13.3 m²',
    summary: 'Open rear lounge with backyard deck access, sofa wall, TV console, and natural garden light.',
  },
  kitchen: {
    id: 'kitchen',
    name: 'Kitchen & Dining',
    dimensions: '3.8 × 4.6 m',
    areaSqm: '17.5 m²',
    summary: 'L-shaped shaker kitchen with double sink beneath the front gable window and a 6-seat dining zone.',
  },
  bedroom: {
    id: 'bedroom',
    name: 'Primary Bedroom',
    dimensions: '3.6 × 5.8 m',
    areaSqm: '20.9 m²',
    summary: 'Generous suite featuring built-in wardrobe storage, queen bed, dresser, and twin tall porch windows.',
  },
  bathroom: {
    id: 'bathroom',
    name: 'Bathroom & Laundry',
    dimensions: '2.5 × 3.0 m',
    areaSqm: '7.5 m²',
    summary: 'Glass-enclosed walk-in mosaic shower, wood vanity with mirror, WC, and tucked utility washer nook.',
  },
  porch: {
    id: 'porch',
    name: 'Covered Front Porch',
    dimensions: '6.4 × 2.1 m',
    areaSqm: '13.4 m²',
    summary: 'Sheltered timber-deck veranda with stained cedar columns, stone-capped knee wall, and entry steps.',
  },
};

export type NavigationMode = 'orbit' | 'walk' | 'seat' | 'tour';
export type RenderQuality = 'draft' | 'standard' | 'studio';

export interface LensPreset {
  id: string;
  label: string;
  mm: number;
  /** Physical vertical FOV (deg) on 36x24mm full-frame sensor */
  fov: number;
}

export const LENS_PRESETS: LensPreset[] = [
  { id: '24mm', label: '24mm', mm: 24, fov: 53.1 },
  { id: '35mm', label: '35mm', mm: 35, fov: 37.8 },
  { id: '50mm', label: '50mm', mm: 50, fov: 27.0 },
  { id: '85mm', label: '85mm', mm: 85, fov: 16.1 },
];

export const ROOF_TINT_SWATCHES: { id: string; label: string; color: string }[] = [
  { id: 'clay', label: 'Terracotta', color: '#ffffff' },
  { id: 'sienna', label: 'Burnt Sienna', color: '#d29d84' },
  { id: 'sandstone', label: 'Sand Clay', color: '#eadcc9' },
  { id: 'charcoal', label: 'Weathered Slate', color: '#8f8b88' },
];

export const TIMBER_SWATCHES: { id: string; label: string; color: string }[] = [
  { id: 'cedar', label: 'Warm Cedar', color: '#7a4f34' },
  { id: 'walnut', label: 'Dark Walnut', color: '#4d3324' },
  { id: 'honey', label: 'Honey Oak', color: '#9e7248' },
  { id: 'ebony', label: 'Charred Pine', color: '#2b2826' },
];

export interface FinishEstimate {
  tier: string;
  perSqmUsd: number;
  totalUsd: number;
  energyRating: string;
  glazingUValue: string;
}

export const FINISH_ESTIMATES: Record<FinishPresetId, FinishEstimate> = {
  greige: {
    tier: 'Signature Stucco',
    perSqmUsd: 2450,
    totalUsd: 178850,
    energyRating: 'A',
    glazingUValue: '1.1 W/m²K',
  },
  limestone: {
    tier: 'Architectural Lime',
    perSqmUsd: 2680,
    totalUsd: 195640,
    energyRating: 'A+',
    glazingUValue: '0.95 W/m²K',
  },
  sage: {
    tier: 'Coastal Mineral',
    perSqmUsd: 2520,
    totalUsd: 183960,
    energyRating: 'A',
    glazingUValue: '1.05 W/m²K',
  },
  charcoal: {
    tier: 'Thermal Slate',
    perSqmUsd: 2820,
    totalUsd: 205860,
    energyRating: 'A+',
    glazingUValue: '0.88 W/m²K',
  },
};

export interface RoomScheduleRow {
  id: CameraPresetId;
  name: string;
  dimensions: string;
  areaSqm: number;
  finish: string;
  windowCount: number;
}

export const ROOM_SCHEDULE: RoomScheduleRow[] = [
  { id: 'living', name: 'Living Room', dimensions: '3.8 × 3.5 m', areaSqm: 13.3, finish: 'Honey Oak Plank', windowCount: 2 },
  { id: 'kitchen', name: 'Kitchen & Dining', dimensions: '3.8 × 4.6 m', areaSqm: 17.5, finish: 'Ceramic Tile / Oak', windowCount: 2 },
  { id: 'bedroom', name: 'Primary Bedroom', dimensions: '3.6 × 5.8 m', areaSqm: 20.9, finish: 'Honey Oak Plank', windowCount: 3 },
  { id: 'bathroom', name: 'Bath & Laundry', dimensions: '2.5 × 3.0 m', areaSqm: 7.5, finish: 'Mosaic / Stone Tile', windowCount: 1 },
  { id: 'porch', name: 'Front Porch', dimensions: '6.4 × 2.1 m', areaSqm: 13.4, finish: 'Cedar Decking', windowCount: 0 },
];

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const TOUR_KEYFRAMES: { pos: [number, number, number]; target: [number, number, number] }[] = [
  { pos: [11.2, 4.8, 13.6], target: [0.0, 1.85, 0.4] },
  { pos: [4.8, 2.3, 9.2], target: [0.6, 1.85, 2.2] },
  { pos: [-5.6, 2.9, 11.4], target: [-1.4, 1.9, 1.8] },
  { pos: [-13.4, 4.5, 5.2], target: [-1.0, 1.8, -0.4] },
  { pos: [-8.6, 5.2, -13.2], target: [-0.2, 1.65, -0.8] },
  { pos: [9.4, 6.2, -10.4], target: [0.4, 1.75, -0.4] },
  { pos: [13.2, 5.0, 2.4], target: [0.4, 1.8, 0.2] },
];

export interface SeatSpot {
  id: string;
  label: string;
  actionLabel: string;
  posture: 'sit' | 'lie';
  roomLabel: string;
  eyePos: [number, number, number];
  lookTarget: [number, number, number];
  standPos: [number, number, number];
  /** Hitbox center & size in world space (layer 1 raycasting) */
  hitCenter: [number, number, number];
  hitSize: [number, number, number];
  maxYawDeg?: number;
  maxPitchDeg?: number;
  note: string;
}

const FY = HOUSE.floorY + 0.02;

export const SEAT_SPOTS: SeatSpot[] = [
  // Living Room 3-seat Sofa (faces -X toward TV console & garden window)
  {
    id: 'sofa-center',
    label: 'Living Room Sofa',
    actionLabel: 'Sit on Sofa',
    posture: 'sit',
    roomLabel: 'Living Room',
    eyePos: [-1.92, FY + 1.12, -2.18],
    lookTarget: [-4.72, FY + 1.05, -2.18],
    standPos: [-2.65, FY + 1.62, -2.18],
    hitCenter: [-1.76, FY + 0.45, -2.18],
    hitSize: [0.92, 0.9, 2.12],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Relaxed center sofa seat facing the flat-screen TV console, coffee table, and rear garden light.',
  },
  // Dining Table Chairs (6 real individual chairs!)
  {
    id: 'dining-nw',
    label: 'Dining Chair (North-West)',
    actionLabel: 'Sit at Dining Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-3.72, FY + 1.12, 0.01],
    lookTarget: [-3.22, FY + 0.85, 0.95],
    standPos: [-3.72, FY + 1.62, -0.42],
    hitCenter: [-3.72, FY + 0.48, 0.01],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'View across the oak dining table toward the kitchen sink window and front gable.',
  },
  {
    id: 'dining-ne',
    label: 'Dining Chair (North-East)',
    actionLabel: 'Sit at Dining Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-2.92, FY + 1.12, 0.01],
    lookTarget: [-3.35, FY + 0.86, 1.1],
    standPos: [-2.92, FY + 1.62, -0.42],
    hitCenter: [-2.92, FY + 0.48, 0.01],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Sunny corner seat overlooking the dining centerpiece and L-shaped shaker kitchen.',
  },
  {
    id: 'dining-sw',
    label: 'Dining Chair (South-West)',
    actionLabel: 'Sit at Dining Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-3.72, FY + 1.12, 1.11],
    lookTarget: [-3.25, FY + 1.0, -0.45],
    standPos: [-3.72, FY + 1.62, 1.5],
    hitCenter: [-3.72, FY + 0.48, 1.11],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Looking across the dining room straight into the living lounge and backyard patio door.',
  },
  {
    id: 'dining-se',
    label: 'Dining Chair (South-East)',
    actionLabel: 'Sit at Dining Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-2.92, FY + 1.12, 1.11],
    lookTarget: [-3.32, FY + 1.0, -1.2],
    standPos: [-2.45, FY + 1.62, 1.15],
    hitCenter: [-2.92, FY + 0.48, 1.11],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Open view linking dining, living room, and entry hallway.',
  },
  {
    id: 'dining-west',
    label: 'Dining Chair (Head West)',
    actionLabel: 'Sit at Head of Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-4.24, FY + 1.12, 0.56],
    lookTarget: [-1.4, FY + 1.0, 0.56],
    standPos: [-4.58, FY + 1.62, 0.56],
    hitCenter: [-4.24, FY + 0.48, 0.56],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Commanding view down the dining table toward the entry foyer and tall porch window.',
  },
  {
    id: 'dining-east',
    label: 'Dining Chair (Head East)',
    actionLabel: 'Sit at Head of Table',
    posture: 'sit',
    roomLabel: 'Dining Room',
    eyePos: [-2.4, FY + 1.12, 0.56],
    lookTarget: [-5.0, FY + 1.12, 0.56],
    standPos: [-1.95, FY + 1.62, 0.56],
    hitCenter: [-2.4, FY + 0.48, 0.56],
    hitSize: [0.52, 0.96, 0.52],
    maxYawDeg: 85,
    maxPitchDeg: 52,
    note: 'Looking straight across the dining table through the wide side garden window.',
  },
  // Master Bedroom Queen Bed (real pillow reclining POV!)
  {
    id: 'bed-recline',
    label: 'Primary Queen Bed',
    actionLabel: 'Lie on Bed',
    posture: 'lie',
    roomLabel: 'Primary Bedroom',
    eyePos: [3.58, FY + 0.96, -3.38],
    lookTarget: [3.22, FY + 1.18, 1.8],
    standPos: [2.72, FY + 1.62, -2.0],
    hitCenter: [3.58, FY + 0.46, -2.84],
    hitSize: [1.85, 0.95, 2.2],
    maxYawDeg: 95,
    maxPitchDeg: 58,
    note: 'Morning pillow perspective looking straight out through the tall porch window and onto the veranda.',
  },
  // Covered Front Porch Rattan Lounge Chairs
  {
    id: 'porch-chair-left',
    label: 'Porch Lounge Chair (Left)',
    actionLabel: 'Sit on Porch Chair',
    posture: 'sit',
    roomLabel: 'Covered Front Porch',
    eyePos: [2.85, HOUSE.floorY + 1.05, 3.45],
    lookTarget: [4.2, HOUSE.floorY + 1.08, 7.6],
    standPos: [2.35, HOUSE.floorY + 1.62, 2.85],
    hitCenter: [2.85, HOUSE.floorY + 0.48, 3.45],
    hitSize: [0.8, 0.92, 0.8],
    maxYawDeg: 95,
    maxPitchDeg: 50,
    note: 'Shaded front veranda seat looking past the cedar posts and stone-capped knee wall toward the lawn.',
  },
  {
    id: 'porch-chair-right',
    label: 'Porch Lounge Chair (Right)',
    actionLabel: 'Sit on Porch Chair',
    posture: 'sit',
    roomLabel: 'Covered Front Porch',
    eyePos: [4.18, HOUSE.floorY + 1.05, 3.38],
    lookTarget: [1.8, HOUSE.floorY + 1.08, 7.8],
    standPos: [3.5, HOUSE.floorY + 1.62, 2.75],
    hitCenter: [4.18, HOUSE.floorY + 0.48, 3.38],
    hitSize: [0.8, 0.92, 0.8],
    maxYawDeg: 95,
    maxPitchDeg: 50,
    note: 'Quiet corner lounge facing the front paver walkway and surrounding garden shrubs.',
  },
];

function lerpHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 255;
  const ag = (ah >> 8) & 255;
  const ab = ah & 255;
  const br = (bh >> 16) & 255;
  const bg = (bh >> 8) & 255;
  const bb = bh & 255;
  const rr = Math.round(ar + (br - ar) * c);
  const rg = Math.round(ag + (bg - ag) * c);
  const rb = Math.round(ab + (bb - ab) * c);
  return `#${((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)}`;
}

/**
 * Computes physical solar position vector for a given hour and day-of-year
 * assuming mid-latitude Northern Hemisphere site (~38°N, front elevation facing South +Z).
 */
export function computeSunPosition(hour: number, dayOfYear = 172, radius = 24): [number, number, number] {
  const lat = (38 * Math.PI) / 180;
  // Solar declination angle (radians)
  const decl = (23.44 * Math.PI / 180) * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  // Hour angle (0 at solar noon = 12:30, 15° per hour)
  const ha = ((hour - 12.5) * 15 * Math.PI) / 180;

  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const cosEl = Math.max(0.001, Math.cos(el));

  const cosAz = (Math.sin(decl) - Math.sin(lat) * sinEl) / (Math.cos(lat) * cosEl);
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (ha > 0) az = 2 * Math.PI - az; // Afternoon -> West (+X)

  // Map: North = -Z, South = +Z, East = -X, West = +X
  const sx = -Math.sin(az) * cosEl * radius;
  const sy = Math.max(1.2, sinEl * radius);
  const sz = -Math.cos(az) * cosEl * radius;
  return [sx, sy, sz];
}

/**
 * Continuous real-world solar & atmospheric state from 5.5 (dawn) to 21.0 (night)
 * across any day of the year (1..365).
 */
export function computeSolarState(hour: number, dayOfYear = 172) {
  const h = Math.max(5.5, Math.min(21.0, hour));
  const rawPos = computeSunPosition(h, dayOfYear, 26);

  // True astronomical elevation & azimuth in degrees for the telemetry display
  const lat = (38 * Math.PI) / 180;
  const decl = (23.44 * Math.PI / 180) * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const ha = ((h - 12.5) * 15 * Math.PI) / 180;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const elevDeg = (Math.asin(Math.max(-1, Math.min(1, sinEl))) * 180) / Math.PI;
  const cosEl = Math.max(0.001, Math.cos((elevDeg * Math.PI) / 180));
  const cosAz = (Math.sin(decl) - Math.sin(lat) * sinEl) / (Math.cos(lat) * cosEl);
  let azDeg = (Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI;
  if (ha > 0) azDeg = 360 - azDeg;

  // Approximate clear-sky Direct Normal Irradiance (W/m²) using Kasten-Young air mass proxy
  const irradianceWm2 =
    elevDeg > 0
      ? Math.round(980 * Math.pow(Math.max(0, Math.sin((elevDeg * Math.PI) / 180)), 0.72))
      : 0;

  // Night factor [0=day, 1=deep twilight/night] driven directly by physical solar elevation!
  const nightFactor = Math.max(0, Math.min(1, 1 - (elevDeg + 6) / 18));

  let skyTop = '#5a8ec0';
  let skyHorizon = '#dce6ef';
  let fogColor = '#d6e1ea';
  let sunColor = '#fff6e8';
  let sunIntensity = 2.85;
  let hemiSky = '#9ec4e6';
  let hemiGround = '#5d6b47';
  let hemiIntensity = 0.85;
  let envIntensity = 0.62;
  let practicalAuto = 0.15;
  let exposure = 1.04;

  if (elevDeg <= -2) {
    // Twilight / Night
    const t = Math.max(0, Math.min(1, (-elevDeg - 2) / 14));
    skyTop = lerpHex('#2b3b5c', '#0e1626', t);
    skyHorizon = lerpHex('#5c5569', '#212f48', t);
    fogColor = lerpHex('#3d4256', '#1b263b', t);
    sunColor = lerpHex('#b89cb8', '#809ecc', t);
    sunIntensity = Math.max(0.45, 0.9 - t * 0.4);
    hemiSky = lerpHex('#536385', '#324468', t);
    hemiGround = '#1e241e';
    hemiIntensity = Math.max(0.36, 0.52 - t * 0.14);
    envIntensity = Math.max(0.22, 0.34 - t * 0.1);
    practicalAuto = 2.6 + t * 1.4;
    exposure = 1.06;
  } else if (elevDeg <= 16) {
    // Golden hour / sunrise / sunset
    const t = Math.max(0, Math.min(1, (elevDeg + 2) / 18));
    skyTop = lerpHex('#314468', '#759ec4', t);
    skyHorizon = lerpHex('#df9668', '#e5dfd6', t);
    fogColor = lerpHex('#c49072', '#dad5cd', t);
    sunColor = lerpHex('#ffa95e', '#ffe8ca', t);
    sunIntensity = 1.25 + t * 1.35;
    hemiSky = lerpHex('#847f9c', '#a4c4df', t);
    hemiGround = lerpHex('#4d3e31', '#5c6548', t);
    hemiIntensity = 0.54 + t * 0.24;
    envIntensity = 0.34 + t * 0.22;
    practicalAuto = 2.35 * (1 - t) + 0.18;
    exposure = 1.05;
  } else {
    // Bright crisp daylight
    const t = Math.max(0, Math.min(1, (elevDeg - 16) / 48));
    skyTop = lerpHex('#709ac2', '#5287bc', t);
    skyHorizon = lerpHex('#e2e8ee', '#d8e4ee', t);
    fogColor = lerpHex('#dce5ec', '#d4e0ea', t);
    sunColor = lerpHex('#ffeed6', '#fff8f0', t);
    sunIntensity = 2.6 + t * 0.4;
    hemiSky = lerpHex('#a2c4e2', '#99c2e8', t);
    hemiIntensity = 0.78 + t * 0.1;
    envIntensity = 0.56 + t * 0.08;
    practicalAuto = 0.12;
    exposure = 1.03;
  }

  return {
    sunPos: rawPos,
    elevationDeg: Math.round(elevDeg * 10) / 10,
    azimuthDeg: Math.round(azDeg),
    irradianceWm2,
    nightFactor,
    skyTop,
    skyHorizon,
    fogColor,
    sunColor,
    sunIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    envIntensity,
    practicalAuto,
    exposure,
  };
}

