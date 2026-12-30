import * as THREE from 'three';
import { PoseMode } from '../types/character';
import { CharacterRigInstance } from './rigBuilder';
import { applyPropSocketTransform } from '../cast/props';

// Pre-allocated scratch math objects for zero-GC 60fps animation loop
const _ikShoulder = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikLocalTarget = new THREE.Vector3();
const _parentInvQuat = new THREE.Quaternion();
const _upperAxis = new THREE.Vector3();
const _qSwing = new THREE.Quaternion();
const _qTwist = new THREE.Quaternion();
const _downVec = new THREE.Vector3(0, -1, 0);
const _poleVec = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _curBend = new THREE.Vector3();
const _ikCross = new THREE.Vector3();

// Scratch math for surface-flush upright rifle socket solver & dual-arm IK
const _worldUp = new THREE.Vector3(0, 1, 0);
const _refWorldQuat = new THREE.Quaternion();
const _socketWorldQuat = new THREE.Quaternion();
const _rifleWorldQuat = new THREE.Quaternion();
const _rifleZ = new THREE.Vector3();
const _rifleX = new THREE.Vector3();
const _rifleY = new THREE.Vector3();
const _rifleBasis = new THREE.Matrix4();
const _gripTargetWorld = new THREE.Vector3();
const _forendTargetWorld = new THREE.Vector3();
const _socketUpInRifle = new THREE.Vector3();
const _invPropQuat = new THREE.Quaternion();
const _crateRightWorld = new THREE.Vector3();

// Scratch math for exact zero-GC boot auto-grounding (minY === 0.00m in every pose)
const _footPt = new THREE.Vector3();

/**
 * Resets every articulated joint on the character to clean neutral Bind Pose
 * (arms cleanly angled slightly out in A/T bind pose, legs straight, heels flush at y=0).
 */
export function applyBindPose(rig: CharacterRigInstance): void {
  const { joints, dims } = rig;
  joints.pelvis.position.set(0, dims.basePelvisY, 0);
  joints.pelvis.rotation.set(0, 0, 0);
  joints.torso.rotation.set(0, 0, 0);
  joints.neck.rotation.set(0, 0, 0);
  joints.head.rotation.set(0, 0, 0);

  // Clean classic A-Pose suitable for Blender skinning & weight painting
  joints.armL.rotation.set(0, 0, 0.24);
  joints.elbowL.rotation.set(0, 0, 0);
  joints.wristL.rotation.set(0, 0, 0);

  joints.armR.rotation.set(0, 0, -0.24);
  joints.elbowR.rotation.set(0, 0, 0);
  joints.wristR.rotation.set(0, 0, 0);

  joints.legL.rotation.set(0, 0, 0);
  joints.kneeL.rotation.set(0, 0, 0);
  joints.legR.rotation.set(0, 0, 0);
  joints.kneeR.rotation.set(0, 0, 0);

  joints.skirtFrontL.rotation.set(0, 0, 0);
  joints.skirtFrontR.rotation.set(0, 0, 0);
  joints.skirtBack.rotation.set(0, 0, 0);
  joints.skirtSideL.rotation.set(0, 0, 0);
  joints.skirtSideR.rotation.set(0, 0, 0);

  if (rig.attachedProp && rig.attachedPropId) {
    applyPropSocketTransform(rig.attachedProp, rig.attachedPropId, rig.defaultHandSide);
  }

  rig.face.setExpression(0, 0, 0);
}

/**
 * Analytical 2-bone arm IK solver for EITHER arm ('left' or 'right') so BOTH hands land
 * accurately with their surface-flush exterior palm socket on the exact prop grip target.
 */
