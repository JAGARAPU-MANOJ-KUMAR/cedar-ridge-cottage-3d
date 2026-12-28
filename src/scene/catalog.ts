export type ProjectCategory = 'all' | 'skyline' | 'commercial' | 'house';
export type ProjectId =
  | 'aurelia-tower'
  | 'marina-crest'
  | 'vertex-plaza'
  | 'verdant-rise'
  | 'solstice-villa'
  | 'cedar-ridge';

export type StudioTab = 'projects' | 'floors' | 'design' | 'build' | 'review';
export type SkyMood = 'morning' | 'daylight' | 'golden' | 'night';

export interface ProjectSpec {
  id: ProjectId;
  name: string;
  district: string;
  category: Exclude<ProjectCategory, 'all'>;
  kindLabel: string;
  totalFloors: number;
  floorHeightM: number;
  heightM: number;
  basePriceUsd: number;
  baseAreaSqm: number;
  bedroomsRange: string;
  readyYear: number;
  status: string;
  completionPct: number;
  dueDate: string;
  accentHex: string;
  summary: string;
  rooms: string[];
  amenities: string[];
  defaultCamera: { pos: [number, number, number]; target: [number, number, number] };
  hasWater?: boolean;
  /** Footprint width & depth in meters (used for floorplates, highlights, and crane rig) */
  footprint: [number, number];
}

export const PROJECTS: ProjectSpec[] = [
  {
    id: 'aurelia-tower',
    name: 'Aurelia Tower',
    district: 'Downtown Financial',
    category: 'skyline',
    kindLabel: 'Supertall Residential',
    totalFloors: 42,
    floorHeightM: 3.8,
    heightM: 172,
    basePriceUsd: 1850000,
    baseAreaSqm: 265,
    bedroomsRange: '2–4 Bed',
    readyYear: 2028,
    status: 'Structure Active',
    completionPct: 68,
    dueDate: 'Nov 2028',
    accentHex: '#46a6a0',
    summary: 'Fluted low-E curtain wall tower with bronze fins, sky-deck infinity pool, and full-floor residence plates.',
    rooms: ['Living', 'Dining', 'Kitchen', 'Primary Suite', 'Study', 'Balcony'],
    amenities: ['Sky Pool', 'Wellness Spa', 'Private Gym', 'Residents Lounge'],
    defaultCamera: { pos: [62, 38, 86], target: [10, 26, 0] },
    footprint: [16, 12],
  },
  {
    id: 'marina-crest',
    name: 'Marina Crest',
    district: 'Harbor Waterfront',
    category: 'skyline',
    kindLabel: 'Waterfront Tower',
    totalFloors: 28,
    floorHeightM: 3.6,
    heightM: 108,
    basePriceUsd: 1290000,
    baseAreaSqm: 198,
    bedroomsRange: '1–3 Bed',
    readyYear: 2029,
    status: 'Podium Complete',
    completionPct: 46,
    dueDate: 'May 2029',
    accentHex: '#5ea4b8',
    summary: 'Sculptural cantilevered concrete balcony waves overlooking the animated harbor basin and promenade.',
    rooms: ['Living', 'Dining', 'Kitchen', 'Bedroom', 'Bath', 'Harbor Deck'],
    amenities: ['Marina Berth', 'Pool Deck', 'Yoga Studio', 'Lobby Cafe'],
    defaultCamera: { pos: [44, 28, 56], target: [6, 17, 0] },
    hasWater: true,
    footprint: [17, 11],
  },
  {
    id: 'vertex-plaza',
    name: 'Vertex Plaza',
    district: 'Business Bay',
    category: 'commercial',
    kindLabel: 'Diagrid Commercial',
    totalFloors: 22,
    floorHeightM: 4.1,
    heightM: 96,
    basePriceUsd: 2420000,
    baseAreaSqm: 410,
    bedroomsRange: 'Full Floor HQ',
    readyYear: 2027,
    status: 'Facade Glazing',
    completionPct: 82,
    dueDate: 'Sep 2027',
    accentHex: '#6e94ad',
    summary: 'Exposed structural steel diagrid office tower featuring column-free floorplates and double-height lobby atrium.',
    rooms: ['Reception', 'Open Studio', 'Boardroom', 'Executive Office', 'Lounge', 'Terrace'],
    amenities: ['Conference Hall', 'Roof Terrace', 'EV Garage', 'Atrium Cafe'],
    defaultCamera: { pos: [42, 26, 52], target: [5, 16, 0] },
    footprint: [18, 14],
  },
  {
    id: 'verdant-rise',
    name: 'Verdant Rise',
    district: 'Midtown Green',
    category: 'skyline',
    kindLabel: 'Biophilic Timber Tower',
    totalFloors: 18,
    floorHeightM: 3.7,
    heightM: 71,
    basePriceUsd: 980000,
    baseAreaSqm: 164,
    bedroomsRange: '2–3 Bed',
    readyYear: 2028,
    status: 'Timber Framing',
    completionPct: 58,
    dueDate: 'Aug 2028',
    accentHex: '#6ca67a',
    summary: 'Cross-laminated mass-timber stepped terraces integrating irrigated sky gardens and passive solar shading.',
    rooms: ['Living', 'Dining', 'Kitchen', 'Bedroom', 'Bath', 'Sky Garden'],
    amenities: ['Green Atrium', 'Co-Work Hub', 'Bike Vault', 'Rooftop Orchard'],
    defaultCamera: { pos: [38, 23, 46], target: [5, 14, 0] },
    footprint: [15, 13],
  },
  {
    id: 'solstice-villa',
    name: 'Solstice Villa',
    district: 'Hillside Estates',
    category: 'house',
    kindLabel: 'Contemporary Villa',
    totalFloors: 2,
    floorHeightM: 3.4,
    heightM: 7.4,
    basePriceUsd: 1640000,
    baseAreaSqm: 312,
    bedroomsRange: '4 Bed · Pool',
    readyYear: 2027,
    status: 'Interior Fit-Out',
    completionPct: 88,
    dueDate: 'Jun 2027',
    accentHex: '#46a6a0',
    summary: 'Cantilevered architectural concrete and glass hillside residence with warm cedar soffits and infinity lap pool.',
    rooms: ['Great Room', 'Kitchen', 'Primary Suite', 'Guest Wing', 'Deck', 'Pool'],
    amenities: ['Infinity Pool', '2-Car Garage', 'Outdoor Kitchen', 'Smart HVAC'],
    defaultCamera: { pos: [19, 8.5, 22], target: [0, 2.4, 0] },
    hasWater: true,
    footprint: [14, 10],
  },
  {
    id: 'cedar-ridge',
    name: 'Cedar Ridge',
    district: 'Garden Lots',
    category: 'house',
    kindLabel: 'Suburban Cottage',
    totalFloors: 1,
    floorHeightM: 3.2,
    heightM: 4.8,
    basePriceUsd: 184000,
    baseAreaSqm: 73,
    bedroomsRange: '1 Bed · 1 Bath',
    readyYear: 2027,
    status: 'Model Ready',
    completionPct: 100,
    dueDate: 'Immediate',
    accentHex: '#46a6a0',
    summary: 'Full furnished cottage with terracotta roof, cedar-post porch, cutaway interior rooms, and interactive doors.',
    rooms: ['Living Room', 'Dining', 'Kitchen', 'Bedroom', 'Bathroom', 'Porch'],
    amenities: ['Covered Porch', 'Rear Deck', 'Solar Lighting', 'Garden Walk'],
    defaultCamera: { pos: [11.6, 5.3, 15.8], target: [0.4, 1.85, 0.2] },
    footprint: [10.4, 8.4],
  },
];

