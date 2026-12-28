import { useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Heart,
  Lightbulb,
  Moon,
  Sun,
  Undo2,
} from 'lucide-react';
import {
  BUILD_STAGES,
  FLOOR_FINISHES,
  INTERIOR_STYLES,
  LUXURY_PROPERTIES,
  ROOM_STOPS,
  SOFA_FINISHES,
  formatMoney,
  getFloorDetails,
  type AppScreen,
  type InteriorStylePreset,
  type LuxuryProperty,
  type LuxuryPropertyId,
  type RoomId,
} from '../scene/luxuryCatalog';
import type { WalkPose } from '../scene/LuxurySkylineEngine';
import { SignaturePad } from './SignaturePad';

interface LuxurySkylineUIProps {
  screen: AppScreen;
  activeProperty: LuxuryProperty;
  selectedFloor: number;
  activeRoom: RoomId;
  activeStyle: InteriorStylePreset;
  floorFinishId: string;
  sofaFinishId: string;
  canUndo: boolean;
  buildPct: number;
  sunHour: number;
  lightsOn: boolean;
  saved: boolean;
  walkPose: WalkPose;
  onChangeScreen: (s: AppScreen) => void;
  onSelectProperty: (id: LuxuryPropertyId) => void;
  onChangeFloor: (f: number) => void;
  onSelectRoom: (r: RoomId) => void;
  onSelectStyle: (st: InteriorStylePreset) => void;
  onSelectFloorFinish: (id: string) => void;
  onSelectSofaFinish: (id: string) => void;
  onUndo: () => void;
  onChangeBuildPct: (pct: number) => void;
  onChangeSunHour: (h: number) => void;
  onToggleLights: () => void;
  onToggleSaved: () => void;
  onSnapshot: () => void;
}

