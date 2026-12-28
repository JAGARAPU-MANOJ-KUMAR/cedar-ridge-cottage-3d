export type LuxuryPropertyId =
  | 'aurelia'
  | 'marina'
  | 'horizon'
  | 'verdant'
  | 'solstice-villa'
  | 'cedar-ridge';

export type AppScreen =
  | 'explore'
  | 'floors'
  | 'cutaway'
  | 'walk'
  | 'design'
  | 'build'
  | 'reserve';

export type RoomId = 'living' | 'dining' | 'kitchen' | 'bedroom' | 'bath' | 'study' | 'balcony';

export interface LuxuryProperty {
  id: LuxuryPropertyId;
  name: string;
  district: string;
  kind: 'Tower' | 'Waterfront' | 'Commercial' | 'Villa' | 'Cottage';
  totalFloors: number;
  floorHeightM: number;
  basePriceUsd: number;
  baseSqft: number;
  bedrooms: string;
  readyLabel: string;
  completionPct: number;
  hasWater?: boolean;
  /** Style seed for sculptural cantilevered travertine floorplates */
  slabPalette: { slab: string; rib: string; glass: string; interiorGlow: string };
  summary: string;
}

export const LUXURY_PROPERTIES: LuxuryProperty[] = [
  {
    id: 'aurelia',
    name: 'Aurelia Residences',
    district: 'Downtown District',
    kind: 'Tower',
    totalFloors: 40,
    floorHeightM: 4.0,
    basePriceUsd: 1650000,
    baseSqft: 3550,
    bedrooms: '3 bedrooms',
    readyLabel: 'Ready 2028',
    completionPct: 72,
    slabPalette: {
      slab: '#d8cdbe',
      rib: '#9e7c58',
      glass: '#869aa8',
      interiorGlow: '#ffd496',
    },
    summary: 'Sculpted cantilevered travertine floorplates with brushed bronze ribs and curved panoramic glazing.',
  },
  {
    id: 'marina',
    name: 'Marina Curve',
    district: 'Harbor Waterfront',
    kind: 'Waterfront',
    totalFloors: 32,
    floorHeightM: 3.8,
    basePriceUsd: 1420000,
    baseSqft: 2980,
    bedrooms: '2–3 bedrooms',
    readyLabel: 'Ready 2029',
    completionPct: 54,
    hasWater: true,
    slabPalette: {
      slab: '#dfd9cf',
      rib: '#8a8275',
      glass: '#789bb0',
      interiorGlow: '#ffcf88',
    },
    summary: 'Undulating coastal limestone ribbons overlooking the harbor marina with private deep-wrap terraces.',
  },
  {
    id: 'horizon',
    name: 'Horizon Atelier',
    district: 'Business Quarter',
    kind: 'Commercial',
    totalFloors: 26,
    floorHeightM: 4.2,
    basePriceUsd: 2150000,
    baseSqft: 4400,
    bedrooms: 'Full-floor suite',
    readyLabel: 'Ready 2027',
    completionPct: 84,
    slabPalette: {
      slab: '#c9c5bd',
      rib: '#5b564e',
      glass: '#6f8594',
      interiorGlow: '#ffdca8',
    },
    summary: 'Double-cantilevered executive tower uniting bronze architectural mullions with column-free plates.',
  },
  {
    id: 'verdant',
    name: 'Verdant Terrace',
    district: 'Park District',
    kind: 'Tower',
    totalFloors: 20,
    floorHeightM: 3.9,
    basePriceUsd: 1180000,
    baseSqft: 2460,
    bedrooms: '2 bedrooms',
    readyLabel: 'Ready 2028',
    completionPct: 62,
    slabPalette: {
      slab: '#d4cab9',
      rib: '#7d6044',
      glass: '#7e998c',
      interiorGlow: '#ffd69a',
    },
    summary: 'Biophilic stepped residences wrapped in warm timber soffits and landscaped hanging sky terraces.',
  },
  {
    id: 'solstice-villa',
    name: 'Solstice Villa',
    district: 'Hillside Estates',
    kind: 'Villa',
    totalFloors: 2,
    floorHeightM: 3.6,
    basePriceUsd: 1890000,
    baseSqft: 3820,
    bedrooms: '4 bedrooms',
    readyLabel: 'Ready 2027',
    completionPct: 88,
    hasWater: true,
    slabPalette: {
      slab: '#dcd5c9',
      rib: '#6d5139',
      glass: '#84a2b0',
      interiorGlow: '#ffd490',
    },
    summary: 'Cantilevered concrete and limestone hillside residence framing a serene infinity lap pool.',
  },
  {
    id: 'cedar-ridge',
    name: 'Cedar Ridge',
    district: 'Garden Lots',
    kind: 'Cottage',
    totalFloors: 1,
    floorHeightM: 3.2,
    basePriceUsd: 245000,
    baseSqft: 785,
    bedrooms: '1 bedroom',
    readyLabel: 'Move-in ready',
    completionPct: 100,
    slabPalette: {
      slab: '#d6cbc0',
      rib: '#7a5236',
      glass: '#9fb4c2',
      interiorGlow: '#ffd59a',
    },
    summary: 'Warm stucco suburban cottage with clay barrel-tile roof, cedar porch, and furnished rooms.',
  },
];

