import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FormLabLibrary,
  type BinaryAsset,
  type BinaryHeader,
  type FormLabSex,
  type FramingSpec,
} from './asset';
import { computeMistakeSpot, computeMusclePaint } from './paint';
import { RetargetedGlbAvatar, type GlbAvatarKind } from './retargetGlb';
import { DeformedSkin, type FormWeights } from './skin';

export type { FormLabSex } from './asset';
export type PlayerModelId = 'athlete' | 'anatomy' | 'lab-f' | 'lab-m';

export interface FormMistake {
  id: string;
  label: string;
  region: string;
}

export interface FormLabPlayerOptions {
  dataUrl: string;
  accent?: THREE.ColorRepresentation;
  background?: THREE.ColorRepresentation | null;
  onFrame?: (frame: number, total: number) => void;
  onMusclePick?: (muscleIndex: number) => void;
}

const FOV = 6;
const GOOD_TINT = 0x34d399;
const MISTAKE_TINT = 0xff4b6e;
const STEEL_COLORS = [0xd4dcde, 0xbac1c2];
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface CameraView {
  target: THREE.Vector3;
  from: THREE.Vector3;
  distance: number;
}

interface LoadedClip {
  id: string;
  sex: FormLabSex;
  skin: DeformedSkin;
  group: THREE.Group;
  figure: THREE.Mesh;
  body: THREE.BufferGeometry;
  props: [joint: number | null, object: THREE.Object3D][];
  parts: THREE.Mesh[];
  rigid: THREE.Mesh[];
}

const upAxis = new THREE.Vector3(0, 1, 0);
const segHead = new THREE.Vector3();
const segTail = new THREE.Vector3();

function buildEquipmentMesh(asset: BinaryAsset<BinaryHeader>) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(asset.floats('positions'), 3)
  );
  geometry.setAttribute(
    'normal',
    new THREE.BufferAttribute(asset.floats('normals'), 3)
  );
  geometry.setIndex(
    new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1)
  );
  let start = 0;
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i);
    start += asset.header.counts[i];
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.56,
      metalness: STEEL_COLORS.includes(color) ? 0.25 : 0.05,
      side: THREE.DoubleSide,
    });
  });
  return new THREE.Mesh(geometry, materials);
}

function buildPrimitiveMesh([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0
      ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
      : shape === 1
        ? new THREE.BoxGeometry()
        : new THREE.SphereGeometry(0.5, 24, 16);
  const roughness = STEEL_COLORS.includes(color) ? 0.34 : 0.68;
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness })
  );
  mesh.scale.set(width, 1, depth);
  return mesh;
}

function stretchBetween(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  segTail.set(ends[at], ends[at + 1], ends[at + 2]);
  segHead.set(ends[at + 3], ends[at + 4], ends[at + 5]);
  const length = segTail.distanceTo(segHead);
  mesh.visible = length > 0.0001;
  if (!mesh.visible) return;
  mesh.position.lerpVectors(segTail, segHead, 0.5);
  mesh.scale.y = length;
  mesh.quaternion.setFromUnitVectors(
    upAxis,
    segHead.sub(segTail).divideScalar(length)
  );
}

function placeRigid(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i], at[i + 1], at[i + 2]);
  mesh.quaternion
    .set(at[i + 3], at[i + 4], at[i + 5], at[i + 6])
    .normalize();
}