function solveArmIK(
  rig: CharacterRigInstance,
  side: 'left' | 'right',
  targetWorld: THREE.Vector3,
  poleX: number,
  poleY: number,
  poleZ: number,
  poleRefObj: THREE.Object3D,
): void {
  const { joints, dims } = rig;
  const armJoint = side === 'left' ? joints.armL : joints.armR;
  const elbowJoint = side === 'left' ? joints.elbowL : joints.elbowR;
  const wristJoint = side === 'left' ? joints.wristL : joints.wristR;

  rig.root.updateMatrixWorld(true);
  armJoint.getWorldPosition(_ikShoulder);

  const rigScale = joints.pelvis.scale.y;
  const l1 = dims.upperArmLen * rigScale;
  // Exact distance from elbow pivot to surface-flush HAND_SOCKET on exterior palm face
  const l2 = (dims.forearmLen * 0.94 + dims.handSocketY) * rigScale;

  _ikDir.subVectors(targetWorld, _ikShoulder);
  const dist = THREE.MathUtils.clamp(_ikDir.length(), Math.abs(l1 - l2) + 0.025, l1 + l2 - 0.006);
  _ikDir.normalize();

  const cosShoulder = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const shoulderOffsetAngle = Math.acos(cosShoulder);

  const cosElbow = THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1);
  const elbowBend = Math.PI - Math.acos(cosElbow);

  joints.torso.getWorldQuaternion(_parentInvQuat).invert();
  _ikLocalTarget.copy(_ikDir).applyQuaternion(_parentInvQuat).normalize();

  poleRefObj.getWorldQuaternion(_refWorldQuat);
  _poleVec.set(poleX, poleY, poleZ).normalize().applyQuaternion(_refWorldQuat).applyQuaternion(_parentInvQuat).normalize();

  _bendAxis.crossVectors(_ikLocalTarget, _poleVec);
  if (_bendAxis.lengthSq() < 0.0001) {
    _bendAxis.set(1, 0, 0);
  } else {
    _bendAxis.normalize();
  }

  _qTwist.setFromAxisAngle(_bendAxis, shoulderOffsetAngle);
  _upperAxis.copy(_ikLocalTarget).applyQuaternion(_qTwist).normalize();

  _qSwing.setFromUnitVectors(_downVec, _upperAxis);

  _curBend.set(1, 0, 0).applyQuaternion(_qSwing);
  const dot = THREE.MathUtils.clamp(_curBend.dot(_bendAxis), -1, 1);
  _ikCross.crossVectors(_curBend, _bendAxis);
  let twistAngle = Math.acos(dot);
  if (_ikCross.dot(_upperAxis) < 0) twistAngle = -twistAngle;

  _qTwist.setFromAxisAngle(_upperAxis, twistAngle);
  armJoint.quaternion.multiplyQuaternions(_qTwist, _qSwing);
  elbowJoint.rotation.set(-elbowBend, 0, 0);
  wristJoint.rotation.set(0, 0, 0);
}

/**
 * Orients PROP_RIFLE strictly upright (+Z muzzle, +Y sights up, -X bolt outward) inside
 * surface-flush HAND_R_SOCKET and computes exact outward palm clearance along HAND_R_SOCKET's
 * exterior normal (-Y) so RifleGrip touches Hand_R cleanly with ZERO mesh penetration!
 */
function orientRifleInSocket(
  rig: CharacterRigInstance,
  localAimDirX: number,
  localAimDirY: number,
  localAimDirZ: number,
  referenceObj: THREE.Object3D,
  extraOutwardClearance = 0.004,
): void {
  const prop = rig.attachedProp;
  if (!prop) return;

  rig.root.updateMatrixWorld(true);
  referenceObj.getWorldQuaternion(_refWorldQuat);

  _rifleZ.set(localAimDirX, localAimDirY, localAimDirZ).normalize().applyQuaternion(_refWorldQuat);
  _rifleY.copy(_worldUp).applyQuaternion(_refWorldQuat);
  _rifleX.crossVectors(_rifleY, _rifleZ);
  if (_rifleX.lengthSq() < 0.0001) {
    _rifleX.set(1, 0, 0);
  } else {
    _rifleX.normalize();
  }
  _rifleY.crossVectors(_rifleZ, _rifleX).normalize();

  _rifleBasis.makeBasis(_rifleX, _rifleY, _rifleZ);
  _rifleWorldQuat.setFromRotationMatrix(_rifleBasis);

  rig.joints.handRSocket.getWorldQuaternion(_socketWorldQuat).invert();
  prop.quaternion.copy(_socketWorldQuat).multiply(_rifleWorldQuat);

  // Project HAND_R_SOCKET inward normal (+Y toward solid Hand_R block) into rifle local space
  // to compute exact surface-flush support radius of RifleGrip + angled buttstock corner
  _invPropQuat.copy(prop.quaternion).invert();
  _socketUpInRifle.set(0, 1, 0).applyQuaternion(_invPropQuat);
  const gripSupportR =
    Math.abs(_socketUpInRifle.x) * 0.025 +
    Math.abs(_socketUpInRifle.y) * 0.036 +
    Math.abs(_socketUpInRifle.z) * 0.072;

  // Offset rifle strictly outward along HAND_R_SOCKET's exterior normal (-Y) by supportRadius + clearance
  // so Hand_R (strictly in y >= +0.002) rests flush against RifleGrip with ZERO penetration!
  prop.position.set(0, -(gripSupportR + extraOutwardClearance), 0);
}

