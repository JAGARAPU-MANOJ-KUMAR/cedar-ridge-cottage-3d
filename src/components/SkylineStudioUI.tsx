import { useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  HardHat,
  Heart,
  Layers,
  Lightbulb,
  Moon,
  Palette,
  Sun,
  Sunset,
  Undo2,
  X,
} from 'lucide-react';
import {
  BUILD_MILESTONES,
  DESIGN_PRESETS,
  FLOORING_OPTIONS,
  PROJECTS,
  SOFA_OPTIONS,
  VISIT_DATES,
  formatCurrency,
  getFloorUnit,
  type DesignPreset,
  type ProjectCategory,
  type ProjectId,
  type ProjectSpec,
  type SkyMood,
  type StudioTab,
} from '../scene/catalog';
import { SignaturePad } from './SignaturePad';

export interface SavedItem {
  key: string;
  projectId: ProjectId;
  projectName: string;
  floor: number;
  styleLabel: string;
  priceUsd: number;
}

interface SkylineStudioUIProps {
  activeTab: StudioTab;
  activeProject: ProjectSpec;
  selectedFloor: number;
  drawerOpen: boolean;
  activeStyle: DesignPreset;
  activeFlooringId: string;
  activeSofaId: string;
  canUndo: boolean;
  buildPct: number;
  skyMood: SkyMood;
  sunHour: number;
  lightsOn: boolean;
  savedItems: SavedItem[];
  isCurrentSaved: boolean;
  onChangeTab: (tab: StudioTab) => void;
  onSelectProject: (id: ProjectId) => void;
  onChangeFloor: (floor: number) => void;
  onToggleDrawer: (open: boolean) => void;
  onSelectStyle: (preset: DesignPreset) => void;
  onSelectFlooring: (id: string) => void;
  onSelectSofa: (id: string) => void;
  onUndoDesign: () => void;
  onChangeBuildPct: (pct: number) => void;
  onSelectMood: (mood: SkyMood) => void;
  onChangeSunHour: (hour: number) => void;
  onToggleLights: () => void;
  onToggleSave: () => void;
  onRemoveSaved: (key: string) => void;
  onSnapshot: () => void;
}

