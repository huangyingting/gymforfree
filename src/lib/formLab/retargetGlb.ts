import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import { MUSCLE_REGION_GLSL } from '@/lib/anatomyRegion';
import { assetUrl } from '@/lib/assets';
import type { DeformedSkin } from './skin';

export type GlbAvatarKind = 'athlete' | 'anatomy';

// TalktoFit female standing rest A-pose unit limb vectors (facing +Z, L = -X, R = +X)
const TTF_REST_DIRS: Record<string, THREE.Vector3> = {
  RightArm: new THREE.Vector3(-0.087, -0.254, 0.007).normalize(),
  LeftArm: new THREE.Vector3(0.087, -0.254, 0.007).normalize(),
  RightForeArm: new THREE.Vector3(-0.089, -0.18, 0.06).normalize(),
  LeftForeArm: new THREE.Vector3(0.089, -0.18, 0.06).normalize(),
  RightUpLeg: new THREE.Vector3(-0.02, -0.43, 0.02).normalize(),
  LeftUpLeg: new THREE.Vector3(0.02, -0.43, 0.02).normalize(),
  RightLeg: new THREE.Vector3(-0.01, -0.42, -0.02).normalize(),
  LeftLeg: new THREE.Vector3(0.01, -0.42, -0.02).normalize(),
};

const CHILD_FOR_ALIGN: Record<string, string> = {
  RightArm: 'RightForeArm',
  LeftArm: 'LeftForeArm',
  RightForeArm: 'RightHand',
  LeftForeArm: 'LeftHand',
  RightUpLeg: 'RightLeg',
  LeftUpLeg: 'LeftLeg',
  RightLeg: 'RightFoot',
  LeftLeg: 'LeftFoot',
};

const BONE_ALIASES: Record<string, string[]> = {
  Hips: ['pelvis'],
  Spine02: ['spine_01'],
  Spine01: ['spine_02'],
  Spine: ['spine_03'],
  neck: ['neck_01', 'Neck'],
  Head: ['head'],
  LeftShoulder: ['clavicle_l'],
  RightShoulder: ['clavicle_r'],
  LeftArm: ['upperarm_l'],
  RightArm: ['upperarm_r'],
  LeftForeArm: ['lowerarm_l'],
  RightForeArm: ['lowerarm_r'],
  LeftHand: ['hand_l'],
  RightHand: ['hand_r'],
  LeftUpLeg: ['thigh_l'],
  RightUpLeg: ['thigh_r'],
  LeftLeg: ['calf_l'],
  RightLeg: ['calf_r'],
  LeftFoot: ['foot_l'],
  RightFoot: ['foot_r'],
};

const qPelvis = new THREE.Quaternion();
const qSpine = new THREE.Quaternion();
const qChest = new THREE.Quaternion();
const qHead = new THREE.Quaternion();
const qTmp = new THREE.Quaternion();
const qParent = new THREE.Quaternion();
const qTarget = new THREE.Quaternion();
const vTmp = new THREE.Vector3();
const vWorldPos = new THREE.Vector3();

/**
 * Skinned GLB avatar (`athlete.glb` or `w.glb`) driven directly by TalktoFit
 * `DeformedSkin` world-space joint transforms, sharing 100% of the 684 clips,
 * equipment, and Good-vs-Mistake comparisons.
 */
export class RetargetedGlbAvatar {
  readonly root = new THREE.Group();
  readonly kind: GlbAvatarKind;

  private readonly bones: Record<string, THREE.Bone> = {};
  private readonly restWorldQuat: Record<string, THREE.Quaternion> = {};
  private readonly restLocalQuat: Record<string, THREE.Quaternion> = {};
  private readonly restWorldPos: Record<string, THREE.Vector3> = {};
  private readonly alignQuat: Record<string, THREE.Quaternion> = {};
  private readonly hipsRestWorldPos = new THREE.Vector3();
  private readonly uniforms = {
    uSel: { value: 0 },
    uSec: { value: [0, 0, 0, 0] },
    uTint: { value: new THREE.Color(0xff4b6e) },
    uStrength: { value: 0.78 },
  };