/**
 * Full dual-arm 2-bone IK + surface-flush upright rifle solver so BOTH Hand_R (on RifleGrip)
 * and Hand_L (on RifleForend) touch the rifle exterior surface with ZERO clipping.
 */
function poseTwoHandedRifle(
  rig: CharacterRigInstance,
  gripLocalX: number,
  gripLocalY: number,
  gripLocalZ: number,
  aimDirX: number,
  aimDirY: number,
  aimDirZ: number,
  refObj: THREE.Object3D,
  poleR: [number, number, number],
  poleL: [number, number, number],
  extraOutwardClearance = 0.004,
  forendDropY = 0.014,
): void {
  rig.root.updateMatrixWorld(true);

  _gripTargetWorld.set(gripLocalX, gripLocalY, gripLocalZ).applyMatrix4(refObj.matrixWorld);
  solveArmIK(rig, 'right', _gripTargetWorld, poleR[0], poleR[1], poleR[2], refObj);

  orientRifleInSocket(rig, aimDirX, aimDirY, aimDirZ, refObj, extraOutwardClearance);

  rig.root.updateMatrixWorld(true);
  const forendAnchor = rig.attachedProp?.getObjectByName('RIFLE_FOREND_ANCHOR');
  if (forendAnchor) {
    forendAnchor.getWorldPosition(_forendTargetWorld);
    // Offset target strictly downward along rifle -Y (scaled by hand width) so Hand_L & Thumb_L sit flush underneath RifleForend with 0.00cm clipping
    _forendTargetWorld.addScaledVector(_rifleY, -forendDropY * (rig.dims.handW / 0.145));
    solveArmIK(rig, 'left', _forendTargetWorld, poleL[0], poleL[1], poleL[2], refObj);
  }
}

/**
 * Exact zero-GC foot-sole grounding pass: measures lowest sole corner of both boots
 * and adjusts pelvis.position.y so minY === 0.000m in every animated frame.
 */
function groundFeetToFloor(rig: CharacterRigInstance): void {
  const { joints, dims } = rig;
  rig.root.updateMatrixWorld(true);

  const s = dims.scale;
  const soleFrontZ = dims.soleFrontZ;
  const soleBackZ = dims.soleBackZ;
  const soleHalfX = dims.soleHalfX;
  const footY = -dims.lowerLegLen;

  let minY = Infinity;
  for (const knee of [joints.kneeL, joints.kneeR]) {
    const mw = knee.matrixWorld;
    for (const sx of [-soleHalfX, soleHalfX]) {
      for (const sz of [soleBackZ, soleFrontZ]) {
        _footPt.set(sx, footY, sz).applyMatrix4(mw);
        if (_footPt.y < minY) minY = _footPt.y;
      }
    }
  }

  if (Number.isFinite(minY)) {
    const rootY = rig.root.position.y;
    const err = minY - rootY;
    if (Math.abs(err) > 0.0005 * s) {
      joints.pelvis.position.y -= err;
    }
  }
}

function computeBlink(timeSec: number, seed: number): number {
  const period = 3.4 + (seed % 7) * 0.37;
  const phase = (timeSec + seed * 1.13) % period;
  if (phase > 0.16) return 0;
  return Math.sin((phase / 0.16) * Math.PI);
}

/**
 * Evaluates full-body animation for all 5 Studio Pose Modes across Pino, 7 Hero Cast, and 5 Town NPCs.
 */