function buildWaterSurface(height: number) {
  const water = new THREE.MeshStandardMaterial({
    color: 0x4aa3d8,
    roughness: 0.15,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height;
  mesh.renderOrder = 5;
  return mesh;
}

function buildFloorShadows(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8];
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity * 0.9})`);
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 512, 512);
  }
  const map = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** Interactive 3D biomechanics & Good-vs-Mistake form player for Form Lab. */
export class FormLabPlayer {
  readonly library: FormLabLibrary;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private readonly controls: OrbitControls;
  private readonly resizeObs: ResizeObserver;
  private readonly paint = {
    tint: { value: new THREE.Color() },
    bias: { value: 0 },
    gain: { value: 0 },
    most: { value: 0 },
  };
  private readonly accent = new THREE.Color();
  private readonly skins = new Map<FormLabSex, Promise<THREE.Texture>>();
  private readonly glbAvatars = new Map<
    GlbAvatarKind,
    Promise<RetargetedGlbAvatar>
  >();
  private readonly envTarget: THREE.WebGLRenderTarget;
  private activeModel: PlayerModelId = 'athlete';
  private activeGlb: RetargetedGlbAvatar | null = null;
  private glbHighlightPrimary = 0;
  private glbHighlightSecondary: number[] = [];
  private loaded: LoadedClip | null = null;
  private request: AbortController | null = null;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private running = true;
  private disposed = false;
  private weights: FormWeights = { good: 1 };
  private blendAnim: { from: FormWeights; to: string; time: number } | null =
    null;
  private camAnim: { from: CameraView; to: CameraView; time: number } | null =
    null;
  private homeView: CameraView | null = null;
  private opacity: number[] = [];
  private selectedMuscle = 0;
  private activeMistake: FormMistake | null = null;
  private showingWrong = false;
  speed = 1;

  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerUp: (e: PointerEvent) => void;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: FormLabPlayerOptions
  ) {
    this.library = new FormLabLibrary(options.dataUrl.replace(/\/$/, ''));
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.52;
    this.setColors(options.accent ?? 0xff4b6e, options.background ?? null);

    // Obsidian studio lighting rig matching the hero aesthetic
    this.scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x26293d, 1.45));
    const keyLight = new THREE.DirectionalLight(0xfff5ee, 2.2);
    keyLight.position.set(-2.5, 5, 3.5);
    const rimLight = new THREE.DirectionalLight(0xb9c6ff, 1.05);
    rimLight.position.set(2.2, 2.5, -3.2);
    const fillLight = new THREE.DirectionalLight(0xffd0c4, 0.52);
    fillLight.position.set(1.5, 0.5, 2.5);
    this.scene.add(keyLight, rimLight, fillLight);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotateSpeed = 0.9;
    this.controls.addEventListener('start', () => {
      this.camAnim = null;
      this.controls.autoRotate = false;
    });
    this.controls.addEventListener('change', () => this.wake());

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);

    let down = [0, 0];
    this.onPointerDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    this.onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
        this.pickMuscle(e);
      }
    };
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
  }

  get frame(): number {
    return Math.floor(this.clock);
  }

  get frames(): number {
    return this.loaded?.skin.frames ?? 0;
  }

  get fps(): number {
    return this.loaded?.skin.clip.header.fps ?? 30;
  }

  async load(
    id: string,
    modelOrSex: PlayerModelId | FormLabSex,
    shares: number[] = [],
    highlight?: { primary: number; secondary: number[] }
  ) {
    if (this.disposed) return false;
    const model: PlayerModelId =
      modelOrSex === 'male'
        ? 'lab-m'
        : modelOrSex === 'female'
          ? 'lab-f'
          : modelOrSex;
    const sex: FormLabSex = model === 'lab-m' ? 'male' : 'female';
    this.activeModel = model;
    if (highlight) {
      this.glbHighlightPrimary = highlight.primary;
      this.glbHighlightSecondary = highlight.secondary;
    }

    // Fast path: same clip ID & same underlying sex clip -> just hot-swap avatar!
    if (this.loaded && this.loaded.id === id && this.loaded.sex === sex) {
      this.opacity = shares.map((o) => 0.8 * o);
      await this.attachActiveAvatar();
      this.drawPose();
      this.repaint();
      this.wake();
      return true;
    }

    const prevSameClip = this.loaded?.id === id;
    const prevClock = prevSameClip ? this.clock : 0;
    const prevMistake = prevSameClip ? this.activeMistake : null;
    const prevWrong = prevSameClip ? this.showingWrong : false;
    const prevSelectedMuscle = prevSameClip ? this.selectedMuscle : 0;

    this.request?.abort();
    const request = (this.request = new AbortController());
    const clip = await this.library.clip(id, sex, request.signal);
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header;
    const glbPromise =
      model === 'athlete' || model === 'anatomy'
        ? this.loadGlbAvatar(model)
        : Promise.resolve(null);
    const [bones, moving, fixed, texture, glbAvatar, ...machines] =
      await Promise.all([
        this.library.rig(rig),
        prop ? this.library.equipment(prop) : null,
        stationary ? this.library.equipment(stationary) : null,
        this.loadSkinTexture(sex),
        glbPromise,
        ...[...pieces.map(([name]) => name), ...rigid].map((name) =>
          this.library.equipment(name)
        ),
      ]);
    if (request.signal.aborted || this.disposed) return false;

    const skin = new DeformedSkin(clip, bones);
    this.clearLoaded();

    const group = new THREE.Group();
    const body = new THREE.BufferGeometry();
    const count = skin.weld.length;
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['paint', 1],
    ] as const) {
      body.setAttribute(
        name,
        new THREE.BufferAttribute(new Float32Array(count * size), size)
      );
    }
    body.setAttribute(
      'uv',
      new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true)
    );
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1));
    const figure = new THREE.Mesh(body, this.createSkinMaterial(texture));
    figure.frustumCulled = false;
    figure.visible = !glbAvatar;
    group.add(figure);

    this.activeGlb = glbAvatar;
    if (glbAvatar) {
      group.add(glbAvatar.root);
    }

    if (fixed) group.add(buildEquipmentMesh(fixed));
    const props: LoadedClip['props'] = [];
    if (moving) {
      const mesh = buildEquipmentMesh(moving);
      const joints = skin.propJoints.length ? skin.propJoints : [null];
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]));
      group.add(...props.map(([, obj]) => obj));
    }

    const parts: THREE.Mesh[] = [];
    for (const part of clip.header.parts ?? []) {
      const mesh = buildPrimitiveMesh(part);
      group.add(mesh);
      if (part.length === 4) parts.push(mesh);
      else stretchBetween(mesh, part, 4);
    }

    machines.forEach((asset, i) => {
      const mesh = buildEquipmentMesh(asset);
      if (i < pieces.length) placeRigid(mesh, pieces[i].slice(1) as number[], 0);
      group.add(mesh);
    });
    const turning = rigid.length
      ? (group.children.slice(-rigid.length) as THREE.Mesh[])
      : [];
    if (clip.header.water) group.add(buildWaterSurface(clip.header.water));
    if (clip.header.shadows && !clip.header.water) {
      group.add(buildFloorShadows(clip.header.shadows));
    }

    this.scene.add(group);
    this.loaded = { id, sex, skin, group, figure, body, props, parts, rigid: turning };

    this.clock = prevSameClip ? prevClock % Math.max(1, skin.frames) : 0;
    this.last = 0;
    this.activeMistake = prevMistake;
    this.showingWrong = prevWrong;
    this.weights =
      prevMistake && prevWrong ? { [prevMistake.id]: 1 } : { good: 1 };
    this.blendAnim = null;
    this.camAnim = null;
    this.selectedMuscle = prevSelectedMuscle;
    this.opacity = shares.map((o) => 0.8 * o);
    this.homeView = this.computeView(clip.header.camera);
    this.controls.autoRotate = !prefersReducedMotion();
    if (!prevSameClip) {
      this.applyCameraView(this.homeView);
    }
    this.drawPose();
    this.repaint();
    this.resize();
    this.wake();
    return true;
  }

  async setModel(model: PlayerModelId) {
    if (this.disposed) return;
    this.activeModel = model;
    if (!this.loaded) return;
    const neededSex: FormLabSex = model === 'lab-m' ? 'male' : 'female';
    if (this.loaded.sex !== neededSex) {
      await this.load(
        this.loaded.id,
        model,
        this.opacity.map((o) => o / 0.8),
        {
          primary: this.glbHighlightPrimary,
          secondary: this.glbHighlightSecondary,
        }
      );
      return;
    }
    await this.attachActiveAvatar();
    this.drawPose();
    this.repaint();
    this.wake();
  }

  setGlbHighlight(primary: number, secondary: number[]) {
    this.glbHighlightPrimary = primary;
    this.glbHighlightSecondary = secondary;
    this.repaint();
    this.wake();
  }

  seek(frame: number) {
    if (!this.loaded || !this.frames) return;
    this.clock = ((frame % this.frames) + this.frames) % this.frames;
    this.drawPose();
    this.wake();
  }

  resetCamera() {
    if (this.homeView) {
      this.animateCamera(this.homeView);
      this.wake();
    }
  }

  play() {
    this.running = true;
    this.wake();
  }

  pause() {
    this.running = false;
    this.wake();
  }

  selectMuscle(index: number) {
    this.selectedMuscle = index;
    this.repaint();
    this.wake();
  }

  compareMistake(mistake: FormMistake | null, showWrong = true) {
    if (!this.loaded) return;
    const targetChanged = mistake?.id !== this.activeMistake?.id;
    this.activeMistake = mistake;
    this.showingWrong = Boolean(mistake) && showWrong;
    const toMode = this.showingWrong ? mistake!.id : 'good';

    if (prefersReducedMotion()) {
      this.blendAnim = null;
      this.weights = { [toMode]: 1 };
      this.drawPose();
    } else if (this.weights[toMode] !== 1) {
      this.blendAnim = { from: { ...this.weights }, to: toMode, time: 0 };
    } else {
      this.blendAnim = null;
    }

    if (targetChanged) {
      const guide = mistake && this.loaded.skin.clip.header.guides?.[mistake.id];
      const nextView = guide ? this.computeView(guide) : this.homeView;
      if (nextView) this.animateCamera(nextView);
    }
    this.repaint();
    this.wake();
  }

  setColors(
    accent: THREE.ColorRepresentation,
    background: THREE.ColorRepresentation | null
  ) {
    this.accent.set(accent);
    this.scene.background =
      background === null ? null : new THREE.Color(background);
    this.repaint();
    this.wake();
  }

  dispose() {
    this.disposed = true;
    this.request?.abort();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.controls.dispose();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.clearLoaded();
    for (const texPromise of this.skins.values()) {
      void texPromise.then((t) => t.dispose()).catch(() => {});
    }
    for (const glbPromise of this.glbAvatars.values()) {
      void glbPromise.then((a) => a.dispose()).catch(() => {});
    }
    this.envTarget.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private loadGlbAvatar(kind: GlbAvatarKind) {
    let cached = this.glbAvatars.get(kind);
    if (!cached) {
      cached = RetargetedGlbAvatar.load(kind);
      cached.catch(() => this.glbAvatars.delete(kind));
      this.glbAvatars.set(kind, cached);
    }
    return cached;
  }

  private async attachActiveAvatar() {
    if (!this.loaded) return;
    if (this.activeGlb) {
      this.loaded.group.remove(this.activeGlb.root);
      this.activeGlb = null;
    }
    if (this.activeModel === 'athlete' || this.activeModel === 'anatomy') {
      const kind = this.activeModel;
      const avatar = await this.loadGlbAvatar(kind);
      if (this.disposed || !this.loaded || this.activeModel !== kind) return;
      this.activeGlb = avatar;
      this.loaded.group.add(avatar.root);
      this.loaded.figure.visible = false;
    } else {
      this.loaded.figure.visible = true;
    }
  }

  private clearLoaded() {
    if (!this.loaded) return;
    if (this.activeGlb) {
      this.loaded.group.remove(this.activeGlb.root);
      this.activeGlb = null;
    }
    this.scene.remove(this.loaded.group);
    this.loaded.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshBasicMaterial) m.map?.dispose();
        m.dispose();
      }
    });
    this.loaded = null;
  }

  private loadSkinTexture(sex: FormLabSex) {
    let cached = this.skins.get(sex);
    if (!cached) {
      cached = new THREE.TextureLoader()
        .loadAsync(this.library.skinTextureUrl(sex))
        .then((texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          texture.needsUpdate = true;
          texture.anisotropy = 4;
          return texture;
        });
      cached.catch(() => this.skins.delete(sex));
      this.skins.set(sex, cached);
    }
    return cached;
  }

  private createSkinMaterial(map: THREE.Texture) {
    const material = new THREE.MeshStandardMaterial({
      map,
      color: 0xd0d9e6,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) {
        shader.uniforms['paint_' + name] = uniform;
      }
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float paint;\nvarying float vPaint;'
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPaint = paint;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vPaint;\nuniform vec3 paint_tint;\nuniform float paint_bias, paint_gain, paint_most;'
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float mark = smoothstep(0.0, 1.0, clamp(paint_bias + vPaint * paint_gain, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paint_tint, paint_most * mark);`
        );
    };
    return material;
  }

  private repaint() {
    if (!this.loaded) return;
    const { skin, body } = this.loaded;
    const radius =
      this.activeMistake &&
      skin.clip.header.guides?.[this.activeMistake.id]?.radius;
    const spot =
      this.activeMistake && radius
        ? computeMistakeSpot(skin, this.activeMistake.region, radius)
        : null;
    const weights =
      spot ?? computeMusclePaint(skin, this.opacity, this.selectedMuscle);
    const { tint, bias, gain, most } = this.paint;
    if (spot) {
      tint.value.set(this.showingWrong ? MISTAKE_TINT : GOOD_TINT);
      most.value = 0.9;
      bias.value = 0;
      gain.value = 1.2;
    } else {
      tint.value.copy(this.accent);
      most.value = 0.82;
      bias.value = 0;
      gain.value = 1;
    }
    const attr = body.getAttribute('paint') as THREE.BufferAttribute;
    skin.weld.forEach((id, i) => attr.setX(i, weights[id]));
    attr.needsUpdate = true;

    if (this.activeGlb) {
      const tint = this.activeMistake
        ? this.showingWrong
          ? MISTAKE_TINT
          : GOOD_TINT
        : this.accent.getHex();
      this.activeGlb.setHighlight(
        this.glbHighlightPrimary,
        this.glbHighlightSecondary,
        tint,
        this.activeMistake ? 0.72 : 0.68
      );
    }
  }

  private drawPose() {
    if (!this.loaded) return;
    const { skin, body, props, parts, rigid } = this.loaded;
    skin.pose(this.frame, this.weights);
    if (this.activeGlb) {
      this.activeGlb.applySkin(skin);
    } else {
      const posArr = body.getAttribute('position').array as Float32Array;
      const nrmArr = body.getAttribute('normal').array as Float32Array;
      for (let i = 0; i < skin.weld.length; i++) {
        const k = 3 * skin.weld[i];
        for (let c = 0; c < 3; c++) {
          posArr[3 * i + c] = skin.points[k + c];
          nrmArr[3 * i + c] = skin.normals[k + c];
        }
      }
      body.getAttribute('position').needsUpdate = true;
      body.getAttribute('normal').needsUpdate = true;
    }
    for (const [joint, obj] of props) {
      if (joint === null) obj.position.copy(skin.bar);
      else skin.hold(joint, obj.position, obj.quaternion);
    }
    parts.forEach((part, i) => stretchBetween(part, skin.ends, 6 * i));
    rigid.forEach((part, i) => placeRigid(part, skin.places, 7 * i));
    this.options.onFrame?.(this.frame, skin.frames);
  }

  private wake() {
    if (this.disposed) return;
    this.raf ||= requestAnimationFrame((time) => this.tick(time));
  }

  private tick(time: number) {
    this.raf = 0;
    if (this.disposed) return;
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0);
    this.last = time;
    let stale = false;

    if (this.loaded) {
      if (this.blendAnim) {
        const anim = this.blendAnim;
        anim.time += dt;
        const t = Math.min(1, anim.time / 0.55);
        const e = smoothstep(t);
        this.weights = Object.fromEntries(
          Object.entries(anim.from).map(([k, w]) => [k, w * (1 - e)])
        );
        this.weights[anim.to] = (this.weights[anim.to] ?? 0) + e;
        if (t === 1) {
          this.weights = { [anim.to]: 1 };
          this.blendAnim = null;
        }
        stale = true;
      }

      if (this.camAnim) {
        const move = this.camAnim;
        move.time += dt;
        const t = smoothstep(Math.min(1, move.time / 0.42));
        this.applyCameraView({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance:
            move.from.distance + (move.to.distance - move.from.distance) * t,
        });
        if (t === 1) this.camAnim = null;
      }

      if (this.running) {
        const before = this.frame;
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0;
        this.clock =
          (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames;
        stale ||= before !== this.frame;
      }

      if (stale) this.drawPose();
      if (this.running && !this.activeMistake && !this.camAnim) {
        this.controls.update(dt);
      }
    }

    this.renderer.render(this.scene, this.camera);
    if (this.loaded && (this.running || this.blendAnim || this.camAnim)) {
      this.wake();
    } else {
      this.last = 0;
    }
  }

  private computeView({ center, from, height, width }: FramingSpec): CameraView {
    const tall =
      Math.max(height, width / Math.max(0.5, this.camera.aspect)) * 1.14;
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    };
  }

  private applyCameraView({ target, from, distance }: CameraView) {
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(from, distance);
    this.camera.lookAt(target);
  }

  private animateCamera(to: CameraView) {
    if (prefersReducedMotion()) return this.applyCameraView(to);
    const from = this.camera.position.clone().sub(this.controls.target);
    const distance = from.length();
    this.camAnim = {
      from: {
        target: this.controls.target.clone(),
        from: from.normalize(),
        distance,
      },
      to,
      time: 0,
    };
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    const header = this.loaded?.skin.clip.header;
    if (header) {
      this.homeView = this.computeView(header.camera);
      const guide =
        this.activeMistake && header.guides?.[this.activeMistake.id];
      this.camAnim = null;
      this.applyCameraView(guide ? this.computeView(guide) : this.homeView);
    }
    this.wake();
  }

  private pickMuscle(event: PointerEvent) {
    if (!this.loaded || !this.options.onMusclePick) return;
    const box = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2
      ),
      this.camera
    );
    const { points, triangles, clip } = this.loaded.skin;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const hit = new THREE.Vector3();
    let nearest = Infinity;
    let picked = 0;
    let start = 0;

    clip.header.counts.forEach((size, group) => {
      for (let i = start; i < start + size; i += 3) {
        a.fromArray(points, 3 * triangles[i]);
        b.fromArray(points, 3 * triangles[i + 1]);
        c.fromArray(points, 3 * triangles[i + 2]);
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) continue;
        const distance = hit.distanceTo(ray.ray.origin);
        if (distance < nearest) {
          nearest = distance;
          picked = group;
        }
      }
      start += size;
    });
    this.options.onMusclePick(picked);
  }
}
