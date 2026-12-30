import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { ExportOptions, PoseMode } from '../types/character';
import { applyBindPose, updateCharacterAnimation } from './animator';
import { CharacterRigInstance } from './rigBuilder';
import { KazeVehicleInstance } from '../cast/pinoAndKaze';

function triggerBinaryDownload(buffer: ArrayBuffer, filename: string): void {
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports any humanoid character (Pino, Hero Story Cast, or Modular Town NPC) to a clean
 * Blender-ready binary .glb keeping HAND_L_SOCKET & HAND_R_SOCKET strictly visible = true.
 */
export async function exportCharacterGlb(
  rig: CharacterRigInstance,
  options: ExportOptions,
  restorePose: PoseMode,
  restoreTimeSec: number,
  variantSuffix = '',
): Promise<string> {
  const exporter = new GLTFExporter();

  const prevRootPos = rig.root.position.clone();
  const prevRootRot = rig.root.rotation.clone();
  const hiddenRestore: Array<{ obj: THREE.Object3D; vis: boolean }> = [];

  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0);

  if (options.useBindPose) {
    applyBindPose(rig);
  }

  rig.root.traverse((obj) => {
    if (obj.userData.excludeFromGlbExport || obj instanceof THREE.Light) {
      hiddenRestore.push({ obj, vis: obj.visible });
      obj.visible = false;
    }
  });

  let prevPropVis = true;
  if (rig.attachedProp && !options.includeProp) {
    prevPropVis = rig.attachedProp.visible;
    rig.attachedProp.visible = false;
  }

  rig.joints.handLSocket.visible = true;
  rig.joints.handRSocket.visible = true;
  rig.root.updateMatrixWorld(true);

  const suffix = variantSuffix ? `_${variantSuffix}` : '';
  const filename = `${rig.id.toLowerCase()}${suffix}${options.useBindPose ? '_bind' : '_posed'}.glb`;

  try {
    const result = await exporter.parseAsync(rig.root, {
      binary: true,
      onlyVisible: true,
      includeCustomExtensions: false,
    });
    if (result instanceof ArrayBuffer) {
      triggerBinaryDownload(result, filename);
    }
    return filename;
  } finally {
    if (rig.attachedProp && !options.includeProp) {
      rig.attachedProp.visible = prevPropVis;
    }
    for (const item of hiddenRestore) {
      item.obj.visible = item.vis;
    }
    rig.root.position.copy(prevRootPos);
    rig.root.rotation.copy(prevRootRot);
    updateCharacterAnimation(rig, restorePose, restoreTimeSec);
    rig.root.updateMatrixWorld(true);
  }
}

/**
 * Exports Kaze (Vintage Expedition Scrambler) cleanly centered at (0,0,0) with minY = 0.00m.
 */
export async function exportKazeGlb(
  kaze: KazeVehicleInstance,
  options: ExportOptions,
  restorePose: PoseMode,
  restoreTimeSec: number,
): Promise<string> {
  const exporter = new GLTFExporter();
  const prevPos = kaze.root.position.clone();
  const prevRot = kaze.root.rotation.clone();
  const hiddenRestore: Array<{ obj: THREE.Object3D; vis: boolean }> = [];

  kaze.root.position.set(0, 0, 0);
  kaze.root.rotation.set(0, 0, 0);
  if (options.useBindPose) {
    kaze.resetBindPose();
  }

  kaze.root.traverse((obj) => {
    if (obj.userData.excludeFromGlbExport || obj instanceof THREE.Light) {
      hiddenRestore.push({ obj, vis: obj.visible });
      obj.visible = false;
    }
  });
  kaze.root.updateMatrixWorld(true);

  const filename = `char_kaze${options.useBindPose ? '_bind' : '_posed'}.glb`;
  try {
    const result = await exporter.parseAsync(kaze.root, {
      binary: true,
      onlyVisible: true,
      includeCustomExtensions: false,
    });
    if (result instanceof ArrayBuffer) {
      triggerBinaryDownload(result, filename);
    }
    return filename;
  } finally {
    for (const item of hiddenRestore) {
      item.obj.visible = item.vis;
    }
    kaze.root.position.copy(prevPos);
    kaze.root.rotation.copy(prevRot);
    kaze.updateAnimation(restorePose, restoreTimeSec);
    kaze.root.updateMatrixWorld(true);
  }
}

/**
 * Exports a standalone socketed prop centered at origin (minY = 0.00m) as a binary .glb.
 */
export async function exportStandalonePropGlb(propGroup: THREE.Group, propId: string): Promise<string> {
  const exporter = new GLTFExporter();
  const hiddenRestore: Array<{ obj: THREE.Object3D; vis: boolean }> = [];

  propGroup.traverse((obj) => {
    if (obj.userData.excludeFromGlbExport || obj instanceof THREE.Light) {
      hiddenRestore.push({ obj, vis: obj.visible });
      obj.visible = false;
    }
  });
  propGroup.updateMatrixWorld(true);

  const filename = `${propId.toLowerCase()}.glb`;
  try {
    const result = await exporter.parseAsync(propGroup, {
      binary: true,
      onlyVisible: true,
      includeCustomExtensions: false,
    });
    if (result instanceof ArrayBuffer) {
      triggerBinaryDownload(result, filename);
    }
    return filename;
  } finally {
    for (const item of hiddenRestore) {
      item.obj.visible = item.vis;
    }
    propGroup.updateMatrixWorld(true);
  }
}