export interface FloorDetails {
  floor: number;
  heightM: number;
  priceUsd: number;
  sqft: number;
  sqm: number;
  bedrooms: string;
  orientation: string;
}

export function getFloorDetails(prop: LuxuryProperty, floor: number): FloorDetails {
  const f = Math.max(1, Math.min(prop.totalFloors, floor));
  const ratio = prop.totalFloors > 1 ? (f - 1) / (prop.totalFloors - 1) : 0;
  const premium = 1 + ratio * 0.68 + (f === prop.totalFloors ? 0.22 : 0);
  const priceUsd = Math.round((prop.basePriceUsd * premium) / 10000) * 10000;
  const sqft = Math.round(prop.baseSqft * (1 + (f >= prop.totalFloors - 2 && prop.totalFloors > 2 ? 0.14 : 0)));
  const sqm = Math.round(sqft / 10.7639);
  const heightM = Math.round(f * prop.floorHeightM);
  const orientations = ['South–West skyline', 'North–East park', '360° panoramic corner', 'Harbor sunset'];
  return {
    floor: f,
    heightM,
    priceUsd,
    sqft,
    sqm,
    bedrooms:
      prop.totalFloors > 3 && f >= prop.totalFloors - 2 ? '4 bedroom penthouse' : prop.bedrooms,
    orientation: prop.totalFloors <= 2 ? 'Full private lot' : orientations[f % orientations.length],
  };
}