function formatClock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const hh = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${hh}:${String(m === 60 ? 0 : m).padStart(2, '0')} ${suffix}`;
}

export function SkylineStudioUI(props: SkylineStudioUIProps) {
  const {
    activeTab,
    activeProject,
    selectedFloor,
    drawerOpen,
    activeStyle,
    activeFlooringId,
    activeSofaId,
    canUndo,
    buildPct,
    skyMood,
    sunHour,
    lightsOn,
    savedItems,
    isCurrentSaved,
  } = props;

  const [category, setCategory] = useState<ProjectCategory>('all');
  const [imperial, setImperial] = useState(true);
  const [panelCollapsed, setPanelCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 && window.innerWidth >= 640 : false
  );
  const [selectedDateId, setSelectedDateId] = useState(VISIT_DATES[0].id);
  const [reviewSubTab, setReviewSubTab] = useState<'sign' | 'visit' | 'saved'>('sign');
  const [hasSigned, setHasSigned] = useState(false);
  const [reservedConfirmed, setReservedConfirmed] = useState(false);
  const [visitConfirmed, setVisitConfirmed] = useState<string | null>(null);

  const unit = getFloorUnit(activeProject, selectedFloor);
  const floorOpt = FLOORING_OPTIONS.find((f) => f.id === activeFlooringId) ?? FLOORING_OPTIONS[0];
  const sofaOpt = SOFA_OPTIONS.find((s) => s.id === activeSofaId) ?? SOFA_OPTIONS[0];
  const totalPrice = unit.priceUsd + activeStyle.deltaUsd + floorOpt.deltaUsd + sofaOpt.deltaUsd;
  const designDelta = activeStyle.deltaUsd + floorOpt.deltaUsd + sofaOpt.deltaUsd;

  const fmtArea = (sqm: number) =>
    imperial ? `${Math.round(sqm * 10.7639).toLocaleString()} sq ft` : `${sqm} m²`;

  const filteredProjects =
    category === 'all' ? PROJECTS : PROJECTS.filter((p) => p.category === category);

  const activeMilestone =
    [...BUILD_MILESTONES].reverse().find((m) => buildPct >= m.pct - 8) ?? BUILD_MILESTONES[0];
  const floorsBuilt = Math.max(1, Math.round((buildPct / 100) * activeProject.totalFloors));

  const nextMood = (): SkyMood =>
    skyMood === 'daylight' ? 'golden' : skyMood === 'golden' ? 'night' : skyMood === 'night' ? 'morning' : 'daylight';

  const MoodIcon = skyMood === 'night' ? Moon : skyMood === 'golden' ? Sunset : Sun;

  const navTabs: { id: StudioTab; label: string; icon: typeof Building2; badge?: number }[] = [
    { id: 'projects', label: 'Projects', icon: Building2 },
    { id: 'floors', label: 'Floors', icon: Layers },
    { id: 'design', label: 'Design', icon: Palette },
    { id: 'build', label: 'Build', icon: HardHat },
    { id: 'review', label: 'Review', icon: ClipboardCheck, badge: savedItems.length || undefined },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* ── SLIM TOP HEADER BAR ──────────────────────────────────────────────── */}
      <header className="flex items-center justify-between gap-2">
        {/* Brand & Active Project */}
        <div
          className="pointer-events-auto flex items-center gap-2.5 border border-[#242b33] bg-[#0e1116]/92 px-3 h-11 shrink-0"
          style={{ borderRadius: 4 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="9" width="5" height="13" fill="#46a6a0" />
            <rect x="9" y="3" width="6" height="19" fill="#f1f4f8" />
            <rect x="17" y="12" width="5" height="10" fill="#46a6a0" fillOpacity="0.55" />
          </svg>
          <div className="leading-tight min-w-0">
            <h1 className="font-display text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[#f1f4f8] whitespace-nowrap">
              Skyline Studio
            </h1>
            <p className="hidden sm:block text-[11px] text-[#929eab] whitespace-nowrap truncate">
              {activeProject.name} · {activeProject.district}
            </p>
          </div>
        </div>

        {/* Right Quick Environment Controls */}
        <div
          className="pointer-events-auto flex items-center gap-1 border border-[#242b33] bg-[#0e1116]/92 p-1 shrink-0"
          style={{ borderRadius: 4 }}
        >
          <button
            type="button"
            onClick={() => props.onSelectMood(nextMood())}
            aria-label="Cycle time of day lighting"
            title={`Lighting: ${skyMood}`}
            className="flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium text-[#d7e0e8] hover:bg-[#1a2129] hover:text-white transition-colors cursor-pointer"
            style={{ borderRadius: 2 }}
          >
            <MoodIcon className="h-3.5 w-3.5 text-[#46a6a0]" />
            <span className="hidden sm:inline capitalize">{skyMood}</span>
          </button>

          <button
            type="button"
            onClick={props.onToggleLights}
            aria-label={lightsOn ? 'Turn interior lights off' : 'Turn interior lights on'}
            aria-pressed={lightsOn}
            title="Toggle interior & facade lights"
            className={`flex items-center justify-center w-8 h-8 transition-colors cursor-pointer ${
              lightsOn ? 'bg-[#46a6a0] text-[#0b0e12]' : 'text-[#b7c2cd] hover:bg-[#1a2129] hover:text-white'
            }`}
            style={{ borderRadius: 2 }}
          >
            <Lightbulb className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={props.onToggleSave}
            aria-label={isCurrentSaved ? 'Remove from saved' : 'Save this floor and finish'}
            aria-pressed={isCurrentSaved}
            title="Save configuration"
            className={`flex items-center justify-center w-8 h-8 transition-colors cursor-pointer ${
              isCurrentSaved ? 'text-[#46a6a0] bg-[#192429]' : 'text-[#b7c2cd] hover:bg-[#1a2129] hover:text-white'
            }`}
            style={{ borderRadius: 2 }}
          >
            <Heart className={`h-3.5 w-3.5 ${isCurrentSaved ? 'fill-[#46a6a0]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={props.onSnapshot}
            aria-label="Export render snapshot"
            title="Save PNG Snapshot"
            className="flex items-center justify-center w-8 h-8 text-[#b7c2cd] hover:bg-[#1a2129] hover:text-white transition-colors cursor-pointer"
            style={{ borderRadius: 2 }}
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* ── CONTEXTUAL INSPECTOR SHEET (Right Rail on Desktop, Compact Sheet on Mobile) ── */}
      {!panelCollapsed && (
        <aside
          aria-label="Studio panel"
          className="pointer-events-auto fixed right-2.5 sm:right-4 bottom-[66px] sm:bottom-auto sm:top-[68px] w-[calc(100vw-20px)] sm:w-[318px] max-h-[42vh] sm:max-h-[calc(100vh-146px)] flex flex-col border border-[#242b33] bg-[#0e1116]/94 text-[#f1f4f8] z-20"
          style={{ borderRadius: 4 }}
        >
          {/* Sheet header */}
          <div className="flex items-center justify-between border-b border-[#1f262e] px-3 py-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-1.5 w-1.5 bg-[#46a6a0] shrink-0" style={{ borderRadius: 1 }} />
              <span className="text-xs font-semibold truncate">
                {activeTab === 'projects'
                  ? 'Developments & Homes'
                  : activeTab === 'floors'
                  ? `Floor Selector · ${activeProject.name}`
                  : activeTab === 'design'
                  ? 'Design & Finish Spec'
                  : activeTab === 'build'
                  ? 'Construction Timeline'
                  : 'Review & Client Sign-Off'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPanelCollapsed(true)}
              aria-label="Minimize panel"
              className="p-1 text-[#929eab] hover:text-white cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="studio-scroll flex-1 overflow-y-auto p-3 space-y-3">
            {/* TAB 1: PROJECTS */}
            {activeTab === 'projects' && (
              <>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'skyline', label: 'Skylines' },
                      { id: 'commercial', label: 'Office' },
                      { id: 'house', label: 'Houses' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        category === cat.id
                          ? 'border-[#46a6a0] bg-[#46a6a0] text-[#0c1014]'
                          : 'border-[#242b33] bg-[#151a21] text-[#b7c2cd] hover:bg-[#1c232c]'
                      }`}
                      style={{ borderRadius: 2 }}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {filteredProjects.map((proj) => {
                    const active = proj.id === activeProject.id;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => props.onSelectProject(proj.id)}
                        className={`w-full text-left border p-2.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#46a6a0] bg-[#162226]'
                            : 'border-[#222931] bg-[#141920] hover:bg-[#1a212a]'
                        }`}
                        style={{ borderRadius: 3 }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f1f4f8] truncate">{proj.name}</div>
                            <div className="text-[11px] text-[#929eab] truncate">
                              {proj.kindLabel} · {proj.district}
                            </div>
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-[#5cb8b2] shrink-0">
                            {formatCurrency(proj.basePriceUsd, true)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#8492a0] tabular-nums">
                          <span>{proj.totalFloors} {proj.totalFloors === 1 ? 'floor' : 'floors'} · {proj.heightM}m</span>
                          <span>Ready {proj.readyYear}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => props.onChangeTab('floors')}
                  className="w-full py-2.5 text-xs font-semibold bg-[#46a6a0] text-[#0c1014] hover:bg-[#5ab9b3] transition-colors cursor-pointer"
                  style={{ borderRadius: 3 }}
                >
                  {activeProject.totalFloors > 1 ? 'Choose a Floor' : 'Open Cutaway Floorplan'}
                </button>
              </>
            )}

            {/* TAB 2: FLOORS */}
            {activeTab === 'floors' && (
              <>
                <div className="flex items-center justify-between bg-[#141920] border border-[#242b33] p-3" style={{ borderRadius: 3 }}>
                  <div>
                    <div className="text-[11px] text-[#929eab]">
                      {activeProject.totalFloors > 1 ? 'Selected Floor' : 'Level'}
                    </div>
                    <div className="font-display text-3xl font-semibold tabular-nums text-[#f1f4f8] leading-none mt-1">
                      {selectedFloor}
                    </div>
                    <div className="text-[11px] text-[#5cb8b2] mt-1 tabular-nums">
                      {unit.elevationM} m up · {unit.exposure}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={selectedFloor >= activeProject.totalFloors}
                      onClick={() => props.onChangeFloor(selectedFloor + 1)}
                      aria-label="Higher floor"
                      className="w-9 h-9 flex items-center justify-center border border-[#2a323b] bg-[#1a212a] text-white disabled:opacity-35 hover:bg-[#232c37] cursor-pointer"
                      style={{ borderRadius: 3 }}
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedFloor <= 1}
                      onClick={() => props.onChangeFloor(selectedFloor - 1)}
                      aria-label="Lower floor"
                      className="w-9 h-9 flex items-center justify-center border border-[#2a323b] bg-[#1a212a] text-white disabled:opacity-35 hover:bg-[#232c37] cursor-pointer"
                      style={{ borderRadius: 3 }}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {activeProject.totalFloors > 1 && (
                  <div>
                    <div className="flex justify-between text-[11px] text-[#929eab] mb-1.5 tabular-nums">
                      <span>Floor 1</span>
                      <span>Floor {activeProject.totalFloors}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={activeProject.totalFloors}
                      step={1}
                      value={selectedFloor}
                      onChange={(e) => props.onChangeFloor(parseInt(e.target.value, 10))}
                      className="arch-slider w-full"
                      aria-label="Select floor number"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <div className="border border-[#222931] bg-[#141920] p-2" style={{ borderRadius: 3 }}>
                    <div className="text-[11px] text-[#929eab]">Unit Price</div>
                    <div className="font-semibold tabular-nums mt-0.5">{formatCurrency(totalPrice, true)}</div>
                  </div>
                  <div className="border border-[#222931] bg-[#141920] p-2" style={{ borderRadius: 3 }}>
                    <div className="text-[11px] text-[#929eab]">Area</div>
                    <button
                      type="button"
                      onClick={() => setImperial((v) => !v)}
                      className="font-semibold tabular-nums mt-0.5 text-[#5cb8b2] cursor-pointer"
                    >
                      {fmtArea(unit.areaSqm)}
                    </button>
                  </div>
                  <div className="col-span-2 border border-[#222931] bg-[#141920] p-2" style={{ borderRadius: 3 }}>
                    <div className="text-[11px] text-[#929eab]">Layout & View</div>
                    <div className="font-medium mt-0.5 text-[#e2e8ee]">
                      {unit.bedrooms} · {unit.viewNote}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1.5">
                    <span className="text-[#929eab]">Sunlight Preview</span>
                    <span className="tabular-nums font-semibold text-[#f1f4f8]">{formatClock(sunHour)}</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={20.8}
                    step={0.1}
                    value={sunHour}
                    onChange={(e) => props.onChangeSunHour(parseFloat(e.target.value))}
                    className="arch-slider w-full"
                    aria-label="Sunlight hour scrubber"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => props.onToggleDrawer(!drawerOpen)}
                    className={`py-2.5 text-xs font-semibold border transition-colors cursor-pointer ${
                      drawerOpen
                        ? 'border-[#46a6a0] bg-[#19282c] text-white'
                        : 'border-[#46a6a0] bg-[#46a6a0] text-[#0c1014]'
                    }`}
                    style={{ borderRadius: 3 }}
                  >
                    {drawerOpen
                      ? activeProject.totalFloors > 1
                        ? 'Close Drawer'
                        : 'Close Roof'
                      : activeProject.totalFloors > 1
                      ? `Open Floor ${selectedFloor}`
                      : 'Cutaway Plan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onChangeTab('design')}
                    className="py-2.5 text-xs font-semibold border border-[#2a323b] bg-[#161c23] text-[#f1f4f8] hover:bg-[#1e2630] cursor-pointer"
                    style={{ borderRadius: 3 }}
                  >
                    Design Spec
                  </button>
                </div>
              </>
            )}

            {/* TAB 3: DESIGN & LIVE PRICING */}
            {activeTab === 'design' && (
              <>
                <div className="flex items-center justify-between border border-[#242b33] bg-[#141920] p-2.5" style={{ borderRadius: 3 }}>
                  <div>
                    <div className="text-[11px] text-[#929eab]">Live Configured Total</div>
                    <div className="font-display text-lg font-semibold tabular-nums text-[#f1f4f8]">
                      {formatCurrency(totalPrice)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[11px] font-semibold tabular-nums text-[#5cb8b2]">
                      {designDelta > 0 ? `+${formatCurrency(designDelta, true)}` : 'Base Spec'}
                    </span>
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={props.onUndoDesign}
                      className="flex items-center gap-1 text-[11px] text-[#929eab] hover:text-white disabled:opacity-35 cursor-pointer"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Undo</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#929eab] mb-1.5">Architectural Style</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DESIGN_PRESETS.map((preset) => {
                      const active = preset.id === activeStyle.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => props.onSelectStyle(preset)}
                          className={`flex items-center gap-2 border p-2 text-left transition-colors cursor-pointer ${
                            active ? 'border-[#46a6a0] bg-[#162226]' : 'border-[#242b33] bg-[#141920] hover:bg-[#1a222b]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          <span
                            className="h-4 w-4 shrink-0 border border-black/40"
                            style={{ backgroundColor: preset.swatch, borderRadius: 2 }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{preset.label}</div>
                            <div className="text-[11px] text-[#8492a0] tabular-nums">
                              {preset.deltaUsd === 0 ? 'Incl.' : `+${formatCurrency(preset.deltaUsd, true)}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#929eab] mb-1.5">Flooring Finish</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FLOORING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => props.onSelectFlooring(opt.id)}
                        className={`flex items-center gap-2 border px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          activeFlooringId === opt.id
                            ? 'border-[#46a6a0] bg-[#162226] text-white'
                            : 'border-[#242b33] bg-[#141920] text-[#cfd7df]'
                        }`}
                        style={{ borderRadius: 3 }}
                      >
                        <span className="h-3.5 w-3.5 shrink-0 border border-black/40" style={{ backgroundColor: opt.color, borderRadius: 2 }} />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#929eab] mb-1.5">Interior Upholstery</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SOFA_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => props.onSelectSofa(opt.id)}
                        className={`flex items-center gap-2 border px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          activeSofaId === opt.id
                            ? 'border-[#46a6a0] bg-[#162226] text-white'
                            : 'border-[#242b33] bg-[#141920] text-[#cfd7df]'
                        }`}
                        style={{ borderRadius: 3 }}
                      >
                        <span className="h-3.5 w-3.5 shrink-0 border border-black/40" style={{ backgroundColor: opt.color, borderRadius: 2 }} />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => props.onChangeTab('review')}
                  className="w-full py-2.5 text-xs font-semibold bg-[#46a6a0] text-[#0c1014] hover:bg-[#5ab9b3] cursor-pointer"
                  style={{ borderRadius: 3 }}
                >
                  Approve & Sign Spec
                </button>
              </>
            )}

            {/* TAB 4: BUILD TIMELINE */}
            {activeTab === 'build' && (
              <>
                <div className="border border-[#242b33] bg-[#141920] p-3" style={{ borderRadius: 3 }}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#f1f4f8]">{activeMilestone.phase}</span>
                    <span className="font-display text-lg font-semibold tabular-nums text-[#5cb8b2]">
                      {Math.round(buildPct)}%
                    </span>
                  </div>
                  <div className="text-[11px] text-[#929eab] mt-0.5 tabular-nums">
                    {floorsBuilt} of {activeProject.totalFloors} {activeProject.totalFloors === 1 ? 'level' : 'floors'} built · Target {activeProject.dueDate}
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={100}
                    step={1}
                    value={buildPct}
                    onChange={(e) => props.onChangeBuildPct(parseInt(e.target.value, 10))}
                    className="arch-slider w-full mt-3"
                    aria-label="Construction progress timeline"
                  />
                </div>

                <div className="space-y-1">
                  {BUILD_MILESTONES.map((m) => {
                    const done = buildPct >= m.pct;
                    return (
                      <button
                        key={m.monthLabel}
                        type="button"
                        onClick={() => props.onChangeBuildPct(m.pct)}
                        className={`w-full flex items-start justify-between gap-2 border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          done ? 'border-[#2b4240] bg-[#13201f]' : 'border-[#212730] bg-[#141920] hover:bg-[#1a2029]'
                        }`}
                        style={{ borderRadius: 3 }}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                              done ? 'border-[#46a6a0] bg-[#46a6a0] text-[#0c1014]' : 'border-[#3a4450]'
                            }`}
                            style={{ borderRadius: 2 }}
                          >
                            {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#e9eef3] truncate">{m.phase}</div>
                            <div className="text-[11px] text-[#8492a0] truncate">{m.deliverable}</div>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold tabular-nums text-[#929eab] shrink-0">
                          {m.paymentShare}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 5: REVIEW, VISITS & SAVED */}
            {activeTab === 'review' && (
              <>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'sign', label: 'Sign-Off' },
                      { id: 'visit', label: 'Site Visit' },
                      { id: 'saved', label: `Saved (${savedItems.length})` },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setReviewSubTab(st.id)}
                      className={`py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        reviewSubTab === st.id
                          ? 'border-[#46a6a0] bg-[#46a6a0] text-[#0c1014]'
                          : 'border-[#242b33] bg-[#141920] text-[#b7c2cd]'
                      }`}
                      style={{ borderRadius: 2 }}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {reviewSubTab === 'sign' && (
                  <div className="space-y-3">
                    <div className="border border-[#242b33] bg-[#141920] p-2.5 space-y-1.5 text-xs" style={{ borderRadius: 3 }}>
                      <div className="flex justify-between">
                        <span className="text-[#929eab]">Property</span>
                        <span className="font-semibold">{activeProject.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#929eab]">Unit / Level</span>
                        <span className="tabular-nums font-medium">Floor {selectedFloor} · {fmtArea(unit.areaSqm)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#929eab]">Spec Package</span>
                        <span className="font-medium">{activeStyle.label}</span>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t border-[#222a33]">
                        <span className="text-[#929eab]">Approved Total</span>
                        <span className="font-semibold tabular-nums text-[#5cb8b2]">{formatCurrency(totalPrice)}</span>
                      </div>
                    </div>

                    {reservedConfirmed ? (
                      <div className="border border-[#46a6a0] bg-[#132624] p-3 text-center space-y-1" style={{ borderRadius: 3 }}>
                        <Check className="h-5 w-5 text-[#5cb8b2] mx-auto" />
                        <div className="text-xs font-semibold text-white">Review Approved & Logged</div>
                        <div className="text-[11px] text-[#9eb2b0]">
                          Floor {selectedFloor} at {activeProject.name} reserved for client handover.
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReservedConfirmed(false);
                            setHasSigned(false);
                          }}
                          className="mt-1 text-[11px] text-[#5cb8b2] underline cursor-pointer"
                        >
                          Edit approval
                        </button>
                      </div>
                    ) : (
                      <>
                        <SignaturePad onSignedChange={setHasSigned} />
                        <button
                          type="button"
                          disabled={!hasSigned}
                          onClick={() => setReservedConfirmed(true)}
                          className="w-full py-2.5 text-xs font-semibold bg-[#46a6a0] text-[#0c1014] disabled:opacity-40 hover:bg-[#5ab9b3] cursor-pointer"
                          style={{ borderRadius: 3 }}
                        >
                          {hasSigned ? `Confirm Floor ${selectedFloor} Sign-Off` : 'Sign Above to Confirm'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {reviewSubTab === 'visit' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-1.5">
                      {VISIT_DATES.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedDateId(d.id)}
                          className={`border py-2 text-center transition-colors cursor-pointer ${
                            selectedDateId === d.id
                              ? 'border-[#46a6a0] bg-[#162428] text-white'
                              : 'border-[#242b33] bg-[#141920] text-[#b7c2cd]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          <div className="text-[11px] text-[#929eab]">{d.weekday}</div>
                          <div className="text-sm font-semibold tabular-nums">{d.dayNum}</div>
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1.5">
                        <span className="text-[#929eab]">Preview Sunlight Time</span>
                        <span className="font-semibold tabular-nums text-[#5cb8b2]">{formatClock(sunHour)}</span>
                      </div>
                      <input
                        type="range"
                        min={6.5}
                        max={20.2}
                        step={0.1}
                        value={sunHour}
                        onChange={(e) => props.onChangeSunHour(parseFloat(e.target.value))}
                        className="arch-slider w-full"
                        aria-label="Visit time of day"
                      />
                    </div>

                    {visitConfirmed ? (
                      <div className="border border-[#46a6a0] bg-[#132624] p-2.5 text-center text-xs text-[#e8f5f3]" style={{ borderRadius: 3 }}>
                        <Calendar className="h-4 w-4 text-[#5cb8b2] mx-auto mb-1" />
                        Site tour booked for {visitConfirmed}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const d = VISIT_DATES.find((x) => x.id === selectedDateId)!;
                          setVisitConfirmed(`${d.full} at ${formatClock(sunHour)}`);
                        }}
                        className="w-full py-2.5 text-xs font-semibold bg-[#46a6a0] text-[#0c1014] hover:bg-[#5ab9b3] cursor-pointer"
                        style={{ borderRadius: 3 }}
                      >
                        Book {VISIT_DATES.find((x) => x.id === selectedDateId)?.weekday}, {formatClock(sunHour)}
                      </button>
                    )}
                  </div>
                )}

                {reviewSubTab === 'saved' && (
                  <div className="space-y-1.5">
                    {savedItems.length === 0 ? (
                      <div className="border border-[#222931] bg-[#141920] p-4 text-center text-xs text-[#929eab]" style={{ borderRadius: 3 }}>
                        Tap the heart icon in the top bar to shortlist units or houses.
                      </div>
                    ) : (
                      savedItems.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-2 border border-[#242b33] bg-[#141920] p-2.5"
                          style={{ borderRadius: 3 }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              props.onSelectProject(item.projectId);
                              props.onChangeFloor(item.floor);
                              props.onChangeTab('floors');
                            }}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[#f1f4f8] truncate">
                              {item.projectName} · Fl {item.floor}
                            </div>
                            <div className="text-[11px] text-[#8492a0] tabular-nums">
                              {item.styleLabel} · {formatCurrency(item.priceUsd, true)}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onRemoveSaved(item.key)}
                            aria-label="Remove saved item"
                            className="p-1 text-[#8492a0] hover:text-white cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      )}

      {/* Restore Panel button when collapsed */}
      {panelCollapsed && (
        <button
          type="button"
          onClick={() => setPanelCollapsed(false)}
          className="pointer-events-auto fixed right-3 bottom-[68px] sm:bottom-auto sm:top-[68px] flex items-center gap-1.5 border border-[#242b33] bg-[#0e1116]/94 px-3 py-2 text-xs font-semibold text-[#f1f4f8] hover:bg-[#19212a] cursor-pointer z-20"
          style={{ borderRadius: 4 }}
        >
          <ChevronUp className="h-3.5 w-3.5 text-[#46a6a0]" />
          <span>Controls</span>
        </button>
      )}

      {/* ── BOTTOM FLOATING NAVIGATION DOCK (Cross-Platform Mobile & Desktop) ── */}
      <nav
        aria-label="Primary studio sections"
        className="pointer-events-auto mx-auto flex items-center gap-0.5 sm:gap-1 border border-[#242b33] bg-[#0e1116]/94 p-1 w-full max-w-[420px] sm:w-auto sm:max-w-none"
        style={{ borderRadius: 4 }}
      >
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPanelCollapsed(false);
                props.onChangeTab(t.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 h-10 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#46a6a0] text-[#0b0e12]'
                  : 'text-[#aeb9c4] hover:text-white hover:bg-[#182028]'
              }`}
              style={{ borderRadius: 2 }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t.label}</span>
              {t.badge ? (
                <span
                  className={`absolute top-1.5 right-1.5 sm:static sm:ml-0.5 text-[11px] leading-none font-bold px-1.5 py-0.5 ${
                    active ? 'bg-[#0b0e12]/20 text-[#0b0e12]' : 'bg-[#46a6a0]/25 text-[#66cbc4]'
                  }`}
                  style={{ borderRadius: 2 }}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
