import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useApp } from '../data/store';
import {
  createWoodFloorTextures,
  createWalnutGrainTextures,
  createPlasterWallTextures,
  createRugTextures,
  createStoneTileTextures,
  createLinenCurtainTextures,
  createChairMeshTextures,
  createContactShadowTexture,
  createNightSkyTexture,
  createMorningSkyTexture,
  createSunBeamTexture,
  createMinimalPrintTexture,
  createMoonTextures,
  createFiddleLeafTextures,
  createFiddleLeafGeometry,
  createSnakePlantTextures,
  createSnakeLeafGeometry,
  createCeramicPlanterTextures,
  createTerracottaTextures,
  createBarkTextures,
  createOliveLeafBladeGeometry,
  createOliveLeafTextures,
  createBrushedAluminumTextures,
  createTaperedBranchGeometry,
  createLeatherTextures,
  createPolymerStippleTextures,
  createContouredSeatGeometry,
  createBoardFormedConcreteTextures
} from '../utils/roomTextures';
import nycMorningUrl from '../assets/images/nyc_skyline_morning_1797850387297.jpg';
import nycNightUrl from '../assets/images/nyc_skyline_night_matched_1797851481013.jpg';

interface KineticDesktop3DProps {
  className?: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  scrollProgress?: number; // 0 (room overview) -> 1 (zoomed into center monitor screen)
  scrollProgressRef?: React.MutableRefObject<number>; // Optional high-frequency 60fps ref
  isOccludedRef?: React.MutableRefObject<boolean>; // Pause WebGL draws while fully covered by opaque Hero
  onDiveComplete?: () => void;
}

// Module-level reusable math objects for zero garbage collection
const _camStartPos = new THREE.Vector3(2.4, 1.7, 2.2);
const _camStartLook = new THREE.Vector3(0, 1.15, -0.15);
const _camScreenPos = new THREE.Vector3(0.0, 1.35, -0.10);
const _camScreenLook = new THREE.Vector3(0.0, 1.35, -0.44);
const _currentTargetPos = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function computeResponsiveCamera(aspect: number) {
  const safeAspect = Math.max(0.4, Math.min(aspect, 2.6));
  const portraitT = Math.min(1, Math.max(0, (1.05 - safeAspect) / 0.6));

  return {
    baseFov: 45 + portraitT * 13,
    startPosX: 1.38 - portraitT * 0.58,
    startPosY: 1.56 + portraitT * 0.02,
    startPosZ: 2.98 + portraitT * 0.12,
    startLookX: -0.16 + portraitT * 0.06,
    startLookY: 1.26 - portraitT * 0.11,
    screenPosZ: -0.10 + portraitT * 0.14
  };
}

// Build a softly pleated architectural sheer curtain panel geometry
function createCurtainGeometry(width: number, height: number, folds: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 28, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / width;
    const ny = (y + height * 0.5) / height; // 0 bottom -> 1 top
    const wave = Math.sin(nx * Math.PI * 2 * folds) * (0.045 + (1 - ny) * 0.018);
    pos.setZ(i, wave);
  }
  geo.computeVertexNormals();
  return geo;
}

// Build a realistic sculpted ergonomic mouse body geometry
function createMouseBodyGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.032, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Flatten bottom completely so mouse sits flush on deskmat
    if (y < 0) y *= 0.12;
    else y *= 0.92;
    // Elongate length front-to-back and taper rear palm hump slightly forward/back
    z *= 1.82;
    if (z < 0) {
      // Slightly narrower sleek front button nose
      x *= 0.92 + (z / 0.06) * 0.08;
      y *= 0.86;
    } else {
      x *= 0.98;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Module-level reusable color & vector helpers for zero GC during transitions
const _tmpColorA = new THREE.Color();
const _bgNight = new THREE.Color(0x04070d);
const _bgTwilight = new THREE.Color(0x5a4558);
const _bgDay = new THREE.Color(0xcde2f2);
const _hemiSkyNight = new THREE.Color(0x284369);
const _hemiSkyTwilight = new THREE.Color(0x7d80b0);
const _hemiSkyDay = new THREE.Color(0xc2defa);
const _hemiGndNight = new THREE.Color(0x140e0a);
const _hemiGndDay = new THREE.Color(0xb89f7c);
const _keyNightColor = new THREE.Color(0x82b6f8);
const _keyTwilightColor = new THREE.Color(0xff9e54);
const _keyDayColor = new THREE.Color(0xffe4b8);
const _keyNightPos = new THREE.Vector3(1.15, 3.35, -5.0);
const _keyDayPos = new THREE.Vector3(2.8, 2.75, -4.6);
const _winRectNight = new THREE.Color(0x5f88bd);
const _winRectTwilight = new THREE.Color(0xffc996);
const _winRectDay = new THREE.Color(0xfff2dc);
const _curtainTintNight = new THREE.Color(0xd4cfc2);
const _curtainTintDay = new THREE.Color(0xd4cfc2);
const _curtainEmissiveNight = new THREE.Color(0x000000);
const _curtainEmissiveDay = new THREE.Color(0x000000);
const _particlesNight = new THREE.Color(0xdbeafe);
const _particlesDay = new THREE.Color(0xfff8e2);
const _spaceGlassNight = new THREE.Color(0x0b1624);
const _spaceGlassDay = new THREE.Color(0xc8e4f5);
const _chairHighlightNight = new THREE.Color(0x7cb8e8);
const _chairHighlightDay = new THREE.Color(0xfff2d8);
const _deskFillNight = new THREE.Color(0xffd296);
const _deskFillDay = new THREE.Color(0xfff6e0);
const _accentNight = new THREE.Color(0x38bdf8);
const _accentDay = new THREE.Color(0xd4f0ff);

interface ThemeSceneHandles {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  nightSkyMesh: THREE.Mesh;
  morningSkyMesh: THREE.Mesh;
  morningSkyMat: THREE.MeshBasicMaterial;
  starField: THREE.Points;
  starFieldMat: THREE.PointsMaterial;
  moonMeshMat: THREE.MeshBasicMaterial;
  moonGlowMat: THREE.MeshBasicMaterial;
  moonGroup: THREE.Group;
  sunBeamMats: { mat: THREE.MeshBasicMaterial; maxOpacity: number }[];
  sunShaftGroup: THREE.Group;
  spaceGlassMat: THREE.MeshStandardMaterial;
  curtainMat: THREE.MeshStandardMaterial;
  sillGlowMat: THREE.MeshStandardMaterial;
  backWashMat: THREE.MeshStandardMaterial;
  cornerLampMat: THREE.MeshStandardMaterial;
  rightSconceMat: THREE.MeshStandardMaterial;
  edgeTrimMat: THREE.MeshStandardMaterial;
  recessedLightMat: THREE.MeshStandardMaterial;
  keyMat: THREE.MeshStandardMaterial;
  chairAccentMat: THREE.MeshStandardMaterial;
  scrollWheelMat: THREE.MeshStandardMaterial;
  mugBandMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  signMat: THREE.MeshStandardMaterial;
  doorSignMat: THREE.MeshStandardMaterial;
  neonSignMat: THREE.MeshStandardMaterial;
  bpMat: THREE.MeshStandardMaterial;
  osciMat: THREE.MeshStandardMaterial;
  screenCenterMat: THREE.MeshStandardMaterial;
  screenLeftMat: THREE.MeshStandardMaterial;
  screenRightMat: THREE.MeshStandardMaterial;
  gpuRgbMat: THREE.MeshStandardMaterial;
  ramMat: THREE.MeshStandardMaterial;
  cpuPumpMat: THREE.MeshStandardMaterial;
  fanMat: THREE.MeshStandardMaterial;
  particlesMat: THREE.PointsMaterial;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  deskLampLight: THREE.PointLight;
  cornerLampLight: THREE.PointLight;
  screenBounceLight: THREE.PointLight;
  lightBarSpot: THREE.SpotLight;
  contactShadowMats: { mat: THREE.MeshBasicMaterial; nightOp: number; dayOp: number }[];
}

/**
 * Applies ONLY lighting, atmosphere, practical lamp dimmers, and the exterior sky vista
 * for a continuous blend factor: t = 0 (full Night) -> t = 1 (full Morning Daylight).
 * Every physical room surface (walls, floor, walnut, rug, door, balcony, curtains, props)
 * remains 100% identical across both modes so it feels like the exact same real room.
 */
function applyRoomLightingBlend(h: ThemeSceneHandles, rawT: number) {
  const t = Math.max(0, Math.min(1, rawT));
  const twilight = Math.sin(t * Math.PI); // peaks at 1.0 mid-transition for warm dawn/dusk
  const skyFade = t * t * (3 - 2 * t); // smoothstep crossfade
  const celestialNight = Math.max(0, 1 - t / 0.42); // stars & moon vanish cleanly before morning brightens
  const lampPower = Math.pow(Math.max(0, 1 - t * 1.12), 1.35); // lamps click off smoothly as daylight arrives

  // 1. Background sky color (passes through dusky twilight), horizon fog & calibrated exposure
  _tmpColorA.copy(_bgNight).lerp(_bgDay, t).lerp(_bgTwilight, twilight * 0.48);
  if (h.scene.background instanceof THREE.Color) {
    h.scene.background.copy(_tmpColorA);
  } else {
    h.scene.background = _tmpColorA.clone();
  }
  if (h.scene.fog instanceof THREE.FogExp2) {
    h.scene.fog.color.copy(_tmpColorA);
    h.scene.fog.density = THREE.MathUtils.lerp(0.036, 0.012, t);
  }

  h.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.98, 0.92, t);
  if ('environmentIntensity' in h.scene) {
    (h.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
      THREE.MathUtils.lerp(0.22, 0.44, t);
  }

  // 2. Smooth exterior photorealistic NYC skyline crossfade (fake moon & dot starfield stay hidden)
  h.morningSkyMat.opacity = skyFade;
  h.morningSkyMesh.visible = t > 0.002;
  h.nightSkyMesh.visible = t < 0.998;
  h.starFieldMat.opacity = 0;
  h.starField.visible = false;
  h.moonMeshMat.opacity = 0;
  h.moonGlowMat.opacity = 0;
  h.moonGroup.visible = false;

  // Subtle volumetric morning sunlight shafts angled with the morning keyLight
  const shaftAlpha = Math.max(0, (t - 0.28) / 0.72);
  h.sunShaftGroup.visible = shaftAlpha > 0.005;
  for (let i = 0; i < h.sunBeamMats.length; i++) {
    h.sunBeamMats[i].mat.opacity = h.sunBeamMats[i].maxOpacity * shaftAlpha;
  }

  // 3. Window glass reflection & opaque matte subtle-colored linen curtains
  h.spaceGlassMat.color.copy(_spaceGlassNight).lerp(_spaceGlassDay, t);
  h.spaceGlassMat.opacity = THREE.MathUtils.lerp(0.08, 0.04, t);
  h.spaceGlassMat.envMapIntensity = THREE.MathUtils.lerp(0.75, 0.95, t);

  h.curtainMat.color.copy(_curtainTintNight).lerp(_curtainTintDay, t);
  h.curtainMat.emissive.copy(_curtainEmissiveNight).lerp(_curtainEmissiveDay, t);
  h.curtainMat.emissiveIntensity = 0.0;
  h.curtainMat.opacity = 1.0;

  // 4. Practical interior fixtures & LED strips (warmly ON at night, naturally OFF in daylight)
  h.sillGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.45, lampPower);
  h.backWashMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.36, lampPower);
  h.cornerLampMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.35, lampPower);
  h.rightSconceMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.78, lampPower);
  h.edgeTrimMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.38, lampPower);
  h.recessedLightMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.15, lampPower);
  h.lampGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.04, 1.85, lampPower);

  // Keep tactile materials physically natural (zero artificial neon glow on PBT keys, clay mug, metal wheel/spine)
  h.keyMat.emissiveIntensity = 0.0;
  h.chairAccentMat.emissiveIntensity = 0.0;
  h.scrollWheelMat.emissiveIntensity = 0.0;
  h.mugBandMat.emissiveIntensity = 0.0;

  h.gpuRgbMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 1.25, lampPower);
  h.ramMat.emissiveIntensity = THREE.MathUtils.lerp(0.55, 1.35, lampPower);
  h.cpuPumpMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 1.15, lampPower);
  h.fanMat.emissiveIntensity = THREE.MathUtils.lerp(0.42, 1.05, lampPower);

  // Backlit wall signs & displays respond realistically to ambient sunlight vs night darkness
  h.signMat.emissiveIntensity = THREE.MathUtils.lerp(0.14, 0.94, lampPower);
  h.doorSignMat.emissiveIntensity = THREE.MathUtils.lerp(0.12, 0.86, lampPower);
  h.neonSignMat.emissiveIntensity = THREE.MathUtils.lerp(0.14, 0.96, lampPower);
  h.bpMat.emissiveIntensity = THREE.MathUtils.lerp(0.22, 0.8, lampPower);
  h.osciMat.emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.88, lampPower);

  // Desk anti-glare matte IPS displays stay crisp with deep blacks in daylight (zero milky washout)
  const screenEmissive = THREE.MathUtils.lerp(0.86, 0.96, lampPower);
  h.screenCenterMat.emissiveIntensity = screenEmissive;
  h.screenLeftMat.emissiveIntensity = screenEmissive;
  h.screenRightMat.emissiveIntensity = screenEmissive;

  // Soft airborne dust motes (very subtle in daylight so no stray white pixel specks appear)
  h.particlesMat.color.copy(_particlesNight).lerp(_particlesDay, t);
  h.particlesMat.opacity = THREE.MathUtils.lerp(0.24, 0.11, t);

  // Soft radial contact shadows stay gentle & airy in diffused morning daylight
  for (let i = 0; i < h.contactShadowMats.length; i++) {
    const cs = h.contactShadowMats[i];
    cs.mat.opacity = THREE.MathUtils.lerp(cs.nightOp, cs.dayOp, t);
  }

  // 5. Cinematic sunlit morning vs moody warm-lamp night rig (strong sculptural shadow contrast!)
  h.hemiLight.color.copy(_hemiSkyNight).lerp(_hemiSkyDay, t).lerp(_hemiSkyTwilight, twilight * 0.48);
  h.hemiLight.groundColor.copy(_hemiGndNight).lerp(_hemiGndDay, t);
  h.hemiLight.intensity = THREE.MathUtils.lerp(0.36, 1.05, t);

  // Primary exterior light sweeps smoothly from cool Moon -> golden Twilight -> warm Morning Sun
  h.keyLight.color.copy(_keyNightColor).lerp(_keyDayColor, t).lerp(_keyTwilightColor, twilight * 0.72);
  h.keyLight.intensity = THREE.MathUtils.lerp(1.12, 2.55, t);
  h.keyLight.position.copy(_keyNightPos).lerp(_keyDayPos, t);

  // Warm tungsten practical lamp pools sculpt the night studio cozily
  h.deskLampLight.intensity = THREE.MathUtils.lerp(0.02, 2.35, lampPower);
  h.cornerLampLight.intensity = THREE.MathUtils.lerp(0.02, 1.85, lampPower);

  // Subtle cyan/warm bounce illuminating desk, keyboard & chair front profile
  h.screenBounceLight.intensity = THREE.MathUtils.lerp(0.08, 0.95, lampPower);

  // Monitor lightbar focal pool
  h.lightBarSpot.intensity = THREE.MathUtils.lerp(0.08, 3.6, lampPower);
}