function formatClock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const hh = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${hh}:${String(m === 60 ? 0 : m).padStart(2, '0')} ${suffix}`;
}

export function LuxurySkylineUI(props: LuxurySkylineUIProps) {
  const {
    screen,
    activeProperty,
    selectedFloor,
    activeRoom,
    activeStyle,
    floorFinishId,
    sofaFinishId,
    canUndo,
    buildPct,
    sunHour,
    lightsOn,
    saved,
    walkPose,
  } = props;

  const [designTab, setDesignTab] = useState<'style' | 'floor' | 'sofa'>('style');
  const [hasSigned, setHasSigned] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const floorInfo = getFloorDetails(activeProperty, selectedFloor);
  const fOpt = FLOOR_FINISHES.find((x) => x.id === floorFinishId) ?? FLOOR_FINISHES[0];
  const sOpt = SOFA_FINISHES.find((x) => x.id === sofaFinishId) ?? SOFA_FINISHES[0];
  const totalPrice = floorInfo.priceUsd + activeStyle.deltaUsd + fOpt.deltaUsd + sOpt.deltaUsd;
  const isNight = sunHour >= 18.8;
  const isLightBackdrop = (screen === 'floors' || screen === 'cutaway') && sunHour < 16.8;
  const ink = isLightBackdrop ? 'text-[#1c1917]' : 'text-[#f0efec]';
  const muted = isLightBackdrop ? 'text-[#4e4742]' : 'text-[#cbc8c2]';
  const textShadow = '';
  const activeRoomSpec = ROOM_STOPS.find((r) => r.id === activeRoom) ?? ROOM_STOPS[0];
  const floorsBuilt = Math.max(1, Math.round((buildPct / 100) * activeProperty.totalFloors));

  // Subtle corner wireframe minimap mapped from curved residence origin
  const mapX = 48 + Math.max(-36, Math.min(36, walkPose.x * 5.2));
  const mapY = 34 + Math.max(-24, Math.min(24, walkPose.z * 4.4));
  const coneA = walkPose.yaw;
  const cx1 = mapX + Math.sin(coneA - 0.5) * 18;
  const cy1 = mapY - Math.cos(coneA - 0.5) * 18;
  const cx2 = mapX + Math.sin(coneA + 0.5) * 18;
  const cy2 = mapY - Math.cos(coneA + 0.5) * 18;

  const toggleDayNight = () => {
    props.onChangeSunHour(isNight ? 13.5 : 20.4);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-7">
      {/* ── MINIMAL EDITORIAL TOP BAR ────────────────────────────────────────── */}
      <header className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 min-w-0">
          {screen !== 'explore' && (
            <button
              type="button"
              onClick={() => {
                if (screen === 'walk') props.onChangeScreen('cutaway');
                else if (screen === 'design') props.onChangeScreen('cutaway');
                else if (screen === 'cutaway' || screen === 'reserve') props.onChangeScreen('floors');
                else props.onChangeScreen('explore');
              }}
              aria-label="Back"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                isLightBackdrop
                  ? 'bg-[#1c1713]/10 text-[#1c1713] hover:bg-[#1c1713]/20'
                  : 'bg-[#1a1511]/45 text-[#f6f1e9] hover:bg-[#1a1511]/70 border border-white/15'
              }`}
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
          )}

          <div className={`leading-tight min-w-0 ${textShadow}`}>
            {screen === 'explore' && (
              <>
                <h1 className={`font-display text-2xl sm:text-3xl font-medium tracking-[-0.03em] ${ink}`}>
                  {activeProperty.name}
                </h1>
                <p className={`mt-0.5 text-[13px] sm:text-sm ${muted}`}>
                  {activeProperty.district} · {activeProperty.readyLabel} · from {formatMoney(activeProperty.basePriceUsd, true)}
                </p>
              </>
            )}

            {screen === 'floors' && (
              <>
                <h1 className={`font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] ${ink}`}>
                  Choose a floor
                </h1>
                <p className={`text-[13px] sm:text-sm ${muted}`}>{activeProperty.name}</p>
              </>
            )}

            {(screen === 'cutaway' || screen === 'design') && (
              <>
                <h1 className={`font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] ${ink}`}>
                  {screen === 'design' ? 'Design your home' : `Floor ${selectedFloor}`}
                </h1>
                <p className={`text-[13px] sm:text-sm tabular-nums ${muted}`}>
                  {floorInfo.bedrooms}, {formatMoney(totalPrice, true)}
                </p>
              </>
            )}

            {screen === 'reserve' && (
              <>
                <h1 className={`font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] ${ink}`}>
                  {confirmed ? `Floor ${selectedFloor} is yours` : `Reserve floor ${selectedFloor}`}
                </h1>
                <p className={`text-[13px] sm:text-sm ${muted}`}>
                  {activeProperty.name} · {activeProperty.district}
                </p>
              </>
            )}

            {screen === 'build' && (
              <>
                <h1 className={`font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] ${ink}`}>
                  Construction progress
                </h1>
                <p className={`text-[13px] sm:text-sm tabular-nums ${muted}`}>
                  {floorsBuilt} of {activeProperty.totalFloors} floors built · {Math.round(buildPct)}% complete
                </p>
              </>
            )}
          </div>
        </div>

        {/* Right delicate circular utility buttons (exact calm feel of the video!) */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {(screen === 'walk' || screen === 'explore' || screen === 'cutaway') && (
            <button
              type="button"
              onClick={toggleDayNight}
              aria-label={isNight ? 'Switch to daylight' : 'Switch to evening'}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                isLightBackdrop
                  ? 'border-[#1c1713]/20 bg-[#f6f1e9]/60 text-[#1c1713]'
                  : 'border-white/20 bg-[#1a1511]/45 text-[#f6f1e9] hover:bg-[#1a1511]/75'
              }`}
            >
              {isNight ? <Moon className="h-4 w-4 text-[#f0d1a0]" /> : <Sun className="h-4 w-4" />}
            </button>
          )}

          {screen === 'cutaway' && (
            <button
              type="button"
              onClick={props.onToggleSaved}
              aria-label="Save residence"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#1a1511]/45 text-[#f6f1e9] hover:bg-[#1a1511]/75 transition-colors cursor-pointer"
            >
              <Heart className={`h-4 w-4 ${saved ? 'fill-[#e8b87d] text-[#e8b87d]' : ''}`} />
            </button>
          )}

          {screen !== 'walk' && (
            <button
              type="button"
              onClick={props.onSnapshot}
              aria-label="Capture snapshot"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                isLightBackdrop
                  ? 'border-[#1c1713]/20 bg-[#f6f1e9]/60 text-[#1c1713]'
                  : 'border-white/20 bg-[#1a1511]/45 text-[#f6f1e9] hover:bg-[#1a1511]/75'
              }`}
            >
              <Camera className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* ── FLOATING LEFT-SIDE GIANT FLOOR NUMERAL (`00:14` VIDEO SIGNATURE!) ── */}
      {screen === 'floors' && (
        <div className={`pointer-events-auto my-auto flex flex-col items-start max-w-[260px] ${textShadow}`}>
          <div className={`font-display text-7xl sm:text-[96px] font-light leading-none tracking-[-0.04em] tabular-nums ${ink}`}>
            {selectedFloor}
          </div>
          <div className={`font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] tabular-nums mt-2 ${ink}`}>
            {formatMoney(totalPrice, true)}
          </div>
          <div className={`mt-1.5 space-y-0.5 text-[13px] sm:text-sm ${muted}`}>
            <div>{floorInfo.bedrooms}</div>
            <div className="tabular-nums">{floorInfo.sqft.toLocaleString()} sq ft · {floorInfo.sqm} m²</div>
            <div className="tabular-nums">{floorInfo.heightM} m up</div>
          </div>

          {activeProperty.totalFloors > 1 && (
            <div className="mt-5 w-48 sm:w-56 space-y-2">
              <input
                type="range"
                min={1}
                max={activeProperty.totalFloors}
                step={1}
                value={selectedFloor}
                onChange={(e) => props.onChangeFloor(parseInt(e.target.value, 10))}
                className={isLightBackdrop ? 'lux-slider-dark w-full' : 'lux-slider w-full'}
                aria-label="Drag to select floor"
              />
              <div className={`flex justify-between text-xs tabular-nums ${muted}`}>
                <span>Floor 1</span>
                <span>Floor {activeProperty.totalFloors}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── RIGHT-EDGE FLOATING LIGHTS + FLOOR STEPPER CAPSULE (`00:20–00:24`) ── */}
      {screen === 'walk' && (
        <div className="pointer-events-auto fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={props.onToggleLights}
            aria-label="Toggle interior lights"
            aria-pressed={lightsOn}
            className={`flex flex-col items-center justify-center gap-1 w-14 py-3.5 rounded-full border transition-all cursor-pointer ${
              lightsOn
                ? 'bg-[#f4e4c7]/95 border-[#f4e4c7] text-[#2a1f14]'
                : 'bg-[#1b1510]/55 border-white/20 text-[#f6f1e9]'
            }`}
          >
            <Lightbulb className={`h-5 w-5 ${lightsOn ? 'fill-[#c88c42] text-[#7c501e]' : ''}`} />
            <span className="text-[11px] font-medium">Lights</span>
          </button>

          {activeProperty.totalFloors > 1 && (
            <div className="flex flex-col items-center gap-1 w-14 py-2 rounded-full bg-[#1b1510]/55 border border-white/20 text-[#f6f1e9]">
              <button
                type="button"
                disabled={selectedFloor >= activeProperty.totalFloors}
                onClick={() => props.onChangeFloor(selectedFloor + 1)}
                aria-label="Go up one floor"
                className="p-1 opacity-85 hover:opacity-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <div className="text-center leading-tight">
                <div className="text-[11px] text-[#c9bfb2]">Floor</div>
                <div className="text-sm font-semibold tabular-nums">{selectedFloor}</div>
              </div>
              <button
                type="button"
                disabled={selectedFloor <= 1}
                onClick={() => props.onChangeFloor(selectedFloor - 1)}
                aria-label="Go down one floor"
                className="p-1 opacity-85 hover:opacity-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── BOTTOM AREA — CLEAN, SPACIOUS, ZERO CLUTTER ───────────────────────── */}
      <div className="w-full flex flex-col gap-3">
        {/* EXPLORE: Elegant floating property strip + Choose a floor CTA */}
        {screen === 'explore' && (
          <div className="pointer-events-auto flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {LUXURY_PROPERTIES.map((prop) => {
                const active = prop.id === activeProperty.id;
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => props.onSelectProperty(prop.id)}
                    className={`shrink-0 px-4 py-2 rounded-full text-[13px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#f0efec] text-[#1a1816] border-[#f0efec]'
                        : 'bg-[#1a1511]/62 text-[#ecebe8] border-white/22 hover:bg-[#1a1511]/82'
                    }`}
                  >
                    {prop.name}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => props.onChangeScreen('build')}
                className="px-4 py-2.5 rounded-full text-[13px] font-medium border border-white/25 bg-[#1a1511]/62 text-[#f0efec] hover:bg-[#1a1511]/84 transition-colors whitespace-nowrap cursor-pointer"
              >
                Build progress
              </button>
              <button
                type="button"
                onClick={() =>
                  props.onChangeScreen(activeProperty.totalFloors > 1 ? 'floors' : 'cutaway')
                }
                className="px-6 py-2.5 rounded-full text-[13px] font-semibold bg-[#f0efec] text-[#1a1816] hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
              >
                {activeProperty.totalFloors > 1 ? 'Choose a floor' : 'Explore home'}
              </button>
            </div>
          </div>
        )}

        {/* FLOORS: Single sleek bottom CTA pill (`00:14`) */}
        {screen === 'floors' && (
          <div className="pointer-events-auto flex justify-center">
            <button
              type="button"
              onClick={() => props.onChangeScreen('cutaway')}
              className={`w-full max-w-[340px] py-3 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                isLightBackdrop
                  ? 'bg-[#1c1713] text-[#f5f2ed] hover:bg-[#312821]'
                  : 'bg-[#f5f2ed] text-[#1a1612] hover:bg-white'
              }`}
            >
              Open floor {selectedFloor}
            </button>
          </div>
        )}

        {/* CUTAWAY: `Light at 5:25 PM` hairline scrubber + 3 luxury pills (`00:18` & `00:26`) */}
        {screen === 'cutaway' && (
          <div className="pointer-events-auto mx-auto w-full max-w-[460px] space-y-4">
            <div className={`space-y-2 ${textShadow}`}>
              <div className={`flex items-center justify-between ${ink}`}>
                <span className="font-display text-lg font-medium tracking-[-0.02em] tabular-nums">
                  Light at {formatClock(sunHour)}
                </span>
                {isNight ? <Moon className="h-4.5 w-4.5 text-[#f0d1a0]" /> : <Sun className={`h-4.5 w-4.5 ${isLightBackdrop ? 'text-[#8c5d27]' : 'text-[#f5d5a2]'}`} />}
              </div>
              <input
                type="range"
                min={6.5}
                max={20.8}
                step={0.1}
                value={sunHour}
                onChange={(e) => props.onChangeSunHour(parseFloat(e.target.value))}
                className={isLightBackdrop ? 'lux-slider-dark w-full' : 'lux-slider w-full'}
                aria-label="Adjust sunlight time of day"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => props.onChangeScreen('walk')}
                disabled={activeProperty.id === 'cedar-ridge'}
                className="py-3 rounded-full text-[13px] sm:text-sm font-semibold bg-[#f5f2ed] text-[#1a1612] hover:bg-white disabled:opacity-45 transition-colors cursor-pointer"
              >
                Walk inside
              </button>
              <button
                type="button"
                onClick={() => props.onChangeScreen('design')}
                className="py-3 rounded-full text-[13px] sm:text-sm font-medium border border-white/25 bg-[#1c1611]/65 text-[#f5f2ed] hover:bg-[#1c1611]/88 transition-colors cursor-pointer"
              >
                Design
              </button>
              <button
                type="button"
                onClick={() => props.onChangeScreen('reserve')}
                className="py-3 rounded-full text-[13px] sm:text-sm font-semibold border border-[#8e6d4b] bg-[#16120e] text-[#f5f2ed] hover:bg-[#2a2119] transition-colors cursor-pointer"
              >
                Reserve
              </button>
            </div>
          </div>
        )}

        {/* WALK MODE (`00:20–00:24`): Room title + Wireframe minimap + Room strip */}
        {screen === 'walk' && (
          <div className="space-y-3">
            <div className="flex items-end justify-between gap-4">
              <div className="rounded-xl bg-[#18130f]/48 border border-white/12 px-3.5 py-2">
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#f0efec]">
                  {activeRoomSpec.label}
                </h2>
                <p className="text-[13px] sm:text-sm text-[#d6d3ce] tabular-nums mt-0.5">
                  {floorInfo.heightM} m above the city · Drag to look around
                </p>
              </div>

              {/* Translucent wireframe architectural minimap (exact video detail!) */}
              <svg
                width="96"
                height="68"
                viewBox="0 0 96 68"
                className="pointer-events-auto rounded-lg border border-white/20 bg-[#1a1511]/45 shrink-0"
                aria-label="Residence floorplan minimap"
              >
                <ellipse cx="48" cy="34" rx="40" ry="26" fill="none" stroke="rgba(246,241,233,0.45)" strokeWidth="1" />
                <line x1="52" y1="10" x2="52" y2="38" stroke="rgba(246,241,233,0.35)" strokeWidth="0.9" />
                <line x1="70" y1="14" x2="70" y2="36" stroke="rgba(246,241,233,0.35)" strokeWidth="0.9" />
                <polygon
                  points={`${mapX},${mapY} ${cx1},${cy1} ${cx2},${cy2}`}
                  fill="rgba(235,190,124,0.28)"
                  stroke="rgba(244,210,152,0.75)"
                  strokeWidth="0.8"
                />
                <circle cx={mapX} cy={mapY} r="2.8" fill="#f6e3be" />
              </svg>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-white/15 pt-2.5">
              {ROOM_STOPS.map((r) => {
                const active = r.id === activeRoom;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => props.onSelectRoom(r.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-full text-[13px] sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#f5f2ed] text-[#1a1612]'
                        : 'bg-[#1a1511]/45 text-[#ece5db] hover:bg-[#1a1511]/70'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* DESIGN MODE: Calm minimal floating finish studio */}
        {screen === 'design' && (
          <div className="pointer-events-auto mx-auto w-full max-w-[520px] rounded-2xl border border-white/16 bg-[#18130f]/86 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {(['style', 'floor', 'sofa'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDesignTab(t)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer ${
                      designTab === t ? 'bg-[#f4ede2] text-[#1a1612]' : 'text-[#cfc5b8] hover:text-white'
                    }`}
                  >
                    {t === 'sofa' ? 'Upholstery' : t}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!canUndo}
                onClick={props.onUndo}
                className="flex items-center gap-1 text-xs text-[#cfc5b8] hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>
            </div>

            {designTab === 'style' && (
              <div className="grid grid-cols-4 gap-2">
                {INTERIOR_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => props.onSelectStyle(st)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      st.id === activeStyle.id
                        ? 'border-[#e6bc82] bg-white/10'
                        : 'border-white/12 bg-white/[0.04] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span
                      className="block h-5 w-5 rounded-full border border-black/30 mb-1.5"
                      style={{ backgroundColor: st.swatch }}
                    />
                    <div className="text-xs font-medium text-[#f6f1e9] truncate">{st.label}</div>
                    <div className="text-[11px] text-[#bdb2a3] tabular-nums">
                      {st.deltaUsd === 0 ? 'Included' : `+${formatMoney(st.deltaUsd, true)}`}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {designTab === 'floor' && (
              <div className="grid grid-cols-4 gap-2">
                {FLOOR_FINISHES.map((ff) => (
                  <button
                    key={ff.id}
                    type="button"
                    onClick={() => props.onSelectFloorFinish(ff.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      ff.id === floorFinishId
                        ? 'border-[#e6bc82] bg-white/10'
                        : 'border-white/12 bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className="block h-5 w-5 rounded-full border border-black/30 mb-1.5"
                      style={{ backgroundColor: ff.color }}
                    />
                    <div className="text-xs font-medium text-[#f6f1e9] truncate">{ff.label}</div>
                    <div className="text-[11px] text-[#bdb2a3] tabular-nums">
                      {ff.deltaUsd === 0 ? 'Included' : `+${formatMoney(ff.deltaUsd, true)}`}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {designTab === 'sofa' && (
              <div className="grid grid-cols-4 gap-2">
                {SOFA_FINISHES.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => props.onSelectSofaFinish(sf.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      sf.id === sofaFinishId
                        ? 'border-[#e6bc82] bg-white/10'
                        : 'border-white/12 bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className="block h-5 w-5 rounded-full border border-black/30 mb-1.5"
                      style={{ backgroundColor: sf.color }}
                    />
                    <div className="text-xs font-medium text-[#f6f1e9] truncate">{sf.label}</div>
                    <div className="text-[11px] text-[#bdb2a3] tabular-nums">
                      {sf.deltaUsd === 0 ? 'Included' : `+${formatMoney(sf.deltaUsd, true)}`}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/12">
              <div className="font-display text-lg font-medium tabular-nums text-[#f6f1e9]">
                {formatMoney(totalPrice)}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => props.onChangeScreen('walk')}
                  disabled={activeProperty.id === 'cedar-ridge'}
                  className="px-4 py-2 rounded-full text-xs font-medium border border-white/20 text-[#f6f1e9] hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  Walk inside
                </button>
                <button
                  type="button"
                  onClick={() => props.onChangeScreen('cutaway')}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-[#f4ede2] text-[#1a1612] hover:bg-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BUILD TIMELINE (`00:40` "See it being built"!) */}
        {screen === 'build' && (
          <div className="pointer-events-auto mx-auto w-full max-w-[540px] rounded-2xl border border-white/16 bg-[#18130f]/86 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-lg font-medium text-[#f6f1e9]">
                {Math.round(buildPct)}% complete
              </span>
              <span className="text-xs text-[#cfc5b8] tabular-nums">
                {floorsBuilt} / {activeProperty.totalFloors} floors · {activeProperty.readyLabel}
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={100}
              step={1}
              value={buildPct}
              onChange={(e) => props.onChangeBuildPct(parseInt(e.target.value, 10))}
              className="lux-slider w-full"
              aria-label="Construction progress"
            />
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {BUILD_STAGES.map((st) => (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => props.onChangeBuildPct(st.pct)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
                    buildPct >= st.pct
                      ? 'bg-[#e6c594] text-[#1a140e] border-[#e6c594]'
                      : 'border-white/16 text-[#d2c8ba] hover:bg-white/10'
                  }`}
                >
                  {st.date}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* RESERVE & SADDLE-LEATHER CONTRACT FOLDER (`00:30–00:40`!) */}
        {screen === 'reserve' && (
          <div className="pointer-events-auto mx-auto w-full max-w-[440px] rounded-2xl border border-[#7c593c]/70 bg-[#3c2416]/94 p-4 sm:p-5 text-[#f6f1e9] space-y-3.5">
            {confirmed ? (
              <div className="space-y-3 text-center py-1">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#f4ede2] text-[#1c1612]">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-medium">Booking confirmed</div>
                  <p className="text-xs text-[#d6c2ae] mt-1 tabular-nums">
                    Floor {selectedFloor} · {activeStyle.label} · {formatMoney(totalPrice)}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmed(false);
                      setHasSigned(false);
                    }}
                    className="px-4 py-2.5 rounded-full text-xs font-medium border border-[#967052] text-[#f6f1e9] cursor-pointer"
                  >
                    Review form
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onChangeScreen('build')}
                    className="px-6 py-2.5 rounded-full text-xs font-semibold bg-[#f4ede2] text-[#1a1612] hover:bg-white cursor-pointer"
                  >
                    See it being built
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-[#6e4d34]/60 pb-3">
                  <div>
                    <div className="text-xs text-[#d4b89c]">Reservation Deposit</div>
                    <div className="font-display text-2xl font-medium tabular-nums">
                      {formatMoney(Math.round(totalPrice * 0.02))}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#d4b89c] tabular-nums">
                    <div>Floor {selectedFloor} · {floorInfo.sqft.toLocaleString()} sq ft</div>
                    <div>Total {formatMoney(totalPrice)}</div>
                  </div>
                </div>

                <SignaturePad onSignedChange={setHasSigned} />

                <button
                  type="button"
                  disabled={!hasSigned}
                  onClick={() => setConfirmed(true)}
                  className="w-full py-3 rounded-full text-sm font-semibold bg-[#f4ede2] text-[#1a1612] hover:bg-white disabled:opacity-45 transition-colors cursor-pointer"
                >
                  {hasSigned ? `Confirm Floor ${selectedFloor}` : 'Sign above to reserve'}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
