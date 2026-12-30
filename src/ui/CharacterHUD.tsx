import React, { useEffect } from 'react';
import {
  Bone,
  ChevronDown,
  ChevronUp,
  Download,
  Package,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Users,
  Wrench,
} from 'lucide-react';
import {
  CastGroup,
  CharacterId,
  ExportOptions,
  getCastSpec,
  HERO_CAST_SPECS,
  isNpcCastId,
  LEAD_CAST_SPECS,
  NPC_CAST_SPECS,
  NPC_FABRIC_SWATCHES,
  NpcFabricSwatchId,
  NpcVariantConfig,
  POSE_LABELS,
  PoseMode,
  PROP_SPECS,
  PropId,
  ViewMode,
} from '../types/character';

export interface CharacterHUDProps {
  viewMode: ViewMode;
  castGroup: CastGroup;
  activeCastId: CharacterId;
  activePropId: PropId;
  activeNpcVariant: NpcVariantConfig | null;
  poseMode: PoseMode;
  isPlaying: boolean;
  attachProp: boolean;
  overridePropId: PropId | null;
  showJoints: boolean;
  exportOptions: ExportOptions;
  exporting: boolean;
  exportToast: string | null;
  hudCollapsed: boolean;
  onViewModeChange: (mode: ViewMode) => void;
  onCastGroupChange: (group: CastGroup) => void;
  onSelectCast: (id: CharacterId) => void;
  onSelectProp: (id: PropId) => void;
  onSelectNpcSwatch: (swatchId: NpcFabricSwatchId) => void;
  onRandomizeNpc: () => void;
  onPoseChange: (pose: PoseMode) => void;
  onTogglePlaying: () => void;
  onToggleAttachProp: () => void;
  onOverridePropChange: (propId: PropId | null) => void;
  onToggleShowJoints: () => void;
  onExportOptionsChange: (next: ExportOptions) => void;
  onExportGlb: () => void;
  onResetCamera: () => void;
  onToggleHudCollapsed: () => void;
}

