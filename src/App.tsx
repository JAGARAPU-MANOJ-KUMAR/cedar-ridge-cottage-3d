import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FINISHES,
  INTERIOR_STYLES,
  LUXURY_PROPERTIES,
  SOFA_FINISHES,
  type AppScreen,
  type InteriorStylePreset,
  type LuxuryPropertyId,
  type RoomId,
} from './scene/luxuryCatalog';
import { LuxurySkylineEngine, type WalkPose } from './scene/LuxurySkylineEngine';
import { LuxurySkylineUI } from './components/LuxurySkylineUI';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LuxurySkylineEngine | null>(null);

  const [screen, setScreen] = useState<AppScreen>('explore');
  const [propertyId, setPropertyId] = useState<LuxuryPropertyId>('aurelia');
  const [selectedFloor, setSelectedFloor] = useState<number>(31);
  const [activeRoom, setActiveRoom] = useState<RoomId>('living');
  const [activeStyle, setActiveStyle] = useState<InteriorStylePreset>(INTERIOR_STYLES[0]);
  const [floorFinishId, setFloorFinishId] = useState<string>(FLOOR_FINISHES[0].id);
  const [sofaFinishId, setSofaFinishId] = useState<string>(SOFA_FINISHES[0].id);
  const [undoStack, setUndoStack] = useState<
    { style: InteriorStylePreset; floorId: string; sofaId: string }[]
  >([]);
  const [buildPct, setBuildPct] = useState<number>(72);
  const [sunHour, setSunHour] = useState<number>(17.25);
  const [lightsOn, setLightsOn] = useState<boolean>(true);
  const [savedKeys, setSavedKeys] = useState<string[]>([]);
  const [walkPose, setWalkPose] = useState<WalkPose>({ x: -3.9, z: -0.35, yaw: 0.7 });

  // Signature fluted bronze elevator doors intro (`00:00`!)
  const [showDoors, setShowDoors] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [liftFloor, setLiftFloor] = useState<number>(1);

  const activeProperty = LUXURY_PROPERTIES.find((p) => p.id === propertyId)!;
  const saveKey = `${propertyId}-${selectedFloor}`;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new LuxurySkylineEngine(el, (pose) => setWalkPose(pose));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!showDoors) return;
    const step = window.setInterval(() => {
      setLiftFloor((f) => (f >= 40 ? 40 : Math.min(40, f + 5)));
    }, 65);
    const done = window.setTimeout(() => setShowDoors(false), 1520);
    return () => {
      window.clearInterval(step);
      window.clearTimeout(done);
    };
  }, [showDoors]);

  const handleChangeScreen = useCallback((next: AppScreen) => {
    setScreen(next);
    if (next === 'floors') {
      // Soft luminous daylight mist for effortless floor browsing (`00:12`!)
      setSunHour(13.2);
      engineRef.current?.setSunHour(13.2);
    } else if (next === 'cutaway') {
      // Warm champagne golden hour highlighting the curved oak floorplate (`00:18`!)
      setSunHour(17.15);
      engineRef.current?.setSunHour(17.15);
    } else if (next === 'reserve') {
      // Dramatic luxury twilight split-floor reveal (`00:28`!)
      setSunHour(20.1);
      engineRef.current?.setSunHour(20.1);
      setLightsOn(true);
      engineRef.current?.setLightsOn(true);
    } else if (next === 'explore') {
      setSunHour(17.25);
      engineRef.current?.setSunHour(17.25);
    }
    engineRef.current?.setScreen(next);
  }, []);

  const handleSelectProperty = useCallback((id: LuxuryPropertyId) => {
    const prop = LUXURY_PROPERTIES.find((p) => p.id === id)!;
    setPropertyId(id);
    setSelectedFloor(prop.totalFloors > 3 ? Math.round(prop.totalFloors * 0.75) : 1);
    setBuildPct(prop.completionPct);
    engineRef.current?.setProperty(id);
  }, []);

  const handleChangeFloor = useCallback((floor: number) => {
    setSelectedFloor(floor);
    engineRef.current?.setSelectedFloor(floor);
  }, []);

  const handleSelectRoom = useCallback((room: RoomId) => {
    setActiveRoom(room);
    engineRef.current?.setRoom(room);
  }, []);

  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-8),
      { style: activeStyle, floorId: floorFinishId, sofaId: sofaFinishId },
    ]);
  }, [activeStyle, floorFinishId, sofaFinishId]);

  const handleSelectStyle = useCallback(
    (st: InteriorStylePreset) => {
      pushUndo();
      setActiveStyle(st);
      engineRef.current?.applyInteriorStyle(st, st.floor, st.sofa);
    },
    [pushUndo]
  );

  const handleSelectFloorFinish = useCallback(
    (id: string) => {
      pushUndo();
      setFloorFinishId(id);
      const ff = FLOOR_FINISHES.find((x) => x.id === id);
      const sf = SOFA_FINISHES.find((x) => x.id === sofaFinishId);
      engineRef.current?.applyInteriorStyle(activeStyle, ff?.color, sf?.color);
    },
    [pushUndo, activeStyle, sofaFinishId]
  );

  const handleSelectSofaFinish = useCallback(
    (id: string) => {
      pushUndo();
      setSofaFinishId(id);
      const ff = FLOOR_FINISHES.find((x) => x.id === floorFinishId);
      const sf = SOFA_FINISHES.find((x) => x.id === id);
      engineRef.current?.applyInteriorStyle(activeStyle, ff?.color, sf?.color);
    },
    [pushUndo, activeStyle, floorFinishId]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActiveStyle(last.style);
      setFloorFinishId(last.floorId);
      setSofaFinishId(last.sofaId);
      const ff = FLOOR_FINISHES.find((x) => x.id === last.floorId);
      const sf = SOFA_FINISHES.find((x) => x.id === last.sofaId);
      engineRef.current?.applyInteriorStyle(last.style, ff?.color, sf?.color);
      return prev.slice(0, -1);
    });
  }, []);

  const handleChangeBuildPct = useCallback((pct: number) => {
    setBuildPct(pct);
    engineRef.current?.setBuildPct(pct);
  }, []);

  const handleChangeSunHour = useCallback((h: number) => {
    setSunHour(h);
    engineRef.current?.setSunHour(h);
  }, []);

  const handleToggleLights = useCallback(() => {
    setLightsOn((prev) => {
      const next = !prev;
      engineRef.current?.setLightsOn(next);
      return next;
    });
  }, []);

  const handleToggleSaved = useCallback(() => {
    setSavedKeys((prev) =>
      prev.includes(saveKey) ? prev.filter((k) => k !== saveKey) : [...prev, saveKey]
    );
  }, [saveKey]);

  const handleSnapshot = useCallback(() => {
    const url = engineRef.current?.captureSnapshot();
    if (!url) return;
    const a = document.createElement('a');
    a.download = `skyline-${propertyId}-floor-${selectedFloor}.png`;
    a.href = url;
    a.click();
  }, [propertyId, selectedFloor]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#18130f]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Live interactive 3D architectural residences world"
      />

      {/* Signature Fluted Bronze Elevator Doors Opening (`00:00`!) */}
      {showDoors && (
        <div
          onClick={() => setShowDoors(false)}
          className="fixed inset-0 z-50 flex cursor-pointer pointer-events-auto"
          aria-hidden="true"
        >
          <div className="lift-bronze-left relative h-full w-1/2 fluted-bronze border-r border-[#e4be84]/50 flex items-center justify-end pr-2">
            <span className="font-display text-4xl sm:text-6xl font-light tracking-[-0.03em] text-[#f8f1e4]">
              sky
            </span>
          </div>
          <div className="lift-bronze-right relative h-full w-1/2 fluted-bronze border-l border-[#2a1d13] flex items-center justify-start pl-2">
            <span className="font-display text-4xl sm:text-6xl font-light tracking-[-0.03em] text-[#f8f1e4]">
              line
            </span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center">
            <div className="rounded-md border border-[#d6ae74]/50 bg-[#1a130d]/90 px-4 py-1 text-sm font-semibold tabular-nums text-[#f2d6a6]">
              {liftFloor}
            </div>
          </div>
        </div>
      )}

      <LuxurySkylineUI
        screen={screen}
        activeProperty={activeProperty}
        selectedFloor={selectedFloor}
        activeRoom={activeRoom}
        activeStyle={activeStyle}
        floorFinishId={floorFinishId}
        sofaFinishId={sofaFinishId}
        canUndo={undoStack.length > 0}
        buildPct={buildPct}
        sunHour={sunHour}
        lightsOn={lightsOn}
        saved={savedKeys.includes(saveKey)}
        walkPose={walkPose}
        onChangeScreen={handleChangeScreen}
        onSelectProperty={handleSelectProperty}
        onChangeFloor={handleChangeFloor}
        onSelectRoom={handleSelectRoom}
        onSelectStyle={handleSelectStyle}
        onSelectFloorFinish={handleSelectFloorFinish}
        onSelectSofaFinish={handleSelectSofaFinish}
        onUndo={handleUndo}
        onChangeBuildPct={handleChangeBuildPct}
        onChangeSunHour={handleChangeSunHour}
        onToggleLights={handleToggleLights}
        onToggleSaved={handleToggleSaved}
        onSnapshot={handleSnapshot}
      />
    </main>
  );
}
