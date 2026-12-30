import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import {
  BASE_STANDING_POSE,
  ECCENTRIC_FIRST_MOVES,
  MOVE_SPECS,
} from '@/data/poses';
import { classifyMuscleRegion, MUSCLE_REGION_GLSL } from '@/lib/anatomyRegion';
import type { FigureProgress, MoveSpec, MuscleId, PoseKeyframe } from '@/types/gym';

const DEG = Math.PI / 180;

const MUSCLE_FOCUS_Y = [
  0.86, 1.27, 1.32, 1.36, 1.2, 1.2, 1.02, 1.1, 1.08, 1.2, 1.05, 0.88, 0.65,
  0.65, 0.68, 0.33, 1.3, 0.9, 0.33,
];

export interface FigureCameraState {
  yaw: number;
  ty: number;
  cz: number;
  tcz: number;
  free: number;
  tox: number;
  rt: number;
  rb: number;
  zoom: number;
  tz: number;
  cy: number;
  tcy: number;
  dist: number;
  tdist: number;
  pitch: number;
  tp: number;
  spin: boolean;
  ox: number;
  oy?: number;
  fv?: number;
  span?: [number, number] | null;
  drag?: boolean;
  fx?: number | null;
}

export type FigureModelKind = 'athlete' | 'anatomy';

export interface FigureEngineOptions {
  modelKind?: FigureModelKind;
  small?: boolean;
  keep?: boolean;
  manual?: boolean;
  bump?: number;
  pick?: (muscleId: MuscleId) => void;
  hover?: (muscleId: MuscleId | 0, event?: PointerEvent) => void;
  drag?: () => void;
  zoomed?: (isZoomed: boolean) => void;
}

export interface FigureEngine {
  camera: FigureCameraState;
  renderer: THREE.WebGLRenderer;
  material: THREE.Material;
  loadHdTextures: (colorUrl: string, heightUrl: string) => Promise<void>;
  zoom: (level: number, muscleId?: number) => void;
  setGreyscale: (enabled: boolean) => void;
  draw: (now: number, snap?: boolean) => void;
  pick: (clientX: number, clientY: number) => number;
  resize: () => void;
  select: (muscleId: number, secondary?: number[]) => void;
  play: (moveKey: string | null) => void;
  viewAngle: (degrees: number) => void;
  pause: (paused: boolean) => void;
  setTime: (seconds: number) => void;
  setHeatmap: (levels: Record<number, number> | null) => void;
  onFrame: (cb: (() => void) | null) => void;
  dispose: () => void;
  readonly progress: FigureProgress;
  readonly moveTime: number;
  readonly activeMove: (MoveSpec & { nm?: string; st?: boolean }) | null;
}

interface LimbChain {
  a: string;
  b: string;
  c: string;
  u: number;
  l: number;
  iu: THREE.Quaternion;
  il: THREE.Quaternion;
  ih: THREE.Quaternion;
}

interface HandBasis {
  u: THREE.Vector3;
  d: THREE.Vector3;
  w: THREE.Vector3;
}

function v3(x = 0, y = 0, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

function axisQuat(axis: THREE.Vector3, degrees: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, degrees * DEG);
}

function basisQuat(dir: THREE.Vector3, side: THREE.Vector3): THREE.Quaternion {
  const yAxis = dir.clone().normalize();
  const xAxis = side
    .clone()
    .addScaledVector(yAxis, -side.dot(yAxis))
    .normalize();
  const zAxis = v3().crossVectors(xAxis, yAxis);
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  );
}

function smoothstep01(x: number): number {
  return x * x * (3 - 2 * x);
}

function shortestYaw(current: number, target: number): number {
  let out = target;
  while (out - current > Math.PI) out -= 2 * Math.PI;
  while (out - current < -Math.PI) out += 2 * Math.PI;
  return out;
}

function lerpValue(a: unknown, b: unknown, t: number): unknown {
  if (a == null && b == null) return undefined;
  if (Array.isArray(a) || Array.isArray(b)) {
    const arrA = (a ?? b) as number[];
    const arrB = (b ?? a) as number[];
    return arrA.map((val, idx) => val + (arrB[idx] - val) * t);
  }
  if (typeof a === 'boolean' || typeof b === 'boolean') {
    return t < 0.5 ? a : b;
  }
  return ((a as number) ?? 0) + (((b as number) ?? 0) - ((a as number) ?? 0)) * t;
}

function blendPoses(
  poseA: PoseKeyframe,
  poseB: PoseKeyframe,
  t: number
): PoseKeyframe {
  const out: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(poseA), ...Object.keys(poseB)]);
  const aRec = poseA as unknown as Record<string, unknown>;
  const bRec = poseB as unknown as Record<string, unknown>;

  for (const key of keys) {
    const resolve = (rec: Record<string, unknown>, src: PoseKeyframe): unknown => {
      if (key === 'hp') return src.hp ?? src.p;
      if (rec[key] !== undefined) return rec[key];
      if (key === 'fR') return src.f;
      if (key === 'aR') return src.a;
      if (key === 'kR') return src.k ?? [0.12, 0, 1];
      if (key === 'ep' || key === 'epR') return src.ep ?? [0.15, 0, -1];
      return undefined;
    };
    out[key] = lerpValue(resolve(aRec, poseA), resolve(bRec, poseB), t);
  }
  return out as unknown as PoseKeyframe;
}

