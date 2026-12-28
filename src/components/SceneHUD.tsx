import { useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronRight,
  Compass,
  DoorOpen,
  Fan,
  Footprints,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Map as MapIcon,
  Pause,
  Play,
  Ruler,
  SlidersHorizontal,
  Sun,
  SwatchBook,
  Video,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  FINISH_ESTIMATES,
  FINISH_PRESETS,
  LENS_PRESETS,
  LIGHTING_PRESETS,
  MONTH_LABELS,
  ROOM_INFO,
  ROOM_SCHEDULE,
  ROOF_TINT_SWATCHES,
  SEAT_SPOTS,
  TIMBER_SWATCHES,
  type CameraPresetId,
  type FinishPresetId,
  type LightingPresetId,
  type NavigationMode,
  type RenderQuality,
  type SeatSpot,
} from '../scene/dimensions';
import type { CameraPose, EngineTelemetry, HoverHint, RoofMode } from '../scene/HouseSceneEngine';
import { FloorPlanMinimap } from './FloorPlanMinimap';
import { CompassSunWidget } from './CompassSunWidget';

type InspectorTab = 'camera' | 'model' | 'solar' | 'spec';

interface SceneHUDProps {
  activeView: CameraPresetId;
  navMode: NavigationMode;
  activeSeat: SeatSpot | null;
  activeRoofMode: RoofMode;
  explodeAmount: number;
  activeFinish: FinishPresetId;
  activeRoofTint: string;
  activeTimber: string;
  activeLensId: string;
  activeLight: LightingPresetId;
  sunHour: number;
  dayOfYear: number;
  solarReadout: { elevationDeg: number; azimuthDeg: number; irradianceWm2: number };
  doorsOpen: boolean;
  lightsOn: boolean | null;
  dimensionsVisible: boolean;
  sunPathVisible: boolean;
  fansSpinning: boolean;
  tourPaused: boolean;
  renderQuality: RenderQuality;
  pose: CameraPose;
  telemetry: EngineTelemetry | null;
  hoverHint: HoverHint | null;
  inspectorOpen: boolean;
  minimapOpen: boolean;
  onSelectView: (id: CameraPresetId) => void;
  onEnterWalk: () => void;
  onExitWalk: () => void;
  onEnterTour: () => void;
  onToggleTourPause: () => void;
  onSitAt: (seatId: string) => void;
  onStandUp: () => void;
  onCycleSeat: (dir: 1 | -1) => void;
  onSelectLens: (lensId: string, fov: number) => void;
  onSelectRoofMode: (mode: RoofMode) => void;
  onChangeExplode: (val: number) => void;
  onSelectFinish: (id: FinishPresetId) => void;
  onSelectRoofTint: (hex: string) => void;
  onSelectTimber: (hex: string) => void;
  onSelectLight: (id: LightingPresetId) => void;
  onChangeSunHour: (hour: number) => void;
  onChangeDayOfYear: (day: number) => void;
  onToggleDoors: () => void;
  onToggleLights: () => void;
  onToggleDimensions: () => void;
  onToggleSunPath: () => void;
  onToggleFans: () => void;
  onChangeQuality: (q: RenderQuality) => void;
  onToggleInspector: () => void;
  onToggleMinimap: () => void;
  onSnapshot: () => void;
}

const REFERENCE_IMAGE_PATH =
  '/assets/aistudio/IMG_c76f7b9f-78e6-438d-a82d-7451cf5d4b48_5235dcb4.jpg';

