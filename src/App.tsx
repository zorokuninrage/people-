import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CastGroup,
  CharacterId,
  ExportOptions,
  getCastSpec,
  HERO_CAST_SPECS,
  isNpcCastId,
  LEAD_CAST_SPECS,
  NPC_CAST_SPECS,
  NpcCastId,
  NpcFabricSwatchId,
  NpcVariantConfig,
  PoseMode,
  PropId,
  ViewMode,
} from './types/character';
import { StudioEngine } from './engine/StudioEngine';
import { CharacterHUD } from './ui/CharacterHUD';
import { getDefaultNpcVariant } from './cast/townNpcs';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StudioEngine | null>(null);
  const npcSeedCounterRef = useRef<number>(4201);

  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [castGroup, setCastGroup] = useState<CastGroup>('hero');
  const [activeCastId, setActiveCastId] = useState<CharacterId>('CHAR_GUARD');
  const [activePropId, setActivePropId] = useState<PropId>('PROP_RIFLE');
  const [activeNpcVariant, setActiveNpcVariant] = useState<NpcVariantConfig | null>(null);
  const [poseMode, setPoseMode] = useState<PoseMode>('idle');
  const [isPlaying, setIsPlaying] = useState(true);
  const [attachProp, setAttachProp] = useState(true);
  const [overridePropId, setOverridePropId] = useState<PropId | null>(null);
  const [showJoints, setShowJoints] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    useBindPose: true,
    includeProp: true,
  });
  const [exporting, setExporting] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const toastTimerRef = useRef<number>(0);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new StudioEngine(mount, {
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    engineRef.current = engine;

    return () => {
      window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setExportToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setExportToast(null), 3200);
  }, []);

  const syncNpcVariantState = useCallback((id: CharacterId) => {
    if (isNpcCastId(id)) {
      setActiveNpcVariant(engineRef.current?.getNpcVariant(id) ?? getDefaultNpcVariant(id));
    } else {
      setActiveNpcVariant(null);
    }
  }, []);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    engineRef.current?.setViewMode(mode);
  }, []);

  const handleCastGroupChange = useCallback(
    (group: CastGroup) => {
      setCastGroup(group);
      const list =
        group === 'leads' ? LEAD_CAST_SPECS : group === 'npc' ? NPC_CAST_SPECS : HERO_CAST_SPECS;
      const nextId = list.some((c) => c.id === activeCastId) ? activeCastId : list[0].id;
      setActiveCastId(nextId);
      setOverridePropId(null);
      if (viewMode === 'prop') {
        setViewMode('single');
      }
      engineRef.current?.setCastGroup(group);
      syncNpcVariantState(nextId);
    },
    [activeCastId, syncNpcVariantState, viewMode],
  );

  const handleSelectCast = useCallback(
    (id: CharacterId) => {
      const spec = getCastSpec(id);
      setCastGroup(spec.group);
      setActiveCastId(id);
      setOverridePropId(null);
      setViewMode('single');
      engineRef.current?.setActiveCast(id);
      syncNpcVariantState(id);
    },
    [syncNpcVariantState],
  );

  const handleSelectProp = useCallback((id: PropId) => {
    setActivePropId(id);
    setViewMode('prop');
    engineRef.current?.setActiveProp(id);
  }, []);

  const handleSelectNpcSwatch = useCallback(
    (swatchId: NpcFabricSwatchId) => {
      if (!isNpcCastId(activeCastId) || !engineRef.current) return;
      const next = engineRef.current.setNpcSwatch(activeCastId as NpcCastId, swatchId);
      setActiveNpcVariant(next);
    },
    [activeCastId],
  );

  const handleRandomizeNpc = useCallback(() => {
    if (!isNpcCastId(activeCastId) || !engineRef.current) return;
    npcSeedCounterRef.current += 137;
    const next = engineRef.current.randomizeNpc(activeCastId as NpcCastId, npcSeedCounterRef.current);
    setActiveNpcVariant(next);
  }, [activeCastId]);

  const handlePoseChange = useCallback((pose: PoseMode) => {
    setPoseMode(pose);
    engineRef.current?.setPoseMode(pose);
  }, []);

  const handleTogglePlaying = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      engineRef.current?.setPlaying(next);
      return next;
    });
  }, []);

  const handleToggleAttachProp = useCallback(() => {
    setAttachProp((prev) => {
      const next = !prev;
      engineRef.current?.setAttachProp(next);
      return next;
    });
  }, []);

  const handleOverridePropChange = useCallback((propId: PropId | null) => {
    setOverridePropId(propId);
    engineRef.current?.setOverrideProp(propId);
  }, []);

  const handleToggleShowJoints = useCallback(() => {
    setShowJoints((prev) => {
      const next = !prev;
      engineRef.current?.setShowJoints(next);
      return next;
    });
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCamera();
  }, []);

  const handleToggleHudCollapsed = useCallback(() => {
    setHudCollapsed((prev) => !prev);
  }, []);

  const handleExportGlb = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || exporting) return;
    setExporting(true);
    try {
      const filename = await engine.exportActiveGlb(exportOptions);
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast(err instanceof Error ? `Export failed: ${err.message}` : 'Export failed');
    } finally {
      setExporting(false);
    }
  }, [exportOptions, exporting, showToast]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#27313d]">
      <div ref={canvasMountRef} className="h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#1b222b]/95 p-6 text-center">
          <div className="max-w-sm rounded-lg border border-white/12 bg-[#0f141b] p-5">
            <h2 className="text-sm font-semibold text-[#eef2f6]">WebGL Context Interrupted</h2>
            <p className="mt-1.5 text-xs text-[#93a3b5]">
              The 3D viewport is recovering graphics resources. Please wait a moment or reload.
            </p>
          </div>
        </div>
      )}

      <CharacterHUD
        viewMode={viewMode}
        castGroup={castGroup}
        activeCastId={activeCastId}
        activePropId={activePropId}
        activeNpcVariant={activeNpcVariant}
        poseMode={poseMode}
        isPlaying={isPlaying}
        attachProp={attachProp}
        overridePropId={overridePropId}
        showJoints={showJoints}
        exportOptions={exportOptions}
        exporting={exporting}
        exportToast={exportToast}
        hudCollapsed={hudCollapsed}
        onViewModeChange={handleViewModeChange}
        onCastGroupChange={handleCastGroupChange}
        onSelectCast={handleSelectCast}
        onSelectProp={handleSelectProp}
        onSelectNpcSwatch={handleSelectNpcSwatch}
        onRandomizeNpc={handleRandomizeNpc}
        onPoseChange={handlePoseChange}
        onTogglePlaying={handleTogglePlaying}
        onToggleAttachProp={handleToggleAttachProp}
        onOverridePropChange={handleOverridePropChange}
        onToggleShowJoints={handleToggleShowJoints}
        onExportOptionsChange={setExportOptions}
        onExportGlb={handleExportGlb}
        onResetCamera={handleResetCamera}
        onToggleHudCollapsed={handleToggleHudCollapsed}
      />
    </main>
  );
}