export async function createFigureEngine(
  canvas: HTMLCanvasElement,
  modelUrl: string,
  options: FigureEngineOptions = {}
): Promise<FigureEngine> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: Boolean(options.keep),
  });

  const isSmall = Boolean(options.small);
  let pixelRatio =
    window.devicePixelRatio >= 1.5
      ? Math.min(window.devicePixelRatio, isSmall ? 2 : 2.5)
      : 1.5;

  const isAnatomy = options.modelKind === 'anatomy';

  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = isAnatomy ? 0.8 : 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = isAnatomy ? 0.42 : 0.62;

  const lightRig = new THREE.Group();
  scene.add(lightRig);

  const addLight = (
    color: string,
    intensity: number,
    x: number,
    y: number,
    z: number
  ) => {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    lightRig.add(light);
    return light;
  };

  const keyLight = addLight(
    isAnatomy ? '#fff3e2' : '#fff6ed',
    isAnatomy ? 2.7 : 2.35,
    1.6,
    2.8,
    3.1
  );
  lightRig.add(keyLight.target);
  keyLight.target.position.set(0, isAnatomy ? 0.85 : 0.95, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.setScalar(isSmall ? 1024 : 2048);
  Object.assign(keyLight.shadow.camera, {
    left: -1.5,
    right: 1.5,
    top: 1.5,
    bottom: -1.5,
    near: 0.5,
    far: 8,
  });
  keyLight.shadow.normalBias = 0.012;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 3;

  if (isAnatomy) {
    addLight('#cfe0ff', 2.6, -3, 2, -2.4);
    addLight('#ffe0b0', 1.8, 3, 1.4, -2.6);
  } else {
    addLight('#d6e4ff', 1.75, -2.8, 2.2, -2.1);
    addLight('#ffe0bf', 1.25, 2.6, 1.6, -2.3);
    addLight('#fff8f2', 0.6, -1.8, 1.35, 2.4);
  }

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(modelUrl);

  const modelPivot = new THREE.Group();
  const rootGroup = new THREE.Group();
  rootGroup.add(modelPivot);
  modelPivot.add(gltf.scene);
  scene.add(rootGroup);

  if (!isAnatomy) {
    gltf.scene.traverse((obj) => {
      if (obj.name && /glasses/i.test(obj.name)) {
        obj.visible = false;
      }
    });
    rootGroup.updateMatrixWorld(true);
    const rawBounds = new THREE.Box3().setFromObject(gltf.scene);
    const rawHeight = Math.max(0.1, rawBounds.max.y - rawBounds.min.y);
    const normScale = 1.7 / rawHeight;
    gltf.scene.scale.setScalar(normScale);
    gltf.scene.position.set(0, -rawBounds.min.y * normScale, -0.025);
  }
  rootGroup.updateMatrixWorld(true);

  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const highlightMeshes: THREE.SkinnedMesh[] = [];
  const faceMeshes: THREE.SkinnedMesh[] = [];
  const isHighlightPart = (name: string) =>
    !/hair|lash|eye|teeth|glasses|footwear|shoe/i.test(name);

  gltf.scene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh && obj.visible) {
      const sm = obj as THREE.SkinnedMesh;
      sm.frustumCulled = false;
      sm.castShadow = true;
      sm.receiveShadow = true;
      skinnedMeshes.push(sm);
      if (isAnatomy || isHighlightPart(sm.name)) {
        highlightMeshes.push(sm);
      }
      if (sm.morphTargetDictionary && sm.morphTargetInfluences) {
        faceMeshes.push(sm);
      }
    }
  });

  if (skinnedMeshes.length === 0) {
    throw new Error('Character model is missing a SkinnedMesh.');
  }

  const uniforms: Record<string, { value: unknown }> = {
    uSel: { value: 0 },
    uHov: { value: 0 },
    uT: { value: 0 },
    uSec: { value: [0, 0, 0, 0] },
    uDim: { value: 0 },
    uGr: { value: 0 },
    uEf: { value: 1 },
    uMap: { value: 0 },
    uFx: { value: 0 },
    uLv: { value: new Array(19).fill(0) },
    uAmp: { value: 0.0155 },
  };

  const tmpVec = v3();
  let primaryMaterial: THREE.Material = skinnedMeshes[0].material as THREE.Material;
  let anatomyMaterial: THREE.MeshPhysicalMaterial | null = null;
  let anatomyOriginalMap: THREE.Texture | null = null;
  let anatomySkinnedMesh: THREE.SkinnedMesh | null = null;

  // Floor radial AO shadow + real shadow receiver
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  grad.addColorStop(0, '#000c');
  grad.addColorStop(0.55, '#0005');
  grad.addColorStop(1, '#0000');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);

  const floorAo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
    })
  );
  floorAo.rotation.x = -Math.PI / 2;
  floorAo.position.y = 0.002;
  scene.add(floorAo);

  const floorShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 48),
    new THREE.ShadowMaterial({ opacity: 0.26 })
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = 0.004;
  floorShadow.receiveShadow = true;
  floorShadow.renderOrder = 1;
  scene.add(floorShadow);

  // Skeleton discovery + canonical bone alias mapping (supports w.glb, UE Mannequin, and Mixamo rigs)
  const bones: Record<string, THREE.Bone> = {};
  gltf.scene.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      bones[obj.name] = obj as THREE.Bone;
    }
  });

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
    LeftToeBase: ['ball_l'],
    RightToeBase: ['ball_r'],
  };
  for (const [canon, alts] of Object.entries(BONE_ALIASES)) {
    if (!bones[canon]) {
      for (const alt of alts) {
        if (bones[alt]) {
          bones[canon] = bones[alt];
          break;
        }
      }
    }
  }

  const restQuats: Record<string, THREE.Quaternion> = {};
  const restLocalQuats: Record<string, THREE.Quaternion> = {};
  const restPos: Record<string, THREE.Vector3> = {};
  for (const name of Object.keys(bones)) {
    const bone = bones[name];
    restQuats[name] = bone.getWorldQuaternion(new THREE.Quaternion());
    restLocalQuats[name] = bone.quaternion.clone();
    restPos[name] = bone.getWorldPosition(v3());
  }

  const spineNames = bones.Spine1
    ? ['Spine', 'Spine1', 'Spine2']
    : ['Spine02', 'Spine01', 'Spine'];
  const neckName = 'neck';
  const upperSpineName = spineNames[spineNames.length - 1];

  const hipOffsetY = isAnatomy ? 0 : restPos.Hips.y - 0.93;
  const footOffsetY = isAnatomy ? 0 : restPos.LeftFoot.y - 0.119;

  const handBasis: Record<string, HandBasis> = {};
  const handGripCenter: Record<string, THREE.Vector3> = {};

  if (isAnatomy) {
    // Original high-detail écorché anatomy setup (flex normals, fiber shader, procedural hand-grip morph)
    const skinnedMesh = skinnedMeshes[0];
    anatomySkinnedMesh = skinnedMesh;
    const geometry = skinnedMesh.geometry;
    const vertexCount = geometry.attributes.position.count;
    const restPositions = new Float32Array(vertexCount * 3);

    for (let i = 0; i < vertexCount; i++) {
      skinnedMesh.getVertexPosition(i, tmpVec);
      tmpVec.applyMatrix4(skinnedMesh.matrixWorld);
      tmpVec.toArray(restPositions, i * 3);
    }
    geometry.setAttribute('aRest', new THREE.BufferAttribute(restPositions, 3));

    const normalAttr = geometry.attributes.normal;
    const colorAttr = geometry.attributes.color;
    const indices = geometry.index!.array;
    const weldedMap = new Map<number, number>();
    const weldedIdx = new Uint32Array(vertexCount);
    let weldedCount = 0;

    for (let i = 0; i < vertexCount; i++) {
      const hash =
        Math.round(restPositions[i * 3] * 2e4) * 73e8 +
        Math.round(restPositions[i * 3 + 1] * 2e4) * 91e3 +
        Math.round(restPositions[i * 3 + 2] * 2e4);
      let id = weldedMap.get(hash);
      if (id === undefined) {
        id = weldedCount++;
        weldedMap.set(hash, id);
      }
      weldedIdx[i] = id;
    }

    const flexAmp = 0.0155;
    const basePts = new Float32Array(weldedCount * 3);
    const flexedPts = new Float32Array(weldedCount * 3);
    const baseNrm = new Float32Array(weldedCount * 3);
    const flexedNrm = new Float32Array(weldedCount * 3);
    const regionIds = new Float32Array(vertexCount);
    const flexNormalDelta = new Float32Array(vertexCount * 3);

    for (let i = 0; i < vertexCount; i++) {
      const wIdx = weldedIdx[i];
      const disp = colorAttr.getY(i) * flexAmp;
      for (let c = 0; c < 3; c++) {
        basePts[wIdx * 3 + c] = restPositions[i * 3 + c];
        flexedPts[wIdx * 3 + c] =
          restPositions[i * 3 + c] + normalAttr.getComponent(i, c) * disp;
      }
      regionIds[i] = classifyMuscleRegion(
        restPositions[i * 3],
        restPositions[i * 3 + 1],
        restPositions[i * 3 + 2],
        normalAttr.getZ(i)
      );
    }

    const computeWeldedNormals = (pts: Float32Array, out: Float32Array) => {
      for (let i = 0; i < indices.length; i += 3) {
        const a = weldedIdx[indices[i]] * 3;
        const b = weldedIdx[indices[i + 1]] * 3;
        const c = weldedIdx[indices[i + 2]] * 3;
        const abx = pts[b] - pts[a];
        const aby = pts[b + 1] - pts[a + 1];
        const abz = pts[b + 2] - pts[a + 2];
        const acx = pts[c] - pts[a];
        const acy = pts[c + 1] - pts[a + 1];
        const acz = pts[c + 2] - pts[a + 2];
        const nx = aby * acz - abz * acy;
        const ny = abz * acx - abx * acz;
        const nz = abx * acy - aby * acx;
        for (const k of [a, b, c]) {
          out[k] += nx;
          out[k + 1] += ny;
          out[k + 2] += nz;
        }
      }
      for (let i = 0; i < weldedCount; i++) {
        const len =
          Math.hypot(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) || 1;
        out[i * 3] /= len;
        out[i * 3 + 1] /= len;
        out[i * 3 + 2] /= len;
      }
    };

    computeWeldedNormals(basePts, baseNrm);
    computeWeldedNormals(flexedPts, flexedNrm);

    for (let i = 0; i < vertexCount; i++) {
      for (let c = 0; c < 3; c++) {
        flexNormalDelta[i * 3 + c] =
          flexedNrm[weldedIdx[i] * 3 + c] - baseNrm[weldedIdx[i] * 3 + c];
      }
    }

    geometry.setAttribute('aFN', new THREE.BufferAttribute(flexNormalDelta, 3));
    geometry.setAttribute('aReg', new THREE.BufferAttribute(regionIds, 1));
    uniforms.uAmp.value = flexAmp / skinnedMesh.getWorldScale(tmpVec).x;

    geometry.setAttribute('aAO', geometry.attributes.color);
    geometry.deleteAttribute('color');

    const placeholderBump = new THREE.DataTexture(
      new Uint8Array([128, 128, 128, 255]),
      1,
      1
    );
    placeholderBump.needsUpdate = true;

    const originalMaterial = skinnedMesh.material as THREE.MeshStandardMaterial;
    anatomyOriginalMap = originalMaterial.map!;
    const material = new THREE.MeshPhysicalMaterial({
      map: anatomyOriginalMap,
      bumpMap: placeholderBump,
      bumpScale: options.bump ?? 2.2,
      roughness: 0.6,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.36,
    });
    anatomyMaterial = material;
    primaryMaterial = material;
    skinnedMesh.material = material;
    anatomyOriginalMap.anisotropy = 8;

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec3 aRest;attribute vec4 aAO;attribute vec3 aFN;attribute float aReg;uniform float uSel,uFx,uAmp;uniform float uSec[4];varying float vAO,vFx;varying vec3 vR;varying vec3 vRN;float flexOf(){float w=abs(aReg-uSel)<.5?1.:0.;for(int i=0;i<4;i++)if(uSec[i]>0.&&abs(aReg-uSec[i])<.5)w=max(w,.45);return aReg>0.?w*uFx:0.;}`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
float fx0=flexOf();objectNormal=normalize(objectNormal+aFN*fx0);`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vR=aRest;vRN=normal;vAO=aAO.x;vFx=fx0*aAO.y;transformed+=normal*(aAO.y*uAmp*fx0);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying float vAO,vFx;varying vec3 vR;varying vec3 vRN;uniform float uSel,uHov,uT,uDim,uGr,uEf,uMap;uniform float uLv[19];uniform float uSec[4];
${MUSCLE_REGION_GLSL}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
 float rg=region(vR.x,vR.y,vR.z,normalize(vRN).z);vec3 bc=diffuseColor.rgb;float lum=dot(bc,vec3(.3,.5,.2));
 float red=smoothstep(.10,.30,bc.r-bc.b);float dark=1.-smoothstep(.03,.09,lum);
 float ax=abs(vR.x);float fib=1.;
 if(rg==1.){float an=atan(vR.y-1.325,.165-ax);fib=.62+.38*sin(an*64.);}
 else if(rg==17.){float an=atan(ax-.03,vR.y-.80);fib=.5+.5*sin(an*40.);}
 else{fib=.5+.5*sin(vR.x*520.);}
 float mPale=smoothstep(.16,.30,bc.g)*smoothstep(.02,.1,bc.r-.02);float hgt=texture2D(bumpMap,vBumpMapUv).x;
 float hit=0.,sec=0.,hv=0.,lvS=0.;vec3 rn=normalize(vRN);float jz=(hgt-.5)*.03;
 for(int q=0;q<${isSmall ? 5 : 9};q++){float a=float(q)*2.4,rr=.0075*sqrt(float(q)/8.);float g=region(vR.x+cos(a)*rr+jz*.4,vR.y+sin(a)*rr+jz,vR.z+cos(a*1.7)*rr*.6,rn.z);if(g>0.){if(abs(g-uSel)<.5)hit+=1.;if(abs(g-uHov)<.5)hv+=1.;for(int i=0;i<4;i++){if(abs(g-uSec[i])<.5){sec+=1.;break;}}lvS+=uLv[int(g+.5)];}}
 float nq=${isSmall ? '5.' : '9.'};hit/=nq;sec/=nq;hv/=nq;lvS/=nq;
 float gr=bc.g/max(bc.r,.001);float body=(1.-smoothstep(.28,.6,gr))*smoothstep(.02,.2,bc.r);float lo=1.;float xr=(rg==17.&&abs(uSel-17.)<.5)?dark*(.22+.95*smoothstep(.25,.85,fib)):0.;
 float f=min(1.,max(body*(1.-dark)*lo*smoothstep(.03,.09,bc.r-bc.b),xr));
 float pul=uEf<0.?.86+.14*sin(uT*2.6):.42+.75*uEf;if(uMap>.5){hit=smoothstep(.0,.16,lvS);sec=0.;pul=.25+.85*lvS;}
 vec3 yel=mix(vec3(1.,.52,.03),vec3(1.,.035,.10),uGr);vec3 se=mix(vec3(1.,.36,.10),vec3(1.,.30,.05),uGr);float sm=smoothstep(.02,.62,lum);vec3 gy=vec3(.93,.95,1.)*(dark>.5?lum*.9:mix(.045,.80,pow(sm,.8)));bc=mix(bc,gy,uGr);lum=mix(lum,lum*1.05,uGr);
 bc=mix(bc,bc*vec3(1.,.80,.78),red*(1.-mPale));diffuseColor.rgb=bc*mix(1.,mix(.62,.80,uGr),uDim*(1.-hit)*(1.-sec*.6));
 diffuseColor.rgb=mix(diffuseColor.rgb,yel*max(.06+pow(lum*3.1,1.35),dark*.8),hit*f*mix(.95,.35+.62*min(1.,pul),step(.5,uMap)+step(0.,uEf)*(1.-step(.5,uMap))));
 diffuseColor.rgb=mix(diffuseColor.rgb,se*(.35+lum*1.8),sec*(1.-hit)*f*.6);
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(1.,.8,.55),vec3(1.,.45,.5),uGr)*(.25+lum*1.7),hv*(1.-hit)*f*.45);
 float glow=hit*f*pul*mix(.34,.5,dark);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=yel*glow*.42+vec3(.30,.035,.02)*red*(1.-hit)*fr*.30;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
 float wet=red*(1.-mPale*.5);roughnessFactor=mix(.86,mix(.56,.44,mPale),max(red,mPale))-(hgt-.5)*.35;roughnessFactor=clamp(roughnessFactor,.25,1.);`
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
 material.clearcoat*=.36*max(wet,mPale*.5);`
        )
        .replace(
          '#include <aomap_fragment>',
          'float oc=vAO*(.62+.76*min(.5,hgt))*(1.-vFx*max(0.,.5-hgt)*1.6);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc;reflectedLight.directDiffuse*=mix(1.,oc,.55);reflectedLight.directSpecular*=mix(1.,oc,.8);'
        );
    };

    // Procedural hand-grip morph target for anatomy mesh
    const morphPos = new Float32Array(vertexCount * 3);
    const morphNrm = new Float32Array(vertexCount * 3);
    const skelBones = skinnedMesh.skeleton.bones;
    const tmpN = v3();

    const bindToWorld = new THREE.Matrix4()
      .copy(skinnedMesh.matrixWorld)
      .multiply(skinnedMesh.bindMatrixInverse)
      .multiply(skelBones[0].matrixWorld)
      .multiply(skinnedMesh.skeleton.boneInverses[0])
      .multiply(skinnedMesh.bindMatrix);
    const invWorld3 = new THREE.Matrix3().setFromMatrix4(bindToWorld).invert();
    const normalMat3 = new THREE.Matrix3().getNormalMatrix(bindToWorld);
    const invNormalMat3 = normalMat3.clone().invert();

    for (const [side, sign] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const handBone = skelBones.find((b) => b.name === `${side}Hand`)!;
      const handPos = handBone.getWorldPosition(v3());
      const down = v3(0.43 * sign, -0.897, 0.105).normalize();
      const palm = v3(-0.282 * sign, -0.023, 0.959);
      palm.addScaledVector(down, -palm.dot(down)).normalize();
      const thumbAxis = v3().crossVectors(down, palm).multiplyScalar(-1);
      if (thumbAxis.x * sign < 0) thumbAxis.negate();

      const curlStart = 0.094;
      const curlRadius = 0.025;
      const palmOffset = -0.026;

      handBasis[side] = { u: thumbAxis, d: down, w: palm };
      handGripCenter[side] = handPos
        .clone()
        .addScaledVector(down, curlStart)
        .addScaledVector(palm, palmOffset + curlRadius);

      const pt = v3();
      const nrm = v3();
      const dPos = v3();
      const dNrm = v3();

      for (let i = 0; i < vertexCount; i++) {
        pt.fromArray(restPositions, i * 3);
        if (pt.x * sign < 0.2 || pt.y > 1) continue;
        pt.sub(handPos);

        const u = pt.dot(down);
        const x = pt.dot(thumbAxis);
        const w = pt.dot(palm);
        if (u < 0.02 || u > 0.25) continue;

        nrm.fromBufferAttribute(normalAttr, i).applyMatrix3(normalMat3).normalize();
        const nu = nrm.dot(down);
        const nx = nrm.dot(thumbAxis);
        const nw = nrm.dot(palm);

        const thumbMask =
          u > 0.03 && u < 0.175 ? THREE.MathUtils.smoothstep(x, 0.002, 0.013) : 0;

        let tu = u;
        let tx = x;
        let tw = w;
        let outN = [nu, nx, nw];

        if (thumbMask > 0) {
          const dx = x - 0.004;
          const ang = Math.min(1.9, Math.max(0, dx / 0.017));
          const dw = w + 0.018;
          const rad = 0.02;
          tu = 0.062 + (u - 0.062) * 0.6;
          tx = 0.004 + rad * Math.sin(ang) - dw * Math.sin(ang) * 0.8;
          tw =
            -0.018 +
            rad * (1 - Math.cos(ang)) +
            dw * Math.cos(ang) +
            Math.max(0, dx - 0.032) * Math.sin(ang) * 0.4;
          outN = [
            nu,
            nx * Math.cos(ang) - nw * Math.sin(ang),
            nw * Math.cos(ang) + nx * Math.sin(ang),
          ];
          tu = u + (tu - u) * thumbMask;
          tx = x + (tx - x) * thumbMask;
          tw = w + (tw - w) * thumbMask;
        }

        if (thumbMask < 1 && u > curlStart) {
          const du = u - curlStart;
          const maxAng = 3.55;
          const ang = Math.min(maxAng, du / curlRadius);
          const rem = Math.max(0, du - maxAng * curlRadius);
          const dw = w - (palmOffset + du * 0.11);
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const fu = curlStart + curlRadius * sin + rem * cos - dw * sin;
          const fw = palmOffset + curlRadius * (1 - cos) + rem * sin + dw * cos;
          const invMask = 1 - thumbMask;
          tu = thumbMask ? tu * thumbMask + fu * invMask : fu;
          tw = thumbMask ? tw * thumbMask + fw * invMask : fw;
          tx = thumbMask ? tx : x * 0.94;
          if (!thumbMask) {
            outN = [nu * cos - nw * sin, nx, nw * cos + nu * sin];
          }
        }

        dPos
          .set(0, 0, 0)
          .addScaledVector(down, tu - u)
          .addScaledVector(thumbAxis, tx - x)
          .addScaledVector(palm, tw - w)
          .applyMatrix3(invWorld3);
        dPos.toArray(morphPos, i * 3);

        dNrm
          .set(0, 0, 0)
          .addScaledVector(down, outN[0])
          .addScaledVector(thumbAxis, outN[1])
          .addScaledVector(palm, outN[2])
          .applyMatrix3(invNormalMat3)
          .normalize();
        dNrm.sub(tmpN.fromBufferAttribute(normalAttr, i).normalize());
        dNrm.toArray(morphNrm, i * 3);
      }
    }

    geometry.morphAttributes.position = [new THREE.BufferAttribute(morphPos, 3)];
    geometry.morphAttributes.normal = [new THREE.BufferAttribute(morphNrm, 3)];
    geometry.morphTargetsRelative = true;
    skinnedMesh.updateMorphTargets();
  } else {
    // High-detail photorealistic athlete setup
    for (const fm of faceMeshes) {
      const dict = fm.morphTargetDictionary!;
      const inf = fm.morphTargetInfluences!;
      if (dict.smile !== undefined) inf[dict.smile] = 0.22;
      if (dict.mouthSmile !== undefined) inf[dict.mouthSmile] = 0.22;
    }

    for (const [side, sign] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const suf = side === 'Left' ? '_l' : '_r';
      const handP = restPos[`${side}Hand`];
      const forearmP = restPos[`${side}ForeArm`];
      const midP = restPos[`middle_01${suf}`] || restPos[`${side}HandMiddle1`];
      const idxP = restPos[`index_01${suf}`] || restPos[`${side}HandIndex1`];
      const pnkP = restPos[`pinky_01${suf}`] || restPos[`${side}HandPinky1`];
      const thmP = restPos[`thumb_01${suf}`] || restPos[`${side}HandThumb1`];

      const down = midP
        ? v3().subVectors(midP, handP).normalize()
        : v3().subVectors(handP, forearmP).normalize();

      let palm: THREE.Vector3;
      if (idxP && pnkP) {
        const across = v3().subVectors(idxP, pnkP).normalize();
        palm = v3().crossVectors(down, across).multiplyScalar(-sign).normalize();
        if (Math.abs(down.x) > 0.7 && palm.y > 0) palm.negate();
      } else {
        // A-pose hands: palms face inward toward the hips (identical to w.glb)
        palm = v3(-sign, 0, 0);
      }
      palm.addScaledVector(down, -palm.dot(down)).normalize();

      const thumbAxis = v3().crossVectors(down, palm).normalize();
      if (thmP) {
        const toThumb = v3().subVectors(thmP, handP);
        if (thumbAxis.dot(toThumb) < 0) thumbAxis.negate();
      } else if (thumbAxis.z < 0) {
        thumbAxis.negate();
      }

      handBasis[side] = { u: thumbAxis, d: down, w: palm };
      handGripCenter[side] = handP
        .clone()
        .addScaledVector(down, 0.088)
        .addScaledVector(palm, 0.018);
    }

    // Build smooth procedural hand-grip morph target for 24-bone A-pose single-mesh athlete
    const hasFingerBones = Boolean(bones.index_01_l || bones.LeftHandIndex1);
    if (!hasFingerBones && skinnedMeshes.length === 1) {
      const skinnedMesh = skinnedMeshes[0];
      anatomySkinnedMesh = skinnedMesh;
      const geometry = skinnedMesh.geometry;
      const vertexCount = geometry.attributes.position.count;
      const normalAttr = geometry.attributes.normal;
      const restPositions = new Float32Array(vertexCount * 3);
      for (let i = 0; i < vertexCount; i++) {
        skinnedMesh.getVertexPosition(i, tmpVec);
        tmpVec.applyMatrix4(skinnedMesh.matrixWorld);
        tmpVec.toArray(restPositions, i * 3);
      }

      const morphPos = new Float32Array(vertexCount * 3);
      const morphNrm = new Float32Array(vertexCount * 3);
      const rawPosAttr = geometry.attributes.position;
      let rawMinY = Infinity;
      let rawMaxY = -Infinity;
      let wldMinY = Infinity;
      let wldMaxY = -Infinity;
      for (let i = 0; i < vertexCount; i++) {
        const ry = rawPosAttr.getY(i);
        const wy = restPositions[i * 3 + 1];
        if (ry < rawMinY) rawMinY = ry;
        if (ry > rawMaxY) rawMaxY = ry;
        if (wy < wldMinY) wldMinY = wy;
        if (wy > wldMaxY) wldMaxY = wy;
      }
      const worldToRawScale = (rawMaxY - rawMinY) / Math.max(0.1, wldMaxY - wldMinY);

      for (const [side, sign] of [
        ['Left', 1],
        ['Right', -1],
      ] as const) {
        const handPos = restPos[`${side}Hand`];
        const hb = handBasis[side];
        const down = hb.d;
        const palm = hb.w;
        const curlStart = 0.068;
        const palmOffset = -0.004;
        const curlRadius = 0.024;
        const pt = v3();
        const nrm = v3();
        const dPos = v3();
        const dNrm = v3();

        const ptWorld = v3();
        for (let i = 0; i < vertexCount; i++) {
          ptWorld.fromArray(restPositions, i * 3);
          if (ptWorld.x * sign < 0.25 || ptWorld.y > 1.05) continue;
          pt.copy(ptWorld).sub(handPos);
          const u = pt.dot(down);
          const w = pt.dot(palm);
          if (u < 0.02 || u > 0.24) continue;

          nrm.fromBufferAttribute(normalAttr, i).normalize();
          const nu = nrm.dot(down);
          const nw = nrm.dot(palm);

          const curlWeight = THREE.MathUtils.smoothstep(u, curlStart, curlStart + 0.025);
          if (curlWeight <= 0) continue;

          const s = u - curlStart;
          const ang = Math.min(3.3, s / curlRadius);
          const dw = w - palmOffset;
          const tu = curlStart + (curlRadius - dw) * Math.sin(ang);
          const tw = palmOffset + curlRadius - (curlRadius - dw) * Math.cos(ang);

          const dU = (tu - u) * curlWeight * worldToRawScale;
          const dW = (tw - w) * curlWeight * worldToRawScale;
          dPos.set(0, 0, 0).addScaledVector(down, dU).addScaledVector(palm, dW);
          morphPos[i * 3] = dPos.x;
          morphPos[i * 3 + 1] = dPos.y;
          morphPos[i * 3 + 2] = dPos.z;

          const outNu = nu * Math.cos(ang) - nw * Math.sin(ang);
          const outNw = nu * Math.sin(ang) + nw * Math.cos(ang);
          dNrm
            .set(0, 0, 0)
            .addScaledVector(down, (outNu - nu) * curlWeight)
            .addScaledVector(palm, (outNw - nw) * curlWeight);
          morphNrm[i * 3] = dNrm.x;
          morphNrm[i * 3 + 1] = dNrm.y;
          morphNrm[i * 3 + 2] = dNrm.z;
        }
      }

      geometry.morphAttributes.position = [new THREE.BufferAttribute(morphPos, 3)];
      geometry.morphAttributes.normal = [new THREE.BufferAttribute(morphNrm, 3)];
      geometry.morphTargetsRelative = true;
      skinnedMesh.updateMorphTargets();
    }

    for (const sm of skinnedMeshes) {
      const m = sm.material as THREE.MeshStandardMaterial;
      if (m.map) m.map.anisotropy = 8;
      if (m.normalMap) m.normalMap.anisotropy = 8;
      const nm = `${sm.name} ${m.name}`.toLowerCase();
      if (nm.includes('hair')) {
        m.metalness = 0;
        m.roughness = 0.78;
        if ('specularIntensity' in m) {
          (m as THREE.MeshPhysicalMaterial).specularIntensity = 0.16;
        }
      } else if (nm.includes('lash')) {
        m.metalness = 0;
        m.roughness = 0.85;
      } else {
        m.side = THREE.FrontSide;
        m.metalness = Math.min(m.metalness ?? 0, 0.06);
        m.roughness = Math.max(m.roughness ?? 0.6, 0.52);
      }
    }
  }

  // Articulated finger curl bones for athlete model (computed in each bone's exact local space toward palm)
  const fingerCurlBones: Array<{
    bone: THREE.Bone;
    rest: THREE.Quaternion;
    angle: number;
    axis: THREE.Vector3;
  }> = [];
  if (!isAnatomy) {
    for (const side of ['Left', 'Right'] as const) {
      const suf = side === 'Left' ? '_l' : '_r';
      const hb = handBasis[side];
      const worldCurlAxis = v3().crossVectors(hb.d, hb.w).normalize();
      for (const finger of ['index', 'middle', 'ring', 'pinky'] as const) {
        for (const [seg, ang] of [
          ['01', 0.92],
          ['02', 1.15],
          ['03', 0.72],
        ] as const) {
          const b = bones[`${finger}_${seg}${suf}`];
          if (b) {
            const localAxis = worldCurlAxis
              .clone()
              .applyQuaternion(restQuats[b.name].clone().invert())
              .normalize();
            fingerCurlBones.push({
              bone: b,
              rest: restLocalQuats[b.name],
              angle: ang,
              axis: localAxis,
            });
          }
        }
      }
      const thumbWorldAxis = v3().crossVectors(hb.u, hb.w).normalize();
      for (const [seg, ang] of [
        ['01', 0.35],
        ['02', 0.55],
        ['03', 0.65],
      ] as const) {
        const b = bones[`thumb_${seg}${suf}`];
        if (b) {
          const localAxis = thumbWorldAxis
            .clone()
            .applyQuaternion(restQuats[b.name].clone().invert())
            .normalize();
          fingerCurlBones.push({
            bone: b,
            rest: restLocalQuats[b.name],
            angle: ang,
            axis: localAxis,
          });
        }
      }
    }
  }
  let currentGripInfluence = 0.16;

  const chains: Record<string, LimbChain> = {};
  for (const side of ['Left', 'Right'] as const) {
    for (const [kind, upper, lower, end, pole] of [
      ['leg', 'UpLeg', 'Leg', 'Foot', v3(0, 0, 1)],
      ['arm', 'Arm', 'ForeArm', 'Hand', v3(0, 0, -1)],
    ] as const) {
      const pA = restPos[side + upper];
      const pB = restPos[side + lower];
      const pC = restPos[side + end];
      const axis = v3().subVectors(pC, pA);
      const bendSide = v3().crossVectors(pole, axis).normalize();
      const segU = v3().subVectors(pB, pA);
      const segL = v3().subVectors(pC, pB);
      chains[side + kind] = {
        a: side + upper,
        b: side + lower,
        c: side + end,
        u: segU.length(),
        l: segL.length(),
        iu: basisQuat(segU, bendSide).invert(),
        il: basisQuat(segL, bendSide).invert(),
        ih: basisQuat(segL, kind === 'arm' ? handBasis[side].w : v3(0, 0, 1)).invert(),
      };
    }
  }

  const worldQuats: Record<string, THREE.Quaternion> = {};
  const setWorldQuat = (boneName: string, q: THREE.Quaternion) => {
    const bone = bones[boneName];
    worldQuats[boneName] = q;
    worldQuats[bone.name] = q;
    const parent = bone.parent!;
    const parentQ =
      (parent as THREE.Bone).isBone && worldQuats[parent.name]
        ? worldQuats[parent.name]
        : parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(parentQ.clone().invert().multiply(q));
  };

  const X_AXIS = v3(1, 0, 0);
  const Y_AXIS = v3(0, 1, 0);
  const Z_AXIS = v3(0, 0, 1);

  const gripPoints: Record<string, THREE.Vector3> = { Left: v3(), Right: v3() };
  const forearmDirs: Record<string, THREE.Vector3> = { Left: v3(), Right: v3() };

  let gripAxis: THREE.Vector3 | null = null;
  let barTargetYZ: [number, number] | null = null;
  let palmHints: Record<string, THREE.Vector3> | null = null;

  function solveLimbIK(
    chainName: string,
    target: THREE.Vector3,
    pole: THREE.Vector3,
    wristArg: number | boolean = 0,
    iter = 0
  ): THREE.Vector3 {
    const chain = chains[chainName];
    bones[chain.a].updateWorldMatrix(true, false);
    const rootPos = v3().setFromMatrixPosition(bones[chain.a].matrixWorld);
    modelPivot.worldToLocal(rootPos);

    const toTarget = v3().subVectors(target, rootPos);
    const dist = Math.max(0.09, Math.min(toTarget.length(), chain.u + chain.l - 0.004));
    toTarget.normalize();

    const bendDir = pole
      .clone()
      .addScaledVector(toTarget, -pole.dot(toTarget))
      .normalize();
    const cosAngle =
      (chain.u * chain.u + dist * dist - chain.l * chain.l) /
      (2 * chain.u * dist);
    const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));
    const upperDir = toTarget
      .clone()
      .multiplyScalar(cosAngle)
      .addScaledVector(bendDir, sinAngle);

    const midPos = rootPos.clone().addScaledVector(upperDir, chain.u);
    const endPos = rootPos.clone().addScaledVector(toTarget, dist);
    const lowerVec = v3().subVectors(endPos, midPos);
    const hingeAxis = v3().crossVectors(bendDir, toTarget);

    const qUpper = basisQuat(upperDir, hingeAxis).multiply(chain.iu);
    const qLower = basisQuat(lowerVec, hingeAxis).multiply(chain.il);

    setWorldQuat(chain.a, qUpper.clone().multiply(restQuats[chain.a]));
    setWorldQuat(chain.b, qLower.clone().multiply(restQuats[chain.b]));

    if (chainName.endsWith('arm')) {
      const side = chainName.slice(0, -3);
      if (wristArg === true) {
        const sgn = side === 'Left' ? 1 : -1;
        setWorldQuat(
          chain.c,
          basisQuat(v3(sgn * 0.12, 0, 1), v3(0, -1, 0))
            .multiply(chain.ih)
            .multiply(restQuats[chain.c])
        );
      } else {
        setWorldQuat(
          chain.c,
          new THREE.Quaternion()
            .setFromAxisAngle(hingeAxis.normalize(), Number(wristArg) * DEG)
            .multiply(qLower)
            .multiply(restQuats[chain.c])
        );
      }

      if (gripAxis && wristArg !== true) {
        const lowerDir = lowerVec.clone().normalize();
        const gAxis = gripAxis;
        const hb = handBasis[side];
        const curPalm = hb.w.clone().applyQuaternion(qLower);
        const handDown = lowerDir.clone().addScaledVector(gAxis, -lowerDir.dot(gAxis));
        if (handDown.length() < 0.35) {
          const rotDown = hb.d.clone().applyQuaternion(qLower);
          handDown.copy(rotDown).addScaledVector(gAxis, -rotDown.dot(gAxis));
        }
        handDown.normalize();

        const handedness = Math.sign(v3().crossVectors(hb.u, hb.d).dot(hb.w));
        const makeHandMat = (
          a: THREE.Vector3,
          b: THREE.Vector3,
          c: THREE.Vector3
        ) => new THREE.Matrix4().makeBasis(a.clone().multiplyScalar(handedness), b, c);

        let best: [number, THREE.Vector3, THREE.Vector3] | null = null;
        for (const sgn of [1, -1]) {
          const uVec = gAxis.clone().multiplyScalar(sgn);
          const wVec = v3().crossVectors(uVec, handDown).multiplyScalar(handedness);
          const dot = wVec.dot(palmHints?.[side] ?? curPalm);
          if (!best || dot > best[0]) best = [dot, uVec, wVec];
        }

        const restW = hb.w.clone().addScaledVector(hb.d, -hb.w.dot(hb.d)).normalize();
        const restU = v3().crossVectors(hb.d, restW).multiplyScalar(handedness);
        const targetQ = new THREE.Quaternion()
          .setFromRotationMatrix(makeHandMat(best![1], handDown, best![2]))
          .multiply(
            new THREE.Quaternion()
              .setFromRotationMatrix(makeHandMat(restU, hb.d, restW))
              .invert()
          );

        const twistQ = targetQ.clone().multiply(qLower.clone().invert());
        const twistVec = v3(twistQ.x, twistQ.y, twistQ.z);
        let twistAngle = 2 * Math.atan2(twistVec.dot(lowerDir), twistQ.w);
        if (twistAngle > Math.PI) twistAngle -= 2 * Math.PI;
        if (twistAngle < -Math.PI) twistAngle += 2 * Math.PI;

        setWorldQuat(
          chain.b,
          new THREE.Quaternion()
            .setFromAxisAngle(lowerDir, twistAngle * 0.5)
            .multiply(qLower)
            .multiply(restQuats[chain.b])
        );
        setWorldQuat(chain.c, targetQ.clone().multiply(restQuats[chain.c]));

        const gripPos = handGripCenter[side]
          .clone()
          .sub(restPos[chain.c])
          .applyQuaternion(targetQ)
          .add(endPos);
        gripPoints[side].copy(gripPos);

        if (barTargetYZ && iter < 2) {
          const adj = target.clone();
          adj.y += barTargetYZ[0] - gripPos.y;
          adj.z += barTargetYZ[1] - gripPos.z;
          return solveLimbIK(chainName, adj, pole, wristArg, iter + 1);
        }
      } else {
        gripPoints[side].copy(endPos).addScaledVector(lowerVec.normalize(), 0.075);
      }
      forearmDirs[side].copy(lowerVec);
    }
    return endPos;
  }

  function applyPose(pose: PoseKeyframe) {
    modelPivot.position.set(0, 0, 0);
    modelPivot.quaternion.identity();
    rootGroup.position.set(0, 0, 0);
    rootGroup.quaternion.identity();
    rootGroup.updateMatrixWorld(true);

    const hipPitch = pose.hp ?? pose.p;
    const twist = pose.tw ?? 0;
    const torsoQ = (pitch: number, yaw: number) =>
      axisQuat(X_AXIS, pitch).multiply(axisQuat(Y_AXIS, yaw));

    bones.Hips.parent!.updateWorldMatrix(true, false);
    const hipScale = Math.max(0, Math.min(1, pose.h[0] / 0.955));
    const hipWorld = v3(pose.hx ?? 0, pose.h[0] + hipOffsetY * hipScale, pose.h[1]);
    bones.Hips.position.copy(bones.Hips.parent!.worldToLocal(hipWorld.clone()));
    setWorldQuat('Hips', torsoQ(hipPitch, twist * 0.1).multiply(restQuats.Hips));

    spineNames.forEach((name, idx) => {
      const f = (idx + 1) / spineNames.length;
      setWorldQuat(
        name,
        torsoQ(
          hipPitch + (pose.p - hipPitch) * f,
          twist * (0.1 + 0.9 * f)
        ).multiply(restQuats[name])
      );
    });

    const neckPitch = pose.nk ?? 0;
    setWorldQuat(
      neckName,
      torsoQ(pose.p + neckPitch * 0.5, twist).multiply(restQuats[neckName])
    );
    setWorldQuat('Head', torsoQ(pose.p + neckPitch, twist).multiply(restQuats.Head));
    for (const extra of ['head_end', 'headfront', 'HeadTop_End']) {
      if (bones[extra]) worldQuats[extra] = restQuats[extra];
    }

    const upperTorsoQ = torsoQ(pose.p, twist);
    for (const side of ['Left', 'Right'] as const) {
      const sign = side === 'Left' ? 1 : -1;
      const isRight = side === 'Right';
      setWorldQuat(
        `${side}Shoulder`,
        upperTorsoQ
          .clone()
          .multiply(axisQuat(Z_AXIS, sign * (pose.shr ?? 0)))
          .multiply(restQuats[`${side}Shoulder`])
      );
      gltf.scene.updateMatrixWorld(true);

      const foot = (isRight && pose.fR) || pose.f;
      const knee = (isRight && pose.kR) || pose.k || [0.12, 0, 1];
      const footPitch =
        isRight && pose.ftR != null ? pose.ftR : (pose.ft ?? 0);

      solveLimbIK(
        `${side}leg`,
        v3(sign * foot[0], foot[1] + footOffsetY, foot[2]),
        v3(sign * knee[0], knee[1], knee[2])
      );

      const toeOut = pose.to ?? 6;
      setWorldQuat(
        `${side}Foot`,
        axisQuat(X_AXIS, footPitch)
          .multiply(axisQuat(Y_AXIS, sign * toeOut))
          .multiply(restQuats[`${side}Foot`])
      );
      setWorldQuat(
        `${side}ToeBase`,
        axisQuat(X_AXIS, Math.min(footPitch, pose.toe ?? footPitch))
          .multiply(axisQuat(Y_AXIS, sign * toeOut))
          .multiply(restQuats[`${side}ToeBase`])
      );

      const hand = (isRight && pose.aR) || pose.a;
      const elbow = (isRight && pose.epR) || pose.ep || [0.15, 0, -1];
      const elbowVec = v3(sign * elbow[0], elbow[1], elbow[2]);
      let handPos: THREE.Vector3;

      if (pose.rel) {
        const shoulderWorld = v3().setFromMatrixPosition(
          bones[`${side}Arm`].matrixWorld
        );
        handPos = v3(sign * hand[0], hand[1], hand[2])
          .applyQuaternion(upperTorsoQ)
          .add(shoulderWorld);
        elbowVec.applyQuaternion(upperTorsoQ);
      } else {
        handPos = v3(sign * hand[0], hand[1], hand[2]);
      }

      solveLimbIK(`${side}arm`, handPos, elbowVec, pose.wr ?? 0);
    }

    gltf.scene.updateMatrixWorld(true);
  }

  // For athlete model (rest T-pose), bake aRest in BASE_STANDING_POSE (A-pose)
  // so all 18 anatomical muscle regions align millimeter-for-millimeter with w.glb
  if (!isAnatomy) {
    applyPose(BASE_STANDING_POSE);
    rootGroup.updateMatrixWorld(true);

    for (const sm of highlightMeshes) {
      const geom = sm.geometry;
      const count = geom.attributes.position.count;
      const bakedRest = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        sm.getVertexPosition(i, tmpVec);
        tmpVec.applyMatrix4(sm.matrixWorld);
        bakedRest[i * 3] = tmpVec.x;
        bakedRest[i * 3 + 1] = tmpVec.y;
        bakedRest[i * 3 + 2] = tmpVec.z;
      }
      geom.setAttribute('aRest', new THREE.BufferAttribute(bakedRest, 3));

      const mat = sm.material as THREE.MeshStandardMaterial;
      primaryMaterial = mat;
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
attribute vec3 aRest;
varying vec3 vR;
varying vec3 vRN;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
vR = aRest;
vRN = normal;`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 vR;
varying vec3 vRN;
uniform float uSel, uHov, uT, uDim, uGr, uEf, uMap;
uniform float uLv[19];
uniform float uSec[4];
${MUSCLE_REGION_GLSL}`
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
 vec3 rn = normalize(vRN);
 float headMask = 1. - smoothstep(1.38, 1.43, vR.y);
 float hit = 0., sec = 0., hv = 0., lvS = 0.;
 if (headMask > .01) {
   for (int q = 0; q < ${isSmall ? 5 : 9}; q++) {
     float a = float(q) * 2.4;
     float rr = .008 * sqrt(float(q) / 8.);
     float g = region(vR.x + cos(a) * rr, vR.y + sin(a) * rr, vR.z + cos(a * 1.7) * rr * .6, rn.z);
     if (g > 0.) {
       if (abs(g - uSel) < .5) hit += 1.;
       if (abs(g - uHov) < .5) hv += 1.;
       for (int i = 0; i < 4; i++) {
         if (uSec[i] > 0. && abs(g - uSec[i]) < .5) { sec += 1.; break; }
       }
       lvS += uLv[int(g + .5)];
     }
   }
 }
 float nq = ${isSmall ? '5.' : '9.'};
 hit = (hit / nq) * headMask;
 sec = (sec / nq) * headMask;
 hv = (hv / nq) * headMask;
 lvS = (lvS / nq) * headMask;
 float pul = uEf < 0. ? .84 + .16 * sin(uT * 2.6) : .45 + .65 * uEf;
 if (uMap > .5) { hit = smoothstep(.0, .18, lvS) * headMask; sec = 0.; pul = .32 + .85 * lvS; }

 vec3 priCol = vec3(1.0, 0.03, 0.14);
 vec3 secCol = vec3(1.0, 0.34, 0.04);
 vec3 hovCol = vec3(1.0, 0.32, 0.24);
 vec3 baseCol = diffuseColor.rgb;
 float baseLum = clamp(dot(baseCol, vec3(.299, .587, .114)), .06, .92);
 float shade = 0.38 + baseLum * 0.94;

 diffuseColor.rgb = baseCol * mix(1.0, 0.80, uDim * headMask * (1. - hit) * (1. - sec * .5));
 float priMix = hit * mix(.66, .42 + .38 * min(1., pul), step(.5, uMap) + step(0., uEf) * (1. - step(.5, uMap)));
 diffuseColor.rgb = mix(diffuseColor.rgb, priCol * shade, priMix);
 diffuseColor.rgb = mix(diffuseColor.rgb, secCol * shade, sec * (1. - hit) * .46);
 diffuseColor.rgb = mix(diffuseColor.rgb, hovCol * shade, hv * (1. - hit) * .36);
 float glow = hit * pul;`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
 float fr = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.2);
 totalEmissiveRadiance += priCol * glow * (0.14 + 0.32 * fr) + secCol * sec * (1. - hit) * 0.09;`
          );
      };
      mat.customProgramCacheKey = () => `athlete-pbr-muscle-${isSmall ? 'sm' : 'lg'}`;
      mat.needsUpdate = true;
    }
  }

  // 3D Gym Props
  const propGroup = new THREE.Group();
  modelPivot.add(propGroup);

  const stdMat = (color: string, roughness = 0.45, metalness = 0.1) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const chromeMat = stdMat('#c9ccd2', 0.28, 0.9);
  const rubberMat = stdMat('#1c1d20', 0.7);
  const trimMat = stdMat('#d9d9de', 0.5);
  const plateMat = stdMat('#232326', 0.6);
  const accentMat = stdMat('#ff375f', 0.5);
  const padMat = stdMat('#26282d', 0.75);
  const frameMat = stdMat('#3a3c42', 0.8);

  const makeCyl = (r: number, len: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), mat);
    m.rotation.z = Math.PI / 2;
    return m;
  };
  const makeBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  };
  const makeDumbbell = () => {
    const grp = new THREE.Group();
    grp.add(makeCyl(0.013, 0.16, chromeMat));
    for (const s of [-1, 1]) {
      const bell = makeCyl(0.048, 0.05, rubberMat);
      bell.position.x = s * 0.082;
      const cap = makeCyl(0.04, 0.012, trimMat);
      cap.position.x = s * 0.112;
      grp.add(bell, cap);
    }
    return grp;
  };
  const makeBarbell = (length = 1.5, withPlates = true) => {
    const grp = new THREE.Group();
    grp.add(makeCyl(0.013, length, chromeMat));
    if (withPlates) {
      for (const s of [-1, 1]) {
        const plates: Array<[number, number, THREE.Material, number]> = [
          [0.165, 0.03, plateMat, 0.52],
          [0.13, 0.028, accentMat, 0.552],
          [0.1, 0.024, trimMat, 0.58],
        ];
        for (const [rad, w, mat, offset] of plates) {
          const plate = makeCyl(rad, w, mat);
          plate.position.x = s * offset;
          const hub = makeCyl(rad * 0.42, w + 0.006, chromeMat);
          hub.position.x = s * offset;
          grp.add(plate, hub);
        }
      }
    }
    return grp;
  };
  const makeCableLine = () =>
    new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 8), chromeMat);
  const positionCable = (
    meshObj: THREE.Mesh,
    start: THREE.Vector3,
    end: THREE.Vector3
  ) => {
    meshObj.position.copy(start).add(end).multiplyScalar(0.5);
    meshObj.scale.y = start.distanceTo(end);
    meshObj.quaternion.setFromUnitVectors(
      Y_AXIS,
      v3().subVectors(end, start).normalize()
    );
  };

  let targetGripInfluence = 0.16;
  let propUpdaters: Array<() => void> = [];
  let activeMove: (MoveSpec & { nm?: string; st?: boolean }) | null = null;
  let moveTime = 0;
  let isPaused = false;

  function setupProps(spec: MoveSpec | null) {
    propGroup.clear();
    propUpdaters = [];
    const propStr = (spec?.prop ?? []).join('|');
    gripAxis = spec?.cup
      ? Y_AXIS
      : /db z|left z/.test(propStr)
        ? Z_AXIS
        : /db|bar|rig|cable/.test(propStr) && spec?.grip !== 0
          ? X_AXIS
          : null;

    const rigMatch = propStr.match(/rig ([\d.]+) ([\d.-]+)/);
    barTargetYZ =
      rigMatch && spec?.grip !== 0 ? [+rigMatch[1], +rigMatch[2]] : null;

    palmHints = spec?.palm
      ? {
          Left: v3(...spec.palm),
          Right: v3(-spec.palm[0], spec.palm[1], spec.palm[2]),
        }
      : null;

    targetGripInfluence = spec?.cup
      ? 0.8
      : gripAxis || /back/.test(propStr)
        ? 1
        : spec && spec.A.wr === true
          ? 0
          : 0.16;

    for (const def of spec?.prop ?? []) {
      const [kind, ...args] = def.split(' ');
      const nums = args.map(Number);

      if (kind === 'db') {
        const leftDb = makeDumbbell();
        const rightDb = makeDumbbell();
        propGroup.add(leftDb, rightDb);
        const orient = args[0] || 'x';
        if (orient === 'z') leftDb.rotation.y = rightDb.rotation.y = Math.PI / 2;
        if (orient === 'y') leftDb.rotation.z = rightDb.rotation.z = Math.PI / 2;
        propUpdaters.push(() => {
          leftDb.position.copy(gripPoints.Left);
          rightDb.position.copy(gripPoints.Right);
        });
      } else if (kind === 'one') {
        const db = makeDumbbell();
        if (args[0] === 'y') db.rotation.z = Math.PI / 2;
        propGroup.add(db);
        propUpdaters.push(() => {
          db.position.copy(gripPoints.Left).add(gripPoints.Right).multiplyScalar(0.5);
        });
      } else if (kind === 'left') {
        const db = makeDumbbell();
        if (args[0] === 'z') db.rotation.y = Math.PI / 2;
        propGroup.add(db);
        propUpdaters.push(() => {
          db.position.copy(gripPoints.Left);
        });
      } else if (kind === 'bar') {
        const bar = makeBarbell();
        propGroup.add(bar);
        propUpdaters.push(() => {
          bar.position.copy(gripPoints.Left).add(gripPoints.Right).multiplyScalar(0.5);
        });
      } else if (kind === 'back') {
        const bar = makeBarbell();
        propGroup.add(bar);
        propUpdaters.push(() => {
          const neckPos = v3().setFromMatrixPosition(bones[neckName].matrixWorld);
          const off = v3(0, -0.02, -0.095).applyQuaternion(
            worldQuats[upperSpineName]
              .clone()
              .multiply(restQuats[upperSpineName].clone().invert())
          );
          bar.position.copy(neckPos).add(off);
        });
      } else if (kind === 'hip') {
        const bar = makeBarbell();
        propGroup.add(bar);
        propUpdaters.push(() => {
          const hipPos = v3().setFromMatrixPosition(bones.Hips.matrixWorld);
          const off = v3(0, -0.05, 0.135).applyQuaternion(
            worldQuats.Hips.clone().multiply(restQuats.Hips.clone().invert())
          );
          bar.position.copy(hipPos).add(off);
        });
      } else if (kind === 'box') {
        propGroup.add(
          makeBox(
            nums[0],
            nums[1],
            nums[2],
            args[6] === 'w' ? frameMat : padMat,
            nums[3],
            nums[4],
            nums[5]
          )
        );
      } else if (kind === 'bench') {
        const [bh, bz, blen] = nums;
        propGroup.add(
          makeBox(0.3, 0.07, blen, padMat, 0, bh - 0.035, bz),
          makeBox(0.05, bh - 0.07, 0.05, chromeMat, 0, (bh - 0.07) / 2, bz - blen * 0.36),
          makeBox(0.05, bh - 0.07, 0.05, chromeMat, 0, (bh - 0.07) / 2, bz + blen * 0.36),
          makeBox(0.36, 0.03, 0.05, chromeMat, 0, 0.015, bz - blen * 0.36),
          makeBox(0.36, 0.03, 0.05, chromeMat, 0, 0.015, bz + blen * 0.36)
        );
      } else if (kind === 'rig') {
        const bar = makeCyl(0.016, 1.3, chromeMat);
        bar.position.set(0, nums[0], nums[1]);
        propGroup.add(
          bar,
          makeBox(0.05, nums[0] + 0.05, 0.05, frameMat, 0.66, (nums[0] + 0.05) / 2, nums[1]),
          makeBox(0.05, nums[0] + 0.05, 0.05, frameMat, -0.66, (nums[0] + 0.05) / 2, nums[1])
        );
      } else if (kind === 'cable') {
        const line = makeCableLine();
        const handle = makeCyl(0.013, nums[3] || 0.42, chromeMat);
        propGroup.add(line, handle);
        const anchor = v3(nums[0], nums[1], nums[2]);
        propUpdaters.push(() => {
          handle.position
            .copy(gripPoints.Left)
            .add(gripPoints.Right)
            .multiplyScalar(0.5);
          positionCable(line, anchor, handle.position);
        });
      } else if (kind === 'sled') {
        const sled = makeBox(0.62, 0.05, 0.5, frameMat);
        sled.rotation.x = 1.1;
        propGroup.add(sled);
        propUpdaters.push(() => {
          const lf = v3().setFromMatrixPosition(bones.LeftFoot.matrixWorld);
          const rf = v3().setFromMatrixPosition(bones.RightFoot.matrixWorld);
          sled.position.copy(lf).add(rf).multiplyScalar(0.5).add(v3(0, 0.16, 0.13));
        });
      } else if (kind === 'roll') {
        const roll = makeCyl(0.045, 0.36, padMat);
        propGroup.add(roll);
        propUpdaters.push(() => {
          const lf = v3().setFromMatrixPosition(bones.LeftFoot.matrixWorld);
          const rf = v3().setFromMatrixPosition(bones.RightFoot.matrixWorld);
          roll.position.copy(lf).add(rf).multiplyScalar(0.5).add(v3(0, nums[0], nums[1]));
        });
      }
    }

    propGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  // Camera & framing state
  const camState: FigureCameraState = {
    yaw: -0.42,
    ty: -0.42,
    cz: 0,
    tcz: 0,
    free: 1,
    tox: 0,
    rt: 70,
    rb: 100,
    zoom: 1,
    tz: 1,
    cy: 0.86,
    tcy: 0.86,
    dist: 5.4,
    tdist: 5.4,
    pitch: 0.05,
    tp: 0.05,
    spin: true,
    ox: 0,
  };

  let viewW = 1;
  let viewH = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      viewW = rect.width;
      viewH = rect.height;
      renderer.setSize(viewW, viewH, false);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
    }
  }
  resize();

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  let progress: FigureProgress = {
    u: 0,
    k: 0,
    n: 0,
    dir: '',
    isStatic: false,
  };
  let lastFrame = performance.now();
  let isVisible = true;
  let frameCb: (() => void) | null = null;
  let disposed = false;
  let rafId = 0;

  const intersectionObserver = new IntersectionObserver((entries) => {
    if (entries[0]) isVisible = entries[0].isIntersecting;
  });
  intersectionObserver.observe(canvas);

  function draw(now: number, snap = false) {
    if (disposed) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    (uniforms.uT.value as number) += dt;

    if (activeMove) {
      if (!isPaused) moveTime += dt;
      const dur = activeMove.d || 3;
      const u = (moveTime % dur) / dur;
      const k =
        u < 0.1
          ? 0
          : u < 0.46
            ? smoothstep01((u - 0.1) / 0.36)
            : u < 0.58
              ? 1
              : u < 0.96
                ? 1 - smoothstep01((u - 0.58) / 0.38)
                : 0;
      const poseA = activeMove.A;
      const poseB =
        activeMove.alt && Math.floor(moveTime / dur) % 2
          ? activeMove.alt
          : activeMove.B;
      applyPose(blendPoses(poseA, poseB, k));

      if (activeMove.g) {
        const g = activeMove.g;
        modelPivot.rotation.set(g[0] * DEG, g[1] * DEG, g[2] * DEG);
        modelPivot.position.set(g[3], g[4], g[5]);
      }

      for (const fn of propUpdaters) fn();

      const eccFirst = ECCENTRIC_FIRST_MOVES.has(activeMove.nm || '');
      const phase =
        u < 0.1 ? 0 : u < 0.46 ? 1 : u < 0.58 ? 0.6 : u < 0.96 ? -1 : 0;
      uniforms.uEf.value = activeMove.st
        ? 1
        : Math.max(
            0,
            phase === 0
              ? 0.3
              : phase === 0.6
                ? 0.85
                : (phase === 1) !== eccFirst
                  ? 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1))
                  : 0.38
          );

      progress = {
        u,
        k,
        n: Math.floor(moveTime / dur),
        dir:
          phase === 1
            ? eccFirst
              ? 'down'
              : 'up'
            : phase === -1
              ? eccFirst
                ? 'up'
                : 'down'
              : '',
        isStatic: Boolean(activeMove.st),
      };
    } else {
      uniforms.uEf.value = -1;
      const breath = Math.sin((uniforms.uT.value as number) * 1.5) * 0.5 + 0.5;
      applyPose(
        blendPoses(
          BASE_STANDING_POSE,
          {
            ...BASE_STANDING_POSE,
            p: -1.2,
            shr: 1.6,
            h: [BASE_STANDING_POSE.h[0] + 0.002, BASE_STANDING_POSE.h[1]],
          },
          isPaused ? 0 : breath
        )
      );
    }

    const targetFlex =
      camState.fx != null
        ? camState.fx
        : (uniforms.uMap.value as number) > 0.5
          ? 0
          : activeMove
            ? Math.pow(uniforms.uEf.value as number, 1.25)
            : (uniforms.uSel.value as number)
              ? 0.3 + 0.3 * Math.sin((uniforms.uT.value as number) * 2.1)
              : 0;
    uniforms.uFx.value =
      (uniforms.uFx.value as number) +
      (targetFlex - (uniforms.uFx.value as number)) *
        (snap ? 1 : Math.min(1, dt * 8));

    if (anatomySkinnedMesh?.morphTargetInfluences) {
      anatomySkinnedMesh.morphTargetInfluences[0] +=
        (targetGripInfluence - anatomySkinnedMesh.morphTargetInfluences[0]) *
        (snap ? 1 : Math.min(1, dt * 9));
    }
    if (!isAnatomy && fingerCurlBones.length > 0) {
      // Smooth articulated finger grip curling
      currentGripInfluence +=
        (targetGripInfluence - currentGripInfluence) *
        (snap ? 1 : Math.min(1, dt * 9));
      for (const fc of fingerCurlBones) {
        fc.bone.quaternion
          .copy(fc.rest)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              fc.axis,
              fc.angle * currentGripInfluence
            )
          );
      }
    }
    if (!isAnatomy && faceMeshes.length > 0) {
      // Subtle natural periodic eye blink synchronized across Body & Lashes
      const tSec = uniforms.uT.value as number;
      const blinkCycle = tSec % 4.4;
      const blinkVal =
        !snap && blinkCycle > 4.22
          ? Math.sin(((blinkCycle - 4.22) / 0.18) * Math.PI)
          : 0;
      for (const fm of faceMeshes) {
        const dict = fm.morphTargetDictionary!;
        const inf = fm.morphTargetInfluences!;
        if (dict.blink_l !== undefined) inf[dict.blink_l] = blinkVal;
        if (dict.blink_r !== undefined) inf[dict.blink_r] = blinkVal;
        if (dict.eyeBlinkLeft !== undefined) inf[dict.eyeBlinkLeft] = blinkVal;
        if (dict.eyeBlinkRight !== undefined) inf[dict.eyeBlinkRight] = blinkVal;
      }
    }

    if (camState.spin && !isPaused && !camState.drag) {
      camState.ty += dt * 0.28;
    }

    const damp = 1 - Math.exp(-dt * 7);
    camState.yaw += (camState.ty - camState.yaw) * damp;
    camState.zoom += (camState.tz - camState.zoom) * damp;
    camState.cy += (camState.tcy - camState.cy) * damp;
    camState.dist += (camState.tdist - camState.dist) * damp;
    camState.cz += (camState.tcz - camState.cz) * damp;
    camState.ox += (camState.tox - camState.ox) * damp;
    camState.pitch += (camState.tp - camState.pitch) * damp;

    const freeVert = Math.max(0.35, (viewH - camState.rt - camState.rb) / viewH);
    const fovTan = Math.tan(12 * DEG) * 2;
    camState.fv = freeVert;
    camState.oy = (camState.rb - camState.rt) / 2 / viewH;

    if (camState.span) {
      camState.tdist = Math.max(
        (camState.span[1] * 1.12) / fovTan / (camState.fv || 1),
        (camState.span[0] * 1.1) / fovTan / (camera.aspect * camState.free),
        2.6
      );
    } else {
      camState.tdist = Math.max(
        1.86 / fovTan / freeVert,
        1.02 / fovTan / (camera.aspect * camState.free)
      );
    }

    const camDist = camState.dist / camState.zoom;
    camera.position.set(
      Math.sin(camState.yaw) * Math.cos(camState.pitch) * camDist,
      camState.cy + Math.sin(camState.pitch) * camDist,
      camState.cz + Math.cos(camState.yaw) * Math.cos(camState.pitch) * camDist
    );
    camera.lookAt(0, camState.cy, camState.cz);
    floorAo.position.z = camState.cz;
    camera.setViewOffset(
      viewW,
      viewH,
      -camState.ox * viewW,
      (camState.oy || 0) * viewH,
      viewW,
      viewH
    );
    lightRig.rotation.y = camState.yaw;

    floorAo.position.x = 0;
    floorAo.scale.setScalar(activeMove ? 1.5 : 1);
    renderer.render(scene, camera);
    frameCb?.();
  }

  let frameSamples = 0;
  let frameAccumMs = 0;
  const checkAdaptivePerf = (dtMs: number) => {
    if (dtMs > 120) return;
    frameAccumMs += dtMs;
    if (++frameSamples < 45) return;
    const avg = frameAccumMs / frameSamples;
    frameSamples = 0;
    frameAccumMs = 0;
    if (avg > 37 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio * 0.8);
      renderer.setPixelRatio(pixelRatio);
      resize();
    } else if (avg > 55 && keyLight.castShadow) {
      keyLight.castShadow = false;
    }
  };

  const loop = (now: number) => {
    if (disposed) return;
    if (isVisible && !document.hidden) {
      checkAdaptivePerf(now - lastFrame);
      draw(now);
    } else {
      lastFrame = now;
    }
    rafId = requestAnimationFrame(loop);
  };
  if (!options.manual) {
    rafId = requestAnimationFrame(loop);
  }

  // Raycast muscle picker
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function pick(clientX: number, clientY: number): number {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return 0;
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2
    );
    raycaster.setFromCamera(pointerNdc, camera);
    for (const sm of highlightMeshes) sm.computeBoundingSphere();
    const hit = raycaster.intersectObjects(highlightMeshes, false)[0];
    if (!hit || !hit.face) return 0;

    const hitMesh = hit.object as THREE.SkinnedMesh;
    const restAttr = hitMesh.geometry.attributes.aRest;
    const nrmAttr = hitMesh.geometry.attributes.normal;
    if (!restAttr || !nrmAttr) return 0;

    const pos = v3();
    const nrm = v3();
    const bary = hit.barycoord ?? v3(1 / 3, 1 / 3, 1 / 3);

    [hit.face.a, hit.face.b, hit.face.c].forEach((idx, i) => {
      const w = bary.getComponent(i);
      pos.addScaledVector(v3().fromBufferAttribute(restAttr, idx), w);
      nrm.addScaledVector(v3().fromBufferAttribute(nrmAttr, idx), w);
    });

    return classifyMuscleRegion(pos.x, pos.y, pos.z, nrm.normalize().z);
  }

  // Drag / hover / tap handlers
  let lastX = 0;
  let lastY = 0;
  let dragDist = 0;

  const onPointerDown = (e: PointerEvent) => {
    camState.drag = true;
    dragDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!camState.drag) {
      if (e.pointerType === 'mouse' && options.hover) {
        const hit = pick(e.clientX, e.clientY);
        uniforms.uHov.value = hit;
        options.hover(hit as MuscleId | 0, e);
      }
      return;
    }
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist += Math.abs(dx) + Math.abs(dy);
    if (dragDist > 5) {
      camState.spin = false;
      options.drag?.();
    }
    camState.ty -= dx * 0.0085;
    camState.yaw -= dx * 0.0085;
    camState.tp = Math.max(-0.12, Math.min(0.75, camState.tp + dy * 0.003));
  };

  const onPointerUp = (e: PointerEvent) => {
    if (camState.drag) {
      camState.drag = false;
      if (dragDist <= 5 && e.type === 'pointerup') {
        const hit = pick(e.clientX, e.clientY);
        if (hit && options.pick) options.pick(hit as MuscleId);
      }
    }
  };

  const onPointerLeave = () => {
    uniforms.uHov.value = 0;
    options.hover?.(0);
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);

  async function loadHdTextures(colorUrl: string, heightUrl: string) {
    if (disposed || !anatomyMaterial || !anatomyOriginalMap) return;
    const texLoader = new THREE.TextureLoader();
    const prep = (tex: THREE.Texture, isColor: boolean) => {
      tex.flipY = false;
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = anatomyOriginalMap!.wrapS;
      tex.wrapT = anatomyOriginalMap!.wrapT;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      renderer.initTexture(tex);
      return tex;
    };
    const [colTex, hgtTex] = await Promise.all([
      texLoader.loadAsync(colorUrl),
      texLoader.loadAsync(heightUrl),
    ]);
    if (disposed || !anatomyMaterial) {
      colTex.dispose();
      hgtTex.dispose();
      return;
    }
    const prevMap = anatomyMaterial.map;
    const prevBump = anatomyMaterial.bumpMap;
    anatomyMaterial.map = prep(colTex, true);
    anatomyMaterial.bumpMap = prep(hgtTex, false);
    anatomyMaterial.needsUpdate = true;
    prevMap?.dispose();
    prevBump?.dispose();
  }

  return {
    camera: camState,
    renderer,
    material: primaryMaterial,
    loadHdTextures,
    zoom(level: number, muscleId = 0) {
      camState.tz = Math.max(0.8, Math.min(isSmall ? 3.4 : 4, level));
      options.zoomed?.(camState.tz > 1.2);
      if (!activeMove) {
        camState.tcy =
          0.86 +
          ((MUSCLE_FOCUS_Y[muscleId] || 0.86) - 0.86) *
            Math.max(0, Math.min(1, (camState.tz - 1) / 0.9));
      }
    },
    setGreyscale(enabled: boolean) {
      uniforms.uGr.value = enabled ? 1 : 0;
    },
    draw,
    pick,
    resize,
    select(muscleId: number, secondary: number[] = []) {
      uniforms.uMap.value = 0;
      uniforms.uSel.value = muscleId;
      uniforms.uDim.value = muscleId ? 1 : 0;
      uniforms.uSec.value = [0, 1, 2, 3].map((i) => secondary[i] || 0);
    },
    play(moveKey: string | null) {
      activeMove = moveKey && MOVE_SPECS[moveKey] ? { ...MOVE_SPECS[moveKey] } : null;
      if (activeMove && moveKey) {
        activeMove.nm = moveKey;
        activeMove.st = /plank|side|wallsit|hangst/.test(moveKey);
      }
      moveTime = 0;
      modelPivot.position.set(0, 0, 0);
      modelPivot.rotation.set(0, 0, 0);
      setupProps(activeMove);

      if (activeMove) {
        const camDef = activeMove.cam || [-55, 0.75, 4.6, 0.1];
        camState.spin = false;
        camState.ty = shortestYaw(camState.yaw, camDef[0] * DEG);

        const yawRad = camDef[0] * DEG;
        const minB = [9, 9];
        const maxB = [-9, -9];

        for (const pose of [activeMove.A, activeMove.B]) {
          applyPose(pose);
          if (activeMove.g) {
            const g = activeMove.g;
            modelPivot.rotation.set(g[0] * DEG, g[1] * DEG, g[2] * DEG);
            modelPivot.position.set(g[3], g[4], g[5]);
          }
          rootGroup.updateMatrixWorld(true);
          for (const bn of [
            'Head',
            'LeftFoot',
            'RightFoot',
            'LeftHand',
            'RightHand',
            'Hips',
          ]) {
            bones[bn].getWorldPosition(tmpVec);
            const horiz =
              tmpVec.z * Math.sin(yawRad) * -1 + tmpVec.x * Math.cos(yawRad);
            minB[0] = Math.min(minB[0], horiz);
            maxB[0] = Math.max(maxB[0], horiz);
            minB[1] = Math.min(minB[1], tmpVec.y);
            const topPad =
              bn === 'Head'
                ? 0.22
                : /Hand/.test(bn) && activeMove.prop?.length
                  ? 0.16
                  : 0;
            maxB[1] = Math.max(maxB[1], tmpVec.y + topPad);
          }
        }

        const hasBar = /bar|back|hip|rig/.test((activeMove.prop || []).join());
        camState.tcz = (minB[0] + maxB[0]) / 2 / (-Math.sin(yawRad) || 1);
        if (Math.abs(Math.sin(yawRad)) < 0.5) camState.tcz = 0;
        camState.tcy = (minB[1] + maxB[1]) / 2;
        camState.span = [
          Math.max(maxB[0] - minB[0] + 0.34, hasBar ? 1.35 : 0.8),
          maxB[1] - minB[1] + 0.28,
        ];
        camState.tdist = 0;
        camState.tp = camDef[3] ?? 0.1;
      } else {
        camState.tcz = 0;
        camState.span = null;
        if (camState.tz < 1.05) camState.tcy = 0.86;
        camState.tdist = 0;
        camState.tp = 0.04;
      }
    },
    viewAngle(degrees: number) {
      camState.spin = false;
      camState.ty = shortestYaw(camState.yaw, degrees * DEG);
    },
    pause(paused: boolean) {
      isPaused = paused;
    },
    setTime(seconds: number) {
      moveTime = seconds;
    },
    setHeatmap(levels: Record<number, number> | null) {
      uniforms.uMap.value = levels ? 1 : 0;
      if (levels) {
        uniforms.uLv.value = Array.from({ length: 19 }, (_, idx) => levels[idx] || 0);
        uniforms.uDim.value = 0;
      }
    },
    onFrame(cb: (() => void) | null) {
      frameCb = cb;
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      envTarget.dispose();
      pmrem.dispose();
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.normalMap?.dispose();
            std.roughnessMap?.dispose();
            std.metalnessMap?.dispose();
            std.aoMap?.dispose();
            mat?.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
    get progress() {
      return progress;
    },
    get moveTime() {
      return moveTime;
    },
    get activeMove() {
      return activeMove;
    },
  };
}