export interface FloorUnitSpec {
  floor: number;
  elevationM: number;
  priceUsd: number;
  areaSqm: number;
  bedrooms: string;
  viewNote: string;
  exposure: string;
}

export function getFloorUnit(project: ProjectSpec, floor: number): FloorUnitSpec {
  const f = Math.max(1, Math.min(project.totalFloors, floor));
  const elevationM = Math.round((f - 1) * project.floorHeightM);
  const ratio = project.totalFloors > 1 ? (f - 1) / (project.totalFloors - 1) : 0;
  // Penthouse & upper floors command realistic elevation premiums
  const premium = 1 + ratio * 0.62 + (f === project.totalFloors ? 0.24 : 0);
  const priceUsd = Math.round((project.basePriceUsd * premium) / 5000) * 5000;
  const areaSqm = Math.round(project.baseAreaSqm * (1 + (f >= project.totalFloors - 1 ? 0.14 : 0)));
  const bedrooms =
    project.category === 'commercial'
      ? f === project.totalFloors
        ? 'Penthouse HQ'
        : 'Full Floorplate'
      : f >= project.totalFloors - 2 && project.totalFloors > 3
      ? '4 Bed PH'
      : project.bedroomsRange;
  const viewNote =
    project.hasWater
      ? ratio > 0.5
        ? 'Panoramic harbor & horizon'
        : 'Direct waterfront promenade'
      : project.category === 'house'
      ? 'Private landscaped garden'
      : ratio > 0.65
      ? 'Unobstructed skyline crown'
      : ratio > 0.3
      ? 'Mid-rise district & park'
      : 'Plaza canopy & boulevard';
  const exposures = ['South / West', 'North / East', '360° Corner', 'South / East'];
  return {
    floor: f,
    elevationM,
    priceUsd,
    areaSqm,
    bedrooms,
    viewNote,
    exposure: project.category === 'house' ? 'Full Lot' : exposures[f % exposures.length],
  };
}

