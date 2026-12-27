import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { boardToWorld } from './game';

export interface BoardMarkers {
  readonly from: THREE.Mesh;
  readonly to: THREE.Mesh;
  readonly checkmate: THREE.Mesh;
  readonly focusHalo: THREE.Group;
  readonly focusLight: THREE.PointLight;
}

export interface ChessSceneContext {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly boardGroup: THREE.Group;
  readonly markers: BoardMarkers;
  readonly reducedMotion: boolean;
  resize: () => void;
  dispose: () => void;
}

function createCoordinatesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#c8a45c';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (let i = 0; i < 8; i++) {
      const x = (i + 0.5) * (canvas.width / 8);
      ctx.fillText(files[i]!, x, canvas.height / 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createRanksTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#c8a45c';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let r = 0; r < 8; r++) {
      const label = String(8 - r);
      const y = (r + 0.5) * (canvas.height / 8);
      ctx.fillText(label, canvas.width / 2, y);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createSquareMarker(color: number, opacity: number): THREE.Mesh {
  const groupGeo = new THREE.RingGeometry(0.36, 0.47, 4);
  groupGeo.rotateZ(Math.PI / 4);
  groupGeo.scale(1.38, 1.38, 1);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(groupGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.visible = false;
  return mesh;
}

export function createChessScene(canvas: HTMLCanvasElement): ChessSceneContext | null {
  const isMobileViewport = window.innerWidth <= 860;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobileViewport,
      powerPreference: 'high-performance',
      alpha: true,
    });
  } catch {
    return null;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d0f12, 0.022);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.48;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);

  const hemiLight = new THREE.HemisphereLight(0xc9d6ef, 0x1a1510, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.75);
  keyLight.position.set(-5.5, 11.5, 5.5);
  keyLight.castShadow = true;
  const shadowRes = isMobileViewport ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowRes, shadowRes);
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 0.018;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -6.8;
  keyLight.shadow.camera.right = 6.8;
  keyLight.shadow.camera.top = 6.8;
  keyLight.shadow.camera.bottom = -6.8;
  scene.add(keyLight);

  const coolRim = new THREE.DirectionalLight(0x9bb8eb, 1.15);
  coolRim.position.set(6, 5.5, -6.5);
  scene.add(coolRim);

  const goldAccent = new THREE.PointLight(0xc8a45c, 42, 26, 2);
  goldAccent.position.set(5.2, 3.8, 4.8);
  scene.add(goldAccent);

  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const lightTileMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8bca3,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.24,
  });

  const darkTileMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1f27,
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.48,
    clearcoatRoughness: 0.2,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc8a45c,
    roughness: 0.28,
    metalness: 0.88,
  });

  const ebonyFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x12151b,
    roughness: 0.28,
    metalness: 0.25,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });

  const tileGeo = new THREE.BoxGeometry(0.968, 0.14, 0.968);
  for (let file = 0; file < 8; file++) {
    for (let rank = 0; rank < 8; rank++) {
      const isLight = (file + rank) % 2 === 1;
      const tile = new THREE.Mesh(tileGeo, isLight ? lightTileMat : darkTileMat);
      const [wx, wz] = boardToWorld(file, rank);
      tile.position.set(wx, -0.07, wz);
      tile.receiveShadow = true;
      boardGroup.add(tile);
    }
  }

  const brassBed = new THREE.Mesh(new THREE.BoxGeometry(8.16, 0.14, 8.16), brassMat);
  brassBed.position.y = -0.076;
  brassBed.receiveShadow = true;
  boardGroup.add(brassBed);

  const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 9.2), ebonyFrameMat);
  outerFrame.position.y = -0.125;
  outerFrame.receiveShadow = true;
  outerFrame.castShadow = true;
  boardGroup.add(outerFrame);

  const outerBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(9.28, 0.08, 9.28), brassMat);
  outerBrassTrim.position.y = -0.19;
  boardGroup.add(outerBrassTrim);

  const railGeo = new THREE.BoxGeometry(0.76, 0.08, 5.6);
  const railTrimGeo = new THREE.BoxGeometry(0.84, 0.04, 5.68);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, ebonyFrameMat);
    rail.position.set(side * 5.22, -0.18, 0);
    rail.receiveShadow = true;
    const railTrim = new THREE.Mesh(railTrimGeo, brassMat);
    railTrim.position.set(side * 5.22, -0.21, 0);
    boardGroup.add(rail, railTrim);
  }

  const filesTex = createCoordinatesTexture();
  const ranksTex = createRanksTexture();
  const coordMatFront = new THREE.MeshBasicMaterial({
    map: filesTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const coordMatSide = new THREE.MeshBasicMaterial({
    map: ranksTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  const fileStripGeo = new THREE.PlaneGeometry(8, 0.42);
  const frontFiles = new THREE.Mesh(fileStripGeo, coordMatFront);
  frontFiles.rotation.x = -Math.PI / 2;
  frontFiles.position.set(0, -0.012, 4.34);
  boardGroup.add(frontFiles);

  const rankStripGeo = new THREE.PlaneGeometry(0.42, 8);
  const leftRanks = new THREE.Mesh(rankStripGeo, coordMatSide);
  leftRanks.rotation.x = -Math.PI / 2;
  leftRanks.position.set(-4.34, -0.012, 0);
  boardGroup.add(leftRanks);

  const rightRanks = new THREE.Mesh(rankStripGeo, coordMatSide);
  rightRanks.rotation.x = -Math.PI / 2;
  rightRanks.position.set(4.34, -0.012, 0);
  boardGroup.add(rightRanks);

  const fromMarker = createSquareMarker(0xc8a45c, 0.5);
  const toMarker = createSquareMarker(0xe5c174, 0.75);
  const checkmateMarker = createSquareMarker(0xd0453a, 0.85);
  boardGroup.add(fromMarker, toMarker, checkmateMarker);

  const focusHalo = new THREE.Group();
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.46, 48),
    new THREE.MeshBasicMaterial({
      color: 0xf0ca78,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  haloRing.rotation.x = -Math.PI / 2;

  const haloDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 48),
    new THREE.MeshBasicMaterial({
      color: 0xc8a45c,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  haloDisc.rotation.x = -Math.PI / 2;

  focusHalo.add(haloDisc, haloRing);
  focusHalo.position.y = 0.012;
  focusHalo.visible = false;
  boardGroup.add(focusHalo);

  const focusLight = new THREE.PointLight(0xffd480, 0, 7, 2);
  focusLight.position.set(0, 2.4, 0);
  boardGroup.add(focusLight);

  const resize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    const isDesktop = width > 860;
    const isBoardOnly = document.body.classList.contains('board-only');

    if (isBoardOnly) {
      camera.fov = isDesktop ? 34 : 46;
      camera.clearViewOffset();
    } else if (isDesktop) {
      camera.fov = 34;
      camera.setViewOffset(width, height, -width * 0.23, -height * 0.01, width, height);
    } else {
      camera.fov = width / height < 0.6 ? 54 : 46;
      camera.setViewOffset(width, height, 0, height * 0.22, width, height);
    }

    camera.updateProjectionMatrix();
  };

  resize();

  const dispose = () => {
    envTarget.dispose();
    tileGeo.dispose();
    lightTileMat.dispose();
    darkTileMat.dispose();
    brassMat.dispose();
    ebonyFrameMat.dispose();
    filesTex.dispose();
    ranksTex.dispose();
    coordMatFront.dispose();
    coordMatSide.dispose();
    renderer.dispose();
  };

  return {
    renderer,
    scene,
    camera,
    boardGroup,
    markers: {
      from: fromMarker,
      to: toMarker,
      checkmate: checkmateMarker,
      focusHalo,
      focusLight,
    },
    reducedMotion,
    resize,
    dispose,
  };
}
