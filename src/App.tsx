import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  FINISH_PRESETS,
  computeSolarState,
  type CameraPresetId,
  type FinishPresetId,
  type LightingPresetId,
  type NavigationMode,
  type RenderQuality,
  type SeatSpot,
} from './scene/dimensions';
import {
  HouseSceneEngine,
  type CameraPose,
  type EngineTelemetry,
  type HoverHint,
  type RoofMode,
} from './scene/HouseSceneEngine';
import { SceneHUD } from './components/SceneHUD';

const PRESET_TO_HOUR: Record<LightingPresetId, number> = {
  morning: 8.2,
  daylight: 12.5,
  golden: 17.6,
  evening: 20.1,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HouseSceneEngine | null>(null);

  const [activeView, setActiveView] = useState<CameraPresetId>('hero');
  const [navMode, setNavMode] = useState<NavigationMode>('orbit');
  const [activeSeat, setActiveSeat] = useState<SeatSpot | null>(null);
  const [activeRoofMode, setActiveRoofMode] = useState<RoofMode>('full');
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [activeFinish, setActiveFinish] = useState<FinishPresetId>('greige');
  const [activeRoofTint, setActiveRoofTint] = useState<string>(FINISH_PRESETS[0].roofTileTint);
  const [activeTimber, setActiveTimber] = useState<string>(FINISH_PRESETS[0].postColor);
  const [activeLensId, setActiveLensId] = useState<string>('35mm');
  const [activeLight, setActiveLight] = useState<LightingPresetId>('daylight');
  const [sunHour, setSunHour] = useState<number>(12.5);
  const [dayOfYear, setDayOfYear] = useState<number>(172); // June 21 summer solstice
  const [solarReadout, setSolarReadout] = useState(() => {
    const s = computeSolarState(12.5, 172);
    return {
      elevationDeg: s.elevationDeg,
      azimuthDeg: s.azimuthDeg,
      irradianceWm2: s.irradianceWm2,
    };
  });
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [lightsOn, setLightsOn] = useState<boolean | null>(null);
  const [dimensionsVisible, setDimensionsVisible] = useState(false);
  const [sunPathVisible, setSunPathVisible] = useState(false);
  const [fansSpinning, setFansSpinning] = useState(true);
  const [tourPaused, setTourPaused] = useState(false);
  const [renderQuality, setRenderQuality] = useState<RenderQuality>('studio');
  const [pose, setPose] = useState<CameraPose>({ x: 10.6, z: 13.8, yawRad: -0.62, fovDeg: 44 });
  const [telemetry, setTelemetry] = useState<EngineTelemetry | null>(null);
  const [hoverHint, setHoverHint] = useState<HoverHint | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [minimapOpen, setMinimapOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [contextLost, setContextLost] = useState(false);

  const handleSelectView = useCallback((id: CameraPresetId) => {
    setActiveView(id);
    const preset = CAMERA_PRESETS.find((p) => p.id === id);
    if (preset?.suggestedRoofMode) {
      setActiveRoofMode(preset.suggestedRoofMode);
      setExplodeAmount(preset.suggestedRoofMode === 'cutaway' ? 1 : 0);
      engineRef.current?.setRoofMode(preset.suggestedRoofMode);
    }
    engineRef.current?.setCameraPreset(id);
  }, []);

  const handleEnterWalk = useCallback(() => {
    setActiveRoofMode('full');
    setExplodeAmount(0);
    engineRef.current?.enterWalkMode();
  }, []);

  const handleExitWalk = useCallback(() => {
    setActiveView('hero');
    setTourPaused(false);
    engineRef.current?.enterOrbitMode('hero');
  }, []);

  const handleEnterTour = useCallback(() => {
    setActiveRoofMode('full');
    setExplodeAmount(0);
    setTourPaused(false);
    engineRef.current?.enterTourMode();
  }, []);

  const handleToggleTourPause = useCallback(() => {
    setTourPaused((prev) => {
      const next = !prev;
      engineRef.current?.setTourPaused(next);
      return next;
    });
  }, []);

  const handleSitAt = useCallback((seatId: string) => {
    setActiveRoofMode('full');
    setExplodeAmount(0);
    engineRef.current?.sitAt(seatId);
  }, []);

  const handleStandUp = useCallback(() => {
    engineRef.current?.standUp();
  }, []);

  const handleCycleSeat = useCallback((dir: 1 | -1) => {
    engineRef.current?.cycleSeat(dir);
  }, []);

  const handleSelectLens = useCallback((lensId: string, fov: number) => {
    setActiveLensId(lensId);
    engineRef.current?.setLensFov(fov);
  }, []);

  const handleSelectRoofMode = useCallback((mode: RoofMode) => {
    setActiveRoofMode(mode);
    const nextExplode = mode === 'exploded' ? 0.65 : mode === 'cutaway' ? 1 : 0;
    setExplodeAmount(nextExplode);
    engineRef.current?.setRoofMode(mode, nextExplode);
  }, []);

  const handleChangeExplode = useCallback((val: number) => {
    setExplodeAmount(val);
    setActiveRoofMode(val <= 0.02 ? 'full' : 'exploded');
    engineRef.current?.setExplodeAmount(val);
  }, []);

  const handleSelectFinish = useCallback((id: FinishPresetId) => {
    setActiveFinish(id);
    const preset = FINISH_PRESETS.find((f) => f.id === id);
    if (preset) {
      setActiveRoofTint(preset.roofTileTint);
      setActiveTimber(preset.postColor);
    }
    engineRef.current?.setFinish(id);
  }, []);

  const handleSelectRoofTint = useCallback((hex: string) => {
    setActiveRoofTint(hex);
    engineRef.current?.setRoofTint(hex);
  }, []);

  const handleSelectTimber = useCallback((hex: string) => {
    setActiveTimber(hex);
    engineRef.current?.setTimberColor(hex);
  }, []);

  const handleSelectLight = useCallback(
    (id: LightingPresetId) => {
      setActiveLight(id);
      const h = PRESET_TO_HOUR[id];
      setSunHour(h);
      const s = computeSolarState(h, dayOfYear);
      setSolarReadout({
        elevationDeg: s.elevationDeg,
        azimuthDeg: s.azimuthDeg,
        irradianceWm2: s.irradianceWm2,
      });
      engineRef.current?.setLighting(id);
    },
    [dayOfYear]
  );

  const handleChangeSunHour = useCallback(
    (hour: number) => {
      setSunHour(hour);
      const s = computeSolarState(hour, dayOfYear);
      setSolarReadout({
        elevationDeg: s.elevationDeg,
        azimuthDeg: s.azimuthDeg,
        irradianceWm2: s.irradianceWm2,
      });
      engineRef.current?.setSunHour(hour, dayOfYear);
    },
    [dayOfYear]
  );

  const handleChangeDayOfYear = useCallback(
    (day: number) => {
      setDayOfYear(day);
      const s = computeSolarState(sunHour, day);
      setSolarReadout({
        elevationDeg: s.elevationDeg,
        azimuthDeg: s.azimuthDeg,
        irradianceWm2: s.irradianceWm2,
      });
      engineRef.current?.setSunHour(sunHour, day);
    },
    [sunHour]
  );

  const handleToggleDoors = useCallback(() => {
    setDoorsOpen((prev) => {
      const next = !prev;
      engineRef.current?.setDoorsOpen(next);
      return next;
    });
  }, []);

  const handleToggleLights = useCallback(() => {
    setLightsOn((prev) => {
      const next = prev === null ? true : prev === true ? false : null;
      engineRef.current?.setLightsOverride(next);
      return next;
    });
  }, []);

  const handleToggleDimensions = useCallback(() => {
    setDimensionsVisible((prev) => {
      const next = !prev;
      engineRef.current?.setDimensionsVisible(next);
      return next;
    });
  }, []);

  const handleToggleSunPath = useCallback(() => {
    setSunPathVisible((prev) => {
      const next = !prev;
      engineRef.current?.setSunPathVisible(next);
      return next;
    });
  }, []);

  const handleToggleFans = useCallback(() => {
    setFansSpinning((prev) => {
      const next = !prev;
      engineRef.current?.setCeilingFansSpinning(next);
      return next;
    });
  }, []);

  const handleChangeQuality = useCallback((q: RenderQuality) => {
    setRenderQuality(q);
    engineRef.current?.setRenderQuality(q);
  }, []);

  const handleSnapshot = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.captureSnapshot();
    const link = document.createElement('a');
    const tag = activeSeat ? activeSeat.id : navMode === 'walk' ? 'walkthrough' : navMode === 'tour' ? 'tour' : activeView;
    link.download = `cedar-ridge-${tag}.png`;
    link.href = dataUrl;
    link.click();
  }, [activeSeat, activeView, navMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new HouseSceneEngine(container, {
      onRoomSelect: (roomId) => {
        handleSelectView(roomId);
      },
      onSeatChange: (seat) => {
        setActiveSeat(seat);
      },
      onNavModeChange: (mode) => {
        setNavMode(mode);
      },
      onDoorChange: (state) => {
        setDoorsOpen(state.front || state.patio);
      },
      onHoverChange: (hint) => {
        setHoverHint(hint);
      },
      onPoseUpdate: (nextPose) => {
        setPose(nextPose);
      },
      onTelemetry: (t) => {
        setTelemetry(t);
      },
      onWebGLContextLost: () => setContextLost(true),
      onWebGLContextRestored: () => setContextLost(false),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleSelectView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setInspectorOpen((prev) => !prev);
      }
      if (e.key === 'm' || e.key === 'M') {
        setMinimapOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0f1215]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Interactive 3D architectural visualization of Cedar Ridge Cottage"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141312]/92 text-[#f4efe8] p-6">
          <div className="max-w-sm border border-white/15 bg-[#1c1b19] p-5 text-center" style={{ borderRadius: 4 }}>
            <h2 className="font-[var(--font-display)] text-base font-semibold">WebGL Context Paused</h2>
            <p className="mt-1.5 text-sm text-[#c4bcb0]">
              The graphics context was interrupted. Restore your browser window or reload to resume the 3D studio.
            </p>
          </div>
        </div>
      )}

      <SceneHUD
        activeView={activeView}
        navMode={navMode}
        activeSeat={activeSeat}
        activeRoofMode={activeRoofMode}
        explodeAmount={explodeAmount}
        activeFinish={activeFinish}
        activeRoofTint={activeRoofTint}
        activeTimber={activeTimber}
        activeLensId={activeLensId}
        activeLight={activeLight}
        sunHour={sunHour}
        dayOfYear={dayOfYear}
        solarReadout={solarReadout}
        doorsOpen={doorsOpen}
        lightsOn={lightsOn}
        dimensionsVisible={dimensionsVisible}
        sunPathVisible={sunPathVisible}
        fansSpinning={fansSpinning}
        tourPaused={tourPaused}
        renderQuality={renderQuality}
        pose={pose}
        telemetry={telemetry}
        hoverHint={hoverHint}
        inspectorOpen={inspectorOpen}
        minimapOpen={minimapOpen}
        onSelectView={handleSelectView}
        onEnterWalk={handleEnterWalk}
        onExitWalk={handleExitWalk}
        onEnterTour={handleEnterTour}
        onToggleTourPause={handleToggleTourPause}
        onSitAt={handleSitAt}
        onStandUp={handleStandUp}
        onCycleSeat={handleCycleSeat}
        onSelectLens={handleSelectLens}
        onSelectRoofMode={handleSelectRoofMode}
        onChangeExplode={handleChangeExplode}
        onSelectFinish={handleSelectFinish}
        onSelectRoofTint={handleSelectRoofTint}
        onSelectTimber={handleSelectTimber}
        onSelectLight={handleSelectLight}
        onChangeSunHour={handleChangeSunHour}
        onChangeDayOfYear={handleChangeDayOfYear}
        onToggleDoors={handleToggleDoors}
        onToggleLights={handleToggleLights}
        onToggleDimensions={handleToggleDimensions}
        onToggleSunPath={handleToggleSunPath}
        onToggleFans={handleToggleFans}
        onChangeQuality={handleChangeQuality}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onToggleMinimap={() => setMinimapOpen((v) => !v)}
        onSnapshot={handleSnapshot}
      />
    </main>
  );
}