export interface DesignPreset {
  id: string;
  label: string;
  deltaUsd: number;
  note: string;
  facadeColor: string;
  accentColor: string;
  floorColor: string;
  wallColor: string;
  sofaColor: string;
  swatch: string;
}

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: 'modern',
    label: 'Modern',
    deltaUsd: 0,
    note: 'Included base spec',
    facadeColor: '#c9d1d9',
    accentColor: '#3a4652',
    floorColor: '#c8ab8a',
    wallColor: '#e8ebee',
    sofaColor: '#98a1ab',
    swatch: '#98a1ab',
  },
  {
    id: 'japandi',
    label: 'Japandi',
    deltaUsd: 42000,
    note: 'Warm oak & limewash',
    facadeColor: '#d9d1c5',
    accentColor: '#6d5440',
    floorColor: '#d4ba96',
    wallColor: '#ece7df',
    sofaColor: '#bfb5a6',
    swatch: '#d4ba96',
  },
  {
    id: 'coastal',
    label: 'Coastal',
    deltaUsd: 34000,
    note: 'Bright stone & slate',
    facadeColor: '#dfe5e8',
    accentColor: '#4c7585',
    floorColor: '#cfb99f',
    wallColor: '#f1f4f6',
    sofaColor: '#8ba4ad',
    swatch: '#6b94a3',
  },
  {
    id: 'monolith',
    label: 'Monolith',
    deltaUsd: 58000,
    note: 'Smoked steel & basalt',
    facadeColor: '#464d56',
    accentColor: '#252a30',
    floorColor: '#7d6854',
    wallColor: '#d8dce0',
    sofaColor: '#4f5761',
    swatch: '#3a4149',
  },
];

export const FLOORING_OPTIONS = [
  { id: 'oak', label: 'Honey Oak', deltaUsd: 0, color: '#c9aa84' },
  { id: 'walnut', label: 'Smoked Walnut', deltaUsd: 14000, color: '#715139' },
  { id: 'terrazzo', label: 'Stone Terrazzo', deltaUsd: 22000, color: '#cfd3d6' },
  { id: 'ash', label: 'Nordic Ash', deltaUsd: 9500, color: '#dad2c4' },
] as const;

export const SOFA_OPTIONS = [
  { id: 'slate', label: 'Slate Linen', deltaUsd: 0, color: '#76828e' },
  { id: 'ivory', label: 'Boucle Ivory', deltaUsd: 6500, color: '#e6e3dc' },
  { id: 'sage', label: 'Olive Weave', deltaUsd: 4800, color: '#6b7e6d' },
  { id: 'espresso', label: 'Saddle Leather', deltaUsd: 12000, color: '#5c4030' },
] as const;

export interface BuildMilestone {
  monthLabel: string;
  pct: number;
  phase: string;
  deliverable: string;
  paymentShare: string;
}

export const BUILD_MILESTONES: BuildMilestone[] = [
  { monthLabel: 'Month 2', pct: 12, phase: 'Site & Excavation', deliverable: 'Piling, dewatering & foundation mat', paymentShare: '10%' },
  { monthLabel: 'Month 7', pct: 35, phase: 'Podium & Core', deliverable: 'Substructure & lift shafts topped', paymentShare: '20%' },
  { monthLabel: 'Month 14', pct: 64, phase: 'Superstructure', deliverable: 'Primary concrete/steel floorplates', paymentShare: '25%' },
  { monthLabel: 'Month 20', pct: 84, phase: 'Curtain Wall & MEP', deliverable: 'Facade glazing, HVAC & risers', paymentShare: '20%' },
  { monthLabel: 'Month 24', pct: 95, phase: 'Interior Fit-Out', deliverable: 'Millwork, flooring & commissioning', paymentShare: '15%' },
  { monthLabel: 'Handover', pct: 100, phase: 'Keys & Snagging', deliverable: 'Final inspection & occupancy cert', paymentShare: '10%' },
];

export const VISIT_DATES = [
  { id: 'mon', dayNum: '29', weekday: 'Mon', full: 'Monday, Dec 29' },
  { id: 'tue', dayNum: '30', weekday: 'Tue', full: 'Tuesday, Dec 30' },
  { id: 'wed', dayNum: '31', weekday: 'Wed', full: 'Wednesday, Dec 31' },
  { id: 'fri', dayNum: '02', weekday: 'Fri', full: 'Friday, Jan 2' },
  { id: 'sat', dayNum: '03', weekday: 'Sat', full: 'Saturday, Jan 3' },
  { id: 'sun', dayNum: '04', weekday: 'Sun', full: 'Sunday, Jan 4' },
];

export function formatCurrency(usd: number, compact = false): string {
  if (compact) {
    if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
    return `$${Math.round(usd / 1000)}K`;
  }
  return `$${usd.toLocaleString('en-US')}`;
}