export const KineticDesktop3D: React.FC<KineticDesktop3DProps> = React.memo(({
  className = '',
  isFullscreen = false,
  scrollProgress = 0,
  scrollProgressRef: externalScrollRef,
  isOccludedRef,
  onDiveComplete
}) => {
  const { theme } = useApp();
  const mountRef = useRef<HTMLDivElement>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const themeHandlesRef = useRef<ThemeSceneHandles | null>(null);
  const themeRef = useRef<'dark' | 'light'>(theme);
  themeRef.current = theme;

  const themeBlendRef = useRef<number>(theme === 'light' ? 1 : 0);
  const themeTargetRef = useRef<number>(theme === 'light' ? 1 : 0);
  themeTargetRef.current = theme === 'light' ? 1 : 0;

  const pcFansRef = useRef<THREE.Object3D[]>([]);
  const steamWispsRef = useRef<
    {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      phase: number;
      speed: number;
      driftAmp: number;
      driftFreq: number;
      rotBase: number;
      rotSpeed: number;
      baseOpacity: number;
      xOffset: number;
      zOffset: number;
    }[]
  >([]);

  const internalScrollRef = useRef(scrollProgress);
  internalScrollRef.current = scrollProgress;

  const onDiveCompleteRef = useRef(onDiveComplete);
  onDiveCompleteRef.current = onDiveComplete;

  // Target blend updates live; the animation loop smoothly damps lighting & outside vista
  useEffect(() => {
    themeTargetRef.current = theme === 'light' ? 1 : 0;
  }, [theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    pcFansRef.current = [];

    // 1. Detect Software WebGL
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    // 2. Setup Scene & Responsive Camera
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const initialProfile = computeResponsiveCamera(width / Math.max(height, 1));
    _camStartPos.set(initialProfile.startPosX, initialProfile.startPosY, initialProfile.startPosZ);
    _camStartLook.set(initialProfile.startLookX, initialProfile.startLookY, -0.15);
    _camScreenPos.set(0.0, 1.35, initialProfile.screenPosZ);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x060910);
    scene.fog = new THREE.FogExp2(0x060910, 0.032);

    const camera = new THREE.PerspectiveCamera(initialProfile.baseFov, width / Math.max(height, 1), 0.1, 55);
    camera.position.copy(_camStartPos);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false
    });
    const isCompactViewport = window.innerWidth < 1024;
    const maxDprCap = isCompactViewport ? 1.5 : 2;
    const targetDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDprCap);
    renderer.setSize(width, height);
    renderer.setPixelRatio(targetDpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isCompactViewport ? 4 : 8);

    // 4. Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    track(envTex);
    pmremGenerator.dispose();

    // 5. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.85;
    controls.panSpeed = 0.85;
    controls.enableZoom = isFullscreen;
    controls.minDistance = 0.6;
    controls.maxDistance = 4.2;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.target.copy(_camStartLook);
    const allowInlineOrbit = true;
    controls.enabled = allowInlineOrbit;
    controls.enableRotate = true;
    controls.enablePan = true;
    renderer.domElement.style.touchAction = 'none';
    controlsRef.current = controls;

    let hasUserOrbited = false;
    const onControlsStart = () => {
      hasUserOrbited = true;
    };
    controls.addEventListener('start', onControlsStart);

    const onResetCamera = () => {
      hasUserOrbited = false;
      camera.position.copy(_camStartPos);
      controls.target.copy(_camStartLook);
      controls.update();
    };
    window.addEventListener('kinetic:reset-desktop', onResetCamera);

    // 6. Physically Motivated 6-Light Rig (smoothly blended, zero expensive RectAreaLight fillrate stall)
    const hemiLight = new THREE.HemisphereLight(0x4f6d96, 0x221912, 0.48);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0x9fc4f5, 0.92);
    keyLight.position.set(1.15, 3.35, -5.0);
    keyLight.castShadow = !isSoftwareGl;
    const shadowRes = isSoftwareGl || isCompactViewport ? 1024 : 2048;
    keyLight.shadow.mapSize.width = shadowRes;
    keyLight.shadow.mapSize.height = shadowRes;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -3.6;
    keyLight.shadow.radius = 2.2;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.014;
    scene.add(keyLight);

    // Practical warm architect desk lamp light (left rear desk corner)
    const deskLampLight = new THREE.PointLight(0xffcb8a, 1.85, 3.4, 1.65);
    deskLampLight.position.set(-1.12, 1.24, 0.16);
    scene.add(deskLampLight);

    // Practical warm floor corner lamp uplighting the Fiddle-Leaf Fig
    const cornerLampLight = new THREE.PointLight(0xffd292, 1.45, 4.6, 1.55);
    cornerLampLight.position.set(-3.75, 1.35, -2.75);
    scene.add(cornerLampLight);

    // Soft ambient monitor bounce illuminating keyboard, deskmat, chair & walnut edge
    const screenBounceLight = new THREE.PointLight(0x9be2ff, 0.72, 3.6, 1.55);
    screenBounceLight.position.set(0.18, 1.28, 0.18);
    scene.add(screenBounceLight);

    const lightBarSpot = new THREE.SpotLight(0xffe4bc, 3.0, 3.0, Math.PI / 3.2, 0.62, 1.2);
    lightBarSpot.position.set(0, 1.72, -0.36);
    lightBarSpot.target.position.set(0, 0.86, 0.06);
    scene.add(lightBarSpot);
    scene.add(lightBarSpot.target);

    // 7. Single Unified Procedural PBR Texture Set (same physical room in both day & night!)
    const floorTex = createWoodFloorTextures(maxAnisotropy);
    const walnutTex = createWalnutGrainTextures(maxAnisotropy);
    const plasterTex = createPlasterWallTextures(maxAnisotropy);
    const rugTex = createRugTextures(maxAnisotropy);
    const stoneTileTex = createStoneTileTextures(maxAnisotropy);
    const linenTex = createLinenCurtainTextures(maxAnisotropy);
    const chairMeshTex = createChairMeshTextures(maxAnisotropy);
    const leatherTex = createLeatherTextures(maxAnisotropy);
    const polymerTex = createPolymerStippleTextures(maxAnisotropy);
    const softShadowTex = track(createContactShadowTexture(0.55));
    const subtleShadowTex = track(createContactShadowTexture(0.36));
    const nightSkyTex = track(createNightSkyTexture(maxAnisotropy));
    const morningSkyTex = track(createMorningSkyTexture(maxAnisotropy));
    const moonTex = createMoonTextures(maxAnisotropy);
    const fiddleTex = createFiddleLeafTextures(maxAnisotropy);
    const oliveBarkTex = createBarkTextures(maxAnisotropy);
    const oliveLeafTex = createOliveLeafTextures(maxAnisotropy);
    const brushedAlumTex = createBrushedAluminumTextures(maxAnisotropy);
    const snakeTex = createSnakePlantTextures(maxAnisotropy);
    const ceramicLightTex = createCeramicPlanterTextures('#c9c0b2', '#6a5d4f', maxAnisotropy);
    const ceramicDarkTex = createCeramicPlanterTextures('#3e4347', '#1e2124', maxAnisotropy);
    const terracottaTex = createTerracottaTextures(maxAnisotropy);
    const concreteFacadeTex = createBoardFormedConcreteTextures(maxAnisotropy);

    [
      floorTex.map, floorTex.bumpMap, floorTex.roughnessMap,
      walnutTex.map, walnutTex.bumpMap, walnutTex.roughnessMap,
      plasterTex.map, plasterTex.bumpMap,
      rugTex.map, rugTex.bumpMap,
      stoneTileTex.map, stoneTileTex.bumpMap, stoneTileTex.roughnessMap,
      linenTex.map, linenTex.bumpMap,
      chairMeshTex.map, chairMeshTex.bumpMap, chairMeshTex.roughnessMap, chairMeshTex.alphaMap,
      leatherTex.map, leatherTex.bumpMap, leatherTex.roughnessMap,
      polymerTex.bumpMap, polymerTex.roughnessMap,
      brushedAlumTex.map, brushedAlumTex.bumpMap, brushedAlumTex.roughnessMap,
      moonTex.map, moonTex.bumpMap,
      fiddleTex.map, fiddleTex.bumpMap, fiddleTex.alphaMap,
      oliveBarkTex.map, oliveBarkTex.bumpMap, oliveBarkTex.roughnessMap,
      oliveLeafTex.map, oliveLeafTex.bumpMap, oliveLeafTex.roughnessMap,
      snakeTex.map, snakeTex.bumpMap,
      ceramicLightTex.map, ceramicLightTex.bumpMap,
      ceramicDarkTex.map, ceramicDarkTex.bumpMap,
      terracottaTex.map, terracottaTex.bumpMap, terracottaTex.roughnessMap,
      concreteFacadeTex.map, concreteFacadeTex.bumpMap, concreteFacadeTex.roughnessMap
    ].forEach(track);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const contactShadowMats: { mat: THREE.MeshBasicMaterial; nightOp: number; dayOp: number }[] = [];
    const addContactShadow = (
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      strong = false
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        map: strong ? softShadowTex : subtleShadowTex,
        transparent: true,
        opacity: strong ? 0.72 : 0.62,
        depthWrite: false
      });
      contactShadowMats.push({
        mat,
        nightOp: strong ? 0.68 : 0.54,
        dayOp: strong ? 0.48 : 0.36
      });
      const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), track(mat));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    // --- A. REALISTIC ENGINEERED EUROPEAN OAK FLOOR & WOVEN WOOL RUG ---
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: floorTex.map,
        bumpMap: floorTex.bumpMap,
        bumpScale: 0.005,
        roughnessMap: floorTex.roughnessMap,
        roughness: 0.68,
        metalness: 0.03
      })
    );
    const floorMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(9.0, 8.5, 1, 1)), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 0.2);
    floorMesh.receiveShadow = !isSoftwareGl;
    rootGroup.add(floorMesh);

    const rugMat = track(
      new THREE.MeshStandardMaterial({
        map: rugTex.map,
        bumpMap: rugTex.bumpMap,
        bumpScale: 0.007,
        roughness: 0.97,
        metalness: 0.0
      })
    );
    const rugMesh = new THREE.Mesh(track(new RoundedBoxGeometry(3.5, 0.012, 2.7, 3, 0.005)), rugMat);
    rugMesh.position.set(0, 0.005, 0.25);
    rugMesh.receiveShadow = !isSoftwareGl;
    rootGroup.add(rugMesh);

    // Subtle ground contact shadows anchoring furniture
    addContactShadow(rootGroup, 0, 0.013, -0.2, 3.6, 1.3, false); // Desk footprint
    addContactShadow(rootGroup, -3.4, 0.006, 0.4, 1.3, 2.0, true); // Credenza
    addContactShadow(rootGroup, -3.4, 0.006, -2.4, 0.95, 0.95, true); // Monstera pot

    // --- B. OUTSIDE PANORAMA: SEAMLESS 245° CURVED NYC SKYLINE (NO SIDE GAPS ON LEFT OR RIGHT) ---
    nightSkyTex.wrapS = THREE.MirroredRepeatWrapping;
    nightSkyTex.wrapT = THREE.ClampToEdgeWrapping;
    nightSkyTex.needsUpdate = true;
    morningSkyTex.wrapS = THREE.MirroredRepeatWrapping;
    morningSkyTex.wrapT = THREE.ClampToEdgeWrapping;
    morningSkyTex.needsUpdate = true;

    const buildSkyArcGeo = (radius: number, height: number) => {
      const geo = track(new THREE.PlaneGeometry(1, 1, 64, 1));
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      const arcHalf = Math.PI * 0.68; // ±122.4° wraps behind both balcony wing walls past z = +3.6
      const heroAngleSpan = 2.14; // Keeps center Manhattan skyline unstretched & true-scale
      const heroCenterAngle = -0.05; // Preserves original framing across the triple-monitor view
      for (let i = 0; i < pos.count; i++) {
        const origU = uv.getX(i); // 0..1 across width
        const origV = uv.getY(i); // 0..1 bottom..top
        const theta = -arcHalf + origU * arcHalf * 2;
        const x = radius * Math.sin(theta);
        const y = (origV - 0.5) * height;
        const z = -radius * Math.cos(theta);
        pos.setXYZ(i, x, y, z);
        uv.setX(i, 0.5 + (theta - heroCenterAngle) / heroAngleSpan);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const nightSkyGeo = buildSkyArcGeo(13.2, 18.2);
    const morningSkyGeo = buildSkyArcGeo(13.06, 18.2);

    const nightSkyMat = track(
      new THREE.MeshBasicMaterial({ map: nightSkyTex, side: THREE.DoubleSide, fog: false, toneMapped: true })
    );
    const nightSkyMesh = new THREE.Mesh(nightSkyGeo, nightSkyMat);
    nightSkyMesh.position.set(0, 2.9, -3.2);
    nightSkyMesh.renderOrder = 0;
    rootGroup.add(nightSkyMesh);

    const morningSkyMat = track(
      new THREE.MeshBasicMaterial({
        map: morningSkyTex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        fog: false,
        toneMapped: true
      })
    );
    const morningSkyMesh = new THREE.Mesh(morningSkyGeo, morningSkyMat);
    morningSkyMesh.position.set(0, 2.9, -3.2);
    morningSkyMesh.visible = false;
    morningSkyMesh.renderOrder = 3;
    rootGroup.add(morningSkyMesh);

    // Upgrade procedural fallback maps seamlessly to real bundled DSLR NYC skyline photos
    const skyLoader = new THREE.TextureLoader();
    skyLoader.load(nycNightUrl, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.MirroredRepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = maxAnisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      track(tex);
      nightSkyMat.map = tex;
      nightSkyMat.needsUpdate = true;
    });
    skyLoader.load(nycMorningUrl, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.MirroredRepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = maxAnisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      track(tex);
      morningSkyMat.map = tex;
      morningSkyMat.needsUpdate = true;
    });

    // Volumetric 3D starfield (fades out naturally at dawn)
    const starCount = 1200;
    const starGeo = track(new THREE.BufferGeometry());
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 44;
      starPositions[i * 3 + 1] = 1.6 + Math.random() * 14;
      starPositions[i * 3 + 2] = -6.0 - Math.random() * 13;
      const t = i % 8;
      if (t <= 2) {
        starColors[i * 3] = 0.82; starColors[i * 3 + 1] = 0.91; starColors[i * 3 + 2] = 1.0;
      } else if (t <= 6) {
        starColors[i * 3] = 1.0; starColors[i * 3 + 1] = 0.99; starColors[i * 3 + 2] = 0.96;
      } else {
        starColors[i * 3] = 1.0; starColors[i * 3 + 1] = 0.92; starColors[i * 3 + 2] = 0.78;
      }
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starFieldMat = track(
      new THREE.PointsMaterial({ size: 0.055, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false })
    );
    const starField = new THREE.Points(starGeo, starFieldMat);
    starField.renderOrder = 1;
    rootGroup.add(starField);

    // Subtle Distant Urban Moon rising gracefully above the Downtown NYC skyline
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-1.65, 3.32, -13.5);
    moonGroup.scale.setScalar(0.62);
    rootGroup.add(moonGroup);

    const moonGeo = track(new THREE.SphereGeometry(0.95, 48, 48));
    const moonMeshMat = track(new THREE.MeshBasicMaterial({ map: moonTex.map, transparent: true, opacity: 1.0, fog: false }));
    const moonMesh = new THREE.Mesh(moonGeo, moonMeshMat);
    moonMesh.rotation.y = -0.35;
    moonMesh.renderOrder = 2;
    moonGroup.add(moonMesh);

    const moonGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xc2daf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    const moonGlow = new THREE.Mesh(track(new THREE.SphereGeometry(1.06, 32, 32)), moonGlowMat);
    moonGlow.renderOrder = 2;
    moonGroup.add(moonGlow);

    // Subtle all-edge-feathered diagonal morning sunlight beams
    const sunBeamTex = track(createSunBeamTexture());
    const sunShaftGroup = new THREE.Group();
    sunShaftGroup.visible = false;
    rootGroup.add(sunShaftGroup);

    const sunBeamMats: { mat: THREE.MeshBasicMaterial; maxOpacity: number }[] = [];
    const beamSpecs = [
      { x: 0.85, y: 1.72, z: -1.5, w: 1.85, h: 4.8, op: 0.075 },
      { x: -0.75, y: 1.68, z: -1.7, w: 1.65, h: 4.6, op: 0.055 },
      { x: 1.85, y: 1.62, z: -1.4, w: 1.4, h: 4.3, op: 0.045 }
    ];
    beamSpecs.forEach(spec => {
      const mat = track(
        new THREE.MeshBasicMaterial({
          map: sunBeamTex,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      sunBeamMats.push({ mat, maxOpacity: spec.op });
      const bm = new THREE.Mesh(track(new THREE.PlaneGeometry(spec.w, spec.h)), mat);
      bm.position.set(spec.x, spec.y, spec.z);
      bm.rotation.set(-0.82, 0.14, 0.25);
      sunShaftGroup.add(bm);
    });

    // Real 3D Exterior Balcony Terrace with honed basalt pavers, board-formed concrete walls, parapet curb & soffit overhang
    const balconyDeckMat = track(
      new THREE.MeshStandardMaterial({
        map: stoneTileTex.map,
        bumpMap: stoneTileTex.bumpMap,
        bumpScale: 0.014,
        roughnessMap: stoneTileTex.roughnessMap,
        roughness: 0.84,
        metalness: 0.05
      })
    );
    const exteriorWallMat = track(
      new THREE.MeshStandardMaterial({
        map: concreteFacadeTex.map,
        bumpMap: concreteFacadeTex.bumpMap,
        bumpScale: 0.018,
        roughnessMap: concreteFacadeTex.roughnessMap,
        color: 0xd4cec4,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    const copingStoneMat = track(
      new THREE.MeshStandardMaterial({
        map: stoneTileTex.map,
        bumpMap: stoneTileTex.bumpMap,
        bumpScale: 0.008,
        color: 0x3f4348,
        roughness: 0.68,
        metalness: 0.08
      })
    );
    const balconyRailMat = track(new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.34, metalness: 0.86 }));
    const balconyGroup = new THREE.Group();
    rootGroup.add(balconyGroup);

    const balconySlab = new THREE.Mesh(track(new RoundedBoxGeometry(7.6, 0.18, 1.56, 2, 0.02)), balconyDeckMat);
    balconySlab.position.set(0, 0.17, -3.98);
    balconySlab.receiveShadow = !isSoftwareGl;
    balconyGroup.add(balconySlab);

    // Honed basalt perimeter slab edge fascia drip band
    const slabFascia = new THREE.Mesh(track(new RoundedBoxGeometry(7.66, 0.08, 0.08, 2, 0.008)), copingStoneMat);
    slabFascia.position.set(0, 0.24, -4.74);
    balconyGroup.add(slabFascia);

    // Low solid architectural concrete parapet curb wall along terrace front + beveled basalt coping cap
    const parapetWall = new THREE.Mesh(track(new RoundedBoxGeometry(7.36, 0.28, 0.22, 2, 0.014)), exteriorWallMat);
    parapetWall.position.set(0, 0.40, -4.64);
    parapetWall.castShadow = !isSoftwareGl;
    parapetWall.receiveShadow = !isSoftwareGl;
    balconyGroup.add(parapetWall);

    const parapetCoping = new THREE.Mesh(track(new RoundedBoxGeometry(7.44, 0.048, 0.28, 2, 0.009)), copingStoneMat);
    parapetCoping.position.set(0, 0.562, -4.64);
    parapetCoping.receiveShadow = !isSoftwareGl;
    balconyGroup.add(parapetCoping);

    // Solid board-formed architectural concrete terrace wing walls flanking BOTH left & right sides (no floating paper walls!)
    [-1, 1].forEach((side) => {
      const wingX = side * 3.48;
      // Full-height poured concrete partition wing wall returning seamlessly out from the interior window wall
      const wingWall = new THREE.Mesh(track(new RoundedBoxGeometry(0.32, 3.88, 1.58, 2, 0.016)), exteriorWallMat);
      wingWall.position.set(wingX, 2.12, -3.98);
      wingWall.castShadow = !isSoftwareGl;
      wingWall.receiveShadow = !isSoftwareGl;
      balconyGroup.add(wingWall);

      // Deep beveled architectural stone edge pilaster cap facing the skyline
      const pilasterCap = new THREE.Mesh(track(new RoundedBoxGeometry(0.38, 3.92, 0.10, 2, 0.01)), copingStoneMat);
      pilasterCap.position.set(wingX, 2.12, -4.74);
      balconyGroup.add(pilasterCap);

      // Inner-window-reveal masonry concrete cheek framing the panoramic opening cleanly
      const jambReturn = new THREE.Mesh(track(new RoundedBoxGeometry(0.24, 3.56, 0.44, 2, 0.01)), exteriorWallMat);
      jambReturn.position.set(side * 2.86, 2.2, -3.38);
      jambReturn.castShadow = !isSoftwareGl;
      jambReturn.receiveShadow = !isSoftwareGl;
      balconyGroup.add(jambReturn);

      // Weatherproof dark basalt skirting flashing plinth grounding each exterior wing wall onto the pavers
      const extBaseboard = new THREE.Mesh(track(new RoundedBoxGeometry(0.06, 0.12, 1.54, 2, 0.006)), copingStoneMat);
      extBaseboard.position.set(wingX - side * 0.16, 0.32, -3.98);
      balconyGroup.add(extBaseboard);

      // Sleek architectural horizontal shadow reveal strip along wing wall
      const revealStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.032, 1.48)), balconyRailMat);
      revealStrip.position.set(wingX - side * 0.165, 1.18, -3.98);
      balconyGroup.add(revealStrip);
    });

    // Architectural concrete terrace ceiling soffit overhang bridging both wing walls with dark fascia drip edge
    const balconySoffit = new THREE.Mesh(track(new RoundedBoxGeometry(7.32, 0.24, 1.62, 2, 0.016)), exteriorWallMat);
    balconySoffit.position.set(0, 3.98, -3.98);
    balconySoffit.castShadow = !isSoftwareGl;
    balconySoffit.receiveShadow = !isSoftwareGl;
    balconyGroup.add(balconySoffit);

    const soffitFascia = new THREE.Mesh(track(new RoundedBoxGeometry(7.56, 0.12, 0.09, 2, 0.008)), copingStoneMat);
    soffitFascia.position.set(0, 3.92, -4.76);
    balconyGroup.add(soffitFascia);

    // Subtle exterior recessed aluminum downlight trim bezels tucked into the terrace soffit
    [-1.7, 1.7].forEach((lx) => {
      const bezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 20)), balconyRailMat);
      bezel.position.set(lx, 3.855, -4.05);
      balconyGroup.add(bezel);
    });

    // Laminated architectural glass balustrade anchored cleanly onto the stone coping with aluminum base-shoes
    const topHandrail = new THREE.Mesh(track(new RoundedBoxGeometry(6.72, 0.044, 0.068, 2, 0.012)), balconyRailMat);
    topHandrail.position.set(0, 1.24, -4.64);
    balconyGroup.add(topHandrail);

    const railBaseChannel = new THREE.Mesh(track(new RoundedBoxGeometry(6.72, 0.048, 0.062, 2, 0.006)), balconyRailMat);
    railBaseChannel.position.set(0, 0.608, -4.64);
    balconyGroup.add(railBaseChannel);

    const railGlass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.64, 0.60)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xd0e4f2,
          transparent: true,
          opacity: 0.12,
          roughness: 0.08,
          metalness: 0.16,
          envMapIntensity: 0.62,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      )
    );
    railGlass.position.set(0, 0.92, -4.64);
    balconyGroup.add(railGlass);

    const balusterGeo = track(new RoundedBoxGeometry(0.032, 0.66, 0.038, 2, 0.004));
    const shoeGeo = track(new RoundedBoxGeometry(0.072, 0.026, 0.078, 2, 0.004));
    for (let bx = -3.0; bx <= 3.01; bx += 1.0) {
      const post = new THREE.Mesh(balusterGeo, balconyRailMat);
      post.position.set(bx, 0.91, -4.64);
      balconyGroup.add(post);
      const shoe = new THREE.Mesh(shoeGeo, balconyRailMat);
      shoe.position.set(bx, 0.598, -4.64);
      balconyGroup.add(shoe);
    }

    // Exterior Balcony Planters — HYPER-REALISTIC 3D INSTANCED BOTANICAL SPECIMENS (ZERO FLAT BILLBOARDS!)
    const extSoilMat = track(new THREE.MeshStandardMaterial({ color: 0x261b12, roughness: 0.98, metalness: 0.0 }));
    const pebbleGeo = track(new THREE.IcosahedronGeometry(0.019, 1));
    const pebbleMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.04 }));
    const _instDummy = new THREE.Object3D();
    const _instColor = new THREE.Color();

    // Helper: deterministic PRNG for botanical realism
    let _botSeed = 9187;
    const botRand = () => {
      _botSeed = (_botSeed * 16807) % 2147483647;
      return (_botSeed - 1) / 2147483646;
    };

    // Helper: realistic backlit botanical subsurface translucency using Three.js r187 `geometryViewDir`
    const applySubsurfaceLeafShader = (mat: THREE.MeshStandardMaterial, tintHex: number, strength: number) => {
      const sssColor = new THREE.Color(tintHex);
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSssColor = { value: sssColor };
        shader.uniforms.uSssStrength = { value: strength };
        shader.fragmentShader =
          `uniform vec3 uSssColor;\nuniform float uSssStrength;\n` +
          shader.fragmentShader.replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
            #if NUM_DIR_LIGHTS > 0
              vec3 backDir = normalize( directionalLights[0].direction );
              float backScatter = pow( clamp( dot( geometryViewDir, -backDir ), 0.0, 1.0 ), 2.2 );
              reflectedLight.directDiffuse += diffuseColor.rgb * uSssColor * directionalLights[0].color * backScatter * uSssStrength;
            #endif`
          );
      };
    };

    // 1. LEFT BALCONY (-2.15): Sculptural Ancient Mediterranean Olive Tree in Aged Tuscan Terracotta Urn
    const oliveGroup = new THREE.Group();
    oliveGroup.position.set(-2.15, 0.26, -4.2);
    balconyGroup.add(oliveGroup);
    addContactShadow(balconyGroup, -2.15, 0.262, -4.2, 0.78, 0.78, true);

    const terracottaPotMat = track(
      new THREE.MeshStandardMaterial({
        map: terracottaTex.map,
        bumpMap: terracottaTex.bumpMap,
        bumpScale: 0.008,
        roughnessMap: terracottaTex.roughnessMap,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    // Thick-walled classic Tuscan rolled-rim urn profile
    const urnProfile = [
      new THREE.Vector2(0, 0.022),
      new THREE.Vector2(0.145, 0.022),
      new THREE.Vector2(0.158, 0.036),
      new THREE.Vector2(0.172, 0.068),
      new THREE.Vector2(0.228, 0.16),
      new THREE.Vector2(0.262, 0.26),
      new THREE.Vector2(0.258, 0.34),
      new THREE.Vector2(0.244, 0.365), // subtle waist collar
      new THREE.Vector2(0.252, 0.382),
      new THREE.Vector2(0.236, 0.43),
      new THREE.Vector2(0.258, 0.452), // rolled Tuscan rim
      new THREE.Vector2(0.256, 0.478),
      new THREE.Vector2(0.226, 0.482),
      new THREE.Vector2(0.206, 0.466),
      new THREE.Vector2(0.194, 0.422)
    ];
    const olivePot = new THREE.Mesh(track(new THREE.LatheGeometry(urnProfile, 36)), terracottaPotMat);
    olivePot.castShadow = !isSoftwareGl;
    olivePot.receiveShadow = !isSoftwareGl;
    oliveGroup.add(olivePot);

    // 3 classic terracotta pot riser feet elevating the urn slightly off stone pavers
    const potFootGeo = track(new RoundedBoxGeometry(0.065, 0.024, 0.048, 2, 0.006));
    for (let fi = 0; fi < 3; fi++) {
      const ang = (fi / 3) * Math.PI * 2 + 0.35;
      const foot = new THREE.Mesh(potFootGeo, terracottaPotMat);
      foot.position.set(Math.cos(ang) * 0.118, 0.012, Math.sin(ang) * 0.118);
      foot.rotation.y = -ang;
      oliveGroup.add(foot);
    }

    // Mounded organic soil disk + 46 instanced natural Mediterranean river pebbles
    const oliveSoil = new THREE.Mesh(track(new THREE.SphereGeometry(0.198, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.36)), extSoilMat);
    oliveSoil.scale.set(1, 0.22, 1);
    oliveSoil.position.y = 0.408;
    oliveGroup.add(oliveSoil);

    const olivePebbleCount = 46;
    const olivePebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, olivePebbleCount);
    const pebblePalette = [0xcfc7b8, 0xb2aa9d, 0x8d8880, 0xdcd5c9, 0x9d8e7e, 0x6f6c68];
    for (let pi = 0; pi < olivePebbleCount; pi++) {
      const r = 0.048 + Math.sqrt(botRand()) * 0.138;
      const a = botRand() * Math.PI * 2;
      const sx = 0.72 + botRand() * 0.85;
      const sy = 0.38 + botRand() * 0.28;
      const sz = 0.68 + botRand() * 0.82;
      _instDummy.position.set(Math.cos(a) * r, 0.448 - (r / 0.2) * 0.014, Math.sin(a) * r);
      _instDummy.rotation.set(botRand() * 0.4, botRand() * Math.PI * 2, botRand() * 0.4);
      _instDummy.scale.set(sx, sy, sz);
      _instDummy.updateMatrix();
      olivePebbles.setMatrixAt(pi, _instDummy.matrix);
      _instColor.setHex(pebblePalette[pi % pebblePalette.length]);
      olivePebbles.setColorAt(pi, _instColor);
    }
    olivePebbles.instanceMatrix.needsUpdate = true;
    if (olivePebbles.instanceColor) olivePebbles.instanceColor.needsUpdate = true;
    olivePebbles.computeBoundingSphere();
    oliveGroup.add(olivePebbles);

    // Gnarled furrowed silvery-grey ancient olive bark material
    const oliveBarkMat = track(
      new THREE.MeshStandardMaterial({
        map: oliveBarkTex.map,
        bumpMap: oliveBarkTex.bumpMap,
        bumpScale: 0.012,
        roughnessMap: oliveBarkTex.roughnessMap,
        roughness: 0.94,
        metalness: 0.0
      })
    );

    // Build 3-order recursive tapered branch skeleton merged into a SINGLE draw call!
    const oliveWoodParts: THREE.BufferGeometry[] = [];
    const twigSamples: { pos: THREE.Vector3; dir: THREE.Vector3 }[] = [];

    const mainTrunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.43, 0.0),
      new THREE.Vector3(-0.048, 0.64, 0.032),
      new THREE.Vector3(0.038, 0.86, -0.025),
      new THREE.Vector3(0.064, 1.05, 0.018),
      new THREE.Vector3(0.018, 1.24, 0.012)
    ]);
    oliveWoodParts.push(createTaperedBranchGeometry(mainTrunkCurve, 0.044, 0.024, 18, 10, 0.22, 4));

    // Exposed gnarled surface root spurs clasping the soil mound
    [0.4, 2.3, 4.1].forEach((ang, ri) => {
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.015, 0.52, Math.sin(ang) * 0.015),
        new THREE.Vector3(Math.cos(ang) * 0.065, 0.455 + ri * 0.005, Math.sin(ang) * 0.065),
        new THREE.Vector3(Math.cos(ang) * 0.125, 0.432, Math.sin(ang) * 0.125)
      ]);
      oliveWoodParts.push(createTaperedBranchGeometry(rCurve, 0.021, 0.008, 7, 6, 0.12, 3));
    });

    // Primary asymmetric Mediterranean limbs -> secondary forks -> tertiary leaf-bearing shoots
    const primaryLimbDefs = [
      { pts: [[0.035, 1.06, 0.01], [-0.14, 1.22, 0.06], [-0.30, 1.38, 0.12], [-0.42, 1.50, 0.16]], r0: 0.020, r1: 0.007 },
      { pts: [[0.045, 1.12, 0.0], [0.20, 1.28, -0.05], [0.36, 1.44, -0.09], [0.48, 1.58, -0.11]], r0: 0.019, r1: 0.0065 },
      { pts: [[0.02, 1.19, 0.015], [-0.08, 1.40, -0.12], [-0.18, 1.58, -0.22], [-0.24, 1.74, -0.26]], r0: 0.017, r1: 0.006 },
      { pts: [[0.022, 1.21, 0.012], [0.13, 1.43, 0.14], [0.24, 1.62, 0.24], [0.30, 1.79, 0.26]], r0: 0.016, r1: 0.0055 },
      { pts: [[0.018, 1.23, 0.012], [-0.02, 1.48, 0.02], [0.05, 1.72, -0.02], [0.01, 1.88, 0.03]], r0: 0.015, r1: 0.005 }
    ];

    primaryLimbDefs.forEach((def) => {
      const pCurve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      oliveWoodParts.push(createTaperedBranchGeometry(pCurve, def.r0, def.r1, 12, 7, 0.1, 3));

      // Spawn 3 secondary limbs per primary branch
      [0.42, 0.68, 0.92].forEach((t, si) => {
        const origin = pCurve.getPointAt(t);
        const tangent = pCurve.getTangentAt(t);
        const yaw = (si - 1) * 1.15 + (botRand() - 0.5) * 0.6;
        const spread = 0.16 + botRand() * 0.12;
        const mid = new THREE.Vector3(
          origin.x + Math.cos(yaw) * spread * 0.55 + tangent.x * 0.08,
          origin.y + 0.09 + botRand() * 0.07,
          origin.z + Math.sin(yaw) * spread * 0.55 + tangent.z * 0.08
        );
        const end = new THREE.Vector3(
          origin.x + Math.cos(yaw) * spread + tangent.x * 0.14,
          origin.y + 0.18 + botRand() * 0.11,
          origin.z + Math.sin(yaw) * spread + tangent.z * 0.14
        );
        const sCurve = new THREE.CatmullRomCurve3([origin, mid, end]);
        oliveWoodParts.push(createTaperedBranchGeometry(sCurve, def.r0 * 0.44, 0.0032, 7, 5, 0.0, 2));

        // Sample leaf-bearing node positions along secondary shoot
        for (let k = 0.3; k <= 1.01; k += 0.16) {
          twigSamples.push({ pos: sCurve.getPointAt(Math.min(1, k)), dir: sCurve.getTangentAt(Math.min(1, k)) });
        }

        // Spawn 2 slender tertiary twigs sprouting from each secondary branch
        [0.56, 0.94].forEach((tt) => {
          const tOrigin = sCurve.getPointAt(tt);
          const twAng = botRand() * Math.PI * 2;
          const twLen = 0.08 + botRand() * 0.08;
          const twEnd = new THREE.Vector3(
            tOrigin.x + Math.cos(twAng) * twLen,
            tOrigin.y + 0.04 + botRand() * 0.08,
            tOrigin.z + Math.sin(twAng) * twLen
          );
          const twMid = new THREE.Vector3(
            (tOrigin.x + twEnd.x) * 0.5,
            (tOrigin.y + twEnd.y) * 0.5 + 0.015,
            (tOrigin.z + twEnd.z) * 0.5
          );
          const twCurve = new THREE.CatmullRomCurve3([tOrigin, twMid, twEnd]);
          oliveWoodParts.push(createTaperedBranchGeometry(twCurve, 0.0035, 0.0018, 4, 4, 0, 1));
          for (let m = 0.2; m <= 1.01; m += 0.2) {
            twigSamples.push({ pos: twCurve.getPointAt(Math.min(1, m)), dir: twCurve.getTangentAt(Math.min(1, m)) });
          }
        });
      });
    });

    const oliveWoodMerged = track(mergeGeometries(oliveWoodParts, false));
    oliveWoodParts.forEach(g => g.dispose());
    const oliveTreeMesh = new THREE.Mesh(oliveWoodMerged, oliveBarkMat);
    oliveTreeMesh.castShadow = !isSoftwareGl;
    oliveTreeMesh.receiveShadow = !isSoftwareGl;

    const oliveCanopyGroup = new THREE.Group();
    oliveGroup.add(oliveCanopyGroup);
    oliveCanopyGroup.add(oliveTreeMesh);

    // ~820 crisp 4-triangle 3D curved lanceolate olive leaves (exact same lush silhouette at ~7x lower GPU cost!)
    const oliveLeafGeo = track(createOliveLeafBladeGeometry());
    const oliveLeafMat = track(
      new THREE.MeshStandardMaterial({
        map: oliveLeafTex.map,
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    );
    applySubsurfaceLeafShader(oliveLeafMat, 0xd4eaac, 0.52);

    const leavesPerNode = 5;
    const totalOliveLeaves = Math.min(820, twigSamples.length * leavesPerNode);
    const oliveLeavesInst = new THREE.InstancedMesh(oliveLeafGeo, oliveLeafMat, totalOliveLeaves);
    // Natural silvery sage / deep olive / sunlit fresh tip palette multiplying leaf texture
    const oliveLeafPalette = [
      0xdce6d4, 0xc8d8be, 0xe8f0e0, 0xb6c8ac, 0xf2f6ec,
      0xc2d1b4, 0xd4e2c8, 0xe2ecd8, 0xbcd0b0, 0xccd9c2
    ];
    let li = 0;
    const _upVec = new THREE.Vector3(0, 1, 0);
    const _leafQuat = new THREE.Quaternion();
    const _twigQuat = new THREE.Quaternion();
    const _eulerTmp = new THREE.Euler();
    const _extraQuat = new THREE.Quaternion();
    const _dirTmp = new THREE.Vector3();

    for (let s = 0; s < twigSamples.length && li < totalOliveLeaves; s++) {
      const sample = twigSamples[s];
      _dirTmp.copy(sample.dir).normalize();
      _twigQuat.setFromUnitVectors(_upVec, _dirTmp);
      for (let k = 0; k < leavesPerNode && li < totalOliveLeaves; k++) {
        const azimuth = (k / leavesPerNode) * Math.PI * 2 + s * 1.17 + (botRand() - 0.5) * 0.45;
        const pitch = 0.42 + botRand() * 0.96;
        _eulerTmp.set(pitch, azimuth, (botRand() - 0.5) * 0.45, 'YXZ');
        _extraQuat.setFromEuler(_eulerTmp);
        _leafQuat.copy(_twigQuat).multiply(_extraQuat);

        _instDummy.position.set(
          sample.pos.x + (botRand() - 0.5) * 0.044,
          sample.pos.y + (botRand() - 0.5) * 0.038,
          sample.pos.z + (botRand() - 0.5) * 0.044
        );
        _instDummy.quaternion.copy(_leafQuat);
        const leafScale = 1.18 + botRand() * 0.68;
        _instDummy.scale.set(leafScale * (0.95 + botRand() * 0.25), leafScale, leafScale);
        _instDummy.updateMatrix();
        oliveLeavesInst.setMatrixAt(li, _instDummy.matrix);
        _instColor.setHex(oliveLeafPalette[Math.floor(botRand() * oliveLeafPalette.length)]);
        oliveLeavesInst.setColorAt(li, _instColor);
        li++;
      }
    }
    oliveLeavesInst.count = li;
    oliveLeavesInst.instanceMatrix.needsUpdate = true;
    if (oliveLeavesInst.instanceColor) oliveLeavesInst.instanceColor.needsUpdate = true;
    oliveLeavesInst.computeBoundingSphere();
    oliveCanopyGroup.add(oliveLeavesInst);

    // Subtle ripening olive fruits nestled among interior twig nodes (1 single draw call)
    const oliveFruitGeo = track(new THREE.SphereGeometry(0.011, 8, 8));
    oliveFruitGeo.scale(0.86, 1.24, 0.86);
    const oliveFruitMat = track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.04 })
    );
    const fruitCount = 24;
    const oliveFruits = new THREE.InstancedMesh(oliveFruitGeo, oliveFruitMat, fruitCount);
    const fruitColors = [0x6b7f36, 0x4e612a, 0x3b3536, 0x262126, 0x7b893d];
    for (let fi = 0; fi < fruitCount; fi++) {
      const sp = twigSamples[(fi * 7 + 3) % twigSamples.length].pos;
      _instDummy.position.set(
        sp.x + (botRand() - 0.5) * 0.03,
        sp.y - 0.016 - botRand() * 0.014,
        sp.z + (botRand() - 0.5) * 0.03
      );
      _instDummy.rotation.set(botRand() * 0.5, botRand() * Math.PI, botRand() * 0.5);
      _instDummy.scale.setScalar(0.85 + botRand() * 0.35);
      _instDummy.updateMatrix();
      oliveFruits.setMatrixAt(fi, _instDummy.matrix);
      _instColor.setHex(fruitColors[fi % fruitColors.length]);
      oliveFruits.setColorAt(fi, _instColor);
    }
    oliveFruits.instanceMatrix.needsUpdate = true;
    if (oliveFruits.instanceColor) oliveFruits.instanceColor.needsUpdate = true;
    oliveFruits.computeBoundingSphere();
    oliveCanopyGroup.add(oliveFruits);

    // 2. RIGHT BALCONY (+2.25): Fluted Cast-Concrete Charcoal Trough with Multi-Stem Ringed Dracaena Marginata & Lush Grasses
    const troughGroup = new THREE.Group();
    troughGroup.position.set(2.25, 0.26, -4.2);
    balconyGroup.add(troughGroup);
    addContactShadow(balconyGroup, 2.25, 0.262, -4.2, 0.94, 0.58, true);

    const extTroughMat = track(
      new THREE.MeshStandardMaterial({
        map: ceramicDarkTex.map,
        bumpMap: ceramicDarkTex.bumpMap,
        bumpScale: 0.006,
        roughness: 0.84,
        metalness: 0.06
      })
    );
    // Recessed architectural shadow-reveal plinth
    const troughPlinth = new THREE.Mesh(track(new RoundedBoxGeometry(0.64, 0.036, 0.32, 2, 0.006)), extTroughMat);
    troughPlinth.position.y = 0.018;
    troughGroup.add(troughPlinth);

    // Main monolithic cast fiber-clay body
    const troughBox = new THREE.Mesh(track(new RoundedBoxGeometry(0.72, 0.39, 0.38, 3, 0.014)), extTroughMat);
    troughBox.position.y = 0.225;
    troughBox.castShadow = !isSoftwareGl;
    troughBox.receiveShadow = !isSoftwareGl;
    troughGroup.add(troughBox);

    // Subtle vertical architectural fluting ribs across front face (merged in 1 call!)
    const fluteRibs: THREE.BufferGeometry[] = [];
    for (let rx = -0.32; rx <= 0.321; rx += 0.04) {
      const rib = new THREE.BoxGeometry(0.014, 0.34, 0.012);
      rib.translate(rx, 0.225, 0.191);
      fluteRibs.push(rib);
    }
    const flutesMerged = track(mergeGeometries(fluteRibs, false));
    fluteRibs.forEach(g => g.dispose());
    const flutesMesh = new THREE.Mesh(flutesMerged, extTroughMat);
    troughGroup.add(flutesMesh);

    const troughRim = new THREE.Mesh(track(new RoundedBoxGeometry(0.75, 0.036, 0.41, 2, 0.009)), extTroughMat);
    troughRim.position.y = 0.422;
    troughGroup.add(troughRim);

    const troughSoil = new THREE.Mesh(track(new THREE.PlaneGeometry(0.66, 0.32)), extSoilMat);
    troughSoil.rotation.x = -Math.PI / 2;
    troughSoil.position.y = 0.436;
    troughGroup.add(troughSoil);

    // Decorative natural slate/bark chips dressing trough surface (1 InstancedMesh)
    const troughMulchCount = 44;
    const troughPebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, troughMulchCount);
    const darkMulchPalette = [0x5d5a56, 0x4b4844, 0x76726c, 0x3b3530, 0x8b847a];
    for (let pi = 0; pi < troughMulchCount; pi++) {
      _instDummy.position.set(-0.29 + botRand() * 0.58, 0.44, -0.13 + botRand() * 0.26);
      _instDummy.rotation.set(botRand() * 0.5, botRand() * Math.PI * 2, botRand() * 0.5);
      _instDummy.scale.set(0.8 + botRand() * 0.9, 0.32 + botRand() * 0.25, 0.7 + botRand() * 0.9);
      _instDummy.updateMatrix();
      troughPebbles.setMatrixAt(pi, _instDummy.matrix);
      _instColor.setHex(darkMulchPalette[pi % darkMulchPalette.length]);
      troughPebbles.setColorAt(pi, _instColor);
    }
    troughPebbles.instanceMatrix.needsUpdate = true;
    if (troughPebbles.instanceColor) troughPebbles.instanceColor.needsUpdate = true;
    troughPebbles.computeBoundingSphere();
    troughGroup.add(troughPebbles);

    // 2. RIGHT BALCONY (+2.25): Companion Sculptural Twin-Trunk Bay Laurel Tree (matching left Olive Tree craft!)
    const dracFoliageGroup = new THREE.Group();
    troughGroup.add(dracFoliageGroup);

    const laurelWoodParts: THREE.BufferGeometry[] = [];
    const laurelTwigSamples: { pos: THREE.Vector3; dir: THREE.Vector3 }[] = [];

    // Two gracefully curving multi-stem woody trunks emerging from natural pebble mulch
    const laurelTrunks = [
      {
        pts: [
          new THREE.Vector3(-0.14, 0.43, 0.02),
          new THREE.Vector3(-0.20, 0.68, -0.02),
          new THREE.Vector3(-0.16, 0.94, 0.03),
          new THREE.Vector3(-0.12, 1.18, 0.01)
        ],
        r0: 0.031,
        r1: 0.015
      },
      {
        pts: [
          new THREE.Vector3(0.14, 0.43, -0.02),
          new THREE.Vector3(0.19, 0.66, 0.04),
          new THREE.Vector3(0.12, 0.92, -0.03),
          new THREE.Vector3(0.09, 1.16, -0.01)
        ],
        r0: 0.029,
        r1: 0.014
      }
    ];

    laurelTrunks.forEach((tr) => {
      const tc = new THREE.CatmullRomCurve3(tr.pts);
      laurelWoodParts.push(createTaperedBranchGeometry(tc, tr.r0, tr.r1, 14, 8, 0.14, 3));
    });

    // Asymmetric primary limbs -> secondary forks -> fine tertiary leaf-bearing shoots
    const laurelLimbDefs = [
      // Left trunk canopy (higher asymmetric airy crown)
      { pts: [[-0.17, 0.92, 0.02], [-0.30, 1.08, 0.08], [-0.42, 1.24, 0.12]], r0: 0.014, r1: 0.0055 },
      { pts: [[-0.14, 1.06, 0.02], [-0.04, 1.24, -0.09], [0.02, 1.40, -0.14]], r0: 0.013, r1: 0.005 },
      { pts: [[-0.12, 1.15, 0.01], [-0.22, 1.34, -0.04], [-0.26, 1.52, -0.08]], r0: 0.012, r1: 0.0048 },
      { pts: [[-0.12, 1.16, 0.01], [-0.02, 1.35, 0.10], [0.05, 1.50, 0.14]], r0: 0.012, r1: 0.0048 },
      // Right trunk canopy (slightly lower, wider balancing spread)
      { pts: [[0.14, 0.88, -0.02], [0.28, 1.04, -0.06], [0.40, 1.20, -0.09]], r0: 0.014, r1: 0.0055 },
      { pts: [[0.11, 1.04, -0.02], [0.20, 1.24, 0.10], [0.28, 1.40, 0.15]], r0: 0.013, r1: 0.005 },
      { pts: [[0.09, 1.14, -0.01], [0.01, 1.32, -0.11], [-0.04, 1.46, -0.15]], r0: 0.012, r1: 0.0048 },
      { pts: [[0.09, 1.14, -0.01], [0.18, 1.34, -0.02], [0.22, 1.54, 0.02]], r0: 0.012, r1: 0.0048 },
      // Low graceful side sprigs rising organically around trough base
      { pts: [[-0.18, 0.56, 0.02], [-0.28, 0.66, 0.12], [-0.34, 0.74, 0.16]], r0: 0.0085, r1: 0.0032 },
      { pts: [[0.17, 0.55, 0.01], [0.26, 0.65, 0.11], [0.32, 0.72, 0.15]], r0: 0.0085, r1: 0.0032 },
      { pts: [[0.0, 0.43, 0.04], [-0.05, 0.58, 0.12], [-0.08, 0.68, 0.15]], r0: 0.008, r1: 0.003 },
      { pts: [[0.02, 0.43, -0.03], [0.07, 0.57, 0.08], [0.10, 0.66, 0.14]], r0: 0.008, r1: 0.003 }
    ];

    laurelLimbDefs.forEach((def) => {
      const pCurve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      laurelWoodParts.push(createTaperedBranchGeometry(pCurve, def.r0, def.r1, 9, 6, 0.06, 2));

      for (let k = 0.45; k <= 1.01; k += 0.24) {
        laurelTwigSamples.push({ pos: pCurve.getPointAt(Math.min(1, k)), dir: pCurve.getTangentAt(Math.min(1, k)) });
      }

      [0.44, 0.78].forEach((t, si) => {
        const origin = pCurve.getPointAt(t);
        const tangent = pCurve.getTangentAt(t);
        const yaw = (si === 0 ? -1.05 : 1.05) + (botRand() - 0.5) * 0.65;
        const spread = 0.12 + botRand() * 0.09;
        const mid = new THREE.Vector3(
          origin.x + Math.cos(yaw) * spread * 0.5 + tangent.x * 0.05,
          origin.y + 0.07 + botRand() * 0.05,
          origin.z + Math.sin(yaw) * spread * 0.5 + tangent.z * 0.05
        );
        const end = new THREE.Vector3(
          origin.x + Math.cos(yaw) * spread + tangent.x * 0.1,
          origin.y + 0.14 + botRand() * 0.08,
          origin.z + Math.sin(yaw) * spread + tangent.z * 0.1
        );
        const sCurve = new THREE.CatmullRomCurve3([origin, mid, end]);
        laurelWoodParts.push(createTaperedBranchGeometry(sCurve, def.r0 * 0.45, 0.0026, 6, 4, 0.0, 1));
        for (let m = 0.25; m <= 1.01; m += 0.22) {
          laurelTwigSamples.push({ pos: sCurve.getPointAt(Math.min(1, m)), dir: sCurve.getTangentAt(Math.min(1, m)) });
        }
      });
    });

    const laurelWoodMerged = track(mergeGeometries(laurelWoodParts, false));
    laurelWoodParts.forEach(g => g.dispose());
    const laurelTreeMesh = new THREE.Mesh(laurelWoodMerged, oliveBarkMat);
    laurelTreeMesh.castShadow = !isSoftwareGl;
    laurelTreeMesh.receiveShadow = !isSoftwareGl;
    dracFoliageGroup.add(laurelTreeMesh);

    // ~720 crisp 4-triangle 3D curved Bay Laurel leaves (matches left Olive Tree realism, ZERO alphaTest!)
    const laurelLeafMat = track(
      new THREE.MeshStandardMaterial({
        map: oliveLeafTex.map,
        color: 0xffffff,
        roughness: 0.44,
        metalness: 0.02,
        envMapIntensity: 0.38,
        side: THREE.DoubleSide
      })
    );
    applySubsurfaceLeafShader(laurelLeafMat, 0xb6e888, 0.5);

    const laurelLeavesPerNode = 6;
    const totalLaurelLeaves = Math.min(720, laurelTwigSamples.length * laurelLeavesPerNode);
    const laurelLeavesInst = new THREE.InstancedMesh(oliveLeafGeo, laurelLeafMat, totalLaurelLeaves);
    // Rich vibrant deeper Mediterranean emerald/laurel green palette distinct from the silvery-sage left olive tree
    const laurelPalette = [
      0x9ec488, 0x8cb876, 0xb2d496, 0x7aa466, 0xc2de9e,
      0x84ae6e, 0xa6cc8c, 0x729a5e, 0x94be7e, 0xb8d898
    ];
    let rli = 0;
    for (let s = 0; s < laurelTwigSamples.length && rli < totalLaurelLeaves; s++) {
      const sample = laurelTwigSamples[s];
      _dirTmp.copy(sample.dir).normalize();
      _twigQuat.setFromUnitVectors(_upVec, _dirTmp);
      for (let k = 0; k < laurelLeavesPerNode && rli < totalLaurelLeaves; k++) {
        const azimuth = (k / laurelLeavesPerNode) * Math.PI * 2 + s * 1.29 + (botRand() - 0.5) * 0.45;
        const pitch = 0.4 + botRand() * 0.92;
        _eulerTmp.set(pitch, azimuth, (botRand() - 0.5) * 0.42, 'YXZ');
        _extraQuat.setFromEuler(_eulerTmp);
        _leafQuat.copy(_twigQuat).multiply(_extraQuat);

        _instDummy.position.set(
          sample.pos.x + (botRand() - 0.5) * 0.04,
          sample.pos.y + (botRand() - 0.5) * 0.036,
          sample.pos.z + (botRand() - 0.5) * 0.04
        );
        _instDummy.quaternion.copy(_leafQuat);
        const leafScale = 1.24 + botRand() * 0.72;
        _instDummy.scale.set(leafScale * (1.05 + botRand() * 0.25), leafScale * 1.04, leafScale);
        _instDummy.updateMatrix();
        laurelLeavesInst.setMatrixAt(rli, _instDummy.matrix);
        _instColor.setHex(laurelPalette[Math.floor(botRand() * laurelPalette.length)]);
        laurelLeavesInst.setColorAt(rli, _instColor);
        rli++;
      }
    }
    laurelLeavesInst.count = rli;
    laurelLeavesInst.instanceMatrix.needsUpdate = true;
    if (laurelLeavesInst.instanceColor) laurelLeavesInst.instanceColor.needsUpdate = true;
    laurelLeavesInst.computeBoundingSphere();
    dracFoliageGroup.add(laurelLeavesInst);

    // Subtle dark botanical bay berries nestled inside canopy forks
    const laurelFruitCount = 18;
    const laurelFruits = new THREE.InstancedMesh(oliveFruitGeo, oliveFruitMat, laurelFruitCount);
    const berryColors = [0x2a3520, 0x3a4a24, 0x1d231e, 0x4b5c2d];
    for (let fi = 0; fi < laurelFruitCount; fi++) {
      const sp = laurelTwigSamples[(fi * 5 + 2) % laurelTwigSamples.length].pos;
      _instDummy.position.set(
        sp.x + (botRand() - 0.5) * 0.024,
        sp.y - 0.015 - botRand() * 0.01,
        sp.z + (botRand() - 0.5) * 0.024
      );
      _instDummy.rotation.set(botRand() * 0.4, botRand() * Math.PI, botRand() * 0.4);
      _instDummy.scale.setScalar(0.8 + botRand() * 0.3);
      _instDummy.updateMatrix();
      laurelFruits.setMatrixAt(fi, _instDummy.matrix);
      _instColor.setHex(berryColors[fi % berryColors.length]);
      laurelFruits.setColorAt(fi, _instColor);
    }
    laurelFruits.instanceMatrix.needsUpdate = true;
    if (laurelFruits.instanceColor) laurelFruits.instanceColor.needsUpdate = true;
    laurelFruits.computeBoundingSphere();
    dracFoliageGroup.add(laurelFruits);

    // --- C. ARCHITECTURAL SHELL (SMOOTH MICRO-CEMENT PANELS, ACOUSTIC FELT + WALNUT SLATS, REVEAL TRIM) ---
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        map: plasterTex.map,
        bumpMap: plasterTex.bumpMap,
        bumpScale: 0.0018,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    const acousticFeltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x202226,
        roughness: 0.96,
        metalness: 0.0
      })
    );
    const frameWallMat = track(new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.42, metalness: 0.64 }));
    const slatMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.004,
        roughnessMap: walnutTex.roughnessMap,
        roughness: 0.64,
        metalness: 0.04
      })
    );
    const baseboardMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3832, roughness: 0.58, metalness: 0.08 }));
    const ceilingMat = track(
      new THREE.MeshStandardMaterial({
        map: plasterTex.map,
        bumpMap: plasterTex.bumpMap,
        bumpScale: 0.004,
        color: 0xddd9ce,
        roughness: 0.94,
        metalness: 0.0
      })
    );
    const curtainMat = track(
      new THREE.MeshStandardMaterial({
        map: linenTex.map,
        bumpMap: linenTex.bumpMap,
        bumpScale: 0.007,
        color: 0xd4cfc2,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
        roughness: 0.97,
        metalness: 0.0,
        transparent: false,
        opacity: 1.0,
        side: THREE.DoubleSide
      })
    );

    // Window Wall Flanks (cast real shadows so sunlight streams strictly through glass panes!)
    const wallFlankL = new THREE.Mesh(track(new RoundedBoxGeometry(1.8, 4.2, 0.12, 2, 0.01)), wallMat);
    wallFlankL.position.set(-3.6, 2.1, -3.2);
    wallFlankL.castShadow = !isSoftwareGl;
    wallFlankL.receiveShadow = !isSoftwareGl;
    rootGroup.add(wallFlankL);

    const wallFlankR = new THREE.Mesh(track(new RoundedBoxGeometry(1.8, 4.2, 0.12, 2, 0.01)), wallMat);
    wallFlankR.position.set(3.6, 2.1, -3.2);
    wallFlankR.castShadow = !isSoftwareGl;
    wallFlankR.receiveShadow = !isSoftwareGl;
    rootGroup.add(wallFlankR);

    // Dark Acoustic Felt Backing Panels behind Walnut Slats (real architectural slat-wall look)
    const feltGeo = track(new THREE.BoxGeometry(1.56, 3.85, 0.018));
    const feltL = new THREE.Mesh(feltGeo, acousticFeltMat);
    feltL.position.set(-3.6, 2.0, -3.14);
    feltL.receiveShadow = !isSoftwareGl;
    rootGroup.add(feltL);
    const feltR = new THREE.Mesh(feltGeo, acousticFeltMat);
    feltR.position.set(3.6, 2.0, -3.14);
    feltR.receiveShadow = !isSoftwareGl;
    rootGroup.add(feltR);

    // Vertical Acoustic Walnut Slats (softly chamfered)
    const slatGeo = track(new RoundedBoxGeometry(0.044, 3.85, 0.032, 2, 0.006));
    for (let i = -4.3; i <= -2.9; i += 0.14) {
      const slat = new THREE.Mesh(slatGeo, slatMat);
      slat.position.set(i, 2.0, -3.12);
      rootGroup.add(slat);
    }
    for (let i = 2.9; i <= 4.3; i += 0.14) {
      const slat = new THREE.Mesh(slatGeo, slatMat);
      slat.position.set(i, 2.0, -3.12);
      rootGroup.add(slat);
    }

    // Lower apron & top lintel
    const lowerApron = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.45, 0.12)), wallMat);
    lowerApron.position.set(0, 0.225, -3.2);
    lowerApron.castShadow = !isSoftwareGl;
    lowerApron.receiveShadow = !isSoftwareGl;
    rootGroup.add(lowerApron);

    const topLintel = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.45, 0.12)), wallMat);
    topLintel.position.set(0, 3.975, -3.2);
    topLintel.castShadow = !isSoftwareGl;
    rootGroup.add(topLintel);

    // Beveled Window Sill + subtle LED wash
    const windowSill = new THREE.Mesh(track(new RoundedBoxGeometry(5.72, 0.05, 0.26, 2, 0.008)), frameWallMat);
    windowSill.position.set(0, 0.45, -3.12);
    windowSill.castShadow = !isSoftwareGl;
    windowSill.receiveShadow = !isSoftwareGl;
    rootGroup.add(windowSill);

    const sillGlowMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4042, emissive: 0xdfff00, emissiveIntensity: 0.42, roughness: 0.32 }));
    const sillGlow = new THREE.Mesh(track(new THREE.BoxGeometry(5.48, 0.014, 0.018)), sillGlowMat);
    sillGlow.position.set(0, 0.476, -3.02);
    rootGroup.add(sillGlow);

    // Architectural Curtain-Wall Outer Perimeter Frame + Window Mullions (deep realistic masonry reveal!)
    const mullionGeo = track(new RoundedBoxGeometry(0.058, 3.52, 0.115, 2, 0.008));
    [-1.0, 1.0].forEach(mx => {
      const m = new THREE.Mesh(mullionGeo, frameWallMat);
      m.position.set(mx, 2.2, -3.2);
      m.castShadow = !isSoftwareGl;
      rootGroup.add(m);
    });
    const windowHeadFrame = new THREE.Mesh(track(new RoundedBoxGeometry(5.58, 0.075, 0.16, 2, 0.008)), frameWallMat);
    windowHeadFrame.position.set(0, 3.74, -3.21);
    rootGroup.add(windowHeadFrame);
    [-2.74, 2.74].forEach(fx => {
      const sideFrame = new THREE.Mesh(track(new RoundedBoxGeometry(0.068, 3.56, 0.16, 2, 0.008)), frameWallMat);
      sideFrame.position.set(fx, 2.2, -3.21);
      rootGroup.add(sideFrame);
    });
    // Honed stone exterior sill drip ledge extending outward past glass
    const extSillLip = new THREE.Mesh(track(new RoundedBoxGeometry(5.76, 0.065, 0.24, 2, 0.01)), copingStoneMat);
    extSillLip.position.set(0, 0.44, -3.32);
    extSillLip.receiveShadow = !isSoftwareGl;
    rootGroup.add(extSillLip);

    // Soft Pleated Linen Sheer Curtains flanking panoramic window
    const curtainGeo = track(createCurtainGeometry(0.68, 3.58, 3.5));
    const curtainL = new THREE.Mesh(curtainGeo, curtainMat);
    curtainL.position.set(-2.46, 2.18, -3.0);
    rootGroup.add(curtainL);

    const curtainR = new THREE.Mesh(curtainGeo, curtainMat);
    curtainR.position.set(2.46, 2.18, -3.0);
    rootGroup.add(curtainR);

    // Curtain Track Rod
    const curtainRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 5.8, 16)), frameWallMat);
    curtainRod.rotation.z = Math.PI / 2;
    curtainRod.position.set(0, 3.96, -2.98);
    rootGroup.add(curtainRod);

    // Low-iron architectural glass pane with crisp specular sheen
    const spaceGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1624,
        transparent: true,
        opacity: 0.08,
        roughness: 0.04,
        metalness: 0.18,
        envMapIntensity: 0.92,
        depthWrite: false
      })
    );
    const spaceGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(5.5, 3.5)), spaceGlassMat);
    spaceGlass.position.set(0, 2.2, -3.2);
    spaceGlass.renderOrder = 2;
    rootGroup.add(spaceGlass);

    // Station ID backlit studio lightbox sign above window header
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#0e1112';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#dfff00';
    sctx.lineWidth = 4;
    sctx.strokeRect(6, 6, 500, 116);
    sctx.fillStyle = '#dfff00';
    sctx.font = 'bold 36px "JetBrains Mono", monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('>_ JEET.DEV // STUDIO', 256, 64);

    const signTexture = track(new THREE.CanvasTexture(signCanvas));
    signTexture.colorSpace = THREE.SRGBColorSpace;
    signTexture.anisotropy = maxAnisotropy;
    const signFrame = new THREE.Mesh(track(new RoundedBoxGeometry(1.56, 0.36, 0.04, 2, 0.008)), frameWallMat);
    signFrame.position.set(0, 3.96, -3.14);
    rootGroup.add(signFrame);
    const signMat = track(
      new THREE.MeshStandardMaterial({
        map: signTexture,
        emissiveMap: signTexture,
        emissive: 0xffffff,
        emissiveIntensity: 0.92,
        roughness: 0.38,
        metalness: 0.05,
        side: THREE.DoubleSide
      })
    );
    const signMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1.48, 0.3)), signMat);
    signMesh.position.set(0, 3.96, -3.118);
    rootGroup.add(signMesh);

    // Architectural Ceiling Plane + Timber Beams + Recessed Downlights
    const ceilingMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(8.8, 7.2)), ceilingMat);
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(0, 4.18, 0.2);
    rootGroup.add(ceilingMesh);

    const beamGeo = track(new RoundedBoxGeometry(8.4, 0.14, 0.16, 2, 0.015));
    [-1.4, 0.4, 2.2].forEach(bz => {
      const beam = new THREE.Mesh(beamGeo, slatMat);
      beam.position.set(0, 4.11, bz);
      rootGroup.add(beam);
    });

    const recessedLightMat = track(
      new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffe4b8, emissiveIntensity: 0.65, roughness: 0.2 })
    );
    [[-1.8, -0.5], [1.8, -0.5], [-1.8, 1.4], [1.8, 1.4]].forEach(([lx, lz]) => {
      const trim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 24)), frameWallMat);
      trim.position.set(lx, 4.17, lz);
      rootGroup.add(trim);
      const bulb = new THREE.Mesh(track(new THREE.CircleGeometry(0.06, 20)), recessedLightMat);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(lx, 4.158, lz);
      rootGroup.add(bulb);
    });

    // Architectural Baseboards along walls
    const frontSkirt = new THREE.Mesh(track(new RoundedBoxGeometry(8.5, 0.12, 0.03, 2, 0.004)), baseboardMat);
    frontSkirt.position.set(0, 0.06, -3.13);
    rootGroup.add(frontSkirt);
    const backSkirt = new THREE.Mesh(track(new RoundedBoxGeometry(8.5, 0.12, 0.03, 2, 0.004)), baseboardMat);
    backSkirt.position.set(0, 0.06, 3.54);
    rootGroup.add(backSkirt);
    const leftSkirt = new THREE.Mesh(track(new RoundedBoxGeometry(0.03, 0.12, 6.8, 2, 0.004)), baseboardMat);
    leftSkirt.position.set(-4.14, 0.06, 0.2);
    rootGroup.add(leftSkirt);
    const rightSkirt = new THREE.Mesh(track(new RoundedBoxGeometry(0.03, 0.12, 6.8, 2, 0.004)), baseboardMat);
    rightSkirt.position.set(4.14, 0.06, 0.2);
    rootGroup.add(rightSkirt);

    // Subtle recessed architectural ceiling shadow-gap reveal trim
    const frontReveal = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.04, 0.03)), baseboardMat);
    frontReveal.position.set(0, 4.15, -3.13);
    rootGroup.add(frontReveal);
    const backReveal = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.04, 0.03)), baseboardMat);
    backReveal.position.set(0, 4.15, 3.54);
    rootGroup.add(backReveal);
    const leftReveal = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.04, 6.8)), baseboardMat);
    leftReveal.position.set(-4.14, 4.15, 0.2);
    rootGroup.add(leftReveal);
    const rightReveal = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.04, 6.8)), baseboardMat);
    rightReveal.position.set(4.14, 4.15, 0.2);
    rootGroup.add(rightReveal);

    // Back Wall, Access Door & Blueprint Board
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(9.0, 4.2, 0.1)), wallMat);
    backWall.position.set(0, 2.1, 3.6);
    backWall.receiveShadow = !isSoftwareGl;
    rootGroup.add(backWall);

    const backWashMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4042, emissive: 0xdfff00, emissiveIntensity: 0.36, roughness: 0.35 }));
    const backWash = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.02, 0.04)), backWashMat);
    backWash.position.set(0, 4.0, 3.52);
    rootGroup.add(backWash);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(-2.5, 0, 3.55);
    rootGroup.add(doorGroup);

    // Match back door wood & casing directly to the room's walnut desk, credenza, slats & steel trim!
    const doorFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2c2a27,
        roughness: 0.46,
        metalness: 0.32,
        envMapIntensity: 0.38
      })
    );
    const doorRevealMat = track(
      new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.88, metalness: 0.06 })
    );
    const doorLeafMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.006,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xe6d4c0,
        roughness: 0.48,
        metalness: 0.06,
        envMapIntensity: 0.24
      })
    );
    const doorNickelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcad0d8,
        roughness: 0.24,
        metalness: 0.90,
        envMapIntensity: 0.92
      })
    );

    const doorBrassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb6976c,
        roughness: 0.34,
        metalness: 0.78,
        envMapIntensity: 0.72
      })
    );
    const doorFrostedGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdce5ec,
        roughness: 0.42,
        metalness: 0.04,
        transparent: true,
        opacity: 0.72,
        envMapIntensity: 0.65
      })
    );
    const doorPanelMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.007,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xdcc7b0,
        roughness: 0.52,
        metalness: 0.05,
        envMapIntensity: 0.22
      })
    );

    // 1. Stepped Double-Depth Architectural Casing & Inner Rabbet Door Stop
    const outerJambGeo = track(new RoundedBoxGeometry(0.115, 2.68, 0.125, 2, 0.01));
    [-0.718, 0.718].forEach((jx) => {
      const jamb = new THREE.Mesh(outerJambGeo, doorFrameMat);
      jamb.position.set(jx, 1.34, -0.028);
      jamb.castShadow = !isSoftwareGl;
      jamb.receiveShadow = !isSoftwareGl;
      doorGroup.add(jamb);
    });
    const headCasing = new THREE.Mesh(track(new RoundedBoxGeometry(1.55, 0.115, 0.125, 2, 0.01)), doorFrameMat);
    headCasing.position.set(0, 2.62, -0.028);
    headCasing.castShadow = !isSoftwareGl;
    doorGroup.add(headCasing);

    // Stepped inner stop lip framing the recessed door reveal
    const stopJambGeo = track(new THREE.BoxGeometry(0.028, 2.57, 0.036));
    [-0.656, 0.656].forEach((sx) => {
      const stop = new THREE.Mesh(stopJambGeo, doorRevealMat);
      stop.position.set(sx, 1.285, -0.048);
      doorGroup.add(stop);
    });
    const stopHead = new THREE.Mesh(track(new THREE.BoxGeometry(1.34, 0.028, 0.036)), doorRevealMat);
    stopHead.position.set(0, 2.556, -0.048);
    doorGroup.add(stopHead);

    // Dark recessed shadow-gap backing around door leaf perimeter
    const shadowGap = new THREE.Mesh(track(new THREE.BoxGeometry(1.33, 2.55, 0.02)), doorRevealMat);
    shadowGap.position.set(0, 1.275, -0.004);
    doorGroup.add(shadowGap);

    // 2. True 3D Stile-and-Rail Architectural Walnut Door Leaf (matching desk, credenza & slatted wall!)
    const doorCore = new THREE.Mesh(track(new RoundedBoxGeometry(1.29, 2.52, 0.046, 2, 0.004)), doorLeafMat);
    doorCore.position.set(0, 1.268, -0.025);
    doorCore.castShadow = !isSoftwareGl;
    doorCore.receiveShadow = !isSoftwareGl;
    doorGroup.add(doorCore);

    // Vertical outer solid walnut stiles giving crisp 3D depth on front face (-Z)
    [-0.555, 0.555].forEach((sx) => {
      const stile = new THREE.Mesh(track(new RoundedBoxGeometry(0.16, 2.52, 0.016, 2, 0.004)), doorLeafMat);
      stile.position.set(sx, 1.268, -0.049);
      stile.castShadow = !isSoftwareGl;
      doorGroup.add(stile);
    });
    // Top, mid-lock & wide bottom solid walnut rails
    [
      { y: 2.435, h: 0.185 },
      { y: 1.045, h: 0.145 },
      { y: 0.215, h: 0.26 }
    ].forEach(({ y, h }) => {
      const rail = new THREE.Mesh(track(new RoundedBoxGeometry(0.955, h, 0.016, 2, 0.004)), doorLeafMat);
      rail.position.set(0, y, -0.049);
      rail.castShadow = !isSoftwareGl;
      doorGroup.add(rail);
    });

    // 3 Beveled Recessed Walnut Center Panels with Slim Satin-Brass Architectural Inlay Fillets
    [
      { y: 1.98, h: 0.66 },
      { y: 1.38, h: 0.44 },
      { y: 0.64, h: 0.56 }
    ].forEach(({ y, h }) => {
      // Shifted slightly left so right side holds the sleek frosted architectural glass vision lite!
      const panel = new THREE.Mesh(track(new RoundedBoxGeometry(0.68, h - 0.04, 0.010, 2, 0.004)), doorPanelMat);
      panel.position.set(-0.115, y, -0.047);
      panel.receiveShadow = !isSoftwareGl;
      doorGroup.add(panel);

      // Subtle satin-brass top & bottom reveal accent bead
      [y + h * 0.5 - 0.025, y - h * 0.5 + 0.025].forEach((by) => {
        const inlay = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 0.006, 0.005)), doorBrassMat);
        inlay.position.set(-0.115, by, -0.053);
        doorGroup.add(inlay);
      });
    });

    // Vertical dark anodized glazing mullion & frosted acid-etched architectural vision lite strip
    const liteX = 0.345;
    const liteBacking = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.02, 0.012)), doorRevealMat);
    liteBacking.position.set(liteX, 1.345, -0.046);
    doorGroup.add(liteBacking);
    const frostedLite = new THREE.Mesh(track(new THREE.PlaneGeometry(0.145, 1.97)), doorFrostedGlassMat);
    frostedLite.rotation.y = Math.PI;
    frostedLite.position.set(liteX, 1.345, -0.053);
    doorGroup.add(frostedLite);
    // Thin horizontal transom muntin bars dividing frosted lite into 4 balanced panes
    [0.84, 1.345, 1.85].forEach((my) => {
      const muntin = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.012, 0.014)), doorFrameMat);
      muntin.position.set(liteX, my, -0.052);
      doorGroup.add(muntin);
    });
    [-0.082, 0.082].forEach((ox) => {
      const vBead = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 2.01, 0.016)), doorFrameMat);
      vBead.position.set(liteX + ox, 1.345, -0.052);
      doorGroup.add(vBead);
    });

    // 3. Brushed-Stainless Kickplate with Countersunk Corner Screws & Beveled Floor Threshold Sweep
    const kickPlate = new THREE.Mesh(track(new RoundedBoxGeometry(1.22, 0.145, 0.006, 2, 0.002)), doorNickelMat);
    kickPlate.position.set(0, 0.095, -0.059);
    doorGroup.add(kickPlate);
    const kpScrewGeo = track(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8));
    [[-0.58, 0.04], [0.58, 0.04], [-0.58, 0.15], [0.58, 0.15]].forEach(([sx, sy]) => {
      const sc = new THREE.Mesh(kpScrewGeo, doorFrameMat);
      sc.rotation.x = Math.PI / 2;
      sc.position.set(sx, sy, -0.062);
      doorGroup.add(sc);
    });
    const weatherSeal = new THREE.Mesh(track(new THREE.BoxGeometry(1.29, 0.018, 0.054)), doorRevealMat);
    weatherSeal.position.set(0, 0.010, -0.028);
    doorGroup.add(weatherSeal);
    const threshold = new THREE.Mesh(track(new RoundedBoxGeometry(1.38, 0.014, 0.11, 2, 0.003)), doorFrameMat);
    threshold.position.set(0, 0.007, -0.032);
    doorGroup.add(threshold);

    // 4. Three Articulated Double-Knuckle Butt Hinges + Hinge Pin Caps along Left Jamb
    const knuckleGeo = track(new THREE.CylinderGeometry(0.0115, 0.0115, 0.112, 16));
    const hingePinCapGeo = track(new THREE.CylinderGeometry(0.013, 0.013, 0.010, 14));
    [0.36, 1.30, 2.24].forEach((hy) => {
      const hinge = new THREE.Mesh(knuckleGeo, doorNickelMat);
      hinge.position.set(-0.650, hy, -0.058);
      doorGroup.add(hinge);
      [-0.058, 0.058].forEach((oy) => {
        const cap = new THREE.Mesh(hingePinCapGeo, doorBrassMat);
        cap.position.set(-0.650, hy + oy, -0.058);
        doorGroup.add(cap);
      });
    });

    // 5. Sculpted Modern Lever Handle on Slim Square Magnetic Escutcheon + Key Cylinder + Jamb Strike Plate
    const lockRose = new THREE.Mesh(track(new RoundedBoxGeometry(0.056, 0.056, 0.009, 2, 0.003)), doorNickelMat);
    lockRose.position.set(0.555, 1.045, -0.060);
    doorGroup.add(lockRose);

    const leverSpindle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.048, 16)), doorNickelMat);
    leverSpindle.rotation.x = Math.PI / 2;
    leverSpindle.position.set(0.555, 1.045, -0.084);
    doorGroup.add(leverSpindle);

    const leverGrip = new THREE.Mesh(track(new RoundedBoxGeometry(0.148, 0.022, 0.016, 3, 0.006)), doorNickelMat);
    leverGrip.position.set(0.495, 1.045, -0.106);
    leverGrip.castShadow = !isSoftwareGl;
    doorGroup.add(leverGrip);
    // Subtle return lip at lever tip (true architectural safety lever!)
    const leverTip = new THREE.Mesh(track(new RoundedBoxGeometry(0.016, 0.022, 0.026, 2, 0.005)), doorNickelMat);
    leverTip.position.set(0.428, 1.045, -0.098);
    doorGroup.add(leverTip);

    const keyRose = new THREE.Mesh(track(new RoundedBoxGeometry(0.050, 0.050, 0.009, 2, 0.003)), doorNickelMat);
    keyRose.position.set(0.555, 0.945, -0.060);
    doorGroup.add(keyRose);
    const keySlot = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.028, 0.012)), doorRevealMat);
    keySlot.position.set(0.555, 0.945, -0.063);
    doorGroup.add(keySlot);

    // Brushed steel strike plate mounted inside right door jamb
    const strikePlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.006, 0.085, 0.036)), doorNickelMat);
    strikePlate.position.set(0.654, 1.045, -0.036);
    doorGroup.add(strikePlate);

    // 6. Parallel-Arm Hydraulic Door Closer + Folding Dual-Link Arm + Pivot Pin
    const closerBody = new THREE.Mesh(track(new RoundedBoxGeometry(0.245, 0.054, 0.052, 2, 0.008)), doorFrameMat);
    closerBody.position.set(-0.42, 2.455, -0.072);
    closerBody.castShadow = !isSoftwareGl;
    doorGroup.add(closerBody);
    const closerArmMain = new THREE.Mesh(track(new RoundedBoxGeometry(0.23, 0.012, 0.016, 1, 0.003)), doorNickelMat);
    closerArmMain.position.set(-0.33, 2.515, -0.078);
    closerArmMain.rotation.z = 0.24;
    doorGroup.add(closerArmMain);
    const closerArmLink = new THREE.Mesh(track(new RoundedBoxGeometry(0.18, 0.010, 0.014, 1, 0.003)), doorNickelMat);
    closerArmLink.position.set(-0.22, 2.548, -0.082);
    closerArmLink.rotation.z = -0.18;
    doorGroup.add(closerArmLink);
    const closerElbowPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 12)), doorBrassMat);
    closerElbowPin.rotation.x = Math.PI / 2;
    closerElbowPin.position.set(-0.26, 2.545, -0.080);
    doorGroup.add(closerElbowPin);
    const closerShoe = new THREE.Mesh(track(new RoundedBoxGeometry(0.052, 0.026, 0.032, 2, 0.004)), doorFrameMat);
    closerShoe.position.set(-0.15, 2.565, -0.072);
    doorGroup.add(closerShoe);

    // 7. Glass-Faced Smart Access Keypad Reader with Procedural Micro-Digit Grid
    const kpCanvas = document.createElement('canvas');
    kpCanvas.width = 64;
    kpCanvas.height = 128;
    const kpCtx = kpCanvas.getContext('2d')!;
    kpCtx.fillStyle = '#0e1116';
    kpCtx.fillRect(0, 0, 64, 128);
    kpCtx.strokeStyle = 'rgba(202, 208, 216, 0.35)';
    kpCtx.lineWidth = 2;
    kpCtx.strokeRect(2, 2, 60, 124);
    kpCtx.fillStyle = '#38bdf8';
    kpCtx.beginPath();
    kpCtx.arc(32, 20, 4, 0, Math.PI * 2);
    kpCtx.fill();
    kpCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        kpCtx.beginPath();
        kpCtx.arc(17 + c * 15, 48 + r * 18, 2.2, 0, Math.PI * 2);
        kpCtx.fill();
      }
    }
    const kpTex = track(new THREE.CanvasTexture(kpCanvas));
    kpTex.colorSpace = THREE.SRGBColorSpace;
    const keypadConsole = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.088, 0.168, 0.020, 3, 0.006)),
      doorFrameMat
    );
    keypadConsole.position.set(0.89, 1.24, -0.012);
    doorGroup.add(keypadConsole);
    const keypadFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.076, 0.154)),
      track(new THREE.MeshStandardMaterial({ map: kpTex, emissiveMap: kpTex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.18 }))
    );
    keypadFace.rotation.y = Math.PI;
    keypadFace.position.set(0.89, 1.24, -0.023);
    doorGroup.add(keypadFace);

    // Refined minimalist architectural studio plaque mounted above the header trim
    const doorSignCanvas = document.createElement('canvas');
    doorSignCanvas.width = 256;
    doorSignCanvas.height = 64;
    const dsCtx = doorSignCanvas.getContext('2d')!;
    dsCtx.fillStyle = '#1b1d20';
    dsCtx.fillRect(0, 0, 256, 64);
    dsCtx.strokeStyle = 'rgba(218, 200, 170, 0.45)';
    dsCtx.lineWidth = 2;
    dsCtx.strokeRect(4, 4, 248, 56);
    dsCtx.fillStyle = '#ebe4d6';
    dsCtx.font = '600 18px "Inter", "JetBrains Mono", sans-serif';
    dsCtx.textAlign = 'center';
    dsCtx.textBaseline = 'middle';
    dsCtx.fillText('STUDIO  01', 128, 33);

    const doorSignTex = track(new THREE.CanvasTexture(doorSignCanvas));
    doorSignTex.colorSpace = THREE.SRGBColorSpace;
    doorSignTex.anisotropy = maxAnisotropy;
    const doorSignMat = track(
      new THREE.MeshStandardMaterial({
        map: doorSignTex,
        emissiveMap: doorSignTex,
        emissive: 0xffe9c8,
        emissiveIntensity: 0.25,
        roughness: 0.42
      })
    );
    const doorSignBacking = new THREE.Mesh(track(new RoundedBoxGeometry(0.68, 0.17, 0.018, 2, 0.004)), doorFrameMat);
    doorSignBacking.position.set(0, 2.81, -0.014);
    doorGroup.add(doorSignBacking);
    const doorSignMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.64, 0.145)), doorSignMat);
    doorSignMesh.position.set(0, 2.81, -0.025);
    doorSignMesh.rotation.y = Math.PI;
    doorGroup.add(doorSignMesh);

    // Backlit door sign illuminates itself cleanly without an extra real-time spotlight

    // Architectural Blueprint Board
    const bpCanvas = document.createElement('canvas');
    bpCanvas.width = 1536;
    bpCanvas.height = 800;
    const bpCtx = bpCanvas.getContext('2d')!;
    bpCtx.fillStyle = '#080c10';
    bpCtx.fillRect(0, 0, 1536, 800);
    bpCtx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
    bpCtx.lineWidth = 1;
    for (let x = 0; x <= 1536; x += 32) {
      bpCtx.beginPath(); bpCtx.moveTo(x, 0); bpCtx.lineTo(x, 800); bpCtx.stroke();
    }
    for (let y = 0; y <= 800; y += 32) {
      bpCtx.beginPath(); bpCtx.moveTo(0, y); bpCtx.lineTo(1536, y); bpCtx.stroke();
    }
    bpCtx.strokeStyle = '#dfff00';
    bpCtx.lineWidth = 4;
    bpCtx.strokeRect(24, 24, 1488, 752);
    bpCtx.strokeStyle = 'rgba(0, 229, 255, 0.5)';
    bpCtx.lineWidth = 1.5;
    bpCtx.strokeRect(32, 32, 1472, 736);
    bpCtx.fillStyle = '#0f161d';
    bpCtx.fillRect(36, 36, 1464, 90);
    bpCtx.strokeStyle = '#dfff00';
    bpCtx.strokeRect(36, 36, 1464, 90);
    bpCtx.fillStyle = '#dfff00';
    bpCtx.font = 'bold 36px "JetBrains Mono", monospace';
    bpCtx.fillText('[ JEET PATEL // CLUSTER_ARCHITECTURE & DISTRIBUTED_SYSTEMS ]', 64, 94);
    bpCtx.fillStyle = '#00e5ff';
    bpCtx.font = 'bold 18px "JetBrains Mono", monospace';
    bpCtx.fillText('STATUS: RUNNING // MULTI-REGION CONSENSUS // ENCLAVE SECURED // SURAT', 64, 118);

    const drawBpBox = (x: number, y: number, w: number, h: number, title: string, sub: string, accent: string, status: string) => {
      bpCtx.fillStyle = '#101720';
      bpCtx.fillRect(x, y, w, h);
      bpCtx.strokeStyle = accent;
      bpCtx.lineWidth = 2.5;
      bpCtx.strokeRect(x, y, w, h);
      bpCtx.fillStyle = accent;
      bpCtx.fillRect(x, y, w, 28);
      bpCtx.fillStyle = '#080a0c';
      bpCtx.font = 'bold 16px "JetBrains Mono", monospace';
      bpCtx.fillText(title, x + 12, y + 20);
      bpCtx.fillStyle = '#ffffff';
      bpCtx.font = '14px "JetBrains Mono", monospace';
      bpCtx.fillText(sub, x + 14, y + 54);
      bpCtx.fillStyle = '#10b981';
      bpCtx.font = 'bold 12px "JetBrains Mono", monospace';
      bpCtx.fillText(`● ${status}`, x + 14, y + 78);
    };

    drawBpBox(70, 160, 310, 95, 'INGRESS_GATEWAY', 'Envoy / Multipath QUIC / TLS 1.3', '#00e5ff', 'ONLINE (0% LOSS)');
    drawBpBox(440, 160, 310, 95, 'CONSENSUS_ENGINE', 'Multi-Raft Quorum / 32 Nodes', '#dfff00', 'LEADER ELECTED');
    drawBpBox(810, 160, 310, 95, 'NEURAL_TENSOR_CORE', 'CUDA FP16 / Triton Server', '#e879f9', '1.2ms LATENCY');
    drawBpBox(1180, 160, 300, 95, 'STORAGE_LSM_TREE', 'Distributed RocksDB / NVMe', '#34d399', 'PERSISTED');
    drawBpBox(250, 320, 320, 95, 'ZERO_TRUST_SECURITY', 'eBPF Kernel Packet Inspection', '#f87171', 'ALL CVE 0');
    drawBpBox(630, 320, 320, 95, 'STREAMING_PIPELINE', 'Kafka / Event Aggregator', '#38bdf8', '890k MSG/SEC');
    drawBpBox(1010, 320, 320, 95, 'OBSERVABILITY_RADAR', 'Prometheus / OpenTelemetry', '#fbbf24', 'HEALTHY');

    bpCtx.strokeStyle = '#dfff00';
    bpCtx.lineWidth = 3;
    bpCtx.beginPath();
    bpCtx.moveTo(380, 207); bpCtx.lineTo(440, 207);
    bpCtx.moveTo(750, 207); bpCtx.lineTo(810, 207);
    bpCtx.moveTo(1120, 207); bpCtx.lineTo(1180, 207);
    bpCtx.moveTo(595, 255); bpCtx.lineTo(595, 320);
    bpCtx.moveTo(965, 255); bpCtx.lineTo(965, 320);
    bpCtx.stroke();

    bpCtx.fillStyle = '#0e141a';
    bpCtx.fillRect(70, 460, 1390, 270);
    bpCtx.strokeStyle = 'rgba(223, 255, 0, 0.4)';
    bpCtx.lineWidth = 1.5;
    bpCtx.strokeRect(70, 460, 1390, 270);
    bpCtx.fillStyle = '#dfff00';
    bpCtx.font = 'bold 20px "JetBrains Mono", monospace';
    bpCtx.fillText('HARDWARE & KERNEL ACCELERATION MATRIX [TOPOLOGY_V5]', 94, 500);
    bpCtx.font = '15px "JetBrains Mono", monospace';
    bpCtx.fillStyle = '#94a3b8';
    bpCtx.fillText('>_ [KERNEL] Linux 6.8-rt / NUMA topology balanced / CPU affinity pin: cores 0-7', 94, 545);
    bpCtx.fillText('>_ [GPU] NVIDIA RTX 4090 / 16,384 CUDA Cores / 512 Tensor Cores / VRAM: 24GB G6X', 94, 585);
    bpCtx.fillText('>_ [NETWORKING] Dual 10GbE SFP+ / DPDK Userspace Packet Processing / QUIC Ingress', 94, 625);
    bpCtx.fillText('>_ [STORAGE] 4x 2TB Gen5 NVMe RAID-0 / 14,000 MB/s Sequential Read / 1.5M IOPS', 94, 665);
    bpCtx.fillStyle = '#10b981';
    bpCtx.fillText('● SYSTEM READY // HIGH PERFORMANCE COMPUTING SANCTUARY // FULL TELEMETRY ONLINE', 94, 705);

    const bpTex = track(new THREE.CanvasTexture(bpCanvas));
    bpTex.colorSpace = THREE.SRGBColorSpace;
    bpTex.anisotropy = maxAnisotropy;
    const bpMat = track(
      new THREE.MeshStandardMaterial({
        map: bpTex,
        emissiveMap: bpTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.78,
        roughness: 0.34,
        metalness: 0.08
      })
    );
    const bpMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 1.9)), bpMat);
    bpMesh.position.set(1.1, 2.15, 3.535);
    bpMesh.rotation.y = Math.PI;
    rootGroup.add(bpMesh);

    const boardFrame = new THREE.Mesh(
      track(new RoundedBoxGeometry(3.72, 2.02, 0.055, 2, 0.014)),
      track(new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.4, metalness: 0.85 }))
    );
    boardFrame.position.set(1.1, 2.15, 3.565);
    rootGroup.add(boardFrame);

    // Self-lit backlit blueprint panel removes the need for a dedicated real-time spotlight

    // Dark felt backing panels behind back-wall acoustic slats
    const backFeltGeo = track(new THREE.BoxGeometry(0.62, 3.9, 0.016));
    const backFeltL = new THREE.Mesh(backFeltGeo, acousticFeltMat);
    backFeltL.position.set(-3.6, 2.05, 3.555);
    rootGroup.add(backFeltL);
    const backFeltR = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 3.9, 0.016)), acousticFeltMat);
    backFeltR.position.set(3.5, 2.05, 3.555);
    rootGroup.add(backFeltR);

    for (const sx of [-3.8, -3.6, -3.4, 3.2, 3.4, 3.6, 3.8]) {
      const bSlat = new THREE.Mesh(slatGeo, slatMat);
      bSlat.position.set(sx, 2.1, 3.54);
      rootGroup.add(bSlat);
    }

    // --- D. LEFT WALL (CREDENZA, FRAMED ART, ESPRESSO BAR, SHELVES, BOOKS, MONSTERA, LAMP) ---
    const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 4.2, 7.0)), wallMat);
    leftWall.position.set(-4.2, 2.1, 0.2);
    leftWall.castShadow = !isSoftwareGl;
    leftWall.receiveShadow = !isSoftwareGl;
    rootGroup.add(leftWall);

    // Framed Minimalist Architectural Print above credenza
    const printTex = track(createMinimalPrintTexture(maxAnisotropy));
    const artGroup = new THREE.Group();
    artGroup.position.set(-4.13, 1.98, 0.48);
    artGroup.rotation.y = Math.PI / 2;
    rootGroup.add(artGroup);
    const artFrame = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.92, 1.14, 0.04, 2, 0.008)),
      track(new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.42, metalness: 0.35 }))
    );
    artGroup.add(artFrame);
    const artPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.84, 1.06)),
      track(new THREE.MeshStandardMaterial({ map: printTex, roughness: 0.85, metalness: 0.0 }))
    );
    artPlane.position.z = 0.022;
    artGroup.add(artPlane);

    const credenzaMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.006,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xe6d4c0,
        roughness: 0.48,
        metalness: 0.06
      })
    );
    const barGroup = new THREE.Group();
    barGroup.position.set(-3.4, 0.375, 0.4);
    barGroup.rotation.y = Math.PI;
    rootGroup.add(barGroup);

    const credenza = new THREE.Mesh(track(new RoundedBoxGeometry(0.66, 0.72, 1.44, 3, 0.018)), credenzaMat);
    credenza.castShadow = !isSoftwareGl;
    credenza.receiveShadow = !isSoftwareGl;
    barGroup.add(credenza);

    // Subtle slatted credenza top overhang & recessed brass-dark feet
    const credTop = new THREE.Mesh(track(new RoundedBoxGeometry(0.7, 0.032, 1.48, 2, 0.008)), credenzaMat);
    credTop.position.set(0, 0.376, 0);
    barGroup.add(credTop);

    const footMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.3, metalness: 0.85 }));
    const footGeo = track(new THREE.CylinderGeometry(0.022, 0.016, 0.06, 16));
    [[-0.25, -0.6], [0.25, -0.6], [-0.25, 0.6], [0.25, 0.6]].forEach(([fx, fz]) => {
      const f = new THREE.Mesh(footGeo, footMat);
      f.position.set(fx, -0.35, fz);
      barGroup.add(f);
    });

    // Italian Espresso Machine (rounded brushed steel body + curved carafe)
    const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x454b52, roughness: 0.22, metalness: 0.92 }));
    const espressoBody = new THREE.Mesh(track(new RoundedBoxGeometry(0.26, 0.32, 0.24, 3, 0.022)), steelMat);
    espressoBody.position.set(0, 0.55, -0.3);
    barGroup.add(espressoBody);

    const portafilter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 14)), frameWallMat);
    portafilter.rotation.z = Math.PI / 2;
    portafilter.position.set(0.16, 0.52, -0.3);
    barGroup.add(portafilter);

    // Lathe espresso carafe
    const carafePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.044, 0),
      new THREE.Vector2(0.048, 0.03),
      new THREE.Vector2(0.036, 0.085),
      new THREE.Vector2(0.04, 0.095)
    ];
    const carafe = new THREE.Mesh(
      track(new THREE.LatheGeometry(carafePts, 20)),
      track(new THREE.MeshStandardMaterial({ color: 0xd0e4f0, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55 }))
    );
    carafe.position.set(0.06, 0.39, -0.06);
    barGroup.add(carafe);

    // Mini Cooler
    const cooler = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.45, 0.52, 0.42, 3, 0.018)),
      track(new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.35, metalness: 0.8 }))
    );
    cooler.position.set(0, 0.65, 0.35);
    barGroup.add(cooler);

    const coolerGlass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.37, 0.44)),
      track(new THREE.MeshStandardMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.28, roughness: 0.06 }))
    );
    coolerGlass.rotation.y = Math.PI / 2;
    coolerGlass.position.set(0.228, 0.65, 0.35);
    barGroup.add(coolerGlass);

    // Floating Walnut Shelves
    const shelfMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.006,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xe0ccb6,
        roughness: 0.5,
        metalness: 0.06
      })
    );
    const shelf1 = new THREE.Mesh(track(new RoundedBoxGeometry(0.32, 0.038, 1.82, 2, 0.008)), shelfMat);
    shelf1.position.set(-4.01, 1.6, -1.0);
    shelf1.castShadow = !isSoftwareGl;
    rootGroup.add(shelf1);
    const shelf2 = new THREE.Mesh(track(new RoundedBoxGeometry(0.32, 0.038, 1.82, 2, 0.008)), shelfMat);
    shelf2.position.set(-4.01, 2.15, -1.0);
    shelf2.castShadow = !isSoftwareGl;
    rootGroup.add(shelf2);

    // Rounded Hardcover Books on Shelf 1 (subtle muted real-world bindings + 1 volt accent)
    const bookColors = [0xdfff00, 0x264653, 0x2a9d8f, 0xe76f51, 0x3b4d61, 0x6d597a, 0x8d99ae, 0x1e3a5f, 0xb5838d];
    let bookZ = -1.72;
    for (let i = 0; i < 9; i++) {
      const bThick = 0.032 + (i % 3) * 0.009;
      const bHeight = 0.2 + (i % 4) * 0.018;
      const book = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.2, bHeight, bThick, 2, 0.005)),
        track(new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.68 }))
      );
      book.position.set(-4.01, 1.6 + bHeight / 2 + 0.019, bookZ);
      book.rotation.x = i === 8 ? 0.14 : 0;
      rootGroup.add(book);
      bookZ += bThick + 0.018;
    }

    // Sculpted Rounded VR Headset resting on Shelf 2
    const vrHeadset = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.18, 0.095, 0.12, 3, 0.025)),
      track(new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.36, metalness: 0.55 }))
    );
    vrHeadset.position.set(-4.01, 2.22, -0.6);
    rootGroup.add(vrHeadset);

    // Photorealistic Multi-Trunk Fiddle-Leaf Fig (Ficus lyrata) in fluted speckled stoneware planter
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-3.38, 0, -2.38);
    rootGroup.add(plantGroup);

    // Sculpted oiled walnut mid-century 4-leg plant stand
    const plantStandMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.002,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xffffff,
        roughness: 0.44,
        metalness: 0.05
      })
    );
    const standLegGeo = track(new THREE.CylinderGeometry(0.017, 0.012, 0.27, 12));
    for (let si = 0; si < 4; si++) {
      const sa = (si / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(standLegGeo, plantStandMat);
      leg.position.set(Math.cos(sa) * 0.215, 0.135, Math.sin(sa) * 0.215);
      leg.rotation.z = -Math.cos(sa) * 0.07;
      leg.rotation.x = Math.sin(sa) * 0.07;
      leg.castShadow = !isSoftwareGl;
      plantGroup.add(leg);
    }
    const standCrossA = new THREE.Mesh(track(new RoundedBoxGeometry(0.47, 0.028, 0.032, 2, 0.006)), plantStandMat);
    standCrossA.position.set(0, 0.145, 0);
    standCrossA.rotation.y = Math.PI / 4;
    plantGroup.add(standCrossA);
    const standCrossB = new THREE.Mesh(track(new RoundedBoxGeometry(0.47, 0.028, 0.032, 2, 0.006)), plantStandMat);
    standCrossB.position.set(0, 0.145, 0);
    standCrossB.rotation.y = -Math.PI / 4;
    plantGroup.add(standCrossB);

    // Matte speckled artisan stoneware cylindrical planter (textured travertine tone, never shiny plastic white)
    const potProfile = [
      new THREE.Vector2(0, 0.155),
      new THREE.Vector2(0.18, 0.155),
      new THREE.Vector2(0.225, 0.22),
      new THREE.Vector2(0.238, 0.41),
      new THREE.Vector2(0.232, 0.56),
      new THREE.Vector2(0.216, 0.575),
      new THREE.Vector2(0.194, 0.535)
    ];
    const bigPotMat = track(
      new THREE.MeshStandardMaterial({
        map: ceramicLightTex.map,
        bumpMap: ceramicLightTex.bumpMap,
        bumpScale: 0.006,
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.25
      })
    );
    const bigPot = new THREE.Mesh(track(new THREE.LatheGeometry(potProfile, 36)), bigPotMat);
    bigPot.castShadow = !isSoftwareGl;
    bigPot.receiveShadow = !isSoftwareGl;
    plantGroup.add(bigPot);

    // Crisp subtle vertical architectural fluting ribs around stoneware pot
    const fluteGeo = track(new THREE.CylinderGeometry(0.009, 0.0085, 0.34, 8));
    const fluteMat = track(new THREE.MeshStandardMaterial({ color: 0xbcb2a2, roughness: 0.88, metalness: 0.0 }));
    for (let fi = 0; fi < 20; fi++) {
      const fa = (fi / 20) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeo, fluteMat);
      flute.position.set(Math.cos(fa) * 0.235, 0.39, Math.sin(fa) * 0.235);
      plantGroup.add(flute);
    }

    // Dark rich potting soil bed + cedar bark mulch chips + river pebbles
    const soil = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.198, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x261b12, roughness: 0.99 }))
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.534;
    plantGroup.add(soil);

    const mulchGeo = track(new RoundedBoxGeometry(0.036, 0.008, 0.02, 1, 0.002));
    const mulchColors = [0x4a3423, 0x3b281a, 0x5c422c, 0x6b6359, 0x4f4942];
    const mulchMats = mulchColors.map(c => track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })));
    for (let mi = 0; mi < 22; mi++) {
      const ma = mi * 2.39996;
      const mr = 0.04 + Math.sqrt(mi / 22) * 0.14;
      const chip = new THREE.Mesh(mulchGeo, mulchMats[mi % mulchMats.length]);
      chip.position.set(Math.cos(ma) * mr, 0.539, Math.sin(ma) * mr);
      chip.rotation.set(((mi % 3) - 1) * 0.14, ma * 1.7, ((mi % 2) * 2 - 1) * 0.1);
      chip.scale.set(0.7 + (mi % 4) * 0.22, 0.8 + (mi % 2) * 0.4, 0.7 + (mi % 3) * 0.28);
      plantGroup.add(chip);
    }

    // Natural textured woody bark material for organic curved trunks
    const barkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x4d3c2e,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.012,
        roughness: 0.9,
        metalness: 0.0
      })
    );
    const petioleMat = track(new THREE.MeshStandardMaterial({ color: 0x3f542c, roughness: 0.72 }));

    // 3 natural varying chlorophyll tones (deep mature forest -> mid emerald -> young lime shoots)
    const fiddleMats = [0xe8f0e4, 0xcadcc4, 0xd8f0b8].map((tint, ti) =>
      track(
        new THREE.MeshStandardMaterial({
          map: fiddleTex.map,
          bumpMap: fiddleTex.bumpMap,
          bumpScale: 0.011,
          alphaMap: fiddleTex.alphaMap,
          alphaTest: 0.45,
          color: tint,
          roughness: 0.34 + ti * 0.04,
          metalness: 0.02,
          envMapIntensity: 0.36,
          side: THREE.DoubleSide
        })
      )
    );
    const fiddleLeafGeo = track(createFiddleLeafGeometry(0.56));

    // Helper to place a natural asymmetrically curved woody trunk + dense staggered crown of violin leaves
    const branches: {
      pts: THREE.Vector3[];
      rStart: number;
      leafCount: number;
      startT: number;
      seed: number;
    }[] = [
      // Tall primary central trunk leaning gracefully toward window light
      {
        pts: [
          new THREE.Vector3(-0.02, 0.52, 0.01),
          new THREE.Vector3(0.03, 0.88, -0.02),
          new THREE.Vector3(0.08, 1.24, 0.02),
          new THREE.Vector3(0.14, 1.56, 0.05)
        ],
        rStart: 0.022,
        leafCount: 15,
        startT: 0.36,
        seed: 1
      },
      // Mid-height forked side branch reaching left-forward
      {
        pts: [
          new THREE.Vector3(0.03, 0.52, -0.01),
          new THREE.Vector3(-0.05, 0.82, 0.04),
          new THREE.Vector3(-0.14, 1.12, 0.08),
          new THREE.Vector3(-0.21, 1.34, 0.11)
        ],
        rStart: 0.017,
        leafCount: 13,
        startT: 0.32,
        seed: 2
      },
      // Shorter fuller lower-right canopy branch for lush asymmetric volume
      {
        pts: [
          new THREE.Vector3(0.02, 0.52, 0.02),
          new THREE.Vector3(0.10, 0.72, 0.06),
          new THREE.Vector3(0.20, 0.94, 0.02),
          new THREE.Vector3(0.27, 1.14, -0.03)
        ],
        rStart: 0.014,
        leafCount: 10,
        startT: 0.28,
        seed: 3
      }
    ];

    const _branchPt = new THREE.Vector3();
    branches.forEach((b) => {
      const curve = new THREE.CatmullRomCurve3(b.pts);
      const trunkGeo = track(new THREE.TubeGeometry(curve, 18, b.rStart, 9, false));
      // Taper trunk smoothly from woody base up toward young shoot tip
      const tPos = trunkGeo.attributes.position;
      const tmpCenter = new THREE.Vector3();
      for (let vi = 0; vi < tPos.count; vi++) {
        const ringIdx = Math.floor(vi / 10);
        const tt = Math.min(1, ringIdx / 18);
        curve.getPointAt(tt, tmpCenter);
        const scaleR = 1.0 - tt * 0.58;
        tPos.setXYZ(
          vi,
          tmpCenter.x + (tPos.getX(vi) - tmpCenter.x) * scaleR,
          tmpCenter.y + (tPos.getY(vi) - tmpCenter.y) * scaleR,
          tmpCenter.z + (tPos.getZ(vi) - tmpCenter.z) * scaleR
        );
      }
      trunkGeo.computeVertexNormals();
      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.castShadow = !isSoftwareGl;
      plantGroup.add(trunk);

      // Scatter large sculpted violin leaves organically along upper two-thirds using golden-angle phyllotaxis
      const phiGolden = 2.3999632;
      for (let li = 0; li < b.leafCount; li++) {
        const frac = li / Math.max(1, b.leafCount - 1);
        const t = b.startT + frac * (1 - b.startT);
        curve.getPointAt(Math.min(0.995, t), _branchPt);

        const ang = li * phiGolden + b.seed * 1.45;
        const petioleLen = 0.08 + (1 - frac) * 0.09 + ((li * 7) % 3) * 0.022;
        const tipX = _branchPt.x + Math.cos(ang) * petioleLen;
        const tipZ = _branchPt.z + Math.sin(ang) * petioleLen;
        const tipY = _branchPt.y + 0.04 + frac * 0.085;

        const pCurve = new THREE.CatmullRomCurve3([
          _branchPt.clone(),
          new THREE.Vector3((_branchPt.x + tipX) * 0.5, (_branchPt.y + tipY) * 0.5 + 0.025, (_branchPt.z + tipZ) * 0.5),
          new THREE.Vector3(tipX, tipY, tipZ)
        ]);
        plantGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(pCurve, 6, 0.0045, 5, false)), petioleMat));

        // Upper leaves stand upright & fresher lime; lower leaves spread broader, darker & gently droop
        const isCrownTip = frac > 0.78;
        const matIdx = isCrownTip ? 2 : li % 2 === 0 ? 0 : 1;
        const leaf = new THREE.Mesh(fiddleLeafGeo, fiddleMats[matIdx]);
        leaf.position.set(tipX, tipY, tipZ);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = -ang + Math.PI / 2 + Math.sin(li * 1.7) * 0.22;
        leaf.rotation.x = isCrownTip ? 0.34 + frac * 0.14 : 0.72 + (1 - frac) * 0.34 + Math.cos(li * 2.1) * 0.12;
        leaf.rotation.z = Math.sin(li * 3.1 + b.seed) * 0.18;
        const leafScale = isCrownTip ? 0.52 + (1 - frac) * 0.4 : 0.68 + Math.sin(frac * Math.PI) * 0.28 + ((li * 5) % 3) * 0.07;
        leaf.scale.setScalar(leafScale);
        leaf.castShadow = !isSoftwareGl;
        plantGroup.add(leaf);
      }
    });

    // Minimalist Architectural Corner Floor Lamp (weighted base + warm diffuser rod)
    const lampBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.35, metalness: 0.8 }))
    );
    lampBase.position.set(-3.9, 0.015, -2.9);
    rootGroup.add(lampBase);

    const cornerLampMat = track(new THREE.MeshStandardMaterial({ color: 0x56595b, emissive: 0xffd596, emissiveIntensity: 1.15, roughness: 0.36 }));
    const cornerLamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 2.35, 16)), cornerLampMat);
    cornerLamp.position.set(-3.9, 1.2, -2.9);
    rootGroup.add(cornerLamp);

    // --- E. RIGHT WALL (MOUNTED SIGN, PERFORATED PEGBOARD + GEAR, WALNUT SHELF, RACK, SCONCE) ---
    const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 4.2, 7.0)), wallMat);
    rightWall.position.set(4.2, 2.1, 0.2);
    rightWall.receiveShadow = !isSoftwareGl;
    rootGroup.add(rightWall);

    const aluMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.28, metalness: 0.86 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xc2a266, roughness: 0.34, metalness: 0.82 }));
    const walnutAccentMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.005,
        color: 0xe6d2b8,
        roughness: 0.52,
        metalness: 0.04
      })
    );

    const signGroup = new THREE.Group();
    signGroup.position.set(4.11, 2.86, 0.2);
    signGroup.rotation.y = -Math.PI / 2;
    rootGroup.add(signGroup);

    const neonSignCanvas = document.createElement('canvas');
    neonSignCanvas.width = 512;
    neonSignCanvas.height = 128;
    const nctx = neonSignCanvas.getContext('2d')!;
    nctx.fillStyle = '#0c0f10';
    nctx.fillRect(0, 0, 512, 128);
    nctx.strokeStyle = '#dfff00';
    nctx.lineWidth = 3;
    nctx.strokeRect(8, 8, 496, 112);
    nctx.fillStyle = '#dfff00';
    nctx.font = 'bold 31px "JetBrains Mono", monospace';
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    nctx.fillText('BUILD // BREACH // DEPLOY', 256, 52);
    nctx.font = 'bold 15px "JetBrains Mono", monospace';
    nctx.fillStyle = '#00e5ff';
    nctx.fillText('HIGH-PERFORMANCE SYSTEM ARCHITECT', 256, 88);

    const neonSignTex = track(new THREE.CanvasTexture(neonSignCanvas));
    neonSignTex.colorSpace = THREE.SRGBColorSpace;
    neonSignTex.anisotropy = maxAnisotropy;
    const neonBacking = new THREE.Mesh(track(new RoundedBoxGeometry(1.98, 0.56, 0.055, 2, 0.01)), frameWallMat);
    neonBacking.position.z = -0.028;
    neonBacking.castShadow = !isSoftwareGl;
    signGroup.add(neonBacking);
    // Machined brushed-aluminum corner mounting standoffs
    [[-0.92, 0.22], [0.92, 0.22], [-0.92, -0.22], [0.92, -0.22]].forEach(([sx, sy]) => {
      const bolt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 12)), aluMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(sx, sy, 0.004);
      signGroup.add(bolt);
    });
    const neonSignMat = track(
      new THREE.MeshStandardMaterial({
        map: neonSignTex,
        emissiveMap: neonSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.95,
        roughness: 0.36
      })
    );
    signGroup.add(new THREE.Mesh(track(new THREE.PlaneGeometry(1.88, 0.46)), neonSignMat));

    // High-Contrast Perforated Steel Studio Pegboard (Brushed Slate + Aluminum Frame + Clearly Visible Studio Gear)
    const pegGroup = new THREE.Group();
    pegGroup.position.set(4.11, 1.94, -0.55);
    pegGroup.rotation.y = -Math.PI / 2;
    rootGroup.add(pegGroup);

    const pegCanvas = document.createElement('canvas');
    pegCanvas.width = 512;
    pegCanvas.height = 320;
    const pctx = pegCanvas.getContext('2d')!;
    // Matte architectural cool-slate powder coat so every hung object separates cleanly
    pctx.fillStyle = '#687078';
    pctx.fillRect(0, 0, 512, 320);
    // Subtle vertical brushed-metal micro-variation
    const pGrad = pctx.createLinearGradient(0, 0, 512, 320);
    pGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
    pGrad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    pGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
    pctx.fillStyle = pGrad;
    pctx.fillRect(0, 0, 512, 320);
    for (let py = 18; py < 310; py += 20) {
      for (let px = 18; px < 500; px += 20) {
        pctx.fillStyle = 'rgba(255,255,255,0.16)';
        pctx.beginPath();
        pctx.arc(px, py + 0.8, 3.6, 0, Math.PI * 2);
        pctx.fill();
        pctx.fillStyle = '#1d2226';
        pctx.beginPath();
        pctx.arc(px, py, 3.2, 0, Math.PI * 2);
        pctx.fill();
      }
    }
    const pegTex = track(new THREE.CanvasTexture(pegCanvas));
    pegTex.colorSpace = THREE.SRGBColorSpace;
    pegTex.anisotropy = maxAnisotropy;

    const pegBoard = new THREE.Mesh(
      track(new RoundedBoxGeometry(1.66, 1.04, 0.032, 2, 0.01)),
      track(new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.62, metalness: 0.24 }))
    );
    pegBoard.castShadow = !isSoftwareGl;
    pegBoard.receiveShadow = !isSoftwareGl;
    pegGroup.add(pegBoard);

    // Crisp brushed aluminum outer frame rails on pegboard
    const pRailH = track(new RoundedBoxGeometry(1.70, 0.028, 0.048, 2, 0.006));
    const pRailV = track(new RoundedBoxGeometry(0.028, 1.07, 0.048, 2, 0.006));
    const ptRail = new THREE.Mesh(pRailH, aluMat); ptRail.position.set(0, 0.525, 0.006); pegGroup.add(ptRail);
    const pbRail = new THREE.Mesh(pRailH, aluMat); pbRail.position.set(0, -0.525, 0.006); pegGroup.add(pbRail);
    const plRail = new THREE.Mesh(pRailV, aluMat); plRail.position.set(-0.835, 0, 0.006); pegGroup.add(plRail);
    const prRail = new THREE.Mesh(pRailV, aluMat); prRail.position.set(0.835, 0, 0.006); pegGroup.add(prRail);

    // Benchtop Oscilloscope mounted in a sleek brushed-silver lab enclosure with bright dials
    const osciHousing = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.66, 0.44, 0.082, 3, 0.012)),
      track(new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.34, metalness: 0.55 }))
    );
    osciHousing.position.set(-0.42, 0.16, 0.05);
    pegGroup.add(osciHousing);

    const osciBezel = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.49, 0.33, 0.018, 2, 0.006)),
      track(new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.48, metalness: 0.25 }))
    );
    osciBezel.position.set(-0.485, 0.16, 0.088);
    pegGroup.add(osciBezel);

    const osciCanvas = document.createElement('canvas');
    osciCanvas.width = 256;
    osciCanvas.height = 160;
    const octx = osciCanvas.getContext('2d')!;
    octx.fillStyle = '#071217';
    octx.fillRect(0, 0, 256, 160);
    octx.strokeStyle = 'rgba(0, 229, 255, 0.24)';
    octx.lineWidth = 1;
    for (let i = 0; i <= 256; i += 20) { octx.beginPath(); octx.moveTo(i, 0); octx.lineTo(i, 160); octx.stroke(); }
    for (let i = 0; i <= 160; i += 20) { octx.beginPath(); octx.moveTo(0, i); octx.lineTo(256, i); octx.stroke(); }
    octx.strokeStyle = '#00e5ff';
    octx.lineWidth = 2.8;
    octx.beginPath();
    for (let x = 0; x < 256; x++) {
      const y = 84 + Math.sin(x * 0.1) * 34 + Math.sin(x * 0.04) * 14;
      if (x === 0) octx.moveTo(x, y);
      else octx.lineTo(x, y);
    }
    octx.stroke();
    octx.strokeStyle = '#dfff00';
    octx.lineWidth = 1.6;
    octx.beginPath();
    for (let x = 0; x < 256; x++) {
      const y = 108 + Math.cos(x * 0.08) * 16;
      if (x === 0) octx.moveTo(x, y);
      else octx.lineTo(x, y);
    }
    octx.stroke();
    octx.fillStyle = '#dfff00';
    octx.font = 'bold 12px "JetBrains Mono", monospace';
    octx.fillText('DSO-2400 // 2.4 GHz', 10, 20);
    octx.fillStyle = '#94a3b8';
    octx.font = '10px "JetBrains Mono", monospace';
    octx.fillText('CH1 1.2V   CH2 0.8V   TRIG', 10, 148);

    const osciTex = track(new THREE.CanvasTexture(osciCanvas));
    osciTex.colorSpace = THREE.SRGBColorSpace;
    osciTex.anisotropy = maxAnisotropy;
    const osciMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        map: osciTex,
        emissiveMap: osciTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.92,
        roughness: 0.42,
        metalness: 0.02,
        envMapIntensity: 0.16
      })
    );
    const osciMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.45, 0.29)), osciMat);
    osciMesh.position.set(-0.485, 0.16, 0.098);
    pegGroup.add(osciMesh);

    // High-contrast anodized rotary knobs & brass BNC jacks on oscilloscope right panel
    const knobPalette = [0x0ea5e9, 0xf59e0b, 0x2c3238, 0x2c3238];
    [0.27, 0.19, 0.11, 0.03].forEach((ky, ki) => {
      const knobBody = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.019, 0.022, 0.026, 18)),
        track(new THREE.MeshStandardMaterial({ color: knobPalette[ki], roughness: 0.36, metalness: 0.42 }))
      );
      knobBody.rotation.x = Math.PI / 2;
      knobBody.position.set(-0.175, ky, 0.098);
      pegGroup.add(knobBody);
      const knobCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 14)), aluMat);
      knobCap.rotation.x = Math.PI / 2;
      knobCap.position.set(-0.175, ky, 0.1);
      pegGroup.add(knobCap);
    });
    // Small brass BNC ports along bottom edge
    [-0.25, -0.32].forEach(bx => {
      const bnc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 14)), brassMat);
      bnc.rotation.x = Math.PI / 2;
      bnc.position.set(bx, -0.025, 0.094);
      pegGroup.add(bnc);
    });

    // Studio Reference Headphones (Warm cognac leather + brushed aluminum yokes for crisp silhouette)
    const hookMat = aluMat;
    const hpHook = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.10, 12)), hookMat);
    hpHook.rotation.x = Math.PI / 2;
    hpHook.position.set(0.22, 0.35, 0.055);
    pegGroup.add(hpHook);

    const hpLeatherMat = track(new THREE.MeshStandardMaterial({ color: 0x8f5634, roughness: 0.56, metalness: 0.04 }));
    const hpCupMat = track(new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.42, metalness: 0.45 }));
    const hpBandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, 0.18, 0.08),
      new THREE.Vector3(0.135, 0.32, 0.08),
      new THREE.Vector3(0.22, 0.365, 0.08),
      new THREE.Vector3(0.305, 0.32, 0.08),
      new THREE.Vector3(0.33, 0.18, 0.08)
    ]);
    pegGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(hpBandCurve, 24, 0.016, 12, false)), hpLeatherMat));
    [-1, 1].forEach(side => {
      // Brushed aluminum yoke arms
      const yoke = new THREE.Mesh(track(new RoundedBoxGeometry(0.012, 0.075, 0.018, 2, 0.003)), aluMat);
      yoke.position.set(0.22 + side * 0.112, 0.21, 0.08);
      pegGroup.add(yoke);
      // Ear cup cushion (cognac leather) + dark metallic shell
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.058, 0.028, 22)), hpLeatherMat);
      pad.rotation.z = Math.PI / 2;
      pad.position.set(0.22 + side * 0.082, 0.148, 0.08);
      pegGroup.add(pad);
      const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.052, 0.026, 22)), hpCupMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(0.22 + side * 0.106, 0.148, 0.08);
      pegGroup.add(cup);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.042, 0.0055, 8, 22)), aluMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0.22 + side * 0.121, 0.148, 0.08);
      pegGroup.add(ring);
    });

    // Real Stacked Helical Coiled Aviator Keyboard Cables with Metallic GX16 Connectors
    const cableColMats = [
      track(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.58 })),
      track(new THREE.MeshStandardMaterial({ color: 0xe2c799, roughness: 0.62 }))
    ];
    [0.54, 0.68].forEach((cx, ci) => {
      const peg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.007, 0.007, 0.085, 10)), hookMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(cx, 0.31, 0.052);
      pegGroup.add(peg);
      // Stacked braided coil loops hanging cleanly from peg
      for (let ri = 0; ri < 4; ri++) {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.042, 0.0075, 10, 22)), cableColMats[ci]);
        ring.position.set(cx, 0.27 - ri * 0.012, 0.068 + (ri % 2) * 0.006);
        ring.rotation.x = 0.08;
        pegGroup.add(ring);
      }
      // Straight braided lead + brushed aluminum GX16 aviator connector
      const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.16, 8)), cableColMats[ci]);
      tail.position.set(cx + 0.038, 0.18, 0.072);
      pegGroup.add(tail);
      const gx16 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.036, 14)), aluMat);
      gx16.position.set(cx + 0.038, 0.095, 0.072);
      pegGroup.add(gx16);
      const tip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 8)), cableColMats[ci]);
      tip.position.set(cx + 0.038, 0.055, 0.072);
      pegGroup.add(tip);
    });

    // Mini walnut pegboard accessory ledge holding brushed-silver DAC/Amp + anodized screwdrivers
    const miniLedge = new THREE.Mesh(track(new RoundedBoxGeometry(0.8, 0.03, 0.15, 2, 0.006)), walnutAccentMat);
    miniLedge.position.set(0.32, -0.22, 0.09);
    pegGroup.add(miniLedge);
    const toolCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.04, 0.11, 20)), aluMat);
    toolCup.position.set(0.56, -0.152, 0.095);
    pegGroup.add(toolCup);
    [[-0.014, 0.12, 0xef4444], [0.004, -0.05, 0x0ea5e9], [0.018, 0.08, 0xf59e0b]].forEach(([ox, rot, hcol]) => {
      const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.12, 8)), aluMat);
      shaft.position.set(0.56 + (ox as number), -0.115, 0.095);
      shaft.rotation.z = rot as number;
      pegGroup.add(shaft);
      const handle = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.008, 0.007, 0.052, 10)),
        track(new THREE.MeshStandardMaterial({ color: hcol as number, roughness: 0.42, metalness: 0.3 }))
      );
      handle.position.set(0.56 + (ox as number) + Math.sin(-(rot as number)) * 0.068, -0.052, 0.095);
      handle.rotation.z = rot as number;
      pegGroup.add(handle);
    });
    // Brushed-silver desktop DAC / Amp with glowing cyan volume ring
    const dacBody = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.22, 0.066, 0.10, 3, 0.008)),
      track(new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.72 }))
    );
    dacBody.position.set(0.22, -0.172, 0.095);
    pegGroup.add(dacBody);
    const dacKnob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 18)), frameWallMat);
    dacKnob.rotation.x = Math.PI / 2;
    dacKnob.position.set(0.28, -0.172, 0.15);
    pegGroup.add(dacKnob);
    const dacLed = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.0045, 12)),
      track(new THREE.MeshBasicMaterial({ color: 0x00e5ff }))
    );
    dacLed.position.set(0.155, -0.172, 0.146);
    pegGroup.add(dacLed);

    // Real Floating Walnut Tech Shelf anchored with Matte Black Steel Wall Brackets
    const techShelf = new THREE.Mesh(track(new RoundedBoxGeometry(0.34, 0.04, 1.82, 2, 0.008)), walnutAccentMat);
    techShelf.position.set(4.0, 1.18, 0.85);
    techShelf.castShadow = !isSoftwareGl;
    techShelf.receiveShadow = !isSoftwareGl;
    rootGroup.add(techShelf);

    [0.25, 1.45].forEach(bz => {
      const bracketV = new THREE.Mesh(track(new RoundedBoxGeometry(0.028, 0.18, 0.028, 2, 0.004)), frameWallMat);
      bracketV.position.set(4.14, 1.09, bz);
      rootGroup.add(bracketV);
      const bracketH = new THREE.Mesh(track(new RoundedBoxGeometry(0.28, 0.024, 0.028, 2, 0.004)), frameWallMat);
      bracketH.position.set(4.01, 1.15, bz);
      rootGroup.add(bracketH);
    });

    // Detailed Home-Lab Network Switch Rack Box (brushed aluminum bezel + port slots + subtle status LEDs)
    const switchBox = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.24, 0.09, 0.72, 2, 0.008)),
      track(new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.36, metalness: 0.82 }))
    );
    switchBox.position.set(4.0, 1.245, 0.42);
    switchBox.castShadow = !isSoftwareGl;
    rootGroup.add(switchBox);
    const switchFace = new THREE.Mesh(track(new RoundedBoxGeometry(0.012, 0.068, 0.68, 2, 0.003)), aluMat);
    switchFace.position.set(3.88, 1.245, 0.42);
    rootGroup.add(switchFace);
    const portMat = track(new THREE.MeshStandardMaterial({ color: 0x0c0e10, roughness: 0.85 }));
    const linkLedMat = track(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.8, roughness: 0.3 }));
    for (let pi = 0; pi < 8; pi++) {
      const pz = 0.18 + pi * 0.068;
      const port = new THREE.Mesh(track(new THREE.BoxGeometry(0.006, 0.022, 0.036)), portMat);
      port.position.set(3.873, 1.242, pz);
      rootGroup.add(port);
      if (pi % 2 === 0 || pi === 1 || pi === 5) {
        const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.005, 0.007, 0.007)), linkLedMat);
        led.position.set(3.872, 1.264, pz);
        rootGroup.add(led);
      }
    }

    // Hardcover Architecture / Engineering Books + Brass Bookend on Tech Shelf
    const shelfBookColors = [0x3d4852, 0x8b6c52, 0x2b3330, 0xb8ad99, 0x564e4b];
    shelfBookColors.forEach((col, bi) => {
      const bh = 0.25 + (bi % 3) * 0.028;
      const bt = 0.032 + (bi % 2) * 0.01;
      const book = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.2, bh, bt, 2, 0.004)),
        track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.84, metalness: 0.02 }))
      );
      book.position.set(4.0, 1.2 + bh * 0.5, 1.06 + bi * 0.044);
      book.castShadow = !isSoftwareGl;
      rootGroup.add(book);
    });
    const bookend = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.16, 0.012)), brassMat);
    bookend.position.set(4.0, 1.28, 1.29);
    rootGroup.add(bookend);

    // Small matte ceramic desk-shelf vessel for organic balance
    const shelfVase = new THREE.Mesh(
      track(new THREE.LatheGeometry([
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.072, 0.07),
        new THREE.Vector2(0.06, 0.15),
        new THREE.Vector2(0.044, 0.18)
      ], 20)),
      track(new THREE.MeshStandardMaterial({ color: 0xcbc6ba, roughness: 0.78, metalness: 0.02 }))
    );
    shelfVase.position.set(3.98, 1.2, 1.54);
    shelfVase.castShadow = !isSoftwareGl;
    rootGroup.add(shelfVase);

    // Properly Bracket-Mounted Architectural Wall Sconce (no longer floating in mid-air)
    const rightSconceMat = track(new THREE.MeshStandardMaterial({ color: 0x535a5e, emissive: 0x7dd3fc, emissiveIntensity: 0.72, roughness: 0.36 }));
    const rightWallSconce = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 2.15, 16)), rightSconceMat);
    rightWallSconce.position.set(3.92, 1.22, -2.9);
    rootGroup.add(rightWallSconce);
    [0.32, 2.12].forEach(sy => {
      const mount = new THREE.Mesh(track(new RoundedBoxGeometry(0.24, 0.032, 0.036, 2, 0.006)), frameWallMat);
      mount.position.set(4.04, sy, -2.9);
      rootGroup.add(mount);
    });
    const sconceBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.085, 0.032, 20)), frameWallMat);
    sconceBase.position.set(3.92, 0.016, -2.9);
    rootGroup.add(sconceBase);

    // --- F. BESPOKE ARCHITECTURAL WALNUT DESK (DRAWERS, OPEN T-FRAME STEEL LEGS, CABLE TRAY) ---
    const deskGroup = new THREE.Group();
    rootGroup.add(deskGroup);

    const deskShape = new THREE.Shape();
    deskShape.moveTo(-1.7, -0.52);
    deskShape.lineTo(1.7, -0.52);
    deskShape.quadraticCurveTo(1.79, -0.52, 1.79, -0.36);
    deskShape.lineTo(1.72, 0.48);
    deskShape.quadraticCurveTo(1.7, 0.54, 1.62, 0.54);
    deskShape.lineTo(-1.62, 0.54);
    deskShape.quadraticCurveTo(-1.7, 0.54, -1.72, 0.48);
    deskShape.lineTo(-1.79, -0.36);
    deskShape.quadraticCurveTo(-1.79, -0.52, -1.7, -0.52);
    deskShape.closePath();

    const deskTopGeo = track(
      new THREE.ExtrudeGeometry(deskShape, {
        steps: 1,
        depth: 0.044,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 4
      })
    );
    deskTopGeo.rotateX(Math.PI / 2);

    const deskMat = track(
      new THREE.MeshStandardMaterial({
        map: walnutTex.map,
        bumpMap: walnutTex.bumpMap,
        bumpScale: 0.007,
        roughnessMap: walnutTex.roughnessMap,
        color: 0xf2e2cf,
        roughness: 0.44,
        metalness: 0.04
      })
    );
    const deskTop = new THREE.Mesh(deskTopGeo, deskMat);
    deskTop.position.set(0, 0.85, -0.2);
    deskTop.castShadow = !isSoftwareGl;
    deskTop.receiveShadow = !isSoftwareGl;
    deskGroup.add(deskTop);

    // Subtle flush-recessed micro-LED under-edge reveal (sleek, never chunky)
    const edgeTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2e30, emissive: 0xdfff00, emissiveIntensity: 0.28, roughness: 0.34, metalness: 0.35 }));
    const edgeTrim = new THREE.Mesh(track(new THREE.BoxGeometry(3.16, 0.006, 0.01)), edgeTrimMat);
    edgeTrim.position.set(0, 0.794, 0.312);
    deskGroup.add(edgeTrim);

    // Flush-mounted brushed aluminum desk cable grommet behind monitor stand
    const grommetRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.036, 0.005, 8, 22)), aluMat);
    grommetRing.rotation.x = Math.PI / 2;
    grommetRing.position.set(0, 0.866, -0.58);
    deskGroup.add(grommetRing);

    // Under-desk slim walnut & steel storage drawer bays (left & right) with machined pulls
    const legSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.36, metalness: 0.82 }));
    [-1.02, 1.02].forEach(dx => {
      const drawerShell = new THREE.Mesh(track(new RoundedBoxGeometry(0.76, 0.095, 0.56, 2, 0.008)), legSteelMat);
      drawerShell.position.set(dx, 0.742, -0.02);
      drawerShell.castShadow = !isSoftwareGl;
      deskGroup.add(drawerShell);

      const drawerFront = new THREE.Mesh(track(new RoundedBoxGeometry(0.74, 0.082, 0.024, 2, 0.006)), walnutAccentMat);
      drawerFront.position.set(dx, 0.742, 0.268);
      deskGroup.add(drawerFront);

      const pullBar = new THREE.Mesh(track(new RoundedBoxGeometry(0.22, 0.012, 0.018, 2, 0.004)), aluMat);
      pullBar.position.set(dx, 0.742, 0.285);
      deskGroup.add(pullBar);
    });

    // Architectural Open T-Frame Powder-Coated Steel Legs (replaces heavy slab blocks!)
    const footPadMat = track(new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.9 }));
    [-1.42, 1.42].forEach(lx => {
      // Top mounting rail under desk slab
      const topRail = new THREE.Mesh(track(new RoundedBoxGeometry(0.08, 0.036, 0.66, 2, 0.008)), legSteelMat);
      topRail.position.set(lx, 0.775, -0.18);
      deskGroup.add(topRail);

      // Dual sleek rectangular steel columns with open architectural gap between them
      [-0.36, 0.0].forEach(cz => {
        const col = new THREE.Mesh(track(new RoundedBoxGeometry(0.068, 0.74, 0.068, 2, 0.01)), legSteelMat);
        col.position.set(lx, 0.405, cz);
        col.castShadow = !isSoftwareGl;
        col.receiveShadow = !isSoftwareGl;
        deskGroup.add(col);
      });

      // Lower brushed-metal tie bar joining twin columns
      const lowTie = new THREE.Mesh(track(new RoundedBoxGeometry(0.044, 0.032, 0.36, 2, 0.006)), aluMat);
      lowTie.position.set(lx, 0.22, -0.18);
      deskGroup.add(lowTie);

      // Tapered steel sled foot anchored cleanly on rug with rubber leveling gliders
      const sledFoot = new THREE.Mesh(track(new RoundedBoxGeometry(0.092, 0.034, 0.76, 3, 0.01)), legSteelMat);
      sledFoot.position.set(lx, 0.03, -0.18);
      sledFoot.castShadow = !isSoftwareGl;
      deskGroup.add(sledFoot);

      [-0.48, 0.12].forEach(fz => {
        const glide = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 16)), footPadMat);
        glide.position.set(lx, 0.007, fz);
        deskGroup.add(glide);
      });
    });

    // Twin structural steel stringer crossbar & rear suspended cable-management tray
    const legCrossbar = new THREE.Mesh(track(new RoundedBoxGeometry(2.76, 0.048, 0.048, 2, 0.008)), legSteelMat);
    legCrossbar.position.set(0, 0.69, -0.36);
    deskGroup.add(legCrossbar);

    const cableTray = new THREE.Mesh(track(new RoundedBoxGeometry(1.56, 0.072, 0.16, 2, 0.008)), legSteelMat);
    cableTray.position.set(0, 0.66, -0.52);
    deskGroup.add(cableTray);

    // --- G. TRIPLE MONITORS (REAL ARTICULATED ALUMINUM ARM RIG, VESA MOUNTS, BRAIDED CABLES) ---
    const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x16191c, roughness: 0.36, metalness: 0.72, envMapIntensity: 0.7 }));
    const armMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.85 }));
    const cableMat = track(new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.82, metalness: 0.05 }));

    // Split-brush rubber interior inside aluminum desk cable grommet
    const grommetInsert = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 22)),
      track(new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.94, metalness: 0.02 }))
    );
    grommetInsert.position.set(0, 0.864, -0.58);
    deskGroup.add(grommetInsert);

    // Shared Heavy-Duty Gas-Spring Triple Monitor Desk Clamp Pedestal (matching articulating reference rig!)
    const armMatteBlack = track(
      new THREE.MeshStandardMaterial({
        color: 0x1d2126,
        bumpMap: polymerTex.bumpMap,
        bumpScale: 0.0008,
        roughness: 0.42,
        metalness: 0.48,
        envMapIntensity: 0.55
      })
    );
    const armSatinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x262b32,
        roughness: 0.32,
        metalness: 0.68,
        envMapIntensity: 0.72
      })
    );
    const vesaPlateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x21252b,
        roughness: 0.38,
        metalness: 0.64,
        envMapIntensity: 0.62
      })
    );
    const vesaBoltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.22,
        metalness: 0.92,
        envMapIntensity: 1.0
      })
    );

    // Helper: create exact point-to-point oriented die-cast boom segment (zero floating joints!)
    const makeOrientedArmBeam = (
      pA: THREE.Vector3,
      pB: THREE.Vector3,
      width: number,
      height: number,
      radius: number,
      mat: THREE.Material
    ) => {
      const len = pA.distanceTo(pB);
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const g = new THREE.Group();
      g.position.copy(mid);
      g.lookAt(pB);
      const beam = new THREE.Mesh(track(new RoundedBoxGeometry(width, height, len, 3, radius)), mat);
      beam.castShadow = !isSoftwareGl;
      g.add(beam);
      return { group: g, len };
    };

    // Sculpted Rounded Teardrop Desk-Surface Clamp Pedestal Base
    const baseShape = new THREE.Shape();
    baseShape.moveTo(-0.068, -0.055);
    baseShape.quadraticCurveTo(0, -0.078, 0.068, -0.055);
    baseShape.bezierCurveTo(0.088, -0.032, 0.082, 0.038, 0.048, 0.068);
    baseShape.quadraticCurveTo(0, 0.086, -0.048, 0.068);
    baseShape.bezierCurveTo(-0.082, 0.038, -0.088, -0.032, -0.068, -0.055);
    const baseGeo = track(
      new THREE.ExtrudeGeometry(baseShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 4,
        curveSegments: 20
      })
    );
    baseGeo.rotateX(Math.PI / 2);
    const clampPedestal = new THREE.Mesh(baseGeo, armMatteBlack);
    clampPedestal.position.set(0, 0.892, -0.535);
    clampPedestal.castShadow = !isSoftwareGl;
    deskGroup.add(clampPedestal);

    // Raised stepped dual-arm pivot collar on pedestal
    const pedestalCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.048, 0.042, 26)), armSatinMat);
    pedestalCollar.position.set(0, 0.916, -0.535);
    pedestalCollar.castShadow = !isSoftwareGl;
    deskGroup.add(pedestalCollar);

    const centralHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.038, 0.072, 24)), armMatteBlack);
    centralHub.position.set(0, 0.968, -0.535);
    centralHub.castShadow = !isSoftwareGl;
    deskGroup.add(centralHub);

    const centralRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 24)), vesaBoltMat);
    centralRing.position.set(0, 0.946, -0.535);
    deskGroup.add(centralRing);

    // Realistic Under-Desk Steel C-Clamp Jaw Bracket + Threaded Screw Rod + Star Thumbknob
    const clampBackPlate = new THREE.Mesh(track(new RoundedBoxGeometry(0.095, 0.105, 0.014, 2, 0.003)), vesaBoltMat);
    clampBackPlate.position.set(0, 0.818, -0.598);
    deskGroup.add(clampBackPlate);
    const clampBottomLip = new THREE.Mesh(track(new RoundedBoxGeometry(0.095, 0.012, 0.075, 2, 0.003)), vesaBoltMat);
    clampBottomLip.position.set(0, 0.77, -0.568);
    deskGroup.add(clampBottomLip);
    const clampPad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 20)), vesaBoltMat);
    clampPad.position.set(0, 0.822, -0.556);
    deskGroup.add(clampPad);
    const clampRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.088, 12)), vesaBoltMat);
    clampRod.position.set(0, 0.778, -0.556);
    deskGroup.add(clampRod);
    const clampKnob = new THREE.Mesh(track(new RoundedBoxGeometry(0.044, 0.018, 0.022, 2, 0.005)), armMatteBlack);
    clampKnob.position.set(0, 0.736, -0.556);
    deskGroup.add(clampKnob);

    const vesaScrewGeo = track(new THREE.CylinderGeometry(0.0046, 0.0046, 0.005, 10));
    const vesaWasherGeo = track(new THREE.CylinderGeometry(0.007, 0.007, 0.0022, 12));
    const hexPinGeo = track(new THREE.CylinderGeometry(0.0068, 0.0068, 0.058, 6));

    // Articulated Gas-Spring VESA Mounting Plate + Twin-Cheek Knuckle + Top Tension Thumbscrew
    const attachRealVesaMount = (parent: THREE.Group, size = 0.13) => {
      const vGroup = new THREE.Group();
      vGroup.position.set(0, 0, -0.028);
      parent.add(vGroup);

      // Flush recessed rear adapter box against monitor shell
      const recessBox = new THREE.Mesh(
        track(new RoundedBoxGeometry(size * 1.12, size * 1.12, 0.009, 2, 0.003)),
        frameMat
      );
      recessBox.position.set(0, 0, -0.002);
      vGroup.add(recessBox);

      // Die-cast matte-black 100x100mm beveled VESA plate
      const plate = new THREE.Mesh(
        track(new RoundedBoxGeometry(size, size, 0.010, 2, 0.003)),
        vesaPlateMat
      );
      plate.position.set(0, 0, -0.010);
      plate.castShadow = !isSoftwareGl;
      vGroup.add(plate);

      // Stamped X-rib reinforcement on plate rear face
      const ribGeo = track(new RoundedBoxGeometry(size * 0.90, 0.010, 0.0035, 1, 0.001));
      const ribA = new THREE.Mesh(ribGeo, armMatteBlack);
      ribA.rotation.z = Math.PI / 4;
      ribA.position.set(0, 0, -0.016);
      vGroup.add(ribA);
      const ribB = new THREE.Mesh(ribGeo, armMatteBlack);
      ribB.rotation.z = -Math.PI / 4;
      ribB.position.set(0, 0, -0.016);
      vGroup.add(ribB);

      // 4 stainless M4 mounting screws + washers
      const holeOffset = size * 0.37;
      [[-holeOffset, -holeOffset], [holeOffset, -holeOffset], [-holeOffset, holeOffset], [holeOffset, holeOffset]].forEach(([hx, hy]) => {
        const washer = new THREE.Mesh(vesaWasherGeo, armSatinMat);
        washer.rotation.x = Math.PI / 2;
        washer.position.set(hx, hy, -0.0165);
        vGroup.add(washer);
        const screw = new THREE.Mesh(vesaScrewGeo, vesaBoltMat);
        screw.rotation.x = Math.PI / 2;
        screw.position.set(hx, hy, -0.019);
        vGroup.add(screw);
      });

      // Top vertical knurled tilt-tension thumbscrew knob (signature detail from reference photo!)
      const tensionStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0048, 0.0048, 0.022, 10)), vesaBoltMat);
      tensionStem.position.set(0, size * 0.45, -0.026);
      vGroup.add(tensionStem);
      const tensionKnob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.009, 16)), armMatteBlack);
      tensionKnob.position.set(0, size * 0.45 + 0.012, -0.026);
      vGroup.add(tensionKnob);

      // Sculpted central articulating VESA knuckle yoke with twin cheek ears & silver hex pivot bolt
      const yokeBase = new THREE.Mesh(track(new RoundedBoxGeometry(0.052, 0.054, 0.028, 2, 0.005)), armMatteBlack);
      yokeBase.position.set(0, 0, -0.026);
      vGroup.add(yokeBase);

      const cheekGeo = track(new RoundedBoxGeometry(0.011, 0.044, 0.048, 2, 0.004));
      [-0.021, 0.021].forEach(cx => {
        const cheek = new THREE.Mesh(cheekGeo, armSatinMat);
        cheek.position.set(cx, 0, -0.052);
        vGroup.add(cheek);
      });

      const wristCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.017, 0.032, 18)), armMatteBlack);
      wristCylinder.rotation.z = Math.PI / 2;
      wristCylinder.position.set(0, 0, -0.066);
      vGroup.add(wristCylinder);

      const pivotWasherGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.004, 16));
      [-0.027, 0.027].forEach(wx => {
        const pw = new THREE.Mesh(pivotWasherGeo, armMatteBlack);
        pw.rotation.z = Math.PI / 2;
        pw.position.set(wx, 0, -0.066);
        vGroup.add(pw);
      });

      const hexBolt = new THREE.Mesh(hexPinGeo, vesaBoltMat);
      hexBolt.rotation.z = Math.PI / 2;
      hexBolt.position.set(0, 0, -0.066);
      vGroup.add(hexBolt);

      // Rear swivel fork connecting wrist bolt seamlessly into gas-spring upper arm
      const forkNeck = new THREE.Mesh(track(new RoundedBoxGeometry(0.040, 0.034, 0.034, 2, 0.005)), armSatinMat);
      forkNeck.position.set(0, 0, -0.088);
      vGroup.add(forkNeck);
    };

    // Helper: add broad tapered gas-spring upper arm shell + curved underside cable channel
    const addGasSpringForearm = (pElbow: THREE.Vector3, pWrist: THREE.Vector3) => {
      const { group: armGroup, len } = makeOrientedArmBeam(pElbow, pWrist, 0.052, 0.056, 0.012, armSatinMat);
      // Matte lower cable-management channel / spine curving cleanly under the forearm housing
      const cableSpine = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.036, 0.030, Math.max(0.08, len * 0.72), 3, 0.009)),
        armMatteBlack
      );
      cableSpine.position.set(0, -0.034, -len * 0.04);
      armGroup.add(cableSpine);

      // Decorative recessed top edge chamfer trim + elbow hex pin detail
      const topRidge = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.026, 0.008, Math.max(0.08, len * 0.86), 2, 0.003)),
        armMatteBlack
      );
      topRidge.position.set(0, 0.027, 0);
      armGroup.add(topRidge);

      const elbowBolt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.060, 6)), vesaBoltMat);
      elbowBolt.rotation.z = Math.PI / 2;
      elbowBolt.position.set(0, -0.008, -len * 0.42);
      armGroup.add(elbowBolt);

      deskGroup.add(armGroup);
    };

    // Center Monitor Gas-Spring Articulating Spine (rear-swept lower boom + broad rising forearm)
    const cBasePt = new THREE.Vector3(0, 0.99, -0.535);
    const cElbowPt = new THREE.Vector3(0, 1.155, -0.605);
    const cWristPt = new THREE.Vector3(0, 1.35, -0.528);
    deskGroup.add(makeOrientedArmBeam(cBasePt, cElbowPt, 0.048, 0.044, 0.009, armMatteBlack).group);
    const cElbowBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.028, 0.088, 22)), armSatinMat);
    cElbowBarrel.position.copy(cElbowPt);
    deskGroup.add(cElbowBarrel);
    const cElbowCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 18)), armMatteBlack);
    cElbowCap.position.set(cElbowPt.x, cElbowPt.y + 0.046, cElbowPt.z);
    deskGroup.add(cElbowCap);
    addGasSpringForearm(new THREE.Vector3(cElbowPt.x, cElbowPt.y + 0.026, cElbowPt.z), cWristPt);

    // Dual Side Swept Gas-Spring Articulating Arms (exact mirror of reference dual-arm geometry!)
    [-1, 1].forEach(side => {
      const targetX = side * (0.76 + 0.114 * Math.sin(0.42));
      const targetZ = -0.38 - 0.114 * Math.cos(0.42);
      const basePt = new THREE.Vector3(side * 0.032, 0.962, -0.535);
      const elbowPt = new THREE.Vector3(side * 0.425, 1.115, -0.605);
      const wristPt = new THREE.Vector3(targetX, 1.35, targetZ);

      // Angled die-cast rigid lower boom sweeping outward & upward
      const { group: lowerBoom } = makeOrientedArmBeam(basePt, elbowPt, 0.044, 0.042, 0.009, armMatteBlack);
      deskGroup.add(lowerBoom);

      // Cylindrical vertical elbow hinge barrel with metallic seam ring
      const elbowBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.027, 0.029, 0.094, 22)), armSatinMat);
      elbowBarrel.position.set(elbowPt.x, elbowPt.y + 0.022, elbowPt.z);
      elbowBarrel.castShadow = !isSoftwareGl;
      deskGroup.add(elbowBarrel);

      const elbowSeam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.029, 0.029, 0.005, 22)), vesaBoltMat);
      elbowSeam.position.set(elbowPt.x, elbowPt.y + 0.036, elbowPt.z);
      deskGroup.add(elbowSeam);

      const elbowTopCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 0.012, 20)), armMatteBlack);
      elbowTopCap.position.set(elbowPt.x, elbowPt.y + 0.072, elbowPt.z);
      deskGroup.add(elbowTopCap);

      // Broad tapered gas-spring upper arm with underside cable cover rising to monitor VESA yoke
      addGasSpringForearm(new THREE.Vector3(elbowPt.x, elbowPt.y + 0.052, elbowPt.z), wristPt);

      // Clean braided display + power cable routed underneath forearm straight to grommet
      const sideCableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(targetX, 1.24, targetZ + 0.01),
        new THREE.Vector3(elbowPt.x, 1.07, elbowPt.z - 0.012),
        new THREE.Vector3(side * 0.06, 0.94, -0.56),
        new THREE.Vector3(side * 0.02, 0.865, -0.58)
      ]);
      deskGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(sideCableCurve, 18, 0.0045, 6, false)), cableMat));
    });

    // 1. Center Monitor
    const centerMonitorGroup = new THREE.Group();
    centerMonitorGroup.position.set(0, 1.35, -0.42);
    deskGroup.add(centerMonitorGroup);

    const codeCanvas = document.createElement('canvas');
    codeCanvas.width = 1536;
    codeCanvas.height = 960;
    const cctx = codeCanvas.getContext('2d')!;
    cctx.scale(1.5, 1.5);
    const codeTexture = track(new THREE.CanvasTexture(codeCanvas));
    codeTexture.colorSpace = THREE.SRGBColorSpace;
    codeTexture.anisotropy = maxAnisotropy;

    const frameCenter = new THREE.Mesh(track(new RoundedBoxGeometry(1.10, 0.66, 0.028, 3, 0.01)), frameMat);
    frameCenter.position.set(0, 0, -0.014);
    frameCenter.castShadow = !isSoftwareGl;
    centerMonitorGroup.add(frameCenter);

    // Subtle slim bottom aluminum chin bezel
    const chinCenter = new THREE.Mesh(track(new RoundedBoxGeometry(1.092, 0.016, 0.012, 2, 0.003)), armMetalMat);
    chinCenter.position.set(0, -0.32, 0.0);
    centerMonitorGroup.add(chinCenter);

    const screenCenterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        map: codeTexture,
        emissiveMap: codeTexture,
        emissive: 0xffffff,
        emissiveIntensity: 0.94,
        roughness: 0.34,
        metalness: 0.04,
        envMapIntensity: 0.22
      })
    );
    const screenCenter = new THREE.Mesh(track(new THREE.PlaneGeometry(1.06, 0.62)), screenCenterMat);
    screenCenter.position.set(0, 0.003, 0.002);
    centerMonitorGroup.add(screenCenter);

    attachRealVesaMount(centerMonitorGroup, 0.135);

    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, -0.1, -0.04),
      new THREE.Vector3(-0.03, -0.32, -0.11),
      new THREE.Vector3(0.0, -0.485, -0.16)
    ]);
    centerMonitorGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(cableCurve, 12, 0.0045, 6, false)), cableMat));

    // BenQ-style Slim Monitor Lightbar with sculpted rear counterweight clamp
    const lightBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 20)),
      armMetalMat
    );
    lightBar.geometry.rotateZ(Math.PI / 2);
    lightBar.position.set(0, 0.352, 0.024);
    centerMonitorGroup.add(lightBar);

    const lightBarClip = new THREE.Mesh(track(new RoundedBoxGeometry(0.076, 0.028, 0.056, 2, 0.006)), frameMat);
    lightBarClip.position.set(0, 0.34, -0.012);
    centerMonitorGroup.add(lightBarClip);

    const lightBarWeight = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.072, 16)), aluMat);
    lightBarWeight.geometry.rotateZ(Math.PI / 2);
    lightBarWeight.position.set(0, 0.326, -0.042);
    centerMonitorGroup.add(lightBarWeight);

    // 2. Left Vertical Monitor
    const leftMonitorGroup = new THREE.Group();
    leftMonitorGroup.position.set(-0.76, 1.35, -0.38);
    leftMonitorGroup.rotation.y = 0.42;
    deskGroup.add(leftMonitorGroup);

    const vertCanvas = document.createElement('canvas');
    vertCanvas.width = 768;
    vertCanvas.height = 1200;
    const vctx = vertCanvas.getContext('2d')!;
    vctx.scale(1.5, 1.5);
    const vertTexture = track(new THREE.CanvasTexture(vertCanvas));
    vertTexture.colorSpace = THREE.SRGBColorSpace;
    vertTexture.anisotropy = maxAnisotropy;

    const frameLeft = new THREE.Mesh(track(new RoundedBoxGeometry(0.50, 0.78, 0.028, 3, 0.01)), frameMat);
    frameLeft.position.set(0, 0, -0.014);
    frameLeft.castShadow = !isSoftwareGl;
    leftMonitorGroup.add(frameLeft);

    attachRealVesaMount(leftMonitorGroup, 0.118);

    const screenLeftMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        map: vertTexture,
        emissiveMap: vertTexture,
        emissive: 0xffffff,
        emissiveIntensity: 0.94,
        roughness: 0.34,
        metalness: 0.04,
        envMapIntensity: 0.22
      })
    );
    const screenLeft = new THREE.Mesh(track(new THREE.PlaneGeometry(0.465, 0.745)), screenLeftMat);
    screenLeft.position.set(0, 0, 0.002);
    leftMonitorGroup.add(screenLeft);

    // 3. Right Horizontal Monitor
    const rightMonitorGroup = new THREE.Group();
    rightMonitorGroup.position.set(0.76, 1.35, -0.38);
    rightMonitorGroup.rotation.y = -0.42;
    deskGroup.add(rightMonitorGroup);

    const sideCanvas = document.createElement('canvas');
    sideCanvas.width = 960;
    sideCanvas.height = 720;
    const lctx = sideCanvas.getContext('2d')!;
    lctx.scale(1.5, 1.5);
    const sideTexture = track(new THREE.CanvasTexture(sideCanvas));
    sideTexture.colorSpace = THREE.SRGBColorSpace;
    sideTexture.anisotropy = maxAnisotropy;

    const frameRight = new THREE.Mesh(track(new RoundedBoxGeometry(0.74, 0.54, 0.028, 3, 0.01)), frameMat);
    frameRight.position.set(0, 0, -0.014);
    frameRight.castShadow = !isSoftwareGl;
    rightMonitorGroup.add(frameRight);

    attachRealVesaMount(rightMonitorGroup, 0.118);

    const screenRightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        map: sideTexture,
        emissiveMap: sideTexture,
        emissive: 0xffffff,
        emissiveIntensity: 0.94,
        roughness: 0.34,
        metalness: 0.04,
        envMapIntensity: 0.22
      })
    );
    const screenRight = new THREE.Mesh(track(new THREE.PlaneGeometry(0.705, 0.505)), screenRightMat);
    screenRight.position.set(0, 0, 0.002);
    rightMonitorGroup.add(screenRight);

    // --- H. STUDIO SPEAKERS (ANGLED ACOUSTIC ISOLATION WEDGES, WAVEGUIDE TWEETERS, CONCAVE CONES) ---
    const speakerMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.56, metalness: 0.14 }));
    const wooferMat = track(new THREE.MeshStandardMaterial({ color: 0x625a48, roughness: 0.5, metalness: 0.18 }));
    const tweeterMat = track(new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.26, metalness: 0.78 }));
    const speakerFoamMat = track(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.96, metalness: 0.0 }));
    const wooferConeProfile = [
      new THREE.Vector2(0, 0.007),
      new THREE.Vector2(0.015, 0.007),
      new THREE.Vector2(0.022, -0.009),
      new THREE.Vector2(0.043, 0.004),
      new THREE.Vector2(0.048, 0.004)
    ];
    const wooferConeGeo = track(new THREE.LatheGeometry(wooferConeProfile, 28));
    wooferConeGeo.rotateX(Math.PI / 2);

    const createSpeaker = (xPos: number, zPos: number, yRot: number) => {
      const sGroup = new THREE.Group();
      sGroup.position.set(xPos, 0.87, zPos);
      sGroup.rotation.y = yRot;

      // Dense acoustic foam isolation wedge pad pitched slightly upward toward listener
      const pad = new THREE.Mesh(track(new RoundedBoxGeometry(0.175, 0.024, 0.195, 2, 0.005)), speakerFoamMat);
      pad.position.set(0, 0.012, 0);
      sGroup.add(pad);

      const tiltGroup = new THREE.Group();
      tiltGroup.position.set(0, 0.15, 0);
      tiltGroup.rotation.x = -0.06;
      sGroup.add(tiltGroup);

      const cab = new THREE.Mesh(track(new RoundedBoxGeometry(0.16, 0.26, 0.185, 3, 0.016)), speakerMat);
      cab.castShadow = !isSoftwareGl;
      cab.receiveShadow = !isSoftwareGl;
      tiltGroup.add(cab);

      const wooferRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.006, 12, 28)), tweeterMat);
      wooferRim.position.set(0, -0.025, 0.092);
      tiltGroup.add(wooferRim);

      const woofer = new THREE.Mesh(wooferConeGeo, wooferMat);
      woofer.position.set(0, -0.025, 0.088);
      tiltGroup.add(woofer);

      const bassSlot = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.104, 0.013, 0.014, 2, 0.003)),
        track(new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.98 }))
      );
      bassSlot.position.set(0, -0.1, 0.09);
      tiltGroup.add(bassSlot);

      // Machined aluminum tweeter waveguide dish + silk dome tweeter
      const waveGuide = new THREE.Mesh(track(new THREE.TorusGeometry(0.025, 0.004, 10, 22)), aluMat);
      waveGuide.position.set(0, 0.068, 0.092);
      tiltGroup.add(waveGuide);
      const tweeter = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 18, 18)), tweeterMat);
      tweeter.position.set(0, 0.068, 0.088);
      tiltGroup.add(tweeter);

      // Subtle pinhole power LED
      const pwrLed = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.0032, 10)),
        track(new THREE.MeshBasicMaterial({ color: 0xede6d1 }))
      );
      pwrLed.position.set(0.056, -0.098, 0.094);
      tiltGroup.add(pwrLed);

      return sGroup;
    };

    deskGroup.add(createSpeaker(-1.18, -0.20, Math.PI / 7));
    deskGroup.add(createSpeaker(1.18, -0.20, -Math.PI / 7));

    // --- I. FLAGSHIP AIRFLOW + PANORAMIC GLASS GAMING SHOWCASE PC ---
    const pcGroup = new THREE.Group();
    pcGroup.position.set(1.48, 1.112, -0.05);
    pcGroup.rotation.y = 0.08; // Clean desk-aligned showcase: front RGB mesh + panoramic left glass both shine toward opening camera!
    deskGroup.add(pcGroup);

    const pcFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1d2229,
        bumpMap: brushedAlumTex.bumpMap,
        bumpScale: 0.0008,
        roughness: 0.36,
        metalness: 0.72,
        envMapIntensity: 0.85
      })
    );
    const pcPanelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x242a33,
        bumpMap: brushedAlumTex.bumpMap,
        bumpScale: 0.0009,
        roughness: 0.34,
        metalness: 0.76,
        envMapIntensity: 0.88
      })
    );
    const pcInteriorMat = track(
      new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.58, metalness: 0.34, envMapIntensity: 0.45 })
    );
    const pcSilverMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.82, envMapIntensity: 0.92 })
    );
    const pcCavityMat = track(new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.92, metalness: 0.08 }));
    const pcRubberMat = track(new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.94, metalness: 0.02 }));
    const pcCopperMat = track(new THREE.MeshStandardMaterial({ color: 0xc97b42, roughness: 0.26, metalness: 0.9, envMapIntensity: 0.9 }));

    // Fine semi-transparent perforated hexagonal airflow mesh texture (reveals glowing RGB fans behind it!)
    const frontMeshCanvas = document.createElement('canvas');
    frontMeshCanvas.width = 256;
    frontMeshCanvas.height = 512;
    const fmx = frontMeshCanvas.getContext('2d')!;
    fmx.clearRect(0, 0, 256, 512);
    fmx.fillStyle = '#181d24';
    fmx.fillRect(0, 0, 256, 512);
    fmx.globalCompositeOperation = 'destination-out';
    for (let y = 6; y < 512; y += 11) {
      const shift = ((Math.round(y / 11)) & 1) * 5.5;
      for (let x = 5; x < 256; x += 11) {
        fmx.beginPath();
        fmx.arc(x + shift, y, 3.85, 0, Math.PI * 2);
        fmx.fill();
      }
    }
    fmx.globalCompositeOperation = 'source-over';
    const frontMeshTex = track(new THREE.CanvasTexture(frontMeshCanvas));
    frontMeshTex.colorSpace = THREE.SRGBColorSpace;
    frontMeshTex.anisotropy = maxAnisotropy;
    const frontMeshMat = track(
      new THREE.MeshStandardMaterial({
        map: frontMeshTex,
        color: 0x9aa4b2,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.38,
        metalness: 0.78,
        envMapIntensity: 0.72,
        side: THREE.DoubleSide
      })
    );

    // Opaque perforated dust filter texture for top radiator & right airflow vents
    const ventCanvas = document.createElement('canvas');
    ventCanvas.width = 256;
    ventCanvas.height = 256;
    const vctxPc = ventCanvas.getContext('2d')!;
    vctxPc.fillStyle = '#0e1116';
    vctxPc.fillRect(0, 0, 256, 256);
    for (let vy = 4; vy < 256; vy += 8) {
      const xShift = ((vy / 8) & 1) * 4;
      for (let vx = 4; vx < 256; vx += 8) {
        vctxPc.fillStyle = '#2d343e';
        vctxPc.beginPath();
        vctxPc.arc(vx + xShift, vy, 2.3, 0, Math.PI * 2);
        vctxPc.fill();
        vctxPc.fillStyle = '#05070a';
        vctxPc.beginPath();
        vctxPc.arc(vx + xShift, vy, 1.5, 0, Math.PI * 2);
        vctxPc.fill();
      }
    }
    const ventTex = track(new THREE.CanvasTexture(ventCanvas));
    ventTex.colorSpace = THREE.SRGBColorSpace;
    ventTex.wrapS = ventTex.wrapT = THREE.RepeatWrapping;
    ventTex.repeat.set(2.0, 4.0);
    ventTex.anisotropy = maxAnisotropy;
    const ventMat = track(
      new THREE.MeshStandardMaterial({
        map: ventTex,
        bumpMap: ventTex,
        bumpScale: 0.007,
        color: 0xb0bac7,
        roughness: 0.42,
        metalness: 0.78,
        envMapIntensity: 0.6
      })
    );

    // Crisp outer chassis dimensions: 0.242m W x 0.456m H x 0.458m D
    // 1. Rear steel wall with full I/O shield, 7 PCIe brackets & ATX PSU bay
    const pcBack = new THREE.Mesh(track(new RoundedBoxGeometry(0.242, 0.456, 0.014, 2, 0.004)), pcFrameMat);
    pcBack.position.set(0, 0, -0.222);
    pcBack.castShadow = !isSoftwareGl;
    pcGroup.add(pcBack);

    const ioShield = new THREE.Mesh(track(new RoundedBoxGeometry(0.044, 0.148, 0.008, 2, 0.002)), pcSilverMat);
    ioShield.position.set(0.046, 0.095, -0.231);
    pcGroup.add(ioShield);
    for (let pi = 0; pi < 5; pi++) {
      const port = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.012, 0.006)), pcCavityMat);
      port.position.set(0.046, 0.142 - pi * 0.024, -0.234);
      pcGroup.add(port);
    }
    for (let si = 0; si < 7; si++) {
      const slot = new THREE.Mesh(track(new THREE.BoxGeometry(0.105, 0.008, 0.006)), pcSilverMat);
      slot.position.set(-0.02, 0.008 - si * 0.018, -0.231);
      pcGroup.add(slot);
    }
    const rearExhaustGrill = new THREE.Mesh(track(new THREE.CircleGeometry(0.050, 22)), ventMat);
    rearExhaustGrill.rotation.y = Math.PI;
    rearExhaustGrill.position.set(-0.032, 0.118, -0.2305);
    pcGroup.add(rearExhaustGrill);
    const psuRearGrill = new THREE.Mesh(track(new RoundedBoxGeometry(0.145, 0.082, 0.006, 2, 0.002)), ventMat);
    psuRearGrill.position.set(0.004, -0.165, -0.230);
    pcGroup.add(psuRearGrill);
    const acInlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.022, 0.008)), pcCavityMat);
    acInlet.position.set(0.068, -0.184, -0.231);
    pcGroup.add(acInlet);

    // 2. Solid Right Brushed-Gunmetal Panel with Subtle Vertical Airflow Vent Strip
    const pcRight = new THREE.Mesh(track(new RoundedBoxGeometry(0.018, 0.456, 0.456, 2, 0.005)), pcFrameMat);
    pcRight.position.set(0.112, 0, 0);
    pcRight.castShadow = !isSoftwareGl;
    pcGroup.add(pcRight);
    const rightOuterDoor = new THREE.Mesh(track(new RoundedBoxGeometry(0.006, 0.428, 0.428, 2, 0.003)), pcPanelMat);
    rightOuterDoor.position.set(0.122, 0, 0);
    pcGroup.add(rightOuterDoor);
    const rightVentSlot = new THREE.Mesh(track(new THREE.PlaneGeometry(0.088, 0.34)), ventMat);
    rightVentSlot.rotation.y = Math.PI / 2;
    rightVentSlot.position.set(0.126, 0.012, 0.118);
    pcGroup.add(rightVentSlot);
    [[-0.20, 0.16], [-0.20, -0.16]].forEach(([rz, ry]) => {
      const screw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12)), pcSilverMat);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(0.126, ry, rz);
      pcGroup.add(screw);
    });

    // 3. Top Radiator Deck + Magnetic Dust Filter Grill + Front-Edge I/O Cluster
    const pcTop = new THREE.Mesh(track(new RoundedBoxGeometry(0.242, 0.022, 0.458, 2, 0.005)), pcFrameMat);
    pcTop.position.set(0, 0.217, 0);
    pcTop.castShadow = !isSoftwareGl;
    pcGroup.add(pcTop);

    const topGrillFrame = new THREE.Mesh(track(new RoundedBoxGeometry(0.138, 0.004, 0.335, 2, 0.002)), pcPanelMat);
    topGrillFrame.position.set(-0.018, 0.228, -0.028);
    pcGroup.add(topGrillFrame);
    const topGrillMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.124, 0.320)), ventMat);
    topGrillMesh.rotation.x = -Math.PI / 2;
    topGrillMesh.position.set(-0.018, 0.2305, -0.028);
    pcGroup.add(topGrillMesh);

    // Front-top machined I/O cluster (glowing power ring, USB-C, 2x USB-A, audio jack)
    const pwrRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.0085, 0.0018, 8, 20)), pcSilverMat);
    pwrRing.rotation.x = Math.PI / 2;
    pwrRing.position.set(-0.068, 0.229, 0.184);
    pcGroup.add(pwrRing);
    const pwrDot = new THREE.Mesh(track(new THREE.CircleGeometry(0.0046, 12)), track(new THREE.MeshBasicMaterial({ color: 0x00e5ff })));
    pwrDot.rotation.x = -Math.PI / 2;
    pwrDot.position.set(-0.068, 0.2295, 0.184);
    pcGroup.add(pwrDot);
    const usbC = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.003, 0.005)), pcSilverMat);
    usbC.position.set(-0.026, 0.229, 0.184);
    pcGroup.add(usbC);
    [0.006, 0.032].forEach((ux) => {
      const usbA = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.003, 0.007)), track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
      usbA.position.set(ux, 0.229, 0.184);
      pcGroup.add(usbA);
    });
    const audioJack = new THREE.Mesh(track(new THREE.CircleGeometry(0.0032, 10)), pcCavityMat);
    audioJack.rotation.x = -Math.PI / 2;
    audioJack.position.set(0.062, 0.229, 0.184);
    pcGroup.add(audioJack);

    // 4. Bottom Deck + Elevated Brushed-Aluminum Anti-Vibration Feet (flush on desk y=0.865!)
    const pcBottom = new THREE.Mesh(track(new RoundedBoxGeometry(0.242, 0.024, 0.458, 2, 0.005)), pcFrameMat);
    pcBottom.position.set(0, -0.216, 0);
    pcBottom.castShadow = !isSoftwareGl;
    pcGroup.add(pcBottom);

    const footMetalGeo = track(new THREE.CylinderGeometry(0.020, 0.022, 0.016, 20));
    const footPadGeo = track(new THREE.CylinderGeometry(0.020, 0.020, 0.004, 20));
    [[-0.088, -0.175], [0.088, -0.175], [-0.088, 0.175], [0.088, 0.175]].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footMetalGeo, pcSilverMat);
      foot.position.set(fx, -0.236, fz);
      pcGroup.add(foot);
      const pad = new THREE.Mesh(footPadGeo, pcRubberMat);
      pad.position.set(fx, -0.245, fz);
      pcGroup.add(pad);
    });

    // 5. Seamless Panoramic Glass-Front Showcase Frame (O11 Vision / H9 Flow dual-glass corner build!)
    // Right anodized front structural pillar only (front-left corner is frameless edge-to-edge glass!)
    const fRightPillar = new THREE.Mesh(track(new RoundedBoxGeometry(0.024, 0.452, 0.024, 2, 0.005)), pcFrameMat);
    fRightPillar.position.set(0.109, 0, 0.218);
    pcGroup.add(fRightPillar);
    const fRightTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.004, 0.402, 0.004)), pcSilverMat);
    fRightTrim.position.set(0.095, 0.006, 0.231);
    pcGroup.add(fRightTrim);

    const fTopLip = new THREE.Mesh(track(new RoundedBoxGeometry(0.242, 0.030, 0.024, 2, 0.005)), pcFrameMat);
    fTopLip.position.set(0, 0.211, 0.218);
    pcGroup.add(fTopLip);
    const fBotLip = new THREE.Mesh(track(new RoundedBoxGeometry(0.242, 0.052, 0.024, 2, 0.005)), pcFrameMat);
    fBotLip.position.set(0, -0.200, 0.218);
    pcGroup.add(fBotLip);
    // Clean bottom front subtle backlit cyan badge line
    const frontAccent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.072, 0.004, 0.004)),
      track(new THREE.MeshBasicMaterial({ color: 0x00e5ff }))
    );
    frontAccent.position.set(0, -0.194, 0.231);
    pcGroup.add(frontAccent);

    // Subtle vertical silicone glass-seam seal marking the frameless mitered front-left glass corner
    const glassCornerSeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.005, 0.398, 0.005)),
      track(new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.18, metalness: 0.45 }))
    );
    glassCornerSeam.position.set(-0.118, 0.002, 0.222);
    pcGroup.add(glassCornerSeam);

    // Left glass-side slim upper/lower anodized rails
    const glTopRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.016, 0.432)), pcFrameMat);
    glTopRail.position.set(-0.116, 0.200, 0.002);
    pcGroup.add(glTopRail);
    const glBotRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.018, 0.432)), pcFrameMat);
    glBotRail.position.set(-0.116, -0.196, 0.002);
    pcGroup.add(glBotRail);

    // 6. Full Interior Motherboard Tray, PSU Shroud & Rubber Cable Grommets
    const moboTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.420, 0.415)), pcInteriorMat);
    moboTray.position.set(0.095, 0.002, -0.008);
    pcGroup.add(moboTray);

    const psuShroudTop = new THREE.Mesh(track(new RoundedBoxGeometry(0.205, 0.012, 0.365, 2, 0.003)), pcInteriorMat);
    psuShroudTop.position.set(-0.008, -0.118, -0.036);
    pcGroup.add(psuShroudTop);
    const psuShroudFront = new THREE.Mesh(track(new RoundedBoxGeometry(0.008, 0.092, 0.365, 2, 0.002)), pcPanelMat);
    psuShroudFront.position.set(-0.106, -0.162, -0.036);
    pcGroup.add(psuShroudFront);
    const psuAccentBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.003, 0.004, 0.145)),
      track(new THREE.MeshBasicMaterial({ color: 0x00d8ff }))
    );
    psuAccentBar.position.set(-0.111, -0.132, -0.045);
    pcGroup.add(psuAccentBar);

    // Vertical rubber cable-routing grommets on motherboard tray
    [-0.088, 0.036].forEach((gy) => {
      const grom = new THREE.Mesh(track(new RoundedBoxGeometry(0.010, 0.072, 0.030, 2, 0.004)), pcRubberMat);
      grom.position.set(0.092, gy, 0.082);
      pcGroup.add(grom);
    });

    // Tight-radius internal showcase lighting (illuminates GPU, heatsink fins, RAM & cables without tinting nearby speaker!)
    const pcInnerGlow = new THREE.PointLight(0x7be0ff, 0.58, 0.44, 2);
    pcInnerGlow.position.set(-0.02, 0.06, 0.02);
    pcGroup.add(pcInnerGlow);

    // 7. Full ATX Motherboard + Brushed VRM Heatsinks + M.2 Shields + Braided 24-Pin ATX Cable
    const moboPcb = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.305, 0.258)), track(new THREE.MeshStandardMaterial({ color: 0x10141a, roughness: 0.65, metalness: 0.25 })));
    moboPcb.position.set(0.084, 0.038, -0.068);
    pcGroup.add(moboPcb);

    const vrmLeft = new THREE.Mesh(track(new RoundedBoxGeometry(0.034, 0.125, 0.046, 2, 0.004)), pcSilverMat);
    vrmLeft.position.set(0.066, 0.118, -0.172);
    pcGroup.add(vrmLeft);
    const vrmTop = new THREE.Mesh(track(new RoundedBoxGeometry(0.026, 0.032, 0.122, 2, 0.004)), pcSilverMat);
    vrmTop.position.set(0.070, 0.165, -0.086);
    pcGroup.add(vrmTop);
    const m2ShieldA = new THREE.Mesh(track(new RoundedBoxGeometry(0.014, 0.026, 0.138, 2, 0.003)), pcSilverMat);
    m2ShieldA.position.set(0.076, -0.002, -0.052);
    pcGroup.add(m2ShieldA);
    const chipsetSink = new THREE.Mesh(track(new RoundedBoxGeometry(0.018, 0.062, 0.068, 2, 0.004)), pcPanelMat);
    chipsetSink.position.set(0.076, -0.058, 0.016);
    pcGroup.add(chipsetSink);

    // Sleek sleeved 24-pin ATX power harness curving neatly into grommet
    [-0.014, -0.005, 0.005, 0.014].forEach((hy, hi) => {
      const atxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.078, 0.052 + hy, 0.054),
        new THREE.Vector3(0.052, 0.052 + hy, 0.072),
        new THREE.Vector3(0.088, 0.046 + hy, 0.084)
      ]);
      pcGroup.add(
        new THREE.Mesh(
          track(new THREE.TubeGeometry(atxCurve, 10, 0.003, 6, false)),
          hi % 2 === 0 ? pcSilverMat : cableMat
        )
      );
    });

    // 8. Flagship Triple-Slot RTX-Style GPU + Backplate + Copper Pipes + Support Pillar + 12VHPWR Cables
    const gpuBody = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.072, 0.084, 0.305, 3, 0.007)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.28, metalness: 0.86, envMapIntensity: 0.95 }))
    );
    gpuBody.position.set(0.004, -0.044, -0.045);
    pcGroup.add(gpuBody);

    const gpuBackplate = new THREE.Mesh(track(new RoundedBoxGeometry(0.074, 0.008, 0.306, 2, 0.003)), pcSilverMat);
    gpuBackplate.position.set(0.004, 0.000, -0.045);
    pcGroup.add(gpuBackplate);

    const gpuRgbMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.25,
        roughness: 0.18
      })
    );
    const gpuLightbar = new THREE.Mesh(track(new THREE.BoxGeometry(0.006, 0.009, 0.245)), gpuRgbMat);
    gpuLightbar.position.set(-0.034, -0.016, -0.045);
    pcGroup.add(gpuLightbar);

    [-0.10, -0.02, 0.06].forEach((cz) => {
      const pipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.076, 10)), pcCopperMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0.004, -0.068, cz);
      pcGroup.add(pipe);
    });

    // Machined aluminum anti-sag GPU support pillar resting cleanly on PSU shroud
    const gpuSupport = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.007, 0.034, 14)), pcSilverMat);
    gpuSupport.position.set(-0.022, -0.101, 0.095);
    pcGroup.add(gpuSupport);

    [-0.010, 0, 0.010].forEach((cz, ci) => {
      const pwrCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.028, -0.044, 0.055 + cz),
        new THREE.Vector3(-0.052, -0.078, 0.066 + cz),
        new THREE.Vector3(-0.015, -0.114, 0.062 + cz)
      ]);
      pcGroup.add(
        new THREE.Mesh(
          track(new THREE.TubeGeometry(pwrCurve, 12, 0.0032, 6, false)),
          ci === 1 ? cableMat : pcSilverMat
        )
      );
    });

    // 9. 4× Illuminated DDR5 ARGB RAM Sticks
    const ramMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.35,
        metalness: 0.25,
        roughness: 0.18
      })
    );
    for (let i = 0; i < 4; i++) {
      const ramBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.088, 0.007)), pcSilverMat);
      ramBody.position.set(0.064, 0.096, -0.008 + i * 0.014);
      pcGroup.add(ramBody);
      const ramGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.007, 0.086, 0.0055)), ramMat);
      ramGlow.position.set(0.048, 0.096, -0.008 + i * 0.014);
      pcGroup.add(ramGlow);
    }

    // 10. AIO LCD CPU Cooler Pump Block + Top 360mm Aluminum Radiator + Twin Braided Hoses
    const topRadiator = new THREE.Mesh(track(new RoundedBoxGeometry(0.122, 0.026, 0.315, 2, 0.004)), pcPanelMat);
    topRadiator.position.set(-0.016, 0.194, -0.024);
    pcGroup.add(topRadiator);

    const pumpHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.038, 0.034, 28)), pcFrameMat);
    pumpHousing.rotation.z = Math.PI / 2;
    pumpHousing.position.set(0.060, 0.096, -0.092);
    pcGroup.add(pumpHousing);

    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 128;
    lcdCanvas.height = 128;
    const lcdCtx = lcdCanvas.getContext('2d')!;
    lcdCtx.fillStyle = '#06111a';
    lcdCtx.fillRect(0, 0, 128, 128);
    lcdCtx.strokeStyle = '#00e5ff';
    lcdCtx.lineWidth = 7;
    lcdCtx.beginPath();
    lcdCtx.arc(64, 64, 51, -Math.PI * 0.72, Math.PI * 0.85);
    lcdCtx.stroke();
    lcdCtx.fillStyle = '#ffffff';
    lcdCtx.font = 'bold 36px "JetBrains Mono", monospace';
    lcdCtx.textAlign = 'center';
    lcdCtx.fillText('38°', 64, 70);
    lcdCtx.fillStyle = '#38bdf8';
    lcdCtx.font = 'bold 13px "JetBrains Mono", monospace';
    lcdCtx.fillText('LIQUID', 64, 95);
    const lcdTex = track(new THREE.CanvasTexture(lcdCanvas));
    lcdTex.colorSpace = THREE.SRGBColorSpace;
    const cpuPumpMat = track(
      new THREE.MeshStandardMaterial({
        map: lcdTex,
        emissiveMap: lcdTex,
        emissive: 0xffffff,
        emissiveIntensity: 1.15,
        roughness: 0.14
      })
    );
    const pumpScreen = new THREE.Mesh(track(new THREE.CircleGeometry(0.030, 26)), cpuPumpMat);
    pumpScreen.rotation.y = -Math.PI / 2;
    pumpScreen.position.set(0.042, 0.096, -0.092);
    pcGroup.add(pumpScreen);

    [-0.014, 0.014].forEach((oz) => {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.056, 0.122, -0.092 + oz),
        new THREE.Vector3(-0.008, 0.148, -0.018 + oz),
        new THREE.Vector3(-0.016, 0.184, 0.115 + oz)
      ]);
      pcGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(hoseCurve, 18, 0.0065, 8, false)), cableMat));
    });

    // 11. 6 Glowing Spinning ARGB Showcase Fans (3 FRONT AIRFLOW, 2 TOP RADIATOR, 1 REAR EXHAUST)
    const fanMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6f8ff,
        emissive: 0x00d8ff,
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.1
      })
    );
    const fanRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcffafe,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.35,
        roughness: 0.16
      })
    );
    const createShowcaseFan = (
      x: number,
      y: number,
      z: number,
      rotX: number,
      rotY: number,
      radius = 0.052
    ) => {
      const fg = new THREE.Group();
      fg.position.set(x, y, z);
      fg.rotation.set(rotX, rotY, 0);
      fg.add(new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.006, 8, 24)), pcFrameMat));
      const halo = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 0.90, 0.0038, 8, 26)), fanRingMat);
      halo.position.z = 0.004;
      fg.add(halo);
      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.27, radius * 0.27, 0.014, 16)), pcSilverMat);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      for (let bi = 0; bi < 7; bi++) {
        const bp = new THREE.Group();
        bp.rotation.z = (bi / 7) * Math.PI * 2;
        const blade = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 0.28, radius * 0.66, 0.0035)), fanMat);
        blade.position.set(0, radius * 0.56, 0);
        blade.rotation.y = 0.44;
        bp.add(blade);
        rotor.add(bp);
      }
      fg.add(rotor);
      pcGroup.add(fg);
      return rotor;
    };

    // 3 glowing stacked FRONT-CORNER intake RGB fans clearly visible straight through the panoramic glass front & side!
    pcFansRef.current.push(createShowcaseFan(0.006, 0.128, 0.192, 0, 0, 0.054));
    pcFansRef.current.push(createShowcaseFan(0.006, 0.012, 0.192, 0, 0, 0.054));
    pcFansRef.current.push(createShowcaseFan(0.006, -0.104, 0.192, 0, 0, 0.054));
    // 2 top AIO radiator exhaust fans
    pcFansRef.current.push(createShowcaseFan(-0.016, 0.172, -0.095, Math.PI / 2, 0, 0.048));
    pcFansRef.current.push(createShowcaseFan(-0.016, 0.172, 0.045, Math.PI / 2, 0, 0.048));
    // 1 rear exhaust fan
    pcFansRef.current.push(createShowcaseFan(-0.032, 0.118, -0.205, 0, 0, 0.046));

    // 12. Dual-Plane Panoramic Tempered Glass Front + Side Panels with Crisp Ceramic-Frit Borders
    const glassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0.11,
        roughness: 0.04,
        metalness: 0.24,
        envMapIntensity: 0.96,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const glassSide = new THREE.Mesh(track(new THREE.PlaneGeometry(0.432, 0.398)), glassMat);
    glassSide.rotation.y = -Math.PI / 2;
    glassSide.position.set(-0.118, 0.002, 0.006);
    pcGroup.add(glassSide);

    const glassFront = new THREE.Mesh(track(new THREE.PlaneGeometry(0.214, 0.398)), glassMat);
    glassFront.position.set(-0.011, 0.002, 0.224);
    pcGroup.add(glassFront);

    // Subtle specular glass diagonal sheen strips (reads clearly as real tempered glass on both faces!)
    const sheenMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const frontSheen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.052, 0.388)), sheenMat);
    frontSheen.rotation.z = -0.18;
    frontSheen.position.set(-0.048, 0.002, 0.225);
    pcGroup.add(frontSheen);

    // Crisp dark ceramic-frit edge border frame on BOTH tempered glass panels
    const fritMat = track(new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.2, metalness: 0.32 }));
    const fritHGeo = track(new THREE.BoxGeometry(0.002, 0.013, 0.432));
    const fritVGeo = track(new THREE.BoxGeometry(0.002, 0.398, 0.013));
    [0.194, -0.190].forEach((fy) => {
      const bar = new THREE.Mesh(fritHGeo, fritMat);
      bar.position.set(-0.1185, fy, 0.006);
      pcGroup.add(bar);
    });
    const rearSideFrit = new THREE.Mesh(fritVGeo, fritMat);
    rearSideFrit.position.set(-0.1185, 0.002, -0.206);
    pcGroup.add(rearSideFrit);

    const fritFHGeo = track(new THREE.BoxGeometry(0.214, 0.013, 0.002));
    const fritFVGeo = track(new THREE.BoxGeometry(0.013, 0.398, 0.002));
    [0.194, -0.190].forEach((fy) => {
      const bar = new THREE.Mesh(fritFHGeo, fritMat);
      bar.position.set(-0.011, fy, 0.2245);
      pcGroup.add(bar);
    });
    const rightFrontFrit = new THREE.Mesh(fritFVGeo, fritMat);
    rightFrontFrit.position.set(0.092, 0.002, 0.2245);
    pcGroup.add(rightFrontFrit);

    // --- J. DESK ACCESSORIES (WOVEN STITCHED DESKMAT, PBT 75% KEYBOARD, MOUSE, STONEWARE MUG, ARCHITECT LAMP, NOTEBOOK, SUCCULENT) ---
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 512;
    matCanvas.height = 256;
    const mctx = matCanvas.getContext('2d')!;
    mctx.fillStyle = '#202326';
    mctx.fillRect(0, 0, 512, 256);
    // Subtle authentic felt micro-grain texture
    for (let i = 0; i < 4800; i++) {
      const gx = Math.random() * 512;
      const gy = Math.random() * 256;
      const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      mctx.fillStyle = shade;
      mctx.fillRect(gx, gy, 2, 1);
    }
    // Fine stitched border seam around edge
    mctx.strokeStyle = 'rgba(215, 212, 198, 0.22)';
    mctx.lineWidth = 1.5;
    mctx.setLineDash([4, 4]);
    mctx.strokeRect(8, 8, 496, 240);
    const matTexture = track(new THREE.CanvasTexture(matCanvas));
    matTexture.colorSpace = THREE.SRGBColorSpace;
    matTexture.anisotropy = maxAnisotropy;
    const deskmat = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.96, 0.006, 0.38, 2, 0.0025)),
      track(new THREE.MeshStandardMaterial({ map: matTexture, roughness: 0.94, metalness: 0.0 }))
    );
    deskmat.position.set(0, 0.869, 0.05);
    deskmat.receiveShadow = !isSoftwareGl;
    deskGroup.add(deskmat);

    // Custom CNC 75% Mechanical Keyboard — Authentic Staggered Layout, Brass Weight, Rotary Knob, Legend Texture & Coiled Aviator Cable
    const kbGroup = new THREE.Group();
    kbGroup.position.set(-0.045, 0.875, 0.052);
    kbGroup.rotation.x = 0.095; // crisp 5.4° ergonomic typing angle
    deskGroup.add(kbGroup);

    const kbCaseMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e2228,
        roughness: 0.28,
        metalness: 0.84,
        envMapIntensity: 0.85
      })
    );
    const kbPlateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x111316,
        emissive: 0xfff1dc,
        emissiveIntensity: 0.14,
        roughness: 0.65,
        metalness: 0.35
      })
    );
    const kbRubberMat = track(new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.92, metalness: 0.0 }));

    // Anodized wedge chassis (outer CNC shell + recessed top bevel frame + rear brass accent weight)
    const kbBase = new THREE.Mesh(track(new RoundedBoxGeometry(0.328, 0.021, 0.132, 3, 0.004)), kbCaseMat);
    kbBase.position.set(0, 0.009, 0);
    kbBase.castShadow = !isSoftwareGl;
    kbBase.receiveShadow = !isSoftwareGl;
    kbGroup.add(kbBase);

    // Subtle rubber feet seating rear edge cleanly on felt mat
    [-0.13, 0.13].forEach((fx) => {
      const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.004, 0.01)), kbRubberMat);
      foot.position.set(fx, -0.002, -0.052);
      kbGroup.add(foot);
    });

    // Recessed switch-plate cavity with subtle warm keycap-gap backlight glow
    const kbPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.306, 0.114)), kbPlateMat);
    kbPlate.rotation.x = -Math.PI / 2;
    kbPlate.position.set(-0.002, 0.0202, 0.001);
    kbGroup.add(kbPlate);

    // Chamfered brushed-brass rear accent bar & side weight badge
    const kbBrassStrip = new THREE.Mesh(track(new RoundedBoxGeometry(0.28, 0.007, 0.007, 2, 0.0018)), brassMat);
    kbBrassStrip.position.set(0, 0.011, -0.066);
    kbGroup.add(kbBrassStrip);

    // Subtle thin raised front/rear anodized frame rails framing the key well
    [-0.061, 0.061].forEach((fz) => {
      const rail = new THREE.Mesh(track(new RoundedBoxGeometry(0.328, 0.006, 0.009, 2, 0.002)), kbCaseMat);
      rail.position.set(0, 0.022, fz);
      kbGroup.add(rail);
    });
    [-0.159, 0.159].forEach((fx) => {
      const rail = new THREE.Mesh(track(new RoundedBoxGeometry(0.009, 0.006, 0.132, 2, 0.002)), kbCaseMat);
      rail.position.set(fx, 0.022, 0);
      kbGroup.add(rail);
    });

    // Sculpted Cherry-profile tapered keycap base unit geometry (slight top taper & subtle concave finger dish)
    const unit = 0.019;
    const keyGap = 0.002;
    const makeKeyGeo = (uWidth: number, rowTilt: number) => {
      const w = uWidth * unit - keyGap;
      const d = unit - keyGap;
      const h = 0.0105;
      const g = new RoundedBoxGeometry(w, h, d, 2, 0.0016);
      const kp = g.attributes.position;
      for (let i = 0; i < kp.count; i++) {
        const x = kp.getX(i);
        const y = kp.getY(i);
        const z = kp.getZ(i);
        if (y > 0) {
          // Authentic keycap side-wall draft taper + subtle sculpted concave dish
          const nx = x * 0.78;
          const nz = z * 0.76 - 0.0007;
          const dish = uWidth < 4 ? -0.0011 * (1 - Math.min(1, (x / (w * 0.5)) ** 2 + (z / (d * 0.5)) ** 2)) : 0.0005;
          kp.setXYZ(i, nx, y + dish + (z / (d * 0.5)) * rowTilt, nz);
        }
      }
      g.computeVertexNormals();
      return track(g);
    };

    // High-contrast crisp procedural PBT top-legend sprite texture applied subtly on keycaps
    const legendCanvas = document.createElement('canvas');
    legendCanvas.width = 128;
    legendCanvas.height = 128;
    const lgt = legendCanvas.getContext('2d')!;
    lgt.fillStyle = '#f2f0eb';
    lgt.fillRect(0, 0, 128, 128);
    // Subtle PBT micro-stipple texture
    for (let i = 0; i < 420; i++) {
      const px = (i * 47) % 128;
      const py = (i * 83) % 128;
      lgt.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
      lgt.fillRect(px, py, 2, 2);
    }
    // Crisp sub-legend glyph mark on top-left corner so keys read authentically printed
    lgt.fillStyle = 'rgba(24,28,34,0.42)';
    lgt.fillRect(22, 24, 34, 8);
    lgt.fillRect(22, 38, 18, 5);
    const legendTex = track(new THREE.CanvasTexture(legendCanvas));
    legendTex.colorSpace = THREE.SRGBColorSpace;
    legendTex.anisotropy = maxAnisotropy;

    const keyMat = track(
      new THREE.MeshStandardMaterial({
        map: legendTex,
        color: 0xffffff,
        emissive: 0xdfff00,
        emissiveIntensity: 0.0,
        roughness: 0.68,
        metalness: 0.02
      })
    );
    const keyGeo = makeKeyGeo(1, 0);
    const kColor = new THREE.Color();

    // True staggered 75% key rows: [labelWidthInU, colorHex]
    const layoutRows: { keys: [number, number][]; rowTilt: number; z: number }[] = [
      // Function row (14 keys + space for top-right rotary brass knob)
      {
        z: -0.048,
        rowTilt: 0.0012,
        keys: [
          [1, 0xc85524], [1, 0xd8d3c8], [1, 0xd8d3c8], [1, 0xd8d3c8], [1, 0xd8d3c8],
          [1, 0x353b43], [1, 0x353b43], [1, 0x353b43], [1, 0x353b43],
          [1, 0xd8d3c8], [1, 0xd8d3c8], [1, 0xd8d3c8], [1, 0xd8d3c8], [1, 0x353b43], [1, 0x353b43]
        ]
      },
      // Number row (16u total)
      {
        z: -0.026,
        rowTilt: 0.0007,
        keys: [
          [1, 0x353b43], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [2, 0x2d333b], [1, 0x353b43]
        ]
      },
      // QWERTY row
      {
        z: -0.007,
        rowTilt: 0.0,
        keys: [
          [1.5, 0x2d333b], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [1.5, 0x2d333b], [1, 0x353b43]
        ]
      },
      // Home row
      {
        z: 0.012,
        rowTilt: -0.0005,
        keys: [
          [1.75, 0x2d333b], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [2.25, 0xc85524], [1, 0x353b43]
        ]
      },
      // Shift row
      {
        z: 0.031,
        rowTilt: -0.0008,
        keys: [
          [2.25, 0x2d333b], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca], [1, 0xdad5ca],
          [1.75, 0x2d333b], [1, 0x353b43], [1, 0x353b43]
        ]
      },
      // Bottom row with wide 6.25u spacebar + arrow cluster
      {
        z: 0.050,
        rowTilt: -0.001,
        keys: [
          [1.25, 0x2d333b], [1.25, 0x2d333b], [1.25, 0x2d333b],
          [6.25, 0x262b31],
          [1, 0x2d333b], [1, 0x2d333b], [1, 0x2d333b],
          [1, 0x353b43], [1, 0x353b43], [1, 0x353b43]
        ]
      }
    ];

    const keyLeftX = -0.1515;
    const singleKeyTransforms: { x: number; z: number; hex: number; tilt: number }[] = [];
    const wideKeyGeos = new Map<number, THREE.BufferGeometry>();

    layoutRows.forEach((row) => {
      let cursor = 0;
      row.keys.forEach(([wU, hex]) => {
        const cx = keyLeftX + (cursor + wU * 0.5) * unit;
        if (Math.abs(wU - 1) < 0.01) {
          singleKeyTransforms.push({ x: cx, z: row.z, hex, tilt: row.rowTilt });
        } else {
          if (!wideKeyGeos.has(wU)) wideKeyGeos.set(wU, makeKeyGeo(wU, 0));
          const wkMat = track(
            new THREE.MeshStandardMaterial({
              color: hex,
              roughness: wU > 4 ? 0.62 : 0.68,
              metalness: 0.03
            })
          );
          const wk = new THREE.Mesh(wideKeyGeos.get(wU)!, wkMat);
          wk.position.set(cx, 0.025, row.z);
          wk.rotation.x = row.rowTilt * 16;
          kbGroup.add(wk);
        }
        cursor += wU;
      });
    });

    // Instanced 1u keys (1 draw call for all 65+ sculpted 1u caps!)
    const keyMesh = new THREE.InstancedMesh(keyGeo, keyMat, singleKeyTransforms.length);
    const dummy = new THREE.Object3D();
    singleKeyTransforms.forEach((k, idx) => {
      dummy.position.set(k.x, 0.025, k.z);
      dummy.rotation.set(k.tilt * 16, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      keyMesh.setMatrixAt(idx, dummy.matrix);
      kColor.setHex(k.hex);
      keyMesh.setColorAt(idx, kColor);
    });
    keyMesh.instanceMatrix.needsUpdate = true;
    if (keyMesh.instanceColor) keyMesh.instanceColor.needsUpdate = true;
    kbGroup.add(keyMesh);

    // Knurled machined brushed-brass rotary volume encoder knob (top-right corner)
    const knobBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0085, 0.0092, 0.011, 24)), brassMat);
    knobBase.position.set(0.145, 0.0265, -0.048);
    kbGroup.add(knobBase);
    const knobRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0068, 0.0068, 0.002, 20)), frameMat);
    knobRing.position.set(0.145, 0.0322, -0.048);
    kbGroup.add(knobRing);

    // Sculpted ergonomic wireless mouse with separated button seam & knurled metal wheel
    const mouseMesh = new THREE.Mesh(
      track(createMouseBodyGeometry()),
      track(new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.36, metalness: 0.18 }))
    );
    mouseMesh.position.set(0.26, 0.875, 0.05);
    mouseMesh.castShadow = !isSoftwareGl;
    deskGroup.add(mouseMesh);

    const mouseSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.002, 0.006, 0.04)), frameMat);
    mouseSeam.position.set(0.26, 0.896, 0.015);
    deskGroup.add(mouseSeam);

    const scrollWheelMat = track(new THREE.MeshStandardMaterial({ color: 0x8f969c, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.25, metalness: 0.88 }));
    const scrollWheel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0065, 0.0065, 0.0045, 16)),
      scrollWheelMat
    );
    scrollWheel.rotation.z = Math.PI / 2;
    scrollWheel.position.set(0.26, 0.897, 0.022);
    deskGroup.add(scrollWheel);

    // Cork Coaster + Speckled Matte Stoneware Ceramic Mug with Unglazed Clay Foot Ring & Glossy Espresso
    const coaster = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.052, 0.053, 0.005, 28)),
      track(new THREE.MeshStandardMaterial({ color: 0x8e6f52, roughness: 0.94, metalness: 0.0 }))
    );
    coaster.position.set(-0.35, 0.8705, -0.08);
    coaster.receiveShadow = !isSoftwareGl;
    deskGroup.add(coaster);

    const mugGroup = new THREE.Group();
    mugGroup.position.set(-0.35, 0.873, -0.08);
    deskGroup.add(mugGroup);

    const mugProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.032, 0),
      new THREE.Vector2(0.036, 0.015),
      new THREE.Vector2(0.04, 0.045),
      new THREE.Vector2(0.039, 0.084),
      new THREE.Vector2(0.036, 0.089),
      new THREE.Vector2(0.032, 0.083),
      new THREE.Vector2(0.029, 0.015)
    ];
    const mugBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 0.42, metalness: 0.06 }));
    const mugMesh = new THREE.Mesh(track(new THREE.LatheGeometry(mugProfile, 28)), mugBodyMat);
    mugMesh.castShadow = !isSoftwareGl;
    mugGroup.add(mugMesh);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.038, 0.023, 0),
      new THREE.Vector3(0.061, 0.035, 0),
      new THREE.Vector3(0.061, 0.063, 0),
      new THREE.Vector3(0.038, 0.072, 0)
    ]);
    mugGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(handleCurve, 16, 0.0052, 8, false)), mugBodyMat));

    const coffeeSurface = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.032, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x241209, roughness: 0.09, metalness: 0.12, envMapIntensity: 0.85 }))
    );
    coffeeSurface.rotation.x = -Math.PI / 2;
    coffeeSurface.position.y = 0.074;
    mugGroup.add(coffeeSurface);

    // Subtle unglazed raw-clay foot ring (authentic ceramic craft detail, replaces neon band)
    const mugBandMat = track(new THREE.MeshStandardMaterial({ color: 0xb7a086, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide }));
    const mugBand = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0372, 0.0342, 0.015, 28, 1, true)),
      mugBandMat
    );
    mugBand.position.y = 0.009;
    mugGroup.add(mugBand);

    // Spun-Metal Architectural Desk Lamp (Tolomeo / Louis Poulsen inspired solid shade + brass knuckle)
    const deskLampGroup = new THREE.Group();
    deskLampGroup.position.set(-1.38, 0.868, 0.14);
    deskLampGroup.rotation.y = 0.58;
    deskGroup.add(deskLampGroup);

    const dlMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.8 }));
    const dlInnerMat = track(new THREE.MeshStandardMaterial({ color: 0xefe9db, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide }));

    const dlBaseProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.09, 0),
      new THREE.Vector2(0.088, 0.014),
      new THREE.Vector2(0.072, 0.022),
      new THREE.Vector2(0.018, 0.024),
      new THREE.Vector2(0.018, 0.044)
    ];
    const dlBase = new THREE.Mesh(track(new THREE.LatheGeometry(dlBaseProfile, 28)), dlMetalMat);
    dlBase.castShadow = !isSoftwareGl;
    deskLampGroup.add(dlBase);

    const dlLowerArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.009, 0.27, 14)), dlMetalMat);
    dlLowerArm.position.set(-0.025, 0.165, 0);
    dlLowerArm.rotation.z = 0.2;
    dlLowerArm.castShadow = !isSoftwareGl;
    deskLampGroup.add(dlLowerArm);

    // Machined brass elbow knuckle pivot
    const elbowJoint = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.024, 16)), brassMat);
    elbowJoint.rotation.x = Math.PI / 2;
    elbowJoint.position.set(-0.052, 0.295, 0);
    deskLampGroup.add(elbowJoint);

    const dlUpperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, 0.295, 0),
      new THREE.Vector3(0.06, 0.43, 0),
      new THREE.Vector3(0.19, 0.425, 0)
    ]);
    const dlArm = new THREE.Mesh(track(new THREE.TubeGeometry(dlUpperCurve, 18, 0.0075, 10, false)), dlMetalMat);
    dlArm.castShadow = !isSoftwareGl;
    deskLampGroup.add(dlArm);

    // Solid thick spun-metal dome shade + matte white inner reflector + brass top cap
    const shadeHead = new THREE.Group();
    shadeHead.position.set(0.21, 0.40, 0);
    shadeHead.rotation.z = -0.34;
    deskLampGroup.add(shadeHead);

    const shadeProfile = [
      new THREE.Vector2(0.0, 0.036),
      new THREE.Vector2(0.024, 0.032),
      new THREE.Vector2(0.048, 0.012),
      new THREE.Vector2(0.078, -0.028),
      new THREE.Vector2(0.088, -0.052)
    ];
    const dlShadeOuter = new THREE.Mesh(track(new THREE.LatheGeometry(shadeProfile, 28)), dlMetalMat);
    dlShadeOuter.castShadow = !isSoftwareGl;
    shadeHead.add(dlShadeOuter);

    const innerProfile = [
      new THREE.Vector2(0.0, 0.032),
      new THREE.Vector2(0.021, 0.028),
      new THREE.Vector2(0.044, 0.009),
      new THREE.Vector2(0.073, -0.028),
      new THREE.Vector2(0.083, -0.05)
    ];
    shadeHead.add(new THREE.Mesh(track(new THREE.LatheGeometry(innerProfile, 28)), dlInnerMat));

    const shadeCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.022, 0.018, 18)), brassMat);
    shadeCap.position.set(0, 0.042, 0);
    shadeHead.add(shadeCap);

    // Recessed warm frosted bulb tucked cleanly INSIDE the dome shade
    const lampGlowMat = track(new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffd28a, emissiveIntensity: 1.15, roughness: 0.3 }));
    const dlBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 16, 16)), lampGlowMat);
    dlBulb.position.set(0, -0.018, 0);
    shadeHead.add(dlBulb);

    // Minimalist Linen Hardcover Notebook with Cream Page Block, Elastic Band, Bookmark & Fountain Pen
    const nbGroup = new THREE.Group();
    nbGroup.position.set(-0.74, 0.868, 0.12);
    nbGroup.rotation.y = 0.18;
    deskGroup.add(nbGroup);

    const nbCoverMat = track(new THREE.MeshStandardMaterial({ color: 0x2f353b, roughness: 0.9, metalness: 0.02 }));
    const nbPages = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.162, 0.012, 0.222)),
      track(new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.92 }))
    );
    nbPages.position.y = 0.008;
    nbGroup.add(nbPages);
    const nbTop = new THREE.Mesh(track(new RoundedBoxGeometry(0.168, 0.004, 0.228, 2, 0.0015)), nbCoverMat);
    nbTop.position.y = 0.015;
    nbTop.castShadow = !isSoftwareGl;
    nbGroup.add(nbTop);
    const nbBot = new THREE.Mesh(track(new RoundedBoxGeometry(0.168, 0.004, 0.228, 2, 0.0015)), nbCoverMat);
    nbBot.position.y = 0.002;
    nbGroup.add(nbBot);
    // Elastic strap + terracotta ribbon bookmark
    const nbStrap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.01, 0.0175, 0.232)),
      track(new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.88 }))
    );
    nbStrap.position.set(0.058, 0.0085, 0);
    nbGroup.add(nbStrap);
    const nbRibbon = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.0015, 0.045)),
      track(new THREE.MeshStandardMaterial({ color: 0xa6533e, roughness: 0.86 }))
    );
    nbRibbon.position.set(0.01, 0.002, 0.13);
    nbGroup.add(nbRibbon);

    // Solid brass fountain pen with clip & tapered nib resting on notebook
    const penGroup = new THREE.Group();
    penGroup.position.set(0.025, 0.021, 0.0);
    penGroup.rotation.set(Math.PI / 2, 0, -0.42);
    nbGroup.add(penGroup);
    penGroup.add(new THREE.Mesh(track(new THREE.CylinderGeometry(0.0045, 0.004, 0.13, 12)), brassMat));
    const penNib = new THREE.Mesh(track(new THREE.ConeGeometry(0.004, 0.018, 10)), aluMat);
    penNib.position.y = -0.074;
    penNib.rotation.x = Math.PI;
    penGroup.add(penNib);
    const penClip = new THREE.Mesh(track(new THREE.BoxGeometry(0.002, 0.036, 0.0025)), aluMat);
    penClip.position.set(0, 0.04, 0.0052);
    penGroup.add(penClip);

    // Realistic Organic Wispy Coffee Steam (feathered S-curve vapor tendrils, clearly visible over monitor, zero bubbles)
    const createSteamWispTexture = (seed: number) => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, size, size);
        // Primary curling ribbon plume + fainter secondary wisp
        for (let strand = 0; strand < 2; strand++) {
          const isMain = strand === 0;
          const samples = 28;
          for (let l = 0; l < samples; l++) {
            const t = l / (samples - 1);
            const env = Math.sin(Math.min(1, t) * Math.PI);
            const sway =
              Math.sin(t * Math.PI * 2.2 + seed + strand * 1.65) * (isMain ? 18 + t * 22 : 24 + t * 18) +
              Math.cos(t * 5.0 + seed * 1.4) * 7;
            const cx = size * 0.5 + sway + (isMain ? 0 : (strand === 1 ? -14 : 14));
            const cy = size * (0.86 - t * 0.72);
            const rx = (isMain ? 18 + t * 26 : 12 + t * 18) * (0.78 + 0.3 * Math.sin(l * 1.7 + seed));
            const ry = rx * 1.35;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.cos(t * Math.PI * 2.2 + seed) * 0.35);
            ctx.scale(1, ry / rx);
            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            const alpha = (isMain ? 0.19 : 0.11) * env;
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(4)})`);
            grad.addColorStop(0.45, `rgba(242, 246, 250, ${(alpha * 0.58).toFixed(4)})`);
            grad.addColorStop(1, 'rgba(242, 246, 250, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        // Soft radial vignette mask guaranteeing zero hard edges near canvas borders
        ctx.globalCompositeOperation = 'destination-in';
        const mask = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.12, size * 0.5, size * 0.5, size * 0.49);
        mask.addColorStop(0, 'rgba(255,255,255,1)');
        mask.addColorStop(0.68, 'rgba(255,255,255,0.72)');
        mask.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = mask;
        ctx.fillRect(0, 0, size, size);
        ctx.globalCompositeOperation = 'source-over';
      }
      const tex = track(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    };

    const steamTexA = createSteamWispTexture(0.5);
    const steamTexB = createSteamWispTexture(2.7);
    const steamGroup = new THREE.Group();
    deskGroup.add(steamGroup);
    const steamWisps: {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      phase: number;
      speed: number;
      driftAmp: number;
      driftFreq: number;
      rotBase: number;
      rotSpeed: number;
      baseOpacity: number;
      xOffset: number;
      zOffset: number;
    }[] = [];
    const steamCount = 14;
    for (let i = 0; i < steamCount; i++) {
      const mat = track(
        new THREE.SpriteMaterial({
          map: i % 2 === 0 ? steamTexA : steamTexB,
          color: 0xffffff,
          transparent: true,
          opacity: 0.0,
          depthWrite: false
        })
      );
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(-0.35, 0.96, -0.08);
      sprite.renderOrder = 8;
      steamGroup.add(sprite);
      steamWisps.push({
        sprite,
        mat,
        phase: ((i / steamCount + (Math.random() - 0.5) * 0.05) + 1) % 1,
        speed: 0.14 + Math.random() * 0.06,
        driftAmp: 0.012 + Math.random() * 0.014,
        driftFreq: 1.45 + Math.random() * 0.95,
        rotBase: (Math.random() - 0.5) * 0.55,
        rotSpeed: (Math.random() - 0.5) * 0.22,
        baseOpacity: 0.44 + Math.random() * 0.14,
        xOffset: (Math.random() - 0.5) * 0.018,
        zOffset: (Math.random() - 0.5) * 0.018
      });
    }
    steamWispsRef.current = steamWisps;

    // Matte Speckled Stoneware Planter with Variegated Snake Plant (Sansevieria Laurentii)
    const deskPotGroup = new THREE.Group();
    deskPotGroup.position.set(0.45, 0.868, -0.2);
    deskGroup.add(deskPotGroup);

    const deskPotProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.036, 0),
      new THREE.Vector2(0.043, 0.014),
      new THREE.Vector2(0.046, 0.056),
      new THREE.Vector2(0.044, 0.092),
      new THREE.Vector2(0.04, 0.095),
      new THREE.Vector2(0.037, 0.086)
    ];
    const deskPot = new THREE.Mesh(
      track(new THREE.LatheGeometry(deskPotProfile, 30)),
      track(
        new THREE.MeshStandardMaterial({
          map: ceramicLightTex.map,
          bumpMap: ceramicLightTex.bumpMap,
          bumpScale: 0.004,
          color: 0xd8d0c4,
          roughness: 0.86,
          metalness: 0.01,
          envMapIntensity: 0.22
        })
      )
    );
    deskPot.castShadow = !isSoftwareGl;
    deskPot.receiveShadow = !isSoftwareGl;
    deskPotGroup.add(deskPot);

    const soilDisc = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.038, 20)),
      track(new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.98 }))
    );
    soilDisc.rotation.x = -Math.PI / 2;
    soilDisc.position.y = 0.086;
    deskPotGroup.add(soilDisc);

    // Subtle white/grey drainage river stones around base of Snake Plant blades
    const dStoneGeo = track(new THREE.SphereGeometry(0.007, 7, 6));
    const dStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x9b958b, roughness: 0.78 }));
    for (let si = 0; si < 9; si++) {
      const sa = si * 2.1;
      const sr = 0.014 + (si % 3) * 0.008;
      const st = new THREE.Mesh(dStoneGeo, dStoneMat);
      st.scale.set(1.2, 0.55, 0.9);
      st.position.set(Math.cos(sa) * sr, 0.088, Math.sin(sa) * sr);
      deskPotGroup.add(st);
    }

    const snakeMat = track(
      new THREE.MeshStandardMaterial({
        map: snakeTex.map,
        bumpMap: snakeTex.bumpMap,
        bumpScale: 0.005,
        roughness: 0.42,
        metalness: 0.02,
        envMapIntensity: 0.3
      })
    );
    const snakeSpecs = [
      { h: 0.20, w: 0.034, x: 0.0, z: 0.0, ry: 0.2, rx: 0.04, rz: -0.04 },
      { h: 0.175, w: 0.032, x: -0.012, z: 0.008, ry: 1.4, rx: -0.08, rz: 0.08 },
      { h: 0.16, w: 0.03, x: 0.014, z: -0.006, ry: -0.9, rx: 0.09, rz: -0.07 },
      { h: 0.145, w: 0.028, x: -0.008, z: -0.014, ry: 2.3, rx: -0.1, rz: -0.06 },
      { h: 0.132, w: 0.027, x: 0.012, z: 0.015, ry: 0.75, rx: 0.12, rz: 0.09 },
      { h: 0.118, w: 0.024, x: -0.019, z: -0.002, ry: -1.8, rx: 0.08, rz: 0.14 },
      { h: 0.11, w: 0.024, x: 0.004, z: 0.02, ry: 2.85, rx: 0.14, rz: -0.05 },
      { h: 0.095, w: 0.022, x: 0.018, z: 0.004, ry: -0.25, rx: -0.12, rz: -0.15 }
    ];
    snakeSpecs.forEach((s) => {
      const blade = new THREE.Mesh(track(createSnakeLeafGeometry(s.h, s.w)), snakeMat);
      blade.position.set(s.x, 0.082, s.z);
      blade.rotation.set(s.rx, s.ry, s.rz);
      blade.castShadow = !isSoftwareGl;
      deskPotGroup.add(blade);
    });

    // --- K. LUXURY PEARL-WHITE, POLISHED CHROME & CHARCOAL MESH ERGONOMIC CHAIR (MATCHES REFERENCE PHOTO) ---
    const chairGroup = new THREE.Group();
    chairGroup.position.set(0, 0, 0.52);
    chairGroup.rotation.y = 0.28;
    rootGroup.add(chairGroup);

    addContactShadow(chairGroup, 0, 0.014, 0, 1.18, 1.18, true);

    // Polished silver-chrome 5-star base, cylinder shaft, arm rings & hex fasteners
    const chairChromeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4dae3,
        roughness: 0.17,
        metalness: 0.94,
        envMapIntensity: 1.15
      })
    );
    // Brushed titanium-silver aluminum collar, slide rails & accents
    const chairBrushedMat = track(
      new THREE.MeshStandardMaterial({
        map: brushedAlumTex.map,
        bumpMap: brushedAlumTex.bumpMap,
        bumpScale: 0.0014,
        color: 0xa6aeb9,
        roughness: 0.28,
        metalness: 0.86,
        envMapIntensity: 0.85
      })
    );
    // Satin-matte graphite-black structural frame (zero plastic glare!)
    const chairPearlMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1f2228,
        bumpMap: polymerTex.bumpMap,
        bumpScale: 0.001,
        roughness: 0.48,
        metalness: 0.06,
        envMapIntensity: 0.24
      })
    );
    // Warm slate-titanium grey sculpted butterfly lumbar wings, footrest pads & caster hoods
    const chairDoveGreyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x565d68,
        bumpMap: polymerTex.bumpMap,
        bumpScale: 0.0012,
        roughness: 0.62,
        metalness: 0.05,
        envMapIntensity: 0.22
      })
    );
    // Soft-touch matte carbon-black PU armrest pads & caster treads
    const chairPadMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1d21,
        bumpMap: leatherTex.bumpMap,
        bumpScale: 0.0012,
        roughness: 0.78,
        metalness: 0.02,
        envMapIntensity: 0.14
      })
    );
    // Matte obsidian micro-bezel trim around mesh panels
    const chairTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x14171b,
        roughness: 0.72,
        metalness: 0.06,
        envMapIntensity: 0.16
      })
    );
    // Breathable open-cell slate-charcoal woven mesh (headrest, backrest, lumbar & seat!)
    const chairBackMeshMat = track(
      new THREE.MeshStandardMaterial({
        map: chairMeshTex.map,
        bumpMap: chairMeshTex.bumpMap,
        bumpScale: 0.024,
        alphaMap: chairMeshTex.alphaMap,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        color: 0x666e7a,
        roughness: 0.86,
        metalness: 0.0,
        envMapIntensity: 0.14,
        side: THREE.DoubleSide
      })
    );
    // Subtle anodized copper-bronze hardware accent (matches room warm tones)
    const chairAccentMat = track(
      new THREE.MeshStandardMaterial({ color: 0xc87442, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.3, metalness: 0.8 })
    );

    // Helper: smooth organic injection-molded oval-section closed rim tube (zero flat cap seams or bevel artifacts!)
    const buildSculptedRimTube = (
      shapeFn: (s: THREE.Shape) => void,
      bendFn: (x: number, y: number) => number,
      radiusX: number,
      radiusZ: number,
      segs = 72,
      radialSegs = 12
    ) => {
      const sh = new THREE.Shape();
      shapeFn(sh);
      const rawPts = sh.getSpacedPoints(segs);
      const pts3D: THREE.Vector3[] = [];
      let signedArea = 0;
      for (let i = 0; i < segs; i++) {
        const p = rawPts[i];
        const q = rawPts[(i + 1) % segs];
        signedArea += p.x * q.y - q.x * p.y;
        pts3D.push(new THREE.Vector3(p.x, p.y, bendFn(p.x, p.y)));
      }
      if (signedArea < 0) pts3D.reverse();
      const curve = new THREE.CatmullRomCurve3(pts3D, true, 'catmullrom', 0.5);

      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const tangent = new THREE.Vector3();
      const normalZ = new THREE.Vector3(0, 0, 1);
      const inPlaneN = new THREE.Vector3();
      const binorm = new THREE.Vector3();
      const pt = new THREE.Vector3();

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        curve.getPointAt(u % 1, pt);
        curve.getTangentAt(u % 1, tangent).normalize();
        inPlaneN.crossVectors(tangent, normalZ).normalize();
        binorm.crossVectors(inPlaneN, tangent).normalize();
        for (let j = 0; j <= radialSegs; j++) {
          const a = (j / radialSegs) * Math.PI * 2;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const sx = Math.sign(cos) * Math.pow(Math.abs(cos), 0.85) * radiusX;
          const sz = Math.sign(sin) * Math.pow(Math.abs(sin), 0.82) * radiusZ;
          positions.push(
            pt.x + inPlaneN.x * sx + binorm.x * sz,
            pt.y + inPlaneN.y * sx + binorm.y * sz,
            pt.z + inPlaneN.z * sx + binorm.z * sz
          );
          uvs.push(u * 4, j / radialSegs);
        }
      }
      const stride = radialSegs + 1;
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radialSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + j + 1;
          const d = i * stride + j + 1;
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return track(geo);
    };

    // Helper: create dense interior-subdivided curved Pellicle mesh matching any contour with ZERO air gaps!
    const buildFittedCurvedMesh = (
      shapeFn: (s: THREE.Shape) => void,
      bendFn: (x: number, y: number) => number,
      uvScaleX: number,
      uvScaleY: number
    ) => {
      const sh = new THREE.Shape();
      shapeFn(sh);
      const segs = 72;
      const ringCount = 12;
      const perimeter = sh.getSpacedPoints(segs);
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < segs; i++) {
        cx += perimeter[i].x;
        cy += perimeter[i].y;
      }
      cx /= segs;
      cy /= segs;

      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      positions.push(cx, cy, bendFn(cx, cy));
      uvs.push(cx * uvScaleX + 0.5, cy * uvScaleY + 0.5);

      for (let r = 1; r <= ringCount; r++) {
        const f = r / ringCount;
        for (let i = 0; i < segs; i++) {
          const px = cx + (perimeter[i].x - cx) * f;
          const py = cy + (perimeter[i].y - cy) * f;
          positions.push(px, py, bendFn(px, py));
          uvs.push(px * uvScaleX + 0.5, py * uvScaleY + 0.5);
        }
      }

      for (let i = 0; i < segs; i++) {
        const next = (i + 1) % segs;
        indices.push(0, 1 + i, 1 + next);
      }
      for (let r = 1; r < ringCount; r++) {
        const rowA = 1 + (r - 1) * segs;
        const rowB = 1 + r * segs;
        for (let i = 0; i < segs; i++) {
          const next = (i + 1) % segs;
          indices.push(rowA + i, rowB + i, rowB + next);
          indices.push(rowA + i, rowB + next, rowA + next);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return track(geo);
    };

    // 1. Mirror-Smooth Polished Chrome Arched 5-Star Blade Base + Warm Dove-Grey Dual-Wheel Casters
    const baseHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.068, 0.062, 32)), chairChromeMat);
    baseHub.position.set(0, 0.112, 0);
    chairGroup.add(baseHub);
    const baseCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.052, 0.016, 32)), chairBrushedMat);
    baseCap.position.set(0, 0.148, 0);
    chairGroup.add(baseCap);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.044, 0.132);
    bladeShape.quadraticCurveTo(0.185, 0.116, 0.312, 0.072);
    bladeShape.lineTo(0.328, 0.062);
    bladeShape.lineTo(0.326, 0.046);
    bladeShape.quadraticCurveTo(0.296, 0.048, 0.278, 0.052);
    bladeShape.quadraticCurveTo(0.168, 0.09, 0.044, 0.092);
    bladeShape.closePath();
    const legBladeGeo = track(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 4
      })
    );
    legBladeGeo.translate(0, 0, -0.014);
    legBladeGeo.rotateY(-Math.PI / 2);

    const casterTireGeo = track(new THREE.CylinderGeometry(0.030, 0.030, 0.017, 26));
    const casterInnerGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.019, 20));
    const casterAxleGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.052, 12));
    const casterAO = track(
      new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    contactShadowMats.push({ mat: casterAO, nightOp: 0.66, dayOp: 0.42 });
    const casterAOGeo = track(new THREE.PlaneGeometry(0.13, 0.13));

    for (let i = 0; i < 5; i++) {
      const legGroup = new THREE.Group();
      legGroup.rotation.y = (i / 5) * Math.PI * 2 + 0.3;
      chairGroup.add(legGroup);

      const leg = new THREE.Mesh(legBladeGeo, chairChromeMat);
      leg.castShadow = !isSoftwareGl;
      legGroup.add(leg);

      const boss = new THREE.Mesh(track(new THREE.CylinderGeometry(0.020, 0.018, 0.03, 20)), chairChromeMat);
      boss.position.set(0, 0.058, 0.312);
      legGroup.add(boss);
      const stemRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 16)), chairBrushedMat);
      stemRing.position.set(0, 0.038, 0.312);
      legGroup.add(stemRing);

      const wheelAO = new THREE.Mesh(casterAOGeo, casterAO);
      wheelAO.rotation.x = -Math.PI / 2;
      wheelAO.position.set(0, 0.0135, 0.312);
      legGroup.add(wheelAO);

      const casterGroup = new THREE.Group();
      casterGroup.position.set(0, 0.030, 0.312);
      casterGroup.rotation.y = i % 2 === 0 ? 0.24 : -0.18;
      legGroup.add(casterGroup);

      const hood = new THREE.Mesh(track(new RoundedBoxGeometry(0.048, 0.026, 0.044, 3, 0.011)), chairDoveGreyMat);
      hood.position.set(0, 0.014, 0);
      casterGroup.add(hood);

      [-0.017, 0.017].forEach((wx) => {
        const tire = new THREE.Mesh(casterTireGeo, chairDoveGreyMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(wx, 0, 0);
        casterGroup.add(tire);
        const tread = new THREE.Mesh(track(new THREE.TorusGeometry(0.030, 0.0024, 6, 22)), chairPadMat);
        tread.rotation.y = Math.PI / 2;
        tread.position.set(wx + Math.sign(wx) * 0.006, 0, 0);
        casterGroup.add(tread);
        const inner = new THREE.Mesh(casterInnerGeo, chairTrimMat);
        inner.rotation.z = Math.PI / 2;
        inner.position.set(wx, 0, 0);
        casterGroup.add(inner);
      });

      const axle = new THREE.Mesh(casterAxleGeo, chairChromeMat);
      axle.rotation.z = Math.PI / 2;
      casterGroup.add(axle);
    }

    // 2. Chrome Class-4 Pneumatic Gas Lift Cylinder with Pearl-White Collar Sleeve
    const lowerPiston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.028, 0.20, 24)), chairPearlMat);
    lowerPiston.position.set(0, 0.21, 0);
    chairGroup.add(lowerPiston);
    const pistonCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.030, 0.030, 0.015, 24)), chairChromeMat);
    pistonCollar.position.set(0, 0.314, 0);
    chairGroup.add(pistonCollar);
    const chromeShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.125, 24)), chairChromeMat);
    chromeShaft.position.set(0, 0.382, 0);
    chairGroup.add(chromeShaft);

    // 3. Pearl-White Sculpted Synchro-Tilt Chassis & Control Paddle
    const tiltChassis = new THREE.Mesh(track(new RoundedBoxGeometry(0.24, 0.078, 0.27, 4, 0.022)), chairPearlMat);
    tiltChassis.position.set(0, 0.448, 0.012);
    tiltChassis.castShadow = !isSoftwareGl;
    chairGroup.add(tiltChassis);

    const tensionCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.025, 0.07, 20)), chairDoveGreyMat);
    tensionCylinder.position.set(0, 0.398, -0.09);
    chairGroup.add(tensionCylinder);

    const heightStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0048, 0.0048, 0.185, 12)), chairPearlMat);
    heightStem.rotation.z = Math.PI / 2;
    heightStem.position.set(0.185, 0.468, -0.015);
    chairGroup.add(heightStem);
    const heightPaddle = new THREE.Mesh(track(new RoundedBoxGeometry(0.046, 0.011, 0.032, 2, 0.004)), chairPearlMat);
    heightPaddle.position.set(0.275, 0.468, -0.015);
    chairGroup.add(heightPaddle);

    // 5. Sculpted Cantilevered Ergonomic Seat: Dense Matte Woven Mesh Sling + Slim Matte Rim + Titanium Accent Lip + Recessed Under-Pan
    const drawSeatPath = (target: THREE.Shape | THREE.Path, hw: number, hd: number, inset: number) => {
      const w = hw - inset;
      const d = hd - inset;
      target.moveTo(-w * 0.68, -d);
      target.quadraticCurveTo(0, -d * 1.07, w * 0.68, -d);
      target.bezierCurveTo(w * 1.04, -d * 0.94, w * 1.05, d * 0.56, w * 0.72, d * 0.94);
      target.quadraticCurveTo(0, d * 1.06, -w * 0.72, d * 0.94);
      target.bezierCurveTo(-w * 1.05, d * 0.56, -w * 1.04, -d * 0.94, -w * 0.68, -d);
    };

    const seatBend = (x: number, y: number) => {
      const nx = x / 0.26;
      const ny = y / 0.235;
      const sideLift = nx * nx * 0.032;
      const frontDrop = ny < -0.22 ? -Math.pow((-ny - 0.22) / 0.78, 2) * 0.036 : 0;
      const dip = -0.014 * (1 - Math.min(1, nx * nx + ny * ny * 0.65));
      return sideLift + frontDrop + dip;
    };

    // High-density tactile twill-woven fabric/mesh texture dedicated to the seat (zero sparse stripes, zero plastic glare!)
    const seatWeaveCanvas = document.createElement('canvas');
    seatWeaveCanvas.width = 256;
    seatWeaveCanvas.height = 256;
    const swx = seatWeaveCanvas.getContext('2d')!;
    swx.fillStyle = '#252930';
    swx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const checker = ((x + y) / 4) & 1;
        // Raised horizontal & vertical woven threads with subtle tonal contrast
        swx.fillStyle = checker ? '#464d57' : '#2e333c';
        swx.fillRect(x, y, 3, 2);
        swx.fillStyle = checker ? '#1f2329' : '#3a404a';
        swx.fillRect(x, y + 2, 2, 2);
        // Tiny micro-pore dark shadow dot between crossing filaments
        swx.fillStyle = '#14171c';
        swx.fillRect(x + 2, y + 2, 1, 1);
      }
    }
    const seatWeaveBumpCanvas = document.createElement('canvas');
    seatWeaveBumpCanvas.width = 256;
    seatWeaveBumpCanvas.height = 256;
    const swbx = seatWeaveBumpCanvas.getContext('2d')!;
    swbx.fillStyle = '#404040';
    swbx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const checker = ((x + y) / 4) & 1;
        swbx.fillStyle = checker ? '#d0d0d0' : '#808080';
        swbx.fillRect(x, y, 3, 2);
        swbx.fillStyle = '#222222';
        swbx.fillRect(x + 2, y + 2, 1, 1);
      }
    }
    const seatWeaveMap = track(new THREE.CanvasTexture(seatWeaveCanvas));
    seatWeaveMap.colorSpace = THREE.SRGBColorSpace;
    seatWeaveMap.wrapS = seatWeaveMap.wrapT = THREE.RepeatWrapping;
    seatWeaveMap.repeat.set(6, 5.5);
    seatWeaveMap.anisotropy = maxAnisotropy;

    const seatWeaveBump = track(new THREE.CanvasTexture(seatWeaveBumpCanvas));
    seatWeaveBump.wrapS = seatWeaveBump.wrapT = THREE.RepeatWrapping;
    seatWeaveBump.repeat.set(6, 5.5);

    const chairSeatMeshMat = track(
      new THREE.MeshStandardMaterial({
        map: seatWeaveMap,
        bumpMap: seatWeaveBump,
        bumpScale: 0.008,
        color: 0xffffff,
        roughness: 0.90,
        metalness: 0.0,
        envMapIntensity: 0.10,
        side: THREE.DoubleSide
      })
    );

    const seatRimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        bumpMap: polymerTex.bumpMap,
        bumpScale: 0.0008,
        roughness: 0.64,
        metalness: 0.06,
        envMapIntensity: 0.18
      })
    );

    const seatPanMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x171a1f,
        roughness: 0.78,
        metalness: 0.04,
        envMapIntensity: 0.12,
        side: THREE.DoubleSide
      })
    );

    const seatGroup = new THREE.Group();
    seatGroup.position.set(0, 0.520, -0.018);
    seatGroup.rotation.x = Math.PI / 2;
    chairGroup.add(seatGroup);

    // Outer continuous matte-graphite perimeter rim cradling the woven seat sling cleanly (zero clipping!)
    const seatFrameGeo = buildSculptedRimTube(
      (s) => drawSeatPath(s, 0.270, 0.240, 0.012),
      (x, y) => -seatBend(x, y) + 0.005,
      0.017,
      0.017,
      80,
      16
    );
    const seatFrame = new THREE.Mesh(seatFrameGeo, seatRimMat);
    seatFrame.castShadow = !isSoftwareGl;
    seatFrame.receiveShadow = !isSoftwareGl;
    seatGroup.add(seatFrame);

    // Subtle brushed-titanium upper outer accent bead echoing reference silhouette
    const seatAccentBeadGeo = buildSculptedRimTube(
      (s) => drawSeatPath(s, 0.270, 0.240, 0.001),
      (x, y) => -seatBend(x, y) - 0.007,
      0.0038,
      0.0038,
      76,
      10
    );
    seatGroup.add(new THREE.Mesh(seatAccentBeadGeo, chairBrushedMat));

    // Taut contoured woven charcoal-graphite ergonomic seat mesh surface seated cleanly inside rim top
    const seatMeshGeo = buildFittedCurvedMesh(
      (s) => drawSeatPath(s, 0.270, 0.240, 0.016),
      (x, y) => -seatBend(x, y) - 0.011,
      1.8,
      1.8
    );
    const seatMesh = new THREE.Mesh(seatMeshGeo, chairSeatMeshMat);
    seatMesh.castShadow = !isSoftwareGl;
    seatMesh.receiveShadow = !isSoftwareGl;
    seatGroup.add(seatMesh);

    // Recessed molded lower structural cradle pan strictly inset 4.6cm inside rim & 3.0cm below mesh (ZERO z-fighting!)
    const seatUnderShellGeo = buildFittedCurvedMesh(
      (s) => drawSeatPath(s, 0.270, 0.240, 0.048),
      (x, y) => -seatBend(x, y) + 0.022,
      1.0,
      1.0
    );
    const seatUnderShell = new THREE.Mesh(seatUnderShellGeo, seatPanMat);
    seatUnderShell.castShadow = !isSoftwareGl;
    seatGroup.add(seatUnderShell);

    // Clean lower curved skirt band tying recessed pan neatly into the synchro-tilt chassis below
    const seatUnderSkirtGeo = buildSculptedRimTube(
      (s) => drawSeatPath(s, 0.270, 0.240, 0.052),
      (x, y) => -seatBend(x, y) + 0.025,
      0.010,
      0.012,
      64,
      10
    );
    seatGroup.add(new THREE.Mesh(seatUnderSkirtGeo, seatPanMat));

    // Swept curved rear saddle linkage arms hugging cleanly outside the sculpted seat rim into spine
    [-1, 1].forEach((side) => {
      const sideArmCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.105, 0.448, 0.022),
        new THREE.Vector3(side * 0.244, 0.468, 0.135),
        new THREE.Vector3(side * 0.222, 0.548, 0.246),
        new THREE.Vector3(side * 0.105, 0.658, 0.282),
        new THREE.Vector3(side * 0.055, 0.785, 0.285)
      ]);
      const sideArmGeo = track(new THREE.TubeGeometry(sideArmCurve, 26, 0.019, 12, false));
      const saPos = sideArmGeo.attributes.position;
      const saPt = new THREE.Vector3();
      for (let i = 0; i < saPos.count; i++) {
        const ri = Math.min(26, Math.floor(i / 13));
        sideArmCurve.getPointAt(ri / 26, saPt);
        saPos.setXYZ(
          i,
          saPt.x + (saPos.getX(i) - saPt.x) * 0.72,
          saPt.y + (saPos.getY(i) - saPt.y) * 1.12,
          saPt.z + (saPos.getZ(i) - saPt.z) * 1.32
        );
      }
      sideArmGeo.computeVertexNormals();
      const sideArm = new THREE.Mesh(sideArmGeo, chairPearlMat);
      sideArm.castShadow = !isSoftwareGl;
      chairGroup.add(sideArm);
    });

    // 6. Graceful Rear Pearl-White Y-Spine Frame (softly visible through open-cell backrest mesh!)
    const ySpineShape = new THREE.Shape();
    ySpineShape.moveTo(-0.042, 0.52);
    ySpineShape.lineTo(0.042, 0.52);
    ySpineShape.bezierCurveTo(0.052, 0.68, 0.058, 0.80, 0.138, 0.99);
    ySpineShape.lineTo(0.195, 1.135);
    ySpineShape.quadraticCurveTo(0.165, 1.16, 0.118, 1.13);
    ySpineShape.quadraticCurveTo(0.0, 1.01, -0.118, 1.13);
    ySpineShape.quadraticCurveTo(-0.165, 1.16, -0.195, 1.135);
    ySpineShape.lineTo(-0.138, 0.99);
    ySpineShape.bezierCurveTo(-0.058, 0.80, -0.052, 0.68, -0.042, 0.52);
    ySpineShape.closePath();

    const yCut = new THREE.Path();
    yCut.moveTo(0, 0.78);
    yCut.lineTo(0.068, 0.97);
    yCut.quadraticCurveTo(0, 0.955, -0.068, 0.97);
    yCut.closePath();
    ySpineShape.holes.push(yCut);

    const ySpineGeo = track(
      new THREE.ExtrudeGeometry(ySpineShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 3,
        curveSegments: 22
      })
    );
    ySpineGeo.translate(0, 0, -0.012);
    const ysPos = ySpineGeo.attributes.position;
    for (let i = 0; i < ysPos.count; i++) {
      const sy = ysPos.getY(i);
      const sx = ysPos.getX(i);
      const t = THREE.MathUtils.clamp((sy - 0.52) / 0.63, 0, 1);
      const zCurve = 0.278 - t * 0.045 - sx * sx * 0.55;
      ysPos.setZ(i, ysPos.getZ(i) + zCurve);
    }
    ySpineGeo.computeVertexNormals();
    const ySpine = new THREE.Mesh(ySpineGeo, chairPearlMat);
    ySpine.castShadow = !isSoftwareGl;
    chairGroup.add(ySpine);

    // 7. Lower Kidney-Shaped Charcoal-Grey Woven Lumbar Core + Twin Dove-Grey Butterfly Side Wings
    const drawLumbarPath = (target: THREE.Shape | THREE.Path, hw: number, hh: number, inset: number) => {
      const w = hw - inset;
      const h = hh - inset;
      target.moveTo(-w * 0.68, -h);
      target.quadraticCurveTo(0, -h * 1.12, w * 0.68, -h);
      target.bezierCurveTo(w * 1.04, -h * 0.88, w * 1.06, h * 0.62, w * 0.64, h * 0.94);
      target.quadraticCurveTo(0, h * 1.08, -w * 0.64, h * 0.94);
      target.bezierCurveTo(-w * 1.06, h * 0.62, -w * 1.04, -h * 0.88, -w * 0.68, -h);
    };
    const lumbarBend = (x: number) => -(x / 0.165) * (x / 0.165) * 0.048;

    const lumbarGroup = new THREE.Group();
    lumbarGroup.position.set(0, 0.722, 0.212);
    lumbarGroup.rotation.x = -0.05;
    chairGroup.add(lumbarGroup);

    const lumbarRimGeo = buildSculptedRimTube(
      (s) => drawLumbarPath(s, 0.162, 0.106, 0.006),
      (x) => lumbarBend(x),
      0.011,
      0.013,
      68,
      12
    );
    lumbarGroup.add(new THREE.Mesh(lumbarRimGeo, chairTrimMat));

    const lumbarMeshGeo = buildFittedCurvedMesh(
      (s) => drawLumbarPath(s, 0.162, 0.106, 0.008),
      (x) => lumbarBend(x),
      2.4,
      2.6
    );
    const lumbarMesh = new THREE.Mesh(lumbarMeshGeo, chairBackMeshMat);
    lumbarMesh.renderOrder = 2;
    lumbarGroup.add(lumbarMesh);

    // Signature twin sculpted dove-grey butterfly lumbar side wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.0, -0.102);
    wingShape.bezierCurveTo(0.052, -0.122, 0.104, -0.095, 0.122, -0.025);
    wingShape.bezierCurveTo(0.142, 0.055, 0.124, 0.132, 0.078, 0.138);
    wingShape.bezierCurveTo(0.042, 0.142, 0.016, 0.095, 0.0, 0.032);
    wingShape.closePath();

    const wingGeo = track(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.009,
        bevelSegments: 4,
        curveSegments: 22
      })
    );
    wingGeo.translate(0, 0, -0.011);
    const wp = wingGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i);
      const y = wp.getY(i);
      const z = wp.getZ(i);
      const cupZ = -Math.pow(Math.max(0, x) / 0.13, 1.8) * 0.085 - Math.abs(y) * 0.05;
      wp.setXYZ(i, x, y, z + cupZ);
    }
    wingGeo.computeVertexNormals();

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(wingGeo, chairDoveGreyMat);
      wing.scale.x = side;
      wing.position.set(side * 0.148, 0.778, 0.214);
      wing.rotation.y = side * 0.28;
      wing.rotation.z = side * -0.08;
      wing.castShadow = !isSoftwareGl;
      chairGroup.add(wing);

      const strutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.048, 0.742, 0.274),
        new THREE.Vector3(side * 0.125, 0.754, 0.264),
        new THREE.Vector3(side * 0.195, 0.772, 0.228)
      ]);
      const strut = new THREE.Mesh(track(new THREE.TubeGeometry(strutCurve, 14, 0.012, 8, false)), chairPearlMat);
      chairGroup.add(strut);
    });

    // 8. Broad Tapered Trapezoidal Upper Backrest — Crisp Breathable Charcoal-Grey Woven Mesh
    const drawUpperBackPath = (target: THREE.Shape | THREE.Path, hw: number, hh: number, inset: number) => {
      const w = hw - inset;
      const h = hh - inset;
      target.moveTo(-w * 0.84, -h);
      target.quadraticCurveTo(0, -h - 0.014, w * 0.84, -h);
      target.quadraticCurveTo(w * 1.04, -h, w * 1.0, -h * 0.25);
      target.lineTo(w * 0.84, h * 0.68);
      target.quadraticCurveTo(w * 0.80, h, w * 0.56, h);
      target.quadraticCurveTo(0, h + 0.016, -w * 0.56, h);
      target.quadraticCurveTo(-w * 0.80, h, -w * 0.84, h * 0.68);
      target.lineTo(-w * 1.0, -h * 0.25);
      target.quadraticCurveTo(-w * 1.04, -h, -w * 0.84, -h);
    };
    const upperBend = (x: number, y: number) => -(x / 0.26) * (x / 0.26) * 0.052 + y * 0.048;

    const upperBackGroup = new THREE.Group();
    upperBackGroup.position.set(0, 1.015, 0.224);
    upperBackGroup.rotation.x = -0.08;
    chairGroup.add(upperBackGroup);

    const upperRimGeo = buildSculptedRimTube(
      (s) => drawUpperBackPath(s, 0.256, 0.205, 0.008),
      (x, y) => upperBend(x, y),
      0.012,
      0.015,
      76,
      14
    );
    const upperFrame = new THREE.Mesh(upperRimGeo, chairTrimMat);
    upperFrame.castShadow = !isSoftwareGl;
    upperBackGroup.add(upperFrame);

    const upperMeshGeo = buildFittedCurvedMesh(
      (s) => drawUpperBackPath(s, 0.256, 0.205, 0.010),
      (x, y) => upperBend(x, y),
      2.15,
      2.35
    );
    const upperMesh = new THREE.Mesh(upperMeshGeo, chairBackMeshMat);
    upperMesh.renderOrder = 2;
    upperBackGroup.add(upperMesh);

    // 9. Sculpted Pearl-White 4D T-Armrests with Thin Chrome Collar Rings & Charcoal Soft Pads
    [-1, 1].forEach((side) => {
      const armBracket = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.185, 0.032, 0.054, 3, 0.01)),
        chairPearlMat
      );
      armBracket.position.set(side * 0.208, 0.466, -0.018);
      armBracket.castShadow = !isSoftwareGl;
      chairGroup.add(armBracket);

      const elbowCap = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.054, 0.048, 0.062, 3, 0.014)),
        chairPearlMat
      );
      elbowCap.position.set(side * 0.298, 0.48, -0.018);
      chairGroup.add(elbowCap);

      const armColumnGeo = track(new RoundedBoxGeometry(0.046, 0.195, 0.052, 3, 0.011));
      const acPos = armColumnGeo.attributes.position;
      for (let ai = 0; ai < acPos.count; ai++) {
        const yNorm = (acPos.getY(ai) + 0.0975) / 0.195;
        const rakeZ = -yNorm * 0.018;
        const taperX = THREE.MathUtils.lerp(1.06, 0.88, yNorm);
        acPos.setXYZ(ai, acPos.getX(ai) * taperX, acPos.getY(ai), acPos.getZ(ai) + rakeZ);
      }
      armColumnGeo.computeVertexNormals();
      const armColumn = new THREE.Mesh(armColumnGeo, chairPearlMat);
      armColumn.position.set(side * 0.298, 0.59, -0.018);
      armColumn.castShadow = !isSoftwareGl;
      chairGroup.add(armColumn);

      const chromeRing = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.044, 0.012, 0.050, 3, 0.004)),
        chairChromeMat
      );
      chromeRing.position.set(side * 0.298, 0.678, -0.033);
      chairGroup.add(chromeRing);

      const upperArmCap = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.054, 0.034, 0.11, 3, 0.01)),
        chairPearlMat
      );
      upperArmCap.position.set(side * 0.298, 0.698, -0.036);
      chairGroup.add(upperArmCap);

      const armPadGeo = track(new RoundedBoxGeometry(0.098, 0.028, 0.258, 4, 0.012));
      const apPos = armPadGeo.attributes.position;
      for (let ai = 0; ai < apPos.count; ai++) {
        const ax = apPos.getX(ai);
        const ay = apPos.getY(ai);
        const az = apPos.getZ(ai);
        if (ay > 0) {
          const dish = -0.003 * (1 - (ax / 0.049) ** 2) * (1 - (az / 0.129) ** 2);
          apPos.setY(ai, ay + dish);
        }
      }
      armPadGeo.computeVertexNormals();
      const armPad = new THREE.Mesh(armPadGeo, chairPadMat);
      armPad.position.set(side * 0.298, 0.722, -0.04);
      armPad.castShadow = !isSoftwareGl;
      chairGroup.add(armPad);
    });

    // 10. Broad Arched Pill-Shaped Charcoal-Grey Woven Mesh Headrest + Pearl-White Neck Stalk
    const neckClamp = new THREE.Mesh(track(new RoundedBoxGeometry(0.068, 0.082, 0.038, 3, 0.009)), chairPearlMat);
    neckClamp.position.set(0, 1.19, 0.244);
    chairGroup.add(neckClamp);

    const neckRailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.18, 0.246),
      new THREE.Vector3(0, 1.275, 0.248),
      new THREE.Vector3(0, 1.325, 0.232),
      new THREE.Vector3(0, 1.33, 0.198)
    ]);
    const neckRail = new THREE.Mesh(track(new THREE.TubeGeometry(neckRailCurve, 18, 0.013, 10, false)), chairPearlMat);
    neckRail.castShadow = !isSoftwareGl;
    chairGroup.add(neckRail);

    const headrestGroup = new THREE.Group();
    headrestGroup.position.set(0, 1.326, 0.194);
    headrestGroup.rotation.x = 0.08;
    chairGroup.add(headrestGroup);

    const headMount = new THREE.Mesh(track(new RoundedBoxGeometry(0.056, 0.042, 0.03, 3, 0.008)), chairPearlMat);
    headMount.position.set(0, -0.006, 0.014);
    headrestGroup.add(headMount);

    const knobAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 16)), chairAccentMat);
    knobAxle.rotation.z = Math.PI / 2;
    knobAxle.position.set(0.172, -0.004, -0.016);
    headrestGroup.add(knobAxle);

    const drawHeadPill = (target: THREE.Shape | THREE.Path, hw: number, hh: number, inset: number) => {
      const w = hw - inset;
      const h = hh - inset;
      target.moveTo(-w * 0.66, h);
      target.quadraticCurveTo(0, h * 1.14, w * 0.66, h);
      target.bezierCurveTo(w * 1.06, h * 0.88, w * 1.06, -h * 0.84, w * 0.66, -h);
      target.quadraticCurveTo(0, -h * 1.12, -w * 0.66, -h);
      target.bezierCurveTo(-w * 1.06, -h * 0.84, -w * 1.06, h * 0.88, -w * 0.66, h);
    };
    const headBend = (x: number) => -(x / 0.17) * (x / 0.17) * 0.032;

    const headFrameGeo = buildSculptedRimTube(
      (s) => drawHeadPill(s, 0.170, 0.088, 0.006),
      (x) => headBend(x),
      0.010,
      0.013,
      68,
      12
    );
    const headFrame = new THREE.Mesh(headFrameGeo, chairTrimMat);
    headFrame.castShadow = !isSoftwareGl;
    headrestGroup.add(headFrame);

    const headMeshGeo = buildFittedCurvedMesh(
      (s) => drawHeadPill(s, 0.170, 0.088, 0.008),
      (x) => headBend(x),
      2.6,
      2.8
    );
    const headMesh = new THREE.Mesh(headMeshGeo, chairBackMeshMat);
    headMesh.renderOrder = 2;
    headrestGroup.add(headMesh);

    // Subtle chrome structural hex fasteners on rear pearl-white Y-spine (1 InstancedMesh draw call)
    const boltGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 6));
    const boltTransforms: [number, number, number, number, number, number][] = [
      [-0.024, 0.99, 0.270, Math.PI / 2, 0, 0],
      [0.024, 0.99, 0.270, Math.PI / 2, 0, 0],
      [-0.026, 0.72, 0.278, Math.PI / 2, 0, 0],
      [0.026, 0.72, 0.278, Math.PI / 2, 0, 0],
      [-0.195, 1.132, 0.228, Math.PI / 2, 0, 0.2],
      [0.195, 1.132, 0.228, Math.PI / 2, 0, -0.2]
    ];
    const boltsInst = new THREE.InstancedMesh(boltGeo, chairChromeMat, boltTransforms.length);
    boltTransforms.forEach((b, bi) => {
      _instDummy.position.set(b[0], b[1], b[2]);
      _instDummy.rotation.set(b[3], b[4], b[5]);
      _instDummy.scale.setScalar(1);
      _instDummy.updateMatrix();
      boltsInst.setMatrixAt(bi, _instDummy.matrix);
    });
    boltsInst.instanceMatrix.needsUpdate = true;
    boltsInst.computeBoundingSphere();
    chairGroup.add(boltsInst);

    // Floating Atmospheric Dust Motes (soft radial glow texture so they never render as sharp square pixels)
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const moteCtx = moteCanvas.getContext('2d')!;
    const mGrad = moteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    mGrad.addColorStop(0, 'rgba(255,255,255,1)');
    mGrad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    mGrad.addColorStop(1, 'rgba(255,255,255,0)');
    moteCtx.fillStyle = mGrad;
    moteCtx.fillRect(0, 0, 64, 64);
    const moteTex = track(new THREE.CanvasTexture(moteCanvas));

    const pGeo = track(new THREE.BufferGeometry());
    const pPositions = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 6.0;
      pPositions[i * 3 + 1] = 0.5 + Math.random() * 2.8;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const particlesMat = track(
      new THREE.PointsMaterial({
        color: 0xdfff00,
        map: moteTex,
        size: 0.032,
        transparent: true,
        opacity: 0.24,
        depthWrite: false
      })
    );
    const particles = new THREE.Points(pGeo, particlesMat);
    rootGroup.add(particles);

    // Save handles for live lighting/sky transitions (zero material/texture swaps!)
    const handles: ThemeSceneHandles = {
      scene,
      renderer,
      nightSkyMesh,
      morningSkyMesh,
      morningSkyMat,
      starField,
      starFieldMat,
      moonMeshMat,
      moonGlowMat,
      moonGroup,
      sunBeamMats,
      sunShaftGroup,
      spaceGlassMat,
      curtainMat,
      sillGlowMat,
      backWashMat,
      cornerLampMat,
      rightSconceMat,
      edgeTrimMat,
      recessedLightMat,
      keyMat,
      chairAccentMat,
      scrollWheelMat,
      mugBandMat,
      lampGlowMat,
      signMat,
      doorSignMat,
      neonSignMat,
      bpMat,
      osciMat,
      screenCenterMat,
      screenLeftMat,
      screenRightMat,
      gpuRgbMat,
      ramMat,
      cpuPumpMat,
      fanMat,
      particlesMat,
      hemiLight,
      keyLight,
      deskLampLight,
      cornerLampLight,
      screenBounceLight,
      lightBarSpot,
      contactShadowMats
    };
    themeHandlesRef.current = handles;
    const initialBlend = themeRef.current === 'light' ? 1 : 0;
    themeBlendRef.current = initialBlend;
    applyRoomLightingBlend(handles, initialBlend);
    renderer.shadowMap.needsUpdate = true;

    // --- L. HIGH-DPI WORKSTATION MONITOR SCREENS ---
    const ideTokens: { text: string; color: string }[][] = [
      [{ text: 'import ', color: '#c084fc' }, { text: '{ ', color: '#e2e8f0' }, { text: 'QuantumMesh, TelemetryEngine ', color: '#38bdf8' }, { text: '} ', color: '#e2e8f0' }, { text: 'from ', color: '#c084fc' }, { text: '"@system/core"', color: '#86efac' }, { text: ';', color: '#94a3b8' }],
      [{ text: 'import ', color: '#c084fc' }, { text: '{ ', color: '#e2e8f0' }, { text: 'ShaderPipeline ', color: '#38bdf8' }, { text: '} ', color: '#e2e8f0' }, { text: 'from ', color: '#c084fc' }, { text: '"@render/webgl"', color: '#86efac' }, { text: ';', color: '#94a3b8' }],
      [{ text: '', color: '#94a3b8' }],
      [{ text: '// Jeet Patel — Distributed Inference Orchestrator', color: '#64748b' }],
      [{ text: 'export async function ', color: '#c084fc' }, { text: 'bootCluster', color: '#fde047' }, { text: '() {', color: '#e2e8f0' }],
      [{ text: '  const ', color: '#c084fc' }, { text: 'cluster ', color: '#7dd3fc' }, { text: '= await ', color: '#c084fc' }, { text: 'QuantumMesh', color: '#fde047' }, { text: '.connect({', color: '#e2e8f0' }],
      [{ text: '    protocol: ', color: '#94a3b8' }, { text: '"QUIC_MULTIPATH"', color: '#86efac' }, { text: ',', color: '#e2e8f0' }],
      [{ text: '    region: ', color: '#94a3b8' }, { text: '"ap-south-1"', color: '#86efac' }, { text: ',', color: '#e2e8f0' }],
      [{ text: '    failover: ', color: '#94a3b8' }, { text: '"RAFT_QUORUM"', color: '#86efac' }, { text: ',', color: '#e2e8f0' }],
      [{ text: '    replicas: ', color: '#94a3b8' }, { text: '32', color: '#fb923c' }],
      [{ text: '  });', color: '#e2e8f0' }],
      [{ text: '', color: '#94a3b8' }],
      [{ text: '  const ', color: '#c084fc' }, { text: 'model ', color: '#7dd3fc' }, { text: '= ', color: '#e2e8f0' }, { text: 'TelemetryEngine', color: '#fde047' }, { text: '.load(', color: '#e2e8f0' }, { text: '"vit-large-fp16"', color: '#86efac' }, { text: ');', color: '#e2e8f0' }],
      [{ text: '  await ', color: '#c084fc' }, { text: 'model', color: '#7dd3fc' }, { text: '.compile({ precision: ', color: '#e2e8f0' }, { text: '"FP16"', color: '#86efac' }, { text: ', batch: ', color: '#e2e8f0' }, { text: '64', color: '#fb923c' }, { text: ' });', color: '#e2e8f0' }],
      [{ text: '  return ', color: '#c084fc' }, { text: 'cluster', color: '#7dd3fc' }, { text: '.serve(model, { port: ', color: '#e2e8f0' }, { text: '3000', color: '#fb923c' }, { text: ' });', color: '#e2e8f0' }],
      [{ text: '}', color: '#e2e8f0' }],
      [{ text: '', color: '#94a3b8' }],
      [{ text: 'bootCluster', color: '#fde047' }, { text: '().then(() => ', color: '#e2e8f0' }, { text: 'console', color: '#38bdf8' }, { text: '.info(', color: '#e2e8f0' }, { text: '"✓ Ready 12.4ms"', color: '#86efac' }, { text: '));', color: '#e2e8f0' }]
    ];
    let lineScroll = 0;

    // Enable full trilinear mipmaps on HiDPI 1.5x monitor textures so angled screen text is razor-sharp & alias-free!
    codeTexture.generateMipmaps = true;
    codeTexture.minFilter = THREE.LinearMipmapLinearFilter;
    codeTexture.magFilter = THREE.LinearFilter;
    vertTexture.generateMipmaps = true;
    vertTexture.minFilter = THREE.LinearMipmapLinearFilter;
    vertTexture.magFilter = THREE.LinearFilter;
    sideTexture.generateMipmaps = true;
    sideTexture.minFilter = THREE.LinearMipmapLinearFilter;
    sideTexture.magFilter = THREE.LinearFilter;

    // Pre-measure IDE token X offsets once (eliminates per-frame measureText stalls!)
    cctx.font = '15px "JetBrains Mono", monospace';
    const ideTokenLayout = ideTokens.map((row) => {
      let x = 282;
      return row.map((tok) => {
        const entry = { text: tok.text, color: tok.color, x };
        x += cctx.measureText(tok.text).width;
        return entry;
      });
    });

    const staticCenter = document.createElement('canvas');
    staticCenter.width = 1536; staticCenter.height = 960;
    const scCtx = staticCenter.getContext('2d')!;
    scCtx.scale(1.5, 1.5);
    scCtx.fillStyle = '#0f1419'; scCtx.fillRect(0, 0, 1024, 640);
    scCtx.fillStyle = '#181e24'; scCtx.fillRect(0, 0, 1024, 34);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((dot, i) => {
      scCtx.fillStyle = dot;
      scCtx.beginPath(); scCtx.arc(22 + i * 20, 17, 6, 0, Math.PI * 2); scCtx.fill();
    });
    scCtx.fillStyle = '#94a3b8'; scCtx.font = '13px "JetBrains Mono", monospace';
    scCtx.fillText('portfolio-core  —  cluster.ts  —  Visual Studio Code', 310, 22);
    scCtx.fillStyle = '#12181f'; scCtx.fillRect(0, 34, 46, 578);
    for (let ai = 0; ai < 5; ai++) {
      scCtx.fillStyle = ai === 0 ? '#38bdf8' : '#475569';
      scCtx.fillRect(14, 54 + ai * 44, 18, 18);
    }
    scCtx.fillStyle = '#131a21'; scCtx.fillRect(46, 34, 184, 578);
    scCtx.fillStyle = '#64748b'; scCtx.font = 'bold 11px "JetBrains Mono", monospace';
    scCtx.fillText('EXPLORER', 60, 58);
    const explorerFiles = ['▾ src/', '  ▾ core/', '    cluster.ts', '    inference.py', '    telemetry.go', '  ▾ render/', '    scene.tsx', '    shaders.glsl', '  package.json', '  tsconfig.json'];
    scCtx.font = '13px "JetBrains Mono", monospace';
    explorerFiles.forEach((f, fi) => {
      if (fi === 2) {
        scCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        scCtx.fillRect(46, 70 + fi * 24, 184, 24);
        scCtx.fillStyle = '#e2e8f0';
      } else {
        scCtx.fillStyle = '#8b9ab0';
      }
      scCtx.fillText(f, 58, 87 + fi * 24);
    });
    scCtx.fillStyle = '#151c23'; scCtx.fillRect(230, 34, 794, 34);
    ['cluster.ts', 'inference.py', 'telemetry.go'].forEach((tab, ti) => {
      const tx = 230 + ti * 150;
      if (ti === 0) {
        scCtx.fillStyle = '#0f1419'; scCtx.fillRect(tx, 34, 150, 34);
        scCtx.fillStyle = '#38bdf8'; scCtx.fillRect(tx, 34, 150, 2);
        scCtx.fillStyle = '#f8fafc';
      } else {
        scCtx.fillStyle = '#64748b';
      }
      scCtx.font = '13px "JetBrains Mono", monospace';
      scCtx.fillText(tab, tx + 22, 56);
    });
    scCtx.fillStyle = '#0b1015'; scCtx.fillRect(230, 492, 794, 120);
    scCtx.fillStyle = '#1e293b'; scCtx.fillRect(230, 492, 794, 1);
    scCtx.fillStyle = '#94a3b8'; scCtx.font = 'bold 11px "JetBrains Mono", monospace';
    scCtx.fillText('TERMINAL   PROBLEMS (0)   OUTPUT   DEBUG', 248, 514);
    scCtx.font = '13px "JetBrains Mono", monospace';
    scCtx.fillStyle = '#4ade80'; scCtx.fillText('➜  portfolio-core  vite build  ✓ built in 1.18s', 248, 544);
    scCtx.fillStyle = '#38bdf8'; scCtx.fillText('➜  inference       CUDA stream ready // RTX 4090  42°C  12.4ms', 248, 570);
    scCtx.fillStyle = '#cbd5e1'; scCtx.fillText('➜  cluster         32 nodes healthy  ·  0 dropped packets', 248, 594);
    scCtx.fillStyle = '#0d1217'; scCtx.fillRect(928, 68, 96, 424);
    for (let m = 0; m < 28; m++) {
      scCtx.fillStyle = m % 4 === 0 ? 'rgba(56,189,248,0.45)' : m % 3 === 0 ? 'rgba(134,239,172,0.35)' : 'rgba(148,163,184,0.22)';
      scCtx.fillRect(938, 84 + m * 12, 24 + ((m * 19) % 52), 4);
    }
    scCtx.fillStyle = '#0284c7'; scCtx.fillRect(0, 612, 1024, 28);
    scCtx.fillStyle = '#f8fafc'; scCtx.font = '12px "JetBrains Mono", monospace';
    scCtx.fillText('⎇ main   ✓ 0 errors  0 warnings', 16, 631);
    scCtx.fillText('Ln 6, Col 34    UTF-8    TypeScript 5.8', 735, 631);

    const staticLeft = document.createElement('canvas');
    staticLeft.width = 768; staticLeft.height = 1200;
    const slCtx = staticLeft.getContext('2d')!;
    slCtx.scale(1.5, 1.5);
    slCtx.fillStyle = '#0e1319'; slCtx.fillRect(0, 0, 512, 800);
    slCtx.fillStyle = '#161d25'; slCtx.fillRect(0, 0, 512, 48);
    slCtx.fillStyle = '#f1f5f9'; slCtx.font = 'bold 16px "JetBrains Mono", monospace';
    slCtx.fillText('VISION STUDIO  ·  YOLOv11-Seg', 20, 30);
    slCtx.fillStyle = '#22c55e'; slCtx.font = 'bold 13px "JetBrains Mono", monospace';
    slCtx.fillText('● LIVE 120 FPS', 380, 30);
    const imgX = 20, imgY = 64, imgW = 472, imgH = 330;
    const bgGradL = slCtx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH);
    bgGradL.addColorStop(0, '#101822'); bgGradL.addColorStop(1, '#091018');
    slCtx.fillStyle = bgGradL; slCtx.fillRect(imgX, imgY, imgW, imgH);
    slCtx.strokeStyle = 'rgba(148,163,184,0.18)'; slCtx.lineWidth = 1;
    for (let gx = imgX; gx <= imgX + imgW; gx += 40) { slCtx.beginPath(); slCtx.moveTo(gx, imgY); slCtx.lineTo(gx, imgY + imgH); slCtx.stroke(); }
    for (let gy = imgY; gy <= imgY + imgH; gy += 40) { slCtx.beginPath(); slCtx.moveTo(imgX, gy); slCtx.lineTo(imgX + imgW, gy); slCtx.stroke(); }
    const cxL = imgX + imgW / 2, cyL = imgY + imgH / 2;
    const segGrad = slCtx.createRadialGradient(cxL - 24, cyL - 16, 12, cxL, cyL, 118);
    segGrad.addColorStop(0, 'rgba(56, 189, 248, 0.52)'); segGrad.addColorStop(0.55, 'rgba(99, 102, 241, 0.28)'); segGrad.addColorStop(1, 'rgba(0,0,0,0)');
    slCtx.fillStyle = segGrad; slCtx.beginPath(); slCtx.ellipse(cxL, cyL, 108, 84, 0.15, 0, Math.PI * 2); slCtx.fill();
    slCtx.strokeStyle = '#38bdf8'; slCtx.lineWidth = 2; slCtx.strokeRect(cxL - 102, cyL - 78, 204, 158);
    slCtx.fillStyle = '#38bdf8'; slCtx.fillRect(cxL - 102, cyL - 102, 168, 24);
    slCtx.fillStyle = '#0f172a'; slCtx.font = 'bold 12px "JetBrains Mono", monospace';
    slCtx.fillText('CLASS_CORE  99.4%', cxL - 92, cyL - 86);
    slCtx.fillStyle = '#cbd5e1'; slCtx.font = 'bold 13px "JetBrains Mono", monospace';
    slCtx.fillText('CONV FEATURE MAPS  [LAYER 4]', 20, 424);
    const drawStaticBar = (y: number, label: string, pct: number, col: string) => {
      slCtx.fillStyle = '#cbd5e1'; slCtx.font = '12px "JetBrains Mono", monospace';
      slCtx.fillText(label, 20, y);
      slCtx.fillStyle = '#1b242f'; slCtx.fillRect(20, y + 8, 472, 10);
      slCtx.fillStyle = col; slCtx.fillRect(20, y + 8, 472 * pct, 10);
      slCtx.fillStyle = '#f8fafc'; slCtx.fillText(`${(pct * 100).toFixed(1)}%`, 442, y);
    };
    drawStaticBar(616, 'PRECISION', 0.994, '#38bdf8');
    drawStaticBar(660, 'RECALL', 0.962, '#4ade80');
    drawStaticBar(704, 'mAP@50-95', 0.928, '#a78bfa');
    slCtx.fillStyle = '#64748b'; slCtx.font = '11px "JetBrains Mono", monospace';
    slCtx.fillText('tensorrt_engine: fp16  ·  latency 3.2ms  ·  VRAM 11.4 / 24 GB', 20, 772);

    const staticRight = document.createElement('canvas');
    staticRight.width = 960; staticRight.height = 720;
    const srCtx = staticRight.getContext('2d')!;
    srCtx.scale(1.5, 1.5);
    srCtx.fillStyle = '#0e1318'; srCtx.fillRect(0, 0, 640, 480);
    srCtx.fillStyle = '#161c23'; srCtx.fillRect(0, 0, 640, 42);
    srCtx.fillStyle = '#f1f5f9'; srCtx.font = 'bold 15px "JetBrains Mono", monospace';
    srCtx.fillText('OBSERVABILITY  ·  PROD CLUSTER', 20, 27);
    srCtx.fillStyle = '#4ade80'; srCtx.font = 'bold 12px "JetBrains Mono", monospace';
    srCtx.fillText('● 32/32 HEALTHY', 504, 26);
    [
      { k: 'REQ / SEC', v: '448.2k', c: '#38bdf8' },
      { k: 'P99 LATENCY', v: '11.4ms', c: '#4ade80' },
      { k: 'ERROR RATE', v: '0.002%', c: '#f8fafc' },
      { k: 'GPU TEMP', v: '42°C', c: '#fbbf24' }
    ].forEach((kp, ki) => {
      const kx = 20 + ki * 152;
      srCtx.fillStyle = '#151c24'; srCtx.fillRect(kx, 54, 142, 62);
      srCtx.fillStyle = '#64748b'; srCtx.font = '10px "JetBrains Mono", monospace';
      srCtx.fillText(kp.k, kx + 12, 74);
      srCtx.fillStyle = kp.c; srCtx.font = 'bold 20px "JetBrains Mono", monospace';
      srCtx.fillText(kp.v, kx + 12, 102);
    });
    srCtx.fillStyle = '#151c24'; srCtx.fillRect(430, 128, 190, 186);
    srCtx.strokeStyle = '#1f2937'; srCtx.lineWidth = 12;
    srCtx.beginPath(); srCtx.arc(525, 228, 56, 0, Math.PI * 2); srCtx.stroke();
    srCtx.strokeStyle = '#38bdf8'; srCtx.lineWidth = 12;
    srCtx.beginPath(); srCtx.arc(525, 228, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.48); srCtx.stroke();
    srCtx.fillStyle = '#f8fafc'; srCtx.font = 'bold 20px "JetBrains Mono", monospace';
    srCtx.textAlign = 'center'; srCtx.fillText('74%', 525, 234);
    srCtx.fillStyle = '#94a3b8'; srCtx.font = '10px "JetBrains Mono", monospace';
    srCtx.fillText('MEMORY UTIL', 525, 148); srCtx.textAlign = 'left';
    srCtx.fillStyle = '#151c24'; srCtx.fillRect(20, 326, 600, 136);
    srCtx.fillStyle = '#94a3b8'; srCtx.font = 'bold 11px "JetBrains Mono", monospace';
    srCtx.fillText('CPU CORES', 32, 348);
    srCtx.fillText('SYSTEM LOGS', 274, 348);
    srCtx.font = '11px "JetBrains Mono", monospace';
    srCtx.fillStyle = '#4ade80'; srCtx.fillText('03:14:02  [QUIC] ingress active · 0 dropped', 274, 376);
    srCtx.fillStyle = '#cbd5e1'; srCtx.fillText('03:14:04  [RAFT] term 4819 committed', 274, 400);
    srCtx.fillStyle = '#38bdf8'; srCtx.fillText('03:14:06  [CUDA] batch=64 inference 1.2ms', 274, 424);
    srCtx.fillStyle = '#cbd5e1'; srCtx.fillText('03:14:08  [SYNC] healthcheck 32/32 OK', 274, 448);

    // Paint crisp static frames ONCE directly onto live canvases (dirty-region updates eliminate 85% per-frame CPU blit!)
    cctx.drawImage(staticCenter, 0, 0, 1024, 640);
    vctx.drawImage(staticLeft, 0, 0, 512, 800);
    lctx.drawImage(staticRight, 0, 0, 640, 480);

    const drawCenterScreen = (time: number, zoomAmount: number) => {
      // Dirty-region clipped smooth sub-pixel scrolling IDE viewport (zero integer line jumps!)
      cctx.save();
      cctx.beginPath();
      cctx.rect(230, 68, 694, 424);
      cctx.clip();
      cctx.fillStyle = '#0f1419';
      cctx.fillRect(230, 68, 694, 424);
      const lineH = 26;
      const totalH = ideTokenLayout.length * lineH;
      const scrollPx = (lineScroll * 14) % totalH;
      const baseIdx = Math.floor(scrollPx / lineH);
      const fracY = scrollPx - baseIdx * lineH;
      cctx.font = '15px "JetBrains Mono", monospace';
      for (let i = -1; i < 18; i++) {
        const lineY = 98 + i * lineH - fracY;
        if (lineY < 60 || lineY > 504) continue;
        const rowIdx = ((baseIdx + i) % ideTokenLayout.length + ideTokenLayout.length) % ideTokenLayout.length;
        if (rowIdx === 5) {
          cctx.fillStyle = 'rgba(56,189,248,0.06)';
          cctx.fillRect(230, lineY - 17, 694, 24);
        }
        cctx.fillStyle = rowIdx === 5 ? '#e2e8f0' : '#475569';
        cctx.fillText(String(rowIdx + 1).padStart(2, ' '), 244, lineY);
        const tokens = ideTokenLayout[rowIdx];
        for (const tok of tokens) {
          cctx.fillStyle = tok.color;
          cctx.fillText(tok.text, tok.x, lineY);
        }
        if (rowIdx === 12) {
          const cursorAlpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 5.2));
          const lastTok = tokens[tokens.length - 1];
          const cursorX = lastTok ? lastTok.x + lastTok.text.length * 9 : 284;
          cctx.fillStyle = `rgba(56, 189, 248, ${cursorAlpha.toFixed(2)})`;
          cctx.fillRect(cursorX + 2, lineY - 14, 2.5, 18);
        }
      }
      if (zoomAmount > 0.35) {
        cctx.fillStyle = `rgba(56, 189, 248, ${(0.04 + Math.sin(time * 4.5) * 0.025).toFixed(3)})`;
        cctx.fillRect(230, 68, 694, 424);
      }
      cctx.restore();
      codeTexture.needsUpdate = true;
    };

    const drawLeftScreen = (time: number) => {
      // Redraw only animated scanline + live feature map bars (keeps crisp static HUD untouched!)
      vctx.drawImage(staticLeft, imgX, imgY, imgW, imgH, imgX, imgY, imgW, imgH);
      const scanY = imgY + ((time * 72) % imgH);
      const scanGrad = vctx.createLinearGradient(0, scanY - 22, 0, scanY + 2);
      scanGrad.addColorStop(0, 'rgba(56,189,248,0)');
      scanGrad.addColorStop(1, 'rgba(56,189,248,0.22)');
      vctx.fillStyle = scanGrad;
      vctx.fillRect(imgX, Math.max(imgY, scanY - 22), imgW, Math.min(22, scanY - imgY));
      vctx.strokeStyle = 'rgba(56,189,248,0.88)';
      vctx.lineWidth = 1.6;
      vctx.beginPath(); vctx.moveTo(imgX, scanY); vctx.lineTo(imgX + imgW, scanY); vctx.stroke();
      for (let f = 0; f < 8; f++) {
        const fx = 20 + (f % 4) * 120, fy = 438 + Math.floor(f / 4) * 74;
        vctx.fillStyle = '#151d26'; vctx.fillRect(fx, fy, 108, 60);
        const val = Math.sin(time * 2.0 + f * 0.95) * 0.5 + 0.5;
        const barW = 20 + val * 72;
        vctx.fillStyle = f % 2 === 0 ? 'rgba(56,189,248,0.78)' : 'rgba(134,239,172,0.68)';
        vctx.fillRect(fx + 8, fy + 24, barW, 10);
        vctx.fillStyle = '#64748b'; vctx.font = '10px "JetBrains Mono", monospace';
        vctx.fillText(`f_${f}`, fx + 8, fy + 16);
        vctx.fillStyle = '#cbd5e1';
        vctx.fillText(`${(0.68 + val * 0.31).toFixed(2)}`, fx + 8, fy + 50);
      }
      vertTexture.needsUpdate = true;
    };

    const rightAreaGrad = lctx.createLinearGradient(0, 150, 0, 314);
    rightAreaGrad.addColorStop(0, 'rgba(56,189,248,0.34)');
    rightAreaGrad.addColorStop(1, 'rgba(56,189,248,0.0)');
    const drawRightScreen = (time: number) => {
      // Redraw only live oscilloscope panel & animated CPU cores region
      lctx.fillStyle = '#151c24'; lctx.fillRect(20, 128, 398, 186);
      lctx.strokeStyle = 'rgba(148,163,184,0.12)'; lctx.lineWidth = 1;
      for (let gy = 160; gy < 310; gy += 36) { lctx.beginPath(); lctx.moveTo(20, gy); lctx.lineTo(418, gy); lctx.stroke(); }
      lctx.beginPath(); lctx.moveTo(20, 314);
      let headY = 212;
      for (let x = 0; x <= 398; x += 6) {
        const y = 212 + Math.sin(x * 0.032 + time * 2.2) * 28 + Math.cos(x * 0.018 - time * 1.3) * 14;
        lctx.lineTo(20 + x, y);
        if (x === 396) headY = y;
      }
      lctx.lineTo(418, 314); lctx.closePath();
      lctx.fillStyle = rightAreaGrad; lctx.fill();
      lctx.beginPath(); lctx.strokeStyle = '#38bdf8'; lctx.lineWidth = 2.2;
      for (let x = 0; x <= 398; x += 6) {
        const y = 212 + Math.sin(x * 0.032 + time * 2.2) * 28 + Math.cos(x * 0.018 - time * 1.3) * 14;
        if (x === 0) lctx.moveTo(20 + x, y); else lctx.lineTo(20 + x, y);
      }
      lctx.stroke();
      lctx.fillStyle = '#bae6fd';
      lctx.beginPath(); lctx.arc(414, headY, 3.8, 0, Math.PI * 2); lctx.fill();
      lctx.beginPath(); lctx.strokeStyle = '#4ade80'; lctx.lineWidth = 1.6;
      for (let x = 0; x <= 398; x += 6) {
        const y = 258 + Math.sin(x * 0.045 - time * 1.7) * 16;
        if (x === 0) lctx.moveTo(20 + x, y); else lctx.lineTo(20 + x, y);
      }
      lctx.stroke();
      lctx.fillStyle = '#94a3b8'; lctx.font = 'bold 11px "JetBrains Mono", monospace';
      lctx.fillText('THROUGHPUT & INGRESS (60s)', 32, 148);
      lctx.fillStyle = '#151c24'; lctx.fillRect(28, 358, 232, 92);
      for (let c = 0; c < 8; c++) {
        const bx = 32 + c * 28, bh = 26 + (Math.sin(time * 2.6 + c * 1.25) * 0.5 + 0.5) * 48;
        lctx.fillStyle = '#1e293b'; lctx.fillRect(bx, 362, 18, 82);
        lctx.fillStyle = c % 2 === 0 ? '#38bdf8' : '#4ade80';
        lctx.fillRect(bx, 444 - bh, 18, bh);
      }
      sideTexture.needsUpdate = true;
    };

    drawCenterScreen(0, 0);
    drawLeftScreen(0);
    drawRightScreen(0);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const animStartTime = performance.now();
    let animLastTime = animStartTime;
    let frameId = 0;
    let isDisposed = false;
    let isSceneVisible = true;
    let isLoopRunning = false;
    let smoothedSp = 0;
    let wasDiving = false;
    let lastScreenUpdateTime = 0;
    let nextScreenIdx = 0;

    // Software WebGL GPU-completion fence pacing (never starves headless/CPU renderers)
    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const scheduleNext = () => {
      if (isDisposed) return;
      if ((!isSceneVisible && !isFullscreen) || document.hidden || (!isFullscreen && isOccludedRef?.current)) {
        isLoopRunning = false;
        return;
      }
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const wakeLoop = () => {
      if (isDisposed || isLoopRunning) return;
      if ((!isSceneVisible && !isFullscreen) || document.hidden || (!isFullscreen && isOccludedRef?.current)) return;
      isLoopRunning = true;
      animLastTime = performance.now();
      frameId = requestAnimationFrame(tick);
    };

    const visibilityObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          isSceneVisible = entry.isIntersecting;
          if (isSceneVisible) wakeLoop();
        });
      },
      { threshold: 0.01 }
    );
    visibilityObserver.observe(container);

    const onDocVisibility = () => {
      if (!document.hidden) wakeLoop();
    };
    const onWakeScene = () => wakeLoop();
    let lastInteractionTime = performance.now();
    const onOrbitInteract = () => {
      lastInteractionTime = performance.now();
    };
    controls.addEventListener('change', onOrbitInteract);
    document.addEventListener('visibilitychange', onDocVisibility);
    window.addEventListener('kinetic:wake-3d', onWakeScene);

    function tick() {
      if (isDisposed) return;
      if ((!isSceneVisible && !isFullscreen) || document.hidden || (!isFullscreen && isOccludedRef?.current)) {
        isLoopRunning = false;
        return;
      }

      const now = performance.now();
      const rawScroll = externalScrollRef ? externalScrollRef.current : internalScrollRef.current;
      const isScrolling = Math.abs(smoothedSp - rawScroll) > 0.002;
      const isBlendingTheme = Math.abs(themeBlendRef.current - themeTargetRef.current) > 0.0004;
      const isActive = isScrolling || isBlendingTheme || now - lastInteractionTime < 350;

      const delta = Math.min((now - animLastTime) / 1000, 0.05);
      const elapsedTime = (now - animStartTime) / 1000;
      animLastTime = now;

      pcFansRef.current.forEach((fan, idx) => {
        fan.rotation.z += delta * (14 + idx * 2);
      });

      if (steamWispsRef.current.length > 0) {
        const wisps = steamWispsRef.current;
        for (let i = 0; i < wisps.length; i++) {
          const w = wisps[i];
          w.phase = (w.phase + delta * w.speed) % 1;
          const p = w.phase;
          const rise = p * 0.26;
          const swayX = Math.sin(elapsedTime * w.driftFreq + i * 1.45) * w.driftAmp * (0.3 + p * 1.4);
          const swayZ = Math.cos(elapsedTime * (w.driftFreq * 0.85) + i * 1.9) * w.driftAmp * (0.25 + p * 0.95);
          w.sprite.position.set(-0.35 + w.xOffset + swayX, 0.958 + rise, -0.08 + w.zOffset + swayZ);
          const scaleW = THREE.MathUtils.lerp(0.052, 0.135, Math.pow(p, 0.78));
          const scaleH = THREE.MathUtils.lerp(0.088, 0.225, p);
          w.sprite.scale.set(scaleW, scaleH, 1);
          w.mat.rotation = w.rotBase + Math.sin(elapsedTime * 0.65 + i) * 0.2 + p * w.rotSpeed * 2.6;
          // Smooth bell fade-in and long gossamer fade-out (clearly visible curling steam, never pops)
          const fadeIn = Math.min(1, p / 0.18);
          const fadeOut = Math.pow(Math.max(0, 1 - p), 1.45);
          w.mat.opacity = w.baseOpacity * fadeIn * fadeOut;
        }
      }

      // Gentle living breeze sway on curtains & outside balcony botanical canopies (zero extra draw cost!)
      curtainL.rotation.z = Math.sin(elapsedTime * 0.55) * 0.008;
      curtainR.rotation.z = -Math.sin(elapsedTime * 0.5 + 0.8) * 0.008;
      oliveCanopyGroup.rotation.z = Math.sin(elapsedTime * 0.72) * 0.011;
      oliveCanopyGroup.rotation.x = Math.cos(elapsedTime * 0.58) * 0.006;
      dracFoliageGroup.rotation.z = Math.sin(elapsedTime * 0.84 + 1.2) * 0.01;
      dracFoliageGroup.rotation.x = Math.cos(elapsedTime * 0.64 + 0.5) * 0.005;

      smoothedSp = prefersReducedMotion
        ? rawScroll
        : THREE.MathUtils.damp(smoothedSp, rawScroll, 10.5, delta);

      if (smoothedSp > 0.005) {
        wasDiving = true;
        controls.enabled = false;
        const t = easeInOutCubic(Math.min(smoothedSp, 1.0));
        _currentTargetPos.lerpVectors(_camStartPos, _camScreenPos, t);
        _currentLookAt.lerpVectors(_camStartLook, _camScreenLook, t);
        camera.position.copy(_currentTargetPos);
        controls.target.copy(_currentLookAt);
        if (smoothedSp >= 0.98 && onDiveCompleteRef.current) {
          onDiveCompleteRef.current();
        }
      } else {
        if (wasDiving) {
          wasDiving = false;
          camera.position.copy(_camStartPos);
          controls.target.copy(_camStartLook);
        }
        controls.enabled = allowInlineOrbit;
      }

      controls.update();
      // Keep camera strictly inside room walls so back wall / blueprint never obstruct the view
      if (smoothedSp <= 0.005) {
        camera.position.z = Math.min(camera.position.z, 3.42);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -3.65, 3.65);
      }
      moonMesh.rotation.y += delta * 0.003;
      particles.rotation.y = elapsedTime * 0.018;

      // Cinematic 1.2s smootherstep dawn/dusk lighting sweep with silky per-frame shadow glide on hardware GPUs!
      const targetBlend = themeTargetRef.current;
      if (Math.abs(themeBlendRef.current - targetBlend) > 0.0004) {
        const prev = themeBlendRef.current;
        if (prefersReducedMotion) {
          themeBlendRef.current = targetBlend;
        } else {
          const step = delta / 1.2;
          if (themeBlendRef.current < targetBlend) {
            themeBlendRef.current = Math.min(targetBlend, themeBlendRef.current + step);
          } else {
            themeBlendRef.current = Math.max(targetBlend, themeBlendRef.current - step);
          }
        }
        const b = themeBlendRef.current;
        const smoothB = b * b * b * (b * (b * 6 - 15) + 10);
        applyRoomLightingBlend(handles, smoothB);
        const settled = Math.abs(b - targetBlend) <= 0.001;
        if (!isSoftwareGl) {
          renderer.shadowMap.needsUpdate = true;
        } else if (settled || (prev < 0.5 && b >= 0.5) || (prev > 0.5 && b <= 0.5)) {
          renderer.shadowMap.needsUpdate = true;
        }
      }

      lineScroll += delta * 1.4;
      // Silky dirty-region staggered screen updates (updates center IDE smoothly every tick when diving close!)
      const screenInterval = isSoftwareGl ? 0.35 : 0.022;
      if (smoothedSp > 0.12 && !isSoftwareGl) {
        drawCenterScreen(elapsedTime, smoothedSp);
      } else if (elapsedTime - lastScreenUpdateTime >= screenInterval) {
        lastScreenUpdateTime = elapsedTime;
        if (nextScreenIdx === 0) drawCenterScreen(elapsedTime, smoothedSp);
        else if (nextScreenIdx === 1) drawLeftScreen(elapsedTime);
        else drawRightScreen(elapsedTime);
        nextScreenIdx = (nextScreenIdx + 1) % 3;
      }

      renderer.render(scene, camera);
      scheduleNext();
    }

    wakeLoop();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const aspect = w / h;
      const profile = computeResponsiveCamera(aspect);
      _camStartPos.set(profile.startPosX, profile.startPosY, profile.startPosZ);
      _camStartLook.set(profile.startLookX, profile.startLookY, -0.15);
      _camScreenPos.set(0.0, 1.35, profile.screenPosZ);

      if (smoothedSp <= 0.004 && !hasUserOrbited) {
        camera.position.copy(_camStartPos);
        controls.target.copy(_camStartLook);
        camera.fov = profile.baseFov;
      }
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      if (smoothedSp <= 0.005) {
        controls.enabled = allowInlineOrbit;
      }
      renderer.domElement.style.touchAction = 'none';
      const resizeDprCap = window.innerWidth < 1024 ? 1.5 : 2;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, resizeDprCap));
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      isLoopRunning = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      themeHandlesRef.current = null;

      controls.removeEventListener('change', onOrbitInteract);
      controls.removeEventListener('start', onControlsStart);
      window.removeEventListener('kinetic:reset-desktop', onResetCamera);
      document.removeEventListener('visibilitychange', onDocVisibility);
      window.removeEventListener('kinetic:wake-3d', onWakeScene);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();

      controls.dispose();
      renderer.dispose();
      disposables.forEach(d => d.dispose());

      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isFullscreen, externalScrollRef]);

  return (
    <div className={`relative w-full h-full overflow-hidden select-none ${className}`}>
      <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing" />
    </div>
  );
});

KineticDesktop3D.displayName = 'KineticDesktop3D';
