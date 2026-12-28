import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DESIGN_PRESETS,
  FLOORING_OPTIONS,
  PROJECTS,
  SOFA_OPTIONS,
  getFloorUnit,
  type DesignPreset,
  type ProjectId,
  type SkyMood,
  type StudioTab,
} from './scene/catalog';
import { SkylineEngine } from './scene/SkylineEngine';
import { SkylineStudioUI, type SavedItem } from './components/SkylineStudioUI';

const STORAGE_KEY = 'skyline_studio_saved_v1';

interface DesignSnapshot {
  style: DesignPreset;
  flooringId: string;
  sofaId: string;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SkylineEngine | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>('projects');
  const [activeProjectId, setActiveProjectId] = useState<ProjectId>('aurelia-tower');
  const [selectedFloor, setSelectedFloor] = useState<number>(28);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [activeStyle, setActiveStyle] = useState<DesignPreset>(DESIGN_PRESETS[0]);
  const [activeFlooringId, setActiveFlooringId] = useState<string>(FLOORING_OPTIONS[0].id);
  const [activeSofaId, setActiveSofaId] = useState<string>(SOFA_OPTIONS[0].id);
  const [undoStack, setUndoStack] = useState<DesignSnapshot[]>([]);

  const [buildPct, setBuildPct] = useState<number>(68);
  const [skyMood, setSkyMood] = useState<SkyMood>('daylight');
  const [sunHour, setSunHour] = useState<number>(13.5);
  const [lightsOn, setLightsOn] = useState<boolean>(false);