function formatClock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const hh = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${hh}:${String(m === 60 ? 0 : m).padStart(2, '0')} ${suffix}`;
}

function dayOfYearToMonthLabel(day: number): string {
  const idx = Math.max(0, Math.min(11, Math.floor(((day - 1) / 365) * 12)));
  const dom = Math.max(1, Math.min(30, Math.round((((day - 1) % 30.4) + 1))));
  return `${MONTH_LABELS[idx]} ${dom}`;
}

export function SceneHUD(props: SceneHUDProps) {
  const {
    activeView,
    navMode,
    activeSeat,
    activeRoofMode,
    explodeAmount,
    activeFinish,
    activeRoofTint,
    activeTimber,
    activeLensId,
    activeLight,
    sunHour,
    dayOfYear,
    solarReadout,
    doorsOpen,
    lightsOn,
    dimensionsVisible,
    sunPathVisible,
    fansSpinning,
    tourPaused,
    renderQuality,
    pose,
    telemetry,
    hoverHint,
    inspectorOpen,
    minimapOpen,
  } = props;

  const [tab, setTab] = useState<InspectorTab>('camera');
  const [showRef, setShowRef] = useState(false);
  const [imperial, setImperial] = useState(false);

  const exteriorViews = CAMERA_PRESETS.filter((p) => p.group === 'exterior');
  const interiorViews = CAMERA_PRESETS.filter((p) => p.group === 'interior');
  const activeRoom = navMode === 'orbit' ? ROOM_INFO[activeView] : null;
  const finishEst = FINISH_ESTIMATES[activeFinish];

  const fmtArea = (sqm: number) =>
    imperial ? `${Math.round(sqm * 10.7639)} ft²` : `${sqm.toFixed(1)} m²`;

  const quickSeats = [
    { id: 'sofa-center', label: 'Living Sofa' },
    { id: 'dining-west', label: 'Dining Head' },
    { id: 'dining-sw', label: 'Dining Side' },
    { id: 'bed-recline', label: 'Queen Bed' },
    { id: 'porch-chair-left', label: 'Porch Chair L' },
    { id: 'porch-chair-right', label: 'Porch Chair R' },
  ].filter((q) => SEAT_SPOTS.some((s) => s.id === q.id));

  const modeItems: { id: 'orbit' | 'walk' | 'tour' | 'plan'; label: string; icon: typeof Camera }[] = [
    { id: 'orbit', label: 'Orbit', icon: Compass },
    { id: 'walk', label: 'Walk', icon: Footprints },
    { id: 'tour', label: 'Tour', icon: Video },
    { id: 'plan', label: 'Plan', icon: Layers },
  ];

  const currentModeBtn =
    navMode === 'walk'
      ? 'walk'
      : navMode === 'tour'
      ? 'tour'
      : activeView === 'plan' && navMode === 'orbit'
      ? 'plan'
      : 'orbit';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-4">
      {/* Cursor Hover Tooltip for Interactive Furniture & Doors */}
      {hoverHint && !showRef && (
        <div
          className="pointer-events-none fixed z-30 border border-[#4fa39a]/65 bg-[#0f1215]/95 px-2.5 py-1.5 text-left text-[#eef1f4]"
          style={{
            borderRadius: 3,
            left: Math.min(typeof window !== 'undefined' ? window.innerWidth - 230 : 800, hoverHint.x + 14),
            top: Math.max(54, hoverHint.y - 46),
          }}
        >
          <div className="text-xs font-semibold whitespace-nowrap">{hoverHint.label}</div>
          <div className="text-[11px] text-[#98a3ae] whitespace-nowrap">{hoverHint.sublabel}</div>
        </div>
      )}

      {/* ── TOP ARCHITECTURAL WORKSTATION BAR ─────────────────────────────────── */}
      <header className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        {/* Left: Crisp Architectural Brand Mark & Title */}
        <div
          className="pointer-events-auto flex items-center gap-2 border border-[#252b31] bg-[#0f1215]/92 px-2.5 sm:px-3 h-10 shrink-0"
          style={{ borderRadius: 4 }}
        >
          <svg
            width="18"
            height="16"
            viewBox="0 0 20 18"
            fill="none"
            className="shrink-0"
            aria-hidden="true"
          >
            <path d="M1 10L7.5 3.5L13 9V16H1V10Z" stroke="#4fa39a" strokeWidth="1.6" />
            <path d="M10.5 6.5H19V16H13" stroke="#eef1f4" strokeWidth="1.4" />
            <rect x="4.5" y="10.5" width="3.5" height="3.5" fill="#4fa39a" fillOpacity="0.4" />
          </svg>
          <div className="leading-tight">
            <h1 className="font-display text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[#eef1f4] whitespace-nowrap">
              Cedar Ridge
            </h1>
            <p className="hidden sm:block text-[11px] text-[#98a3ae] tabular-nums whitespace-nowrap">
              73 m² · 1 Bed · Lot 24
            </p>
          </div>
        </div>

        {/* Center: Primary Navigation Mode Switcher (icons-only on tiny phones so header never clips!) */}
        <nav
          aria-label="Scene navigation mode"
          className="pointer-events-auto flex items-center border border-[#252b31] bg-[#0f1215]/92 p-0.5 shrink-0"
          style={{ borderRadius: 4 }}
        >
          {modeItems.map((m) => {
            const Icon = m.icon;
            const active = currentModeBtn === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  if (m.id === 'walk') props.onEnterWalk();
                  else if (m.id === 'tour') props.onEnterTour();
                  else if (m.id === 'plan') props.onSelectView('plan');
                  else props.onExitWalk();
                }}
                aria-label={m.label}
                aria-pressed={active}
                title={m.label}
                className={`flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-3 h-8 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#4fa39a] text-[#0c1012]'
                    : 'text-[#c2cbd4] hover:text-white hover:bg-[#1b2127]'
                }`}
                style={{ borderRadius: 2 }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Utility Action Cluster */}
        <div
          className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 border border-[#252b31] bg-[#0f1215]/92 p-0.5 shrink-0"
          style={{ borderRadius: 4 }}
        >
          <button
            type="button"
            onClick={props.onToggleDimensions}
            title="Toggle CAD dimension overlay"
            aria-label="Toggle CAD dimensions"
            aria-pressed={dimensionsVisible}
            className={`hidden md:flex items-center justify-center w-8 h-8 transition-colors cursor-pointer ${
              dimensionsVisible ? 'bg-[#1f2930] text-[#5cb8ae]' : 'text-[#b7c1cc] hover:text-white hover:bg-[#1b2127]'
            }`}
            style={{ borderRadius: 2 }}
          >
            <Ruler className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={props.onToggleSunPath}
            title="Toggle 3D solar heliodon arc"
            aria-label="Toggle 3D sun path"
            aria-pressed={sunPathVisible}
            className={`hidden md:flex items-center justify-center w-8 h-8 transition-colors cursor-pointer ${
              sunPathVisible ? 'bg-[#1f2930] text-[#5cb8ae]' : 'text-[#b7c1cc] hover:text-white hover:bg-[#1b2127]'
            }`}
            style={{ borderRadius: 2 }}
          >
            <Sun className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowRef(true)}
            title="View original architectural reference plan"
            aria-label="View reference blueprint"
            className="hidden sm:flex items-center justify-center w-8 h-8 text-[#b7c1cc] hover:text-white hover:bg-[#1b2127] transition-colors cursor-pointer"
            style={{ borderRadius: 2 }}
          >
            <ImageIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={props.onSnapshot}
            title="Export high-resolution PNG render"
            aria-label="Export snapshot"
            className="flex items-center justify-center w-8 h-8 text-[#b7c1cc] hover:text-white hover:bg-[#1b2127] transition-colors cursor-pointer"
            style={{ borderRadius: 2 }}
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
          <div className="h-4 w-px bg-[#252b31] mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={props.onToggleInspector}
            aria-label={inspectorOpen ? 'Close studio inspector' : 'Open studio inspector'}
            aria-expanded={inspectorOpen}
            className={`flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-2.5 h-8 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              inspectorOpen
                ? 'bg-[#1e262c] text-white'
                : 'text-[#d1d9e0] hover:text-white hover:bg-[#1b2127]'
            }`}
            style={{ borderRadius: 2 }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#4fa39a]" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
        </div>
      </header>

      {/* ── REFERENCE BLUEPRINT LIGHTBOX ─────────────────────────────────────── */}
      {showRef && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowRef(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Reference architectural elevation and floor plan"
        >
          <div
            className="relative w-full max-w-xl border border-[#2d353e] bg-[#12161a] p-4 text-[#eef1f4]"
            style={{ borderRadius: 4 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#252b31] pb-2.5">
              <div>
                <h2 className="font-display text-sm font-semibold">
                  Reference Elevation & Floor Plan
                </h2>
                <p className="text-xs text-[#98a3ae]">
                  Architectural drawing modeled at 1:1 metric scale in WebGL2
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRef(false)}
                aria-label="Close reference plan"
                className="p-1.5 text-[#98a3ae] hover:bg-[#1d2329] hover:text-white transition-colors cursor-pointer"
                style={{ borderRadius: 3 }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[68vh] items-center justify-center overflow-hidden bg-white p-1" style={{ borderRadius: 2 }}>
              <img
                src={REFERENCE_IMAGE_PATH}
                alt="Original Cedar Ridge Cottage elevation and floor plan reference"
                className="max-h-[66vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── RIGHT PRECISION INSPECTOR RAIL (Desktop) / BOTTOM SHEET (Mobile) ── */}
      {inspectorOpen && (
        <aside
          aria-label="Architectural studio inspector"
          className="pointer-events-auto fixed right-2 sm:right-4 bottom-2 sm:bottom-4 top-auto sm:top-[64px] w-[calc(100vw-16px)] sm:w-[292px] max-h-[54vh] sm:max-h-[calc(100vh-80px)] flex flex-col border border-[#252b31] bg-[#0f1215]/94 text-[#eef1f4] z-20"
          style={{ borderRadius: 4 }}
        >
          {/* Inspector Category Tabs */}
          <div className="flex items-center border-b border-[#22272e] shrink-0" role="tablist" aria-label="Inspector sections">
            {(
              [
                { id: 'camera', label: 'Camera', icon: Camera },
                { id: 'model', label: 'Model', icon: Layers },
                { id: 'solar', label: 'Solar', icon: Sun },
                { id: 'spec', label: 'Spec', icon: SwatchBook },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'border-[#4fa39a] text-white bg-[#171c21]'
                      : 'border-transparent text-[#98a3ae] hover:text-[#eef1f4] hover:bg-[#14181c]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={props.onToggleInspector}
              aria-label="Collapse inspector panel"
              className="sm:hidden px-2.5 py-2.5 text-[#98a3ae] hover:text-white border-b-2 border-transparent cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <div className="studio-scroll flex-1 overflow-y-auto p-3 space-y-4">
            {/* CAMERA TAB */}
            {tab === 'camera' && (
              <>
                <section>
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Exterior Views</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {exteriorViews.map((v) => {
                      const active = navMode === 'orbit' && activeView === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => props.onSelectView(v.id)}
                          className={`px-2.5 py-2 text-left text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                              : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          {v.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section>
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Interior Cutaways</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {interiorViews.map((v) => {
                      const active = navMode === 'orbit' && activeView === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => props.onSelectView(v.id)}
                          className={`px-2.5 py-2 text-left text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                              : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          {v.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e]">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-[11px] font-semibold text-[#98a3ae]">Camera Lens</h2>
                    <span className="text-[11px] font-medium text-[#5cb8ae] tabular-nums">
                      {LENS_PRESETS.find((l) => l.id === activeLensId)?.fov.toFixed(0) ?? '38'}° VFOV
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {LENS_PRESETS.map((lens) => (
                      <button
                        key={lens.id}
                        type="button"
                        onClick={() => props.onSelectLens(lens.id, lens.fov)}
                        className={`py-1.5 text-[11px] font-semibold border transition-colors tabular-nums cursor-pointer ${
                          activeLensId === lens.id
                            ? 'border-[#4fa39a] bg-[#4fa39a] text-[#0c1012]'
                            : 'border-[#252b31] bg-[#161a1f] text-[#c2cbd4] hover:bg-[#1e242a]'
                        }`}
                        style={{ borderRadius: 2 }}
                      >
                        {lens.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e]">
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">
                    First-Person Seat & Bed POV
                  </h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {quickSeats.map((s) => {
                      const active = activeSeat?.id === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => props.onSitAt(s.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#4fa39a] bg-[#4fa39a]/18 text-white'
                              : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          <Armchair className="h-3 w-3 shrink-0 text-[#4fa39a]" />
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* MODEL TAB */}
            {tab === 'model' && (
              <>
                <section>
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Roof & Section Cut</h2>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'full', label: 'Full' },
                        { id: 'cutaway', label: 'Cutaway' },
                        { id: 'exploded', label: 'Exploded' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => props.onSelectRoofMode(mode.id)}
                        className={`py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          activeRoofMode === mode.id
                            ? 'border-[#4fa39a] bg-[#4fa39a] text-[#0c1012]'
                            : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                        }`}
                        style={{ borderRadius: 2 }}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2.5">
                    <span className="text-[11px] text-[#98a3ae] whitespace-nowrap">Elevation</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={activeRoofMode === 'cutaway' ? 1 : activeRoofMode === 'full' ? 0 : explodeAmount}
                      onChange={(e) => props.onChangeExplode(parseFloat(e.target.value))}
                      className="arch-slider flex-1"
                      aria-label="Roof elevation offset"
                    />
                    <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-[#eef1f4]">
                      {Math.round((activeRoofMode === 'cutaway' ? 1 : activeRoofMode === 'full' ? 0 : explodeAmount) * 100)}%
                    </span>
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e] space-y-1.5">
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Building Systems</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={props.onToggleDoors}
                      className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        doorsOpen
                          ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                          : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                      }`}
                      style={{ borderRadius: 3 }}
                    >
                      <DoorOpen className="h-3.5 w-3.5 shrink-0" />
                      <span>{doorsOpen ? 'Doors Open' : 'Doors Shut'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={props.onToggleLights}
                      className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        lightsOn === true
                          ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                          : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                      }`}
                      style={{ borderRadius: 3 }}
                    >
                      <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                      <span>Lights: {lightsOn === null ? 'Auto' : lightsOn ? 'On' : 'Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={props.onToggleFans}
                      className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        fansSpinning
                          ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                          : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                      }`}
                      style={{ borderRadius: 3 }}
                    >
                      <Fan className="h-3.5 w-3.5 shrink-0" />
                      <span>Fans: {fansSpinning ? 'On' : 'Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={props.onToggleDimensions}
                      className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        dimensionsVisible
                          ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                          : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                      }`}
                      style={{ borderRadius: 3 }}
                    >
                      <Ruler className="h-3.5 w-3.5 shrink-0" />
                      <span>Dimensions</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={props.onToggleSunPath}
                    className={`w-full flex items-center justify-between px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      sunPathVisible
                        ? 'border-[#4fa39a] bg-[#4fa39a]/16 text-white'
                        : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                    }`}
                    style={{ borderRadius: 3 }}
                  >
                    <span className="flex items-center gap-1.5">
                      <Sun className="h-3.5 w-3.5" />
                      <span>3D Heliodon Sun-Path Arc</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#5cb8ae]">
                      {sunPathVisible ? 'On' : 'Off'}
                    </span>
                  </button>
                </section>

                <section className="pt-3 border-t border-[#22272e]">
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Render Pipeline</h2>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'draft', label: 'Draft' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'studio', label: 'Studio' },
                      ] as const
                    ).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => props.onChangeQuality(q.id)}
                        className={`py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                          renderQuality === q.id
                            ? 'border-[#4fa39a] bg-[#4fa39a] text-[#0c1012]'
                            : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                        }`}
                        style={{ borderRadius: 2 }}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-[#8d98a4] leading-snug">
                    Studio enables ACES Filmic bloom, Sobel normal maps, GLSL sky, and GPU wind sway.
                  </p>

                  {telemetry && (
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 border border-[#252b31] bg-[#14181c] p-2 text-center" style={{ borderRadius: 3 }}>
                      <div>
                        <div className="text-[11px] text-[#8d98a4]">FPS</div>
                        <div className="text-xs font-semibold tabular-nums text-[#eef1f4]">{telemetry.fps}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#8d98a4]">Draws</div>
                        <div className="text-xs font-semibold tabular-nums text-[#eef1f4]">{telemetry.drawCalls}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#8d98a4]">Tris</div>
                        <div className="text-xs font-semibold tabular-nums text-[#eef1f4]">
                          {(telemetry.triangles / 1000).toFixed(1)}k
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* SOLAR TAB */}
            {tab === 'solar' && (
              <>
                <CompassSunWidget
                  hour={sunHour}
                  dayOfYear={dayOfYear}
                  elevationDeg={solarReadout.elevationDeg}
                  azimuthDeg={solarReadout.azimuthDeg}
                  irradianceWm2={solarReadout.irradianceWm2}
                />

                <section className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold text-[#98a3ae]">Time of Day</span>
                      <span className="text-xs font-semibold tabular-nums text-[#eef1f4]">
                        {formatClock(sunHour)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5.5}
                      max={21.0}
                      step={0.1}
                      value={sunHour}
                      onChange={(e) => props.onChangeSunHour(parseFloat(e.target.value))}
                      className="arch-slider w-full"
                      aria-label="Solar time of day"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold text-[#98a3ae]">Season / Date</span>
                      <span className="text-xs font-semibold tabular-nums text-[#eef1f4]">
                        {dayOfYearToMonthLabel(dayOfYear)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={365}
                      step={1}
                      value={dayOfYear}
                      onChange={(e) => props.onChangeDayOfYear(parseInt(e.target.value, 10))}
                      className="arch-slider w-full"
                      aria-label="Day of year for seasonal solar angle"
                    />
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e]">
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Lighting Presets</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LIGHTING_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => props.onSelectLight(preset.id)}
                        className={`px-2.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          activeLight === preset.id
                            ? 'border-[#4fa39a] bg-[#4fa39a] text-[#0c1012]'
                            : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                        }`}
                        style={{ borderRadius: 3 }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* SPEC / FINISHES TAB */}
            {tab === 'spec' && (
              <>
                <section>
                  <h2 className="text-[11px] font-semibold text-[#98a3ae] mb-2">Exterior Palette</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FINISH_PRESETS.map((preset) => {
                      const active = activeFinish === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => props.onSelectFinish(preset.id)}
                          className={`flex items-center gap-2 px-2.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#4fa39a] bg-[#1c252b] text-white'
                              : 'border-[#252b31] bg-[#161a1f] text-[#cfd7df] hover:bg-[#1e242a]'
                          }`}
                          style={{ borderRadius: 3 }}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 border border-black/40"
                            style={{ backgroundColor: preset.swatch, borderRadius: 2 }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e] space-y-2.5">
                  <div>
                    <div className="text-[11px] text-[#98a3ae] mb-1.5">Roof Tile Override</div>
                    <div className="flex items-center gap-1.5">
                      {ROOF_TINT_SWATCHES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => props.onSelectRoofTint(s.color)}
                          title={s.label}
                          aria-label={`Roof tile tone: ${s.label}`}
                          className={`flex-1 h-7 border transition-colors cursor-pointer ${
                            activeRoofTint === s.color ? 'border-[#4fa39a]' : 'border-[#2e363e]'
                          }`}
                          style={{ backgroundColor: s.color, borderRadius: 2 }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#98a3ae] mb-1.5">Porch Timber Stain</div>
                    <div className="flex items-center gap-1.5">
                      {TIMBER_SWATCHES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => props.onSelectTimber(s.color)}
                          title={s.label}
                          aria-label={`Timber stain: ${s.label}`}
                          className={`flex-1 h-7 border transition-colors cursor-pointer ${
                            activeTimber === s.color ? 'border-[#4fa39a]' : 'border-[#2e363e]'
                          }`}
                          style={{ backgroundColor: s.color, borderRadius: 2 }}
                        />
                      ))}
                    </div>
                  </div>
                </section>

                <section className="pt-3 border-t border-[#22272e]">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-[11px] font-semibold text-[#98a3ae]">Area Schedule</h2>
                    <button
                      type="button"
                      onClick={() => setImperial((v) => !v)}
                      className="text-[11px] font-semibold text-[#5cb8ae] hover:text-[#7ed0c7] cursor-pointer"
                    >
                      {imperial ? 'ft²' : 'm²'}
                    </button>
                  </div>
                  <div className="border border-[#252b31] divide-y divide-[#20262c]" style={{ borderRadius: 3 }}>
                    {ROOM_SCHEDULE.map((row) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => props.onSelectView(row.id)}
                        className="w-full flex items-center justify-between px-2.5 py-2 text-left hover:bg-[#192026] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#e4e9ee] truncate">{row.name}</div>
                          <div className="text-[11px] text-[#8d98a4] truncate">{row.finish}</div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          <span className="text-xs tabular-nums text-[#eef1f4]">{fmtArea(row.areaSqm)}</span>
                          <ChevronRight className="h-3 w-3 text-[#6d7885]" />
                        </div>
                      </button>
                    ))}
                    <div className="flex items-center justify-between bg-[#151a1f] px-2.5 py-2 text-xs font-semibold">
                      <span className="text-[#c2cbd4]">Gross Area</span>
                      <span className="tabular-nums text-[#5cb8ae]">{fmtArea(72.6)}</span>
                    </div>
                  </div>
                </section>

                <section className="border border-[#252b31] bg-[#14181c] p-2.5 space-y-1.5" style={{ borderRadius: 3 }}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] text-[#98a3ae]">Spec Tier</span>
                    <span className="text-xs font-semibold text-[#eef1f4]">{finishEst.tier}</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] text-[#98a3ae]">Glazing U-Value</span>
                    <span className="text-[11px] font-medium tabular-nums text-[#cfd7df]">
                      {finishEst.glazingUValue} · Class {finishEst.energyRating}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1.5 border-t border-[#22272e]">
                    <span className="text-[11px] text-[#98a3ae]">Est. Build Cost</span>
                    <span className="text-xs font-semibold tabular-nums text-[#5cb8ae]">
                      ${finishEst.totalUsd.toLocaleString()}
                    </span>
                  </div>
                </section>
              </>
            )}
          </div>
        </aside>
      )}

      {/* ── BOTTOM ROW: MINIMAP (LEFT) + ACTIVE CONTEXT STRIP (CENTER) ────────── */}
      <div className="flex items-end justify-between gap-3">
        <div className="hidden sm:block">
          <FloorPlanMinimap
            pose={pose}
            activeView={activeView}
            doorsOpen={doorsOpen}
            open={minimapOpen}
            onToggleOpen={props.onToggleMinimap}
            onSelectRoom={props.onSelectView}
          />
        </div>

        {/* Mobile quick minimap toggle */}
        {!inspectorOpen && (
          <button
            type="button"
            onClick={props.onToggleMinimap}
            className="sm:hidden pointer-events-auto flex items-center gap-1.5 border border-[#252b31] bg-[#0f1215]/92 px-3 py-2 text-xs font-medium text-[#eef1f4] cursor-pointer"
            style={{ borderRadius: 4 }}
          >
            <MapIcon className="h-3.5 w-3.5 text-[#4fa39a]" />
            <span>Plan</span>
          </button>
        )}

        {/* Active Context Strip */}
        <div className="mx-auto flex flex-col items-center gap-1.5">
          {navMode === 'seat' && activeSeat && (
            <div
              className="pointer-events-auto flex items-center gap-2 border border-[#4fa39a]/55 bg-[#0f1215]/94 px-3 py-2 text-xs text-[#eef1f4]"
              style={{ borderRadius: 4 }}
            >
              <Armchair className="h-3.5 w-3.5 text-[#4fa39a] shrink-0" />
              <span className="font-semibold whitespace-nowrap">{activeSeat.label}</span>
              <span className="hidden md:inline text-[#8d98a4]">· Drag to look</span>
              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() => props.onCycleSeat(-1)}
                  aria-label="Previous seat"
                  className="bg-[#1e252c] px-2 py-1 hover:bg-[#2a333c] cursor-pointer"
                  style={{ borderRadius: 2 }}
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => props.onCycleSeat(1)}
                  aria-label="Next seat"
                  className="bg-[#1e252c] px-2 py-1 hover:bg-[#2a333c] cursor-pointer"
                  style={{ borderRadius: 2 }}
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={props.onStandUp}
                  className="bg-[#4fa39a] px-2.5 py-1 font-semibold text-[#0c1012] hover:bg-[#6abcb3] whitespace-nowrap cursor-pointer"
                  style={{ borderRadius: 2 }}
                >
                  Stand Up
                </button>
              </div>
            </div>
          )}

          {navMode === 'tour' && (
            <div
              className="pointer-events-auto flex items-center gap-2.5 border border-[#4fa39a]/55 bg-[#0f1215]/94 px-3 py-1.5 text-xs text-[#eef1f4]"
              style={{ borderRadius: 4 }}
            >
              <span className="font-semibold text-[#5cb8ae]">Cinema Tour</span>
              <button
                type="button"
                onClick={props.onToggleTourPause}
                className="flex items-center gap-1 bg-[#1e252c] px-2 py-1 hover:bg-[#2a333c] cursor-pointer"
                style={{ borderRadius: 2 }}
              >
                {tourPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{tourPaused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={props.onExitWalk}
                className="bg-[#1e252c] px-2 py-1 hover:bg-[#2a333c] cursor-pointer"
                style={{ borderRadius: 2 }}
              >
                Exit
              </button>
            </div>
          )}

          {navMode === 'walk' && (
            <div
              className="pointer-events-auto flex items-center gap-2 border border-[#252b31] bg-[#0f1215]/92 px-3 py-1.5 text-xs text-[#d6dde4]"
              style={{ borderRadius: 4 }}
            >
              <span className="font-semibold text-[#5cb8ae]">Walk</span>
              <span className="hidden sm:inline text-[#b5c0cb]">WASD move · Drag look · Click seat or door</span>
              <span className="sm:hidden text-[#b5c0cb]">Drag look · Tap door</span>
            </div>
          )}

          {activeRoom && navMode === 'orbit' && (
            <div
              className="pointer-events-auto hidden md:flex items-center gap-2.5 border border-[#252b31] bg-[#0f1215]/90 px-3 py-1.5 text-xs text-[#d6dde4]"
              style={{ borderRadius: 4 }}
            >
              <span className="font-semibold text-white whitespace-nowrap">{activeRoom.name}</span>
              <span className="text-[#4a5562]">|</span>
              <span className="tabular-nums text-[#5cb8ae] whitespace-nowrap">{activeRoom.dimensions}</span>
              <span className="text-[#4a5562]">|</span>
              <span className="text-[#9aa6b2] truncate max-w-[290px]">{activeRoom.summary}</span>
            </div>
          )}
        </div>

        <div className={inspectorOpen ? 'hidden sm:block sm:w-[292px] shrink-0' : 'hidden'} aria-hidden="true" />
      </div>
    </div>
  );
}