  private constructor(kind: GlbAvatarKind, scene: THREE.Group) {
    this.kind = kind;
    this.root.add(scene);

    const isAnatomy = kind === 'anatomy';
    if (!isAnatomy) {
      scene.traverse((obj) => {
        if (obj.name && /glasses/i.test(obj.name)) obj.visible = false;
      });
      this.root.updateMatrixWorld(true);
      const rawBounds = new THREE.Box3().setFromObject(scene);
      const rawHeight = Math.max(0.1, rawBounds.max.y - rawBounds.min.y);
      const normScale = 1.7 / rawHeight;
      scene.scale.setScalar(normScale);
      scene.position.set(0, -rawBounds.min.y * normScale, -0.025);
    }
    this.root.updateMatrixWorld(true);

    // Discover bones & aliases
    scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        this.bones[obj.name] = obj as THREE.Bone;
      }
    });
    for (const [canon, alts] of Object.entries(BONE_ALIASES)) {
      if (!this.bones[canon]) {
        for (const alt of alts) {
          if (this.bones[alt]) {
            this.bones[canon] = this.bones[alt];
            break;
          }
        }
      }
    }

    for (const [name, bone] of Object.entries(this.bones)) {
      this.restWorldQuat[name] = bone.getWorldQuaternion(
        new THREE.Quaternion()
      );
      this.restLocalQuat[name] = bone.quaternion.clone();
      this.restWorldPos[name] = bone.getWorldPosition(new THREE.Vector3());
      this.alignQuat[name] = new THREE.Quaternion();
    }

    if (this.restWorldPos.Hips) {
      this.hipsRestWorldPos.copy(this.restWorldPos.Hips);
    }

    // Precompute rest-pose limb alignment into TalktoFit's standing A-pose
    for (const [boneName, childName] of Object.entries(CHILD_FOR_ALIGN)) {
      const p0 = this.restWorldPos[boneName];
      const p1 = this.restWorldPos[childName];
      const targetDir = TTF_REST_DIRS[boneName];
      if (!p0 || !p1 || !targetDir) continue;
      const curDir = vTmp.subVectors(p1, p0).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(curDir, targetDir);
      // Clamp subtle alignment to avoid any twist anomaly
      const angle = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      if (angle > 0.001 && angle < 0.75) {
        this.alignQuat[boneName] = q;
      }
    }
    // Hands inherit forearm alignment so wrists stay natural on barbells/dumbbells
    if (this.alignQuat.RightForeArm) {
      this.alignQuat.RightHand = this.alignQuat.RightForeArm.clone();
    }
    if (this.alignQuat.LeftForeArm) {
      this.alignQuat.LeftHand = this.alignQuat.LeftForeArm.clone();
    }

    // Wire anatomical muscle-region highlighting onto body SkinnedMeshes
    const isHighlightPart = (name: string) =>
      !/hair|lash|eye|teeth|glasses|footwear|shoe/i.test(name);

    scene.traverse((obj) => {
      if (!(obj as THREE.SkinnedMesh).isSkinnedMesh || !obj.visible) return;
      const sm = obj as THREE.SkinnedMesh;
      sm.frustumCulled = false;
      sm.castShadow = true;
      sm.receiveShadow = true;

      if (!isAnatomy && !isHighlightPart(sm.name)) return;

      const geo = sm.geometry;
      const count = geo.attributes.position.count;
      const restPos = new Float32Array(count * 3);
      const restNrm = new Float32Array(count * 3);
      const nrmAttr = geo.attributes.normal;
      const normalMat = new THREE.Matrix3().getNormalMatrix(sm.matrixWorld);

      for (let i = 0; i < count; i++) {
        sm.getVertexPosition(i, vTmp);
        vTmp.applyMatrix4(sm.matrixWorld);
        vTmp.toArray(restPos, i * 3);
        if (nrmAttr) {
          vTmp
            .set(nrmAttr.getX(i), nrmAttr.getY(i), nrmAttr.getZ(i))
            .applyMatrix3(normalMat)
            .normalize();
          vTmp.toArray(restNrm, i * 3);
        }
      }
      geo.setAttribute('aRest', new THREE.BufferAttribute(restPos, 3));
      geo.setAttribute('aRN', new THREE.BufferAttribute(restNrm, 3));

      const origMats = Array.isArray(sm.material)
        ? sm.material
        : [sm.material];
      const nextMats = origMats.map((m) => {
        const cloned = m.clone() as THREE.MeshStandardMaterial;
        if (isAnatomy) {
          cloned.roughness = 0.56;
          cloned.metalness = 0.04;
          cloned.color = new THREE.Color(0xcbd5e1);
        } else {
          cloned.roughness = Math.max(0.42, cloned.roughness ?? 0.55);
        }
        cloned.onBeforeCompile = (shader) => {
          shader.uniforms.uSel = this.uniforms.uSel;
          shader.uniforms.uSec = this.uniforms.uSec;
          shader.uniforms.uTint = this.uniforms.uTint;
          shader.uniforms.uStrength = this.uniforms.uStrength;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nattribute vec3 aRest;\nattribute vec3 aRN;\nvarying vec3 vRest;\nvarying vec3 vRN;'
            )
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvRest = aRest;\nvRN = aRN;'
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
varying vec3 vRest;
varying vec3 vRN;
uniform float uSel;
uniform float uSec[4];
uniform vec3 uTint;
uniform float uStrength;
${MUSCLE_REGION_GLSL}`
            )
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
float mReg = region(vRest.x, vRest.y, vRest.z, vRN.z);
float mHi = 0.0;
if (uSel > 0.5 && abs(mReg - uSel) < 0.4) {
  mHi = 1.0;
} else if (mReg > 0.5) {
  for (int i = 0; i < 4; i++) {
    if (uSec[i] > 0.5 && abs(mReg - uSec[i]) < 0.4) {
      mHi = max(mHi, 0.42);
    }
  }
}
if (mHi > 0.0) {
  diffuseColor.rgb = mix(diffuseColor.rgb, uTint, mHi * uStrength);
}`
            );
        };
        cloned.customProgramCacheKey = () => `retarget-muscle-${kind}`;
        return cloned;
      });
      sm.material = Array.isArray(sm.material) ? nextMats : nextMats[0];
    });
  }

  static async load(kind: GlbAvatarKind): Promise<RetargetedGlbAvatar> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const url = assetUrl(kind === 'anatomy' ? 'w.glb' : 'athlete.glb');
    const gltf = await loader.loadAsync(url);
    return new RetargetedGlbAvatar(kind, gltf.scene);
  }

  setHighlight(
    primaryMuscleId: number,
    secondaryMuscleIds: number[],
    tintHex: number,
    strength = 0.78
  ) {
    this.uniforms.uSel.value = primaryMuscleId;
    this.uniforms.uSec.value = [
      secondaryMuscleIds[0] ?? 0,
      secondaryMuscleIds[1] ?? 0,
      secondaryMuscleIds[2] ?? 0,
      secondaryMuscleIds[3] ?? 0,
    ];
    this.uniforms.uTint.value.set(tintHex);
    this.uniforms.uStrength.value = strength;
  }

  /** Apply the current frame of `DeformedSkin` onto this GLB skeleton. */
  applySkin(skin: DeformedSkin) {
    const hips = this.bones.Hips;
    if (!hips) return;

    const hasPelvis = skin.getJointDeltaRotation('pelvis', qPelvis);
    if (!hasPelvis) qPelvis.identity();

    // Position Hips in world space by transforming its standing rest point via pelvis affine matrix
    if (
      skin.transformRestPoint('pelvis', this.hipsRestWorldPos, vWorldPos) &&
      hips.parent
    ) {
      hips.parent.updateWorldMatrix(true, false);
      hips.position.copy(hips.parent.worldToLocal(vWorldPos));
    }

    this.setWorldBoneRotation('Hips', qPelvis);

    const hasChest = skin.getJointDeltaRotation('chest', qChest);
    if (!hasChest) qChest.copy(qPelvis);

    const hasSpine = skin.getJointDeltaRotation('spine', qSpine);
    if (hasSpine) {
      qTmp.copy(qPelvis).slerp(qSpine, 0.55);
      this.setWorldBoneRotation('Spine02', qTmp);
      this.setWorldBoneRotation('Spine01', qSpine);
      this.setWorldBoneRotation('Spine', qChest);
    } else {
      qTmp.copy(qPelvis).slerp(qChest, 0.35);
      this.setWorldBoneRotation('Spine02', qTmp);
      qTmp.copy(qPelvis).slerp(qChest, 0.7);
      this.setWorldBoneRotation('Spine01', qTmp);
      this.setWorldBoneRotation('Spine', qChest);
    }

    const hasHead = skin.getJointDeltaRotation('head', qHead);
    if (!hasHead) qHead.copy(qChest);
    qTmp.copy(qChest).slerp(qHead, 0.5);
    this.setWorldBoneRotation('neck', qTmp);
    this.setWorldBoneRotation('Head', qHead);

    // Keep clavicles anchored at rest relative to upper torso
    for (const clav of ['LeftShoulder', 'RightShoulder']) {
      const b = this.bones[clav];
      if (b && this.restLocalQuat[clav]) {
        b.quaternion.copy(this.restLocalQuat[clav]);
        b.updateMatrixWorld(false);
      }
    }

    // TalktoFit L = -X (GLB Right*), TalktoFit R = +X (GLB Left*)
    const limbMap: Array<[boneName: string, ttfJoint: string, fallback?: string]> = [
      ['RightArm', 'upperL'],
      ['RightForeArm', 'fore1L', 'fore0L'],
      ['RightHand', 'gripL', 'fore2L'],
      ['LeftArm', 'upperR'],
      ['LeftForeArm', 'fore1R', 'fore0R'],
      ['LeftHand', 'gripR', 'fore2R'],
      ['RightUpLeg', 'thighL'],
      ['RightLeg', 'shinL'],
      ['RightFoot', 'footL'],
      ['LeftUpLeg', 'thighR'],
      ['LeftLeg', 'shinR'],
      ['LeftFoot', 'footR'],
    ];

    for (const [boneName, primary, fallback] of limbMap) {
      if (
        skin.getJointDeltaRotation(primary, qTmp) ||
        (fallback && skin.getJointDeltaRotation(fallback, qTmp))
      ) {
        this.setWorldBoneRotation(boneName, qTmp);
      }
    }

    this.root.updateMatrixWorld(true);
  }

  private setWorldBoneRotation(boneName: string, deltaWorldRot: THREE.Quaternion) {
    const bone = this.bones[boneName];
    const restQ = this.restWorldQuat[boneName];
    if (!bone || !restQ) return;

    const align = this.alignQuat[boneName];
    qTarget.copy(deltaWorldRot);
    if (align) qTarget.multiply(align);
    qTarget.multiply(restQ);

    if (bone.parent) {
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(qParent);
      bone.quaternion.copy(qParent).invert().multiply(qTarget).normalize();
    } else {
      bone.quaternion.copy(qTarget).normalize();
    }
    bone.updateMatrixWorld(false);
  }

  dispose() {
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    });
  }
}