  // Brief architectural lift-door curtain intro (immediately skippable!)
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [savedItems, setSavedItems] = useState<SavedItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedItem[]) : [];
    } catch {
      return [];
    }
  });

  const activeProject = PROJECTS.find((p) => p.id === activeProjectId)!;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new SkylineEngine(el);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    const timer = window.setTimeout(() => setShowIntro(false), 1250);
    return () => window.clearTimeout(timer);
  }, [showIntro]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedItems));
    } catch {
      // ignore storage quota errors
    }
  }, [savedItems]);

  const handleSelectProject = useCallback((id: ProjectId) => {
    const spec = PROJECTS.find((p) => p.id === id)!;
    setActiveProjectId(id);
    const defaultFloor = spec.totalFloors > 2 ? Math.round(spec.totalFloors * 0.65) : 1;
    setSelectedFloor(defaultFloor);
    setDrawerOpen(false);
    setBuildPct(spec.completionPct);
    engineRef.current?.selectProject(id);
  }, []);

  const handleChangeTab = useCallback(
    (tab: StudioTab) => {
      setActiveTab(tab);
      const engine = engineRef.current;
      if (!engine) return;
      if (tab === 'projects' || tab === 'review') {
        setDrawerOpen(false);
        engine.setOverviewView();
      } else if (tab === 'floors') {
        engine.focusFloor(selectedFloor, drawerOpen);
      } else if (tab === 'design') {
        setDrawerOpen(true);
        engine.focusFloor(selectedFloor, true);
      } else if (tab === 'build') {
        setDrawerOpen(false);
        engine.setBuildProgress(buildPct);
      }
    },
    [selectedFloor, drawerOpen, buildPct]
  );

  const handleChangeFloor = useCallback(
    (floor: number) => {
      setSelectedFloor(floor);
      engineRef.current?.focusFloor(floor, drawerOpen);
    },
    [drawerOpen]
  );

  const handleToggleDrawer = useCallback(
    (open: boolean) => {
      setDrawerOpen(open);
      engineRef.current?.focusFloor(selectedFloor, open);
    },
    [selectedFloor]
  );

  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-9),
      { style: activeStyle, flooringId: activeFlooringId, sofaId: activeSofaId },
    ]);
  }, [activeStyle, activeFlooringId, activeSofaId]);

  const handleSelectStyle = useCallback(
    (preset: DesignPreset) => {
      pushUndo();
      setActiveStyle(preset);
      engineRef.current?.applyDesignPreset(preset, preset.floorColor, preset.sofaColor);
    },
    [pushUndo]
  );

  const handleSelectFlooring = useCallback(
    (id: string) => {
      pushUndo();
      setActiveFlooringId(id);
      const f = FLOORING_OPTIONS.find((x) => x.id === id);
      const s = SOFA_OPTIONS.find((x) => x.id === activeSofaId);
      engineRef.current?.applyDesignPreset(activeStyle, f?.color, s?.color);
    },
    [pushUndo, activeStyle, activeSofaId]
  );

  const handleSelectSofa = useCallback(
    (id: string) => {
      pushUndo();
      setActiveSofaId(id);
      const f = FLOORING_OPTIONS.find((x) => x.id === activeFlooringId);
      const s = SOFA_OPTIONS.find((x) => x.id === id);
      engineRef.current?.applyDesignPreset(activeStyle, f?.color, s?.color);
    },
    [pushUndo, activeStyle, activeFlooringId]
  );

  const handleUndoDesign = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActiveStyle(last.style);
      setActiveFlooringId(last.flooringId);
      setActiveSofaId(last.sofaId);
      const f = FLOORING_OPTIONS.find((x) => x.id === last.flooringId);
      const s = SOFA_OPTIONS.find((x) => x.id === last.sofaId);
      engineRef.current?.applyDesignPreset(last.style, f?.color, s?.color);
      return prev.slice(0, -1);
    });
  }, []);

  const handleChangeBuildPct = useCallback((pct: number) => {
    setBuildPct(pct);
    engineRef.current?.setBuildProgress(pct);
  }, []);

  const handleSelectMood = useCallback((mood: SkyMood) => {
    setSkyMood(mood);
    const map: Record<SkyMood, number> = {
      morning: 7.8,
      daylight: 13.5,
      golden: 17.7,
      night: 20.4,
    };
    setSunHour(map[mood]);
    engineRef.current?.setSkyMood(mood);
  }, []);

  const handleChangeSunHour = useCallback((hour: number) => {
    setSunHour(hour);
    setSkyMood(hour >= 19.2 ? 'night' : hour >= 16.5 ? 'golden' : hour < 9.5 ? 'morning' : 'daylight');
    engineRef.current?.setSunHour(hour);
  }, []);

  const handleToggleLights = useCallback(() => {
    setLightsOn((prev) => {
      const next = !prev;
      engineRef.current?.setInteriorLights(next);
      return next;
    });
  }, []);

  const currentKey = `${activeProjectId}-${selectedFloor}-${activeStyle.id}`;
  const isCurrentSaved = savedItems.some((x) => x.key === currentKey);

  const handleToggleSave = useCallback(() => {
    setSavedItems((prev) => {
      if (prev.some((x) => x.key === currentKey)) {
        return prev.filter((x) => x.key !== currentKey);
      }
      const unit = getFloorUnit(activeProject, selectedFloor);
      const f = FLOORING_OPTIONS.find((x) => x.id === activeFlooringId) ?? FLOORING_OPTIONS[0];
      const s = SOFA_OPTIONS.find((x) => x.id === activeSofaId) ?? SOFA_OPTIONS[0];
      const priceUsd = unit.priceUsd + activeStyle.deltaUsd + f.deltaUsd + s.deltaUsd;
      return [
        {
          key: currentKey,
          projectId: activeProjectId,
          projectName: activeProject.name,
          floor: selectedFloor,
          styleLabel: activeStyle.label,
          priceUsd,
        },
        ...prev,
      ];
    });
  }, [currentKey, activeProject, activeProjectId, selectedFloor, activeStyle, activeFlooringId, activeSofaId]);

  const handleSnapshot = useCallback(() => {
    const dataUrl = engineRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `${activeProjectId}-floor-${selectedFloor}.png`;
    link.href = dataUrl;
    link.click();
  }, [activeProjectId, selectedFloor]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1116]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Live interactive 3D skyline and house review world"
      />

      {/* Signature Lift-Door Intro Curtain (click to skip instantly) */}
      {showIntro && (
        <div
          onClick={() => setShowIntro(false)}
          className="fixed inset-0 z-50 flex cursor-pointer pointer-events-auto"
          aria-hidden="true"
        >
          <div className="lift-left h-full w-1/2 bg-[#0f1318] border-r border-[#2b343e] flex items-center justify-end pr-4 sm:pr-6">
            <span className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#f1f4f8]">
              sky
            </span>
          </div>
          <div className="lift-right h-full w-1/2 bg-[#0f1318] border-l border-[#2b343e] flex items-center justify-start pl-4 sm:pl-6">
            <span className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#46a6a0]">
              line
            </span>
          </div>
        </div>
      )}

      <SkylineStudioUI
        activeTab={activeTab}
        activeProject={activeProject}
        selectedFloor={selectedFloor}
        drawerOpen={drawerOpen}
        activeStyle={activeStyle}
        activeFlooringId={activeFlooringId}
        activeSofaId={activeSofaId}
        canUndo={undoStack.length > 0}
        buildPct={buildPct}
        skyMood={skyMood}
        sunHour={sunHour}
        lightsOn={lightsOn}
        savedItems={savedItems}
        isCurrentSaved={isCurrentSaved}
        onChangeTab={handleChangeTab}
        onSelectProject={handleSelectProject}
        onChangeFloor={handleChangeFloor}
        onToggleDrawer={handleToggleDrawer}
        onSelectStyle={handleSelectStyle}
        onSelectFlooring={handleSelectFlooring}
        onSelectSofa={handleSelectSofa}
        onUndoDesign={handleUndoDesign}
        onChangeBuildPct={handleChangeBuildPct}
        onSelectMood={handleSelectMood}
        onChangeSunHour={handleChangeSunHour}
        onToggleLights={handleToggleLights}
        onToggleSave={handleToggleSave}
        onRemoveSaved={(k) => setSavedItems((prev) => prev.filter((x) => x.key !== k))}
        onSnapshot={handleSnapshot}
      />
    </main>
  );
}