export const CharacterHUD: React.FC<CharacterHUDProps> = ({
  viewMode,
  castGroup,
  activeCastId,
  activePropId,
  activeNpcVariant,
  poseMode,
  isPlaying,
  attachProp,
  overridePropId,
  showJoints,
  exportOptions,
  exporting,
  exportToast,
  hudCollapsed,
  onViewModeChange,
  onCastGroupChange,
  onSelectCast,
  onSelectProp,
  onSelectNpcSwatch,
  onRandomizeNpc,
  onPoseChange,
  onTogglePlaying,
  onToggleAttachProp,
  onOverridePropChange,
  onToggleShowJoints,
  onExportOptionsChange,
  onExportGlb,
  onResetCamera,
  onToggleHudCollapsed,
}) => {
  const activeCast = getCastSpec(activeCastId);
  const activeProp = PROP_SPECS.find((p) => p.id === activePropId) ?? PROP_SPECS[0];
  const isVehicle = Boolean(activeCast.isVehicle);
  const isNpc = isNpcCastId(activeCastId);
  const effectivePropId = overridePropId ?? activeCast.defaultProp ?? 'PROP_LANTERN';

  const groupSpecs =
    castGroup === 'leads'
      ? LEAD_CAST_SPECS
      : castGroup === 'npc'
        ? NPC_CAST_SPECS
        : HERO_CAST_SPECS;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        onToggleHudCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleHudCollapsed]);

  const titleText =
    viewMode === 'lineup'
      ? castGroup === 'leads'
        ? 'Pino & Kaze Lineup'
        : castGroup === 'npc'
          ? 'Modular Town NPC Lineup'
          : 'Hero Story Cast Lineup'
      : viewMode === 'prop'
        ? activeProp.displayName
        : activeCast.displayName;

  const metaParts =
    viewMode === 'lineup'
      ? castGroup === 'leads'
        ? ['Protagonist & Scrambler', '2 Assets', '1.72m / 1.16m']
        : castGroup === 'npc'
          ? ['Pass 2 Modular Pack', '5 Archetypes', '1.62m–1.74m']
          : ['Sheet LD-105', '7 Characters', '1.64m–1.82m']
      : viewMode === 'prop'
        ? [activeProp.id, activeProp.dimensionLabel, activeProp.category]
        : [
            activeCast.id,
            `${activeCast.heightM.toFixed(2)}m`,
            activeCast.baseRigClass ? `${activeCast.role} · ${activeCast.baseRigClass}` : activeCast.role,
          ];

  const subtitleText =
    viewMode === 'lineup'
      ? 'Grounded at 0.00m against the 0.2m / 1.0m metric studio ruler with surface-flush prop grips.'
      : viewMode === 'prop'
        ? activeProp.summary
        : activeCast.summary;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top-Left Minimal Spec Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-md rounded-lg border border-white/10 bg-[#0f141b]/90 px-4 py-3">
          <div className="flex items-baseline justify-between gap-4">
            <h1 className="text-base font-semibold tracking-tight text-[#eef2f6] sm:text-lg">
              {titleText}
            </h1>
            <button
              type="button"
              onClick={onResetCamera}
              title="Reset camera framing"
              className="flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#93a3b5] transition-colors hover:bg-white/8 hover:text-[#eef2f6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Reset</span>
            </button>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#93a3b5]">
            {metaParts.map((part, i) => (
              <React.Fragment key={part}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <span className={i <= 1 ? 'font-mono-tabular text-[#d9a45b]' : ''}>{part}</span>
              </React.Fragment>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#b2c0cf]">{subtitleText}</p>
        </div>

        {exportToast && (
          <div className="pointer-events-auto rounded-lg border border-[#d9a45b]/40 bg-[#0f141b]/95 px-3.5 py-2 text-xs font-medium text-[#f2d096]">
            {exportToast}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center">
        <button
          type="button"
          onClick={onToggleHudCollapsed}
          className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/12 bg-[#0f141b]/94 px-3 py-1 text-[11px] font-medium text-[#a8b6c6] transition-colors hover:text-[#eef2f6]"
        >
          {hudCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span className="whitespace-nowrap">
            {hudCollapsed ? 'Show Studio Controls (H)' : 'Hide Controls (H)'}
          </span>
        </button>

        {!hudCollapsed && (
          <div className="pointer-events-auto w-full rounded-xl border border-white/12 bg-[#0f141b]/95 p-3 shadow-2xl">
            {/* Row 1: Roster Category Tabs + Lineup Toggle + Item Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1 rounded-lg bg-[#18202a] p-1">
                  {(
                    [
                      { id: 'leads', label: 'Pino & Kaze' },
                      { id: 'hero', label: 'Hero Cast (7)' },
                      { id: 'npc', label: 'Town NPCs (5)' },
                    ] as const
                  ).map((tab) => {
                    const active = viewMode !== 'prop' && castGroup === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => onCastGroupChange(tab.id)}
                        className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#2a3646] text-[#eef2f6]'
                            : 'text-[#93a3b5] hover:text-[#eef2f6]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onViewModeChange('prop')}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'prop'
                        ? 'bg-[#2a3646] text-[#eef2f6]'
                        : 'text-[#93a3b5] hover:text-[#eef2f6]'
                    }`}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Props (9)</span>
                  </button>
                </div>

                {viewMode !== 'prop' && (
                  <button
                    type="button"
                    onClick={() => onViewModeChange(viewMode === 'lineup' ? 'single' : 'lineup')}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'lineup'
                        ? 'border-[#d9a45b] bg-[#d9a45b]/16 text-[#f6d9a4]'
                        : 'border-white/10 bg-[#18202a] text-[#b4c2d0] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Lineup</span>
                  </button>
                )}
              </div>

              {/* Dynamic Item Selector */}
              <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
                {viewMode === 'prop'
                  ? PROP_SPECS.map((prop) => {
                      const active = activePropId === prop.id;
                      return (
                        <button
                          key={prop.id}
                          type="button"
                          onClick={() => onSelectProp(prop.id)}
                          className={`whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#d9a45b] bg-[#d9a45b]/16 text-[#f6d9a4]'
                              : 'border-white/8 bg-[#161d26] text-[#b4c2d0] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span>{prop.shortLabel}</span>
                          <span className="font-mono-tabular ml-1.5 text-[11px] opacity-75">
                            {prop.dimensionLabel}
                          </span>
                        </button>
                      );
                    })
                  : groupSpecs.map((cast) => {
                      const active = viewMode === 'single' && activeCastId === cast.id;
                      return (
                        <button
                          key={cast.id}
                          type="button"
                          onClick={() => onSelectCast(cast.id)}
                          className={`whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#d9a45b] bg-[#d9a45b]/16 text-[#f6d9a4]'
                              : 'border-white/8 bg-[#161d26] text-[#b4c2d0] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span>{cast.shortLabel}</span>
                          <span className="font-mono-tabular ml-1.5 text-[11px] opacity-75">
                            {cast.heightM.toFixed(2)}m
                          </span>
                        </button>
                      );
                    })}
              </div>
            </div>

            {/* Optional Row 1B: NPC Fabric Swatch & Seeded Variant Randomizer */}
            {viewMode === 'single' && isNpc && activeNpcVariant && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#8ea0b3]">Highland Wool:</span>
                  {NPC_FABRIC_SWATCHES.map((sw) => {
                    const active = activeNpcVariant.swatchId === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => onSelectNpcSwatch(sw.id)}
                        className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#d9a45b] bg-[#d9a45b]/14 text-[#f6d9a4]'
                            : 'border-white/10 bg-[#161d26] text-[#b4c2d0] hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-white/25"
                          style={{ backgroundColor: sw.baseHex }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={onRandomizeNpc}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#d9a45b]/45 bg-[#1a222d] px-2.5 py-1 text-xs font-medium text-[#f2d096] transition-colors hover:bg-[#d9a45b]/15"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Randomize Variant</span>
                  <span className="font-mono-tabular text-[11px] opacity-75">#{activeNpcVariant.seed}</span>
                </button>
              </div>
            )}

            {/* Row 2: Pose Controls, Prop Attach, Joint Viz, and Blender GLB Export */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onTogglePlaying}
                  title={isPlaying ? 'Pause animation' : 'Play animation'}
                  className="flex items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#18202a] px-2.5 py-1.5 text-xs font-medium text-[#dce4ec] transition-colors hover:border-white/25 hover:text-white"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                {viewMode !== 'prop' && (
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#18202a] p-1">
                    {POSE_LABELS.map((pose) => {
                      const active = poseMode === pose.id;
                      return (
                        <button
                          key={pose.id}
                          type="button"
                          onClick={() => onPoseChange(pose.id)}
                          className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#2e3c4d] text-[#eef2f6]'
                              : 'text-[#8ea0b3] hover:text-[#eef2f6]'
                          }`}
                        >
                          {pose.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {viewMode !== 'prop' && !isVehicle && (
                  <>
                    <button
                      type="button"
                      onClick={onToggleAttachProp}
                      className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        attachProp
                          ? 'border-[#d9a45b]/60 bg-[#d9a45b]/12 text-[#f2d096]'
                          : 'border-white/10 bg-[#18202a] text-[#93a3b5] hover:text-white'
                      }`}
                    >
                      <Package className="h-3.5 w-3.5" />
                      <span>{attachProp ? 'Prop On' : 'Prop Off'}</span>
                    </button>

                    {viewMode === 'single' && attachProp && (
                      <select
                        aria-label="Swap socketed prop"
                        value={effectivePropId}
                        onChange={(e) => onOverridePropChange(e.target.value as PropId)}
                        className="rounded-md border border-white/12 bg-[#18202a] px-2 py-1.5 text-xs font-medium text-[#dce4ec] outline-none focus:border-[#d9a45b]"
                      >
                        {PROP_SPECS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortLabel}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={onToggleShowJoints}
                      className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        showJoints
                          ? 'border-[#5cc8ff]/60 bg-[#5cc8ff]/12 text-[#9ce0ff]'
                          : 'border-white/10 bg-[#18202a] text-[#93a3b5] hover:text-white'
                      }`}
                    >
                      <Bone className="h-3.5 w-3.5" />
                      <span>Joints</span>
                    </button>
                  </>
                )}

                <div className="flex items-center gap-2 border-l border-white/10 pl-2">
                  {viewMode !== 'prop' && (
                    <div className="hidden items-center gap-2.5 text-[11px] text-[#9eb0c2] md:flex">
                      <label className="flex cursor-pointer items-center gap-1 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={exportOptions.useBindPose}
                          onChange={(e) =>
                            onExportOptionsChange({
                              ...exportOptions,
                              useBindPose: e.target.checked,
                            })
                          }
                          className="accent-[#d9a45b]"
                        />
                        <span>Bind Pose</span>
                      </label>
                      {!isVehicle && (
                        <label className="flex cursor-pointer items-center gap-1 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={exportOptions.includeProp}
                            onChange={(e) =>
                              onExportOptionsChange({
                                ...exportOptions,
                                includeProp: e.target.checked,
                              })
                            }
                            className="accent-[#d9a45b]"
                          />
                          <span>+ Prop</span>
                        </label>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={exporting}
                    onClick={onExportGlb}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#d9a45b] px-3 py-1.5 text-xs font-semibold text-[#13171d] transition-colors hover:bg-[#e5b570] disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {exporting
                        ? 'Exporting...'
                        : viewMode === 'prop'
                          ? `Export ${activeProp.shortLabel} .glb`
                          : `Export ${activeCast.shortLabel} .glb`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