export interface RoomCameraStop {
  id: RoomId;
  label: string;
  eyePos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

/**
 * Carefully framed Architectural Digest interior viewpoints inside the full-height
 * curved luxury residence (centered around local origin [0,0,0]).
 * Curved panoramic window wall faces +Z looking straight out over the 3D skyline!
 */
export const ROOM_STOPS: RoomCameraStop[] = [
  {
    id: 'living',
    label: 'Living room',
    eyePos: [-4.65, 1.66, -0.45],
    lookAt: [0.35, 1.28, 4.95],
    fov: 56,
  },
  {
    id: 'dining',
    label: 'Dining',
    eyePos: [-4.9, 1.55, -2.5],
    lookAt: [-0.8, 1.2, 2.2],
    fov: 52,
  },
  {
    id: 'kitchen',
    label: 'Kitchen',
    eyePos: [-0.8, 1.58, -1.3],
    lookAt: [-5.1, 1.18, -3.2],
    fov: 52,
  },
  {
    id: 'bedroom',
    label: 'Bedroom',
    eyePos: [1.9, 1.46, 0.35],
    lookAt: [4.6, 1.12, -2.85],
    fov: 54,
  },
  {
    id: 'bath',
    label: 'Bath',
    eyePos: [2.15, 1.55, -3.95],
    lookAt: [5.45, 1.0, -3.95],
    fov: 54,
  },
  {
    id: 'study',
    label: 'Study',
    eyePos: [-1.1, 1.52, 2.85],
    lookAt: [-5.2, 1.22, 1.15],
    fov: 52,
  },
  {
    id: 'balcony',
    label: 'Balcony',
    eyePos: [-2.6, 1.55, 5.55],
    lookAt: [1.6, 1.42, 8.8],
    fov: 56,
  },
];

export interface InteriorStylePreset {
  id: string;
  label: string;
  deltaUsd: number;
  wall: string;
  floor: string;
  sofa: string;
  accent: string;
  wood: string;
  metal: string;
  swatch: string;
}

export const INTERIOR_STYLES: InteriorStylePreset[] = [
  {
    id: 'travertine',
    label: 'Travertine',
    deltaUsd: 0,
    wall: '#ebe3d5',
    floor: '#c9ad8a',
    sofa: '#ece6da',
    accent: '#9c623d',
    wood: '#7a563b',
    metal: '#9c7d59',
    swatch: '#d6c6af',
  },
  {
    id: 'japandi',
    label: 'Japandi',
    deltaUsd: 38000,
    wall: '#f0ece4',
    floor: '#d8c5a8',
    sofa: '#ddd6c9',
    accent: '#6f7c6b',
    wood: '#9e7d5a',
    metal: '#5c5349',
    swatch: '#c8b89d',
  },
  {
    id: 'coastal',
    label: 'Coastal',
    deltaUsd: 31000,
    wall: '#eff0ed',
    floor: '#cbbca6',
    sofa: '#e6e8e6',
    accent: '#597482',
    wood: '#8f775e',
    metal: '#858078',
    swatch: '#9aaab2',
  },
  {
    id: 'espresso',
    label: 'Noir Bronze',
    deltaUsd: 54000,
    wall: '#c8bfb2',
    floor: '#6b4e38',
    sofa: '#4e4842',
    accent: '#b07b4f',
    wood: '#3e2c20',
    metal: '#b59062',
    swatch: '#4a382c',
  },
];

export const SOFA_FINISHES = [
  { id: 'boucle', label: 'Boucle Ivory', deltaUsd: 0, color: '#eee8dc' },
  { id: 'sand', label: 'Warm Sand', deltaUsd: 4500, color: '#cab8a1' },
  { id: 'cognac', label: 'Cognac Leather', deltaUsd: 14000, color: '#9c6239' },
  { id: 'olive', label: 'Moss Velvet', deltaUsd: 7500, color: '#5f6f58' },
] as const;

export const FLOOR_FINISHES = [
  { id: 'honey-oak', label: 'Honey Oak', deltaUsd: 0, color: '#c7aa86' },
  { id: 'walnut', label: 'Dark Walnut', deltaUsd: 12000, color: '#6b4a33' },
  { id: 'limestone', label: 'Honed Stone', deltaUsd: 18500, color: '#dad2c4' },
  { id: 'pale-ash', label: 'Bleached Ash', deltaUsd: 8000, color: '#dfd5c3' },
] as const;

export const BUILD_STAGES = [
  { pct: 15, label: 'Foundations & piling', date: 'Month 3', share: '10%' },
  { pct: 38, label: 'Podium & concrete core', date: 'Month 8', share: '20%' },
  { pct: 68, label: 'Travertine floorplates', date: 'Month 15', share: '25%' },
  { pct: 86, label: 'Curved glazing & bronze', date: 'Month 21', share: '20%' },
  { pct: 95, label: 'Luxury interior fit-out', date: 'Month 26', share: '15%' },
  { pct: 100, label: 'Handover & keys', date: 'Dec 2028', share: '10%' },
];

export function formatMoney(usd: number, compact = false): string {
  if (compact) {
    if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
    return `$${Math.round(usd / 1000)}K`;
  }
  return `$${usd.toLocaleString('en-US')}`;
}