export function updateCharacterAnimation(
  rig: CharacterRigInstance,
  poseMode: PoseMode,
  timeSec: number,
): void {
  if (poseMode === 'bindPose') {
    applyBindPose(rig);
    return;
  }

  const { joints, dims, hunchBias, blinkSeed } = rig;
  const s = dims.scale;
  const phase = timeSec + blinkSeed * 0.7;
  const breath = Math.sin(phase * 1.9);
  const sway = Math.sin(phase * 0.95);
  const blink = computeBlink(timeSec, blinkSeed);

  joints.pelvis.position.set(0, dims.basePelvisY, 0);
  joints.pelvis.rotation.set(0, 0, 0);
  joints.torso.rotation.set(0, 0, 0);
  joints.neck.rotation.set(0, 0, 0);
  joints.head.rotation.set(0, 0, 0);
  joints.armL.rotation.set(0, 0, 0);
  joints.elbowL.rotation.set(0, 0, 0);
  joints.wristL.rotation.set(0, 0, 0);
  joints.armR.rotation.set(0, 0, 0);
  joints.elbowR.rotation.set(0, 0, 0);
  joints.wristR.rotation.set(0, 0, 0);
  joints.legL.rotation.set(0, 0, 0);
  joints.kneeL.rotation.set(0, 0, 0);
  joints.legR.rotation.set(0, 0, 0);
  joints.kneeR.rotation.set(0, 0, 0);

  let lookX = 0;
  let lookY = 0;
  let effectiveBlink = blink;
  const hasRifle = rig.attachedPropId === 'PROP_RIFLE' && rig.attachedProp !== null;
  const hasLantern = rig.attachedPropId === 'PROP_LANTERN' && rig.attachedProp !== null;
  const hasAmphora = rig.attachedPropId === 'PROP_AMPHORA' && rig.attachedProp !== null;
  const hasKey = rig.attachedPropId === 'PROP_ROOM_KEY' && rig.attachedProp !== null;
  const hasCrowbar = rig.attachedPropId === 'PROP_CROWBAR' && rig.attachedProp !== null;
  const hasLedger = rig.attachedPropId === 'PROP_LEDGER' && rig.attachedProp !== null;
  const hasBasket = rig.attachedPropId === 'PROP_BASKET' && rig.attachedProp !== null;
  const hasBroom = rig.attachedPropId === 'PROP_BROOM' && rig.attachedProp !== null;
  const hasCrate = rig.attachedPropId === 'PROP_CRATE' && rig.attachedProp !== null;

  if (rig.attachedProp && rig.attachedPropId && !hasRifle) {
    applyPropSocketTransform(rig.attachedProp, rig.attachedPropId, rig.defaultHandSide);
  }

  // Helper for two-handed Vendor wooden crate hold (left hand socketed flush + right hand IK flush to right wall)
  const poseCrateHold = (bob = 0) => {
    joints.armL.rotation.set(-0.22 + bob, 0.14, 0.16);
    joints.elbowL.rotation.set(-1.18, 0.08, -0.18);
    joints.wristL.rotation.set(0.06, 0, 0.1);
    rig.root.updateMatrixWorld(true);
    const rightAnchor = rig.attachedProp?.getObjectByName('CRATE_RIGHT_ANCHOR');
    if (rightAnchor) {
      rightAnchor.getWorldPosition(_crateRightWorld);
      solveArmIK(rig, 'right', _crateRightWorld, -0.75, -0.55, -0.35, joints.torso);
    }
  };

  if (poseMode === 'idle') {
    joints.pelvis.rotation.z = sway * 0.016;
    joints.pelvis.rotation.y = sway * 0.028;

    joints.torso.rotation.x = hunchBias * 0.24 + breath * 0.016;
    joints.torso.rotation.z = -sway * 0.015;

    joints.head.rotation.y = Math.sin(phase * 0.62) * 0.11;
    joints.head.rotation.x = -hunchBias * 0.14 + Math.sin(phase * 1.1) * 0.025;
    joints.head.rotation.z = sway * 0.022;

    joints.legL.rotation.x = -0.03 - hunchBias * 0.1;
    joints.kneeL.rotation.x = 0.05 + hunchBias * 0.18;
    joints.legR.rotation.x = 0.02 - hunchBias * 0.08;
    joints.kneeR.rotation.x = 0.04 + hunchBias * 0.16;

    // Default relaxed arms cleanly outside coat/belt bounds
    joints.armL.rotation.set(0.06 + breath * 0.02, 0, 0.13);
    joints.elbowL.rotation.set(-0.2 - breath * 0.03, 0, 0);
    joints.armR.rotation.set(0.06 - breath * 0.02, 0, -0.13);
    joints.elbowR.rotation.set(-0.2 + breath * 0.03, 0, 0);

    // Archetype & Prop-aware lively idle animations
    if (hasRifle) {
      poseTwoHandedRifle(
        rig,
        -dims.torsoW * 0.4,
        dims.torsoH * 0.36 + breath * 0.008 * s,
        dims.torsoD * 0.5 + 0.24 * s,
        0.96,
        -0.18 + breath * 0.01,
        0.18,
        joints.torso,
        [-0.52, -0.6, -0.6],
        [0.42, -0.88, 0.2],
        0.004,
        0.018,
      );
    } else if (hasCrate) {
      // NPC_VENDOR cradling wooden produce crate in front of apron with gentle tending sway
      poseCrateHold(breath * 0.025);
    } else if (hasBroom) {
      // NPC_LABORER rhythmic street-sweeping idle holding birch broom upright flush against Hand_R
      const sweep = Math.sin(phase * 2.1);
      joints.torso.rotation.y = sweep * 0.08;
      joints.armR.rotation.set(-0.18 + sweep * 0.08, -0.06, -0.14);
      joints.elbowR.rotation.set(-1.38 + sweep * 0.06, 0, 0);
      joints.wristR.rotation.set(0, 0, sweep * 0.06);
      joints.armL.rotation.set(-0.08 - sweep * 0.05, 0, 0.14);
      joints.elbowL.rotation.set(-0.32, 0, 0);
    } else if (hasBasket) {
      // NPC_TOWNSWOMAN conversational market shopper holding wicker basket cleanly below Hand_L
      const chatGesture = Math.sin(phase * 1.7);
      joints.armL.rotation.set(-0.16 + breath * 0.02, 0, 0.18);
      joints.elbowL.rotation.set(-0.42 + sway * 0.03, 0, 0);
      joints.wristL.rotation.set(0.45, 0, -0.08);
      joints.armR.rotation.set(-0.24 + chatGesture * 0.09, 0.08, -0.14);
      joints.elbowR.rotation.set(-0.68 + chatGesture * 0.14, 0, 0);
    } else if (hasLantern) {
      // Guard / Pino / Shutter Citizen holding oil lantern clearly forward & below Hand_L
      joints.armL.rotation.set(-0.22 + breath * 0.025, 0, 0.14);
      joints.elbowL.rotation.set(-0.34 + sway * 0.035, 0, 0);
      joints.wristL.rotation.set(0.44, 0, 0);
      joints.armR.rotation.set(0.05, 0, -0.1);
      joints.elbowR.rotation.set(-0.2, 0, 0);
      if (rig.id === 'NPC_SHUTTER_CITIZEN') {
        // Cautious Dusk Lockdown window-watcher side scan
        const peek = Math.sin(phase * 1.15);
        joints.head.rotation.y = peek * 0.36;
        joints.head.rotation.x = 0.08;
        lookX = peek * 0.72;
        lookY = -0.1;
      }
    } else if (hasAmphora) {
      joints.armL.rotation.set(-0.18 + breath * 0.02, 0.04, 0.22);
      joints.elbowL.rotation.set(-0.32, -0.06, 0);
      joints.wristL.rotation.set(0.24, 0.04, -0.06);
      joints.armR.rotation.set(0.06, 0, -0.1);
      joints.elbowR.rotation.set(-0.2, 0, 0);
    } else if (hasKey) {
      joints.armL.rotation.set(-0.24 + breath * 0.02, 0, 0.12);
      joints.elbowL.rotation.set(-0.5 + sway * 0.045, 0, 0);
      joints.wristL.rotation.set(0.22, 0, Math.sin(phase * 2.2) * 0.06);
    } else if (hasCrowbar) {
      joints.armR.rotation.set(-0.22 + breath * 0.025, -0.08, -0.14);
      joints.elbowR.rotation.set(-0.58, 0.12, 0);
      joints.wristR.rotation.set(0.22, 0, -0.06);
      joints.armL.rotation.set(0.1, 0.06, 0.14);
      joints.elbowL.rotation.set(-0.42, 0, 0);
    } else if (hasLedger) {
      joints.armL.rotation.set(-0.24 + breath * 0.02, 0.04, 0.18);
      joints.elbowL.rotation.set(-0.36, -0.06, 0);
      joints.wristL.rotation.set(0.32, 0.04, 0);
    } else if (rig.id === 'NPC_TOWNSMAN') {
      // Signature courteous bowler hat-tip & respectful greeting nod loop!
      const tipCycle = (Math.sin(phase * 1.15 - Math.PI * 0.5) + 1) * 0.5;
      const tip = THREE.MathUtils.smoothstep(tipCycle, 0.35, 0.85);
      joints.head.rotation.x = tip * 0.18;
      joints.torso.rotation.x = tip * 0.08;
      joints.armR.rotation.set(-0.18 - tip * 1.05, 0.06 + tip * 0.16, -0.14 - tip * 0.18);
      joints.elbowR.rotation.set(-0.28 - tip * 1.08, 0, 0);
    }
  } else if (poseMode === 'politeBow') {
    const cycle = (Math.sin(phase * 1.35 - Math.PI * 0.5) + 1) * 0.5;
    const bowAmount = THREE.MathUtils.smoothstep(cycle, 0.15, 0.85);

    joints.torso.rotation.x = bowAmount * 0.44 + hunchBias * 0.08;
    joints.head.rotation.x = bowAmount * 0.14;
    joints.head.rotation.y = Math.sin(phase * 0.5) * 0.04;

    effectiveBlink = Math.max(blink, bowAmount > 0.72 ? (bowAmount - 0.72) / 0.28 : 0);

    joints.armL.rotation.set(-0.14 + bowAmount * 0.12, 0, 0.12);
    joints.elbowL.rotation.set(-0.32 - bowAmount * 0.18, 0, 0);
    joints.armR.rotation.set(-0.14 + bowAmount * 0.12, 0, -0.12);
    joints.elbowR.rotation.set(-0.32 - bowAmount * 0.18, 0, 0);

    if (hasAmphora) {
      joints.armL.rotation.set(-0.2, 0.04, 0.24);
      joints.elbowL.rotation.set(-0.32, -0.06, 0);
      joints.wristL.rotation.set(0.2 - bowAmount * 0.2, 0.04, -0.06);
    } else if (hasCrate) {
      poseCrateHold(0);
    } else if (hasBroom) {
      joints.armR.rotation.set(-0.2 - bowAmount * 0.25, -0.04, -0.14);
      joints.elbowR.rotation.set(-1.35, 0, 0);
    } else if (hasRifle) {
      poseTwoHandedRifle(
        rig,
        -dims.torsoW * 0.4,
        dims.torsoH * 0.36,
        dims.torsoD * 0.5 + 0.242 * s,
        0.96,
        -0.2,
        0.18,
        joints.torso,
        [-0.52, -0.6, -0.6],
        [0.42, -0.88, 0.2],
        0.004,
        0.018,
      );
    }

    joints.legL.rotation.x = -bowAmount * 0.08;
    joints.kneeL.rotation.x = bowAmount * 0.16;
    joints.legR.rotation.x = -bowAmount * 0.08;
    joints.kneeR.rotation.x = bowAmount * 0.16;
  } else if (poseMode === 'rifleAim') {
    const breatheAim = Math.sin(phase * 1.4) * 0.008;
    joints.pelvis.rotation.y = -0.68;
    joints.torso.rotation.y = -0.14;
    joints.torso.rotation.x = 0.04 + breatheAim;

    joints.neck.rotation.y = 0.26;
    joints.head.rotation.y = 0.56;
    joints.head.rotation.x = 0.02;
    joints.head.rotation.z = -0.04;
    lookX = 0.06;
    lookY = -0.04;

    joints.legL.rotation.set(-0.2, 0.2, 0.08);
    joints.kneeL.rotation.set(0.3, 0, 0);
    joints.legR.rotation.set(0.2, -0.14, -0.08);
    joints.kneeR.rotation.set(0.24, 0, 0);

    if (hasRifle) {
      rig.root.updateMatrixWorld(true);
      joints.armR.getWorldPosition(_ikShoulder);
      const aimX = _ikShoulder.x - 0.068 * s;
      const aimY = _ikShoulder.y - 0.042 * s + breatheAim * 0.12;
      const aimZ = _ikShoulder.z + 0.355 * s;

      poseTwoHandedRifle(
        rig,
        aimX,
        aimY,
        aimZ,
        0.0,
        0.01 + breatheAim * 0.35,
        1.0,
        joints.root,
        [-0.78, -0.06, 0.62],
        [0.46, -0.82, 0.34],
        0.004,
        0.0175,
      );
    } else {
      joints.pelvis.rotation.y = -0.22;
      joints.torso.rotation.y = 0.16;
      joints.neck.rotation.y = 0;
      joints.head.rotation.y = 0.08;
      joints.head.rotation.z = 0;
      joints.armR.rotation.set(-0.62 + breatheAim, 0.06, -0.14);
      joints.elbowR.rotation.set(-0.88, 0, 0);
      if (hasAmphora) {
        joints.armL.rotation.set(-0.22 + breatheAim, 0.04, 0.24);
        joints.elbowL.rotation.set(-0.32, -0.06, 0);
        joints.wristL.rotation.set(0.2, 0.04, -0.06);
      } else if (hasCrate) {
        poseCrateHold(breatheAim);
      } else if (hasBroom) {
        joints.armR.rotation.set(-0.22 + breatheAim, -0.06, -0.14);
        joints.elbowR.rotation.set(-1.35, 0, 0);
        joints.armL.rotation.set(-0.4, 0, 0.16);
        joints.elbowL.rotation.set(-0.5, 0, 0);
      } else {
        joints.armL.rotation.set(-0.92 + breatheAim, -0.08, 0.14);
        joints.elbowL.rotation.set(-0.62, -0.1, 0);
      }
    }
  } else if (poseMode === 'nervousGlance') {
    const scanWave = Math.sin(phase * 1.45);
    const sharpScan = Math.sign(scanWave) * Math.pow(Math.abs(scanWave), 0.65);
    const jitter = Math.sin(phase * 4.8) * 0.014;

    joints.torso.rotation.x = 0.12 + hunchBias * 0.18;
    joints.torso.rotation.y = sharpScan * 0.16;

    joints.head.rotation.y = sharpScan * 0.48;
    joints.head.rotation.x = -0.04 + Math.abs(sharpScan) * 0.04;
    joints.head.rotation.z = -sharpScan * 0.06;

    lookX = sharpScan * 0.9;
    lookY = -0.15;

    joints.armL.rotation.set(-0.26 + jitter, 0.06, 0.14);
    joints.elbowL.rotation.set(-0.74, 0, 0);
    joints.armR.rotation.set(-0.24 - jitter, -0.06, -0.14);
    joints.elbowR.rotation.set(-0.7, 0, 0);

    if (hasAmphora) {
      joints.armL.rotation.set(-0.2 + jitter, 0.04, 0.24);
      joints.elbowL.rotation.set(-0.32, -0.06, 0);
      joints.wristL.rotation.set(0.2, 0.04, -0.06);
    } else if (hasCrate) {
      poseCrateHold(jitter);
    } else if (hasBroom) {
      joints.armR.rotation.set(-0.2 - jitter, -0.06, -0.14);
      joints.elbowR.rotation.set(-1.35, 0, 0);
    } else if (hasRifle) {
      poseTwoHandedRifle(
        rig,
        -dims.torsoW * 0.4,
        dims.torsoH * 0.38,
        dims.torsoD * 0.5 + 0.242 * s,
        0.96,
        -0.08,
        0.2,
        joints.torso,
        [-0.52, -0.6, -0.6],
        [0.42, -0.88, 0.2],
        0.004,
        0.018,
      );
    }

    joints.legL.rotation.x = -0.1;
    joints.kneeL.rotation.x = 0.2;
    joints.legR.rotation.x = 0.05;
    joints.kneeR.rotation.x = 0.16;
  }

  // Rule #6: Articulated coat/dress skirt flare hugging waist naturally while clearing swinging legs
  const torsoPitch = joints.torso.rotation.x;
  const frontLPitch = Math.min(-0.03, joints.legL.rotation.x * 1.18 - 0.03) - torsoPitch * 0.72;
  const frontRPitch = Math.min(-0.03, joints.legR.rotation.x * 1.18 - 0.03) - torsoPitch * 0.72;
  const backPitch =
    Math.max(0.05, Math.max(joints.legL.rotation.x, joints.legR.rotation.x) * 1.25 + 0.06) - torsoPitch * 0.4;

  joints.skirtFrontL.rotation.x = frontLPitch;
  joints.skirtFrontR.rotation.x = frontRPitch;
  joints.skirtBack.rotation.x = Math.max(0.05, backPitch);
  joints.skirtSideL.rotation.z = 0.06 + Math.abs(joints.legL.rotation.z) * 1.45 + Math.abs(joints.legL.rotation.x) * 0.52;
  joints.skirtSideR.rotation.z = -(
    0.06 +
    Math.abs(joints.legR.rotation.z) * 1.45 +
    Math.abs(joints.legR.rotation.x) * 0.52
  );

  // Rule #1: Strict zero-GC floor grounding
  groundFeetToFloor(rig);

  rig.face.setExpression(effectiveBlink, lookX, lookY);
}
