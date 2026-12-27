import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { boardToWorld, type PieceCode, type PieceRecord } from './game';

export interface PieceActor {
  readonly record: PieceRecord;
  readonly group: THREE.Group;
  readonly bodyMesh: THREE.Mesh;
  readonly baseMaterial: THREE.MeshPhysicalMaterial;
  readonly highlightMaterial: THREE.MeshPhysicalMaterial;
  highlightWeight: number;
}

export interface PiecesRig {
  readonly actors: PieceActor[];
  readonly byStartSquare: Map<string, PieceActor>;
  dispose: () => void;
}

type GeometryMap = Record<PieceCode, THREE.BufferGeometry>;

function createFallbackGeometries(): GeometryMap {
  const lathe = (points: readonly [number, number][]) =>
    new THREE.LatheGeometry(
      points.map(([x, y]) => new THREE.Vector2(x, y)),
      32,
    );

  const base: [number, number][] = [
    [0, 0],
    [0.34, 0],
    [0.35, 0.07],
    [0.28, 0.11],
    [0.29, 0.16],
    [0.22, 0.2],
  ];

  return {
    P: lathe([...base, [0.12, 0.45], [0.2, 0.48], [0.1, 0.52], [0.16, 0.62], [0.14, 0.72], [0, 0.78]]),
    R: lathe([...base, [0.18, 0.62], [0.27, 0.67], [0.27, 0.9], [0.18, 0.9], [0.18, 0.82], [0, 0.82]]),
    B: lathe([
      ...base,
      [0.11, 0.7],
      [0.21, 0.74],
      [0.1, 0.79],
      [0.18, 0.94],
      [0.13, 1.08],
      [0.04, 1.16],
      [0.07, 1.21],
      [0, 1.25],
    ]),
    Q: lathe([
      ...base,
      [0.11, 0.9],
      [0.23, 0.95],
      [0.13, 1.0],
      [0.23, 1.28],
      [0.11, 1.25],
      [0.06, 1.36],
      [0, 1.4],
    ]),
    K: lathe([...base, [0.12, 0.95], [0.24, 1.0], [0.14, 1.05], [0.22, 1.3], [0.06, 1.46], [0, 1.52]]),
    N: lathe([...base, [0.22, 0.34], [0.26, 0.58], [0.18, 0.88], [0.08, 1.04], [0, 1.1]]),
  };
}

async function loadPieceGeometries(modelUrl: string): Promise<GeometryMap> {
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(modelUrl);
    const found: Partial<GeometryMap> = {};
    const codes: PieceCode[] = ['P', 'R', 'N', 'B', 'Q', 'K'];

    gltf.scene.traverse((child) => {
      if (child instanceof THREE.Mesh && codes.includes(child.name as PieceCode)) {
        const geo = child.geometry.clone();
        geo.computeBoundingSphere();
        found[child.name as PieceCode] = geo;
      }
    });

    if (codes.every((code) => Boolean(found[code]))) {
      return found as GeometryMap;
    }
  } catch {
    // Para evitar errores de ESLINT
  }

  return createFallbackGeometries();
}

export async function createPiecesRig(
  boardGroup: THREE.Group,
  records: PieceRecord[],
  modelUrl: string,
): Promise<PiecesRig> {
  const geometries = await loadPieceGeometries(modelUrl);

  const ivoryMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf1e8d6,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.58,
    clearcoatRoughness: 0.18,
    reflectivity: 0.7,
  });

  const obsidianMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x222731,
    roughness: 0.2,
    metalness: 0.42,
    clearcoat: 0.85,
    clearcoatRoughness: 0.13,
    reflectivity: 0.9,
  });

  const ivoryHighlightMaterial = ivoryMaterial.clone();
  ivoryHighlightMaterial.emissive = new THREE.Color(0xc8a45c);
  ivoryHighlightMaterial.emissiveIntensity = 0.36;

  const obsidianHighlightMaterial = obsidianMaterial.clone();
  obsidianHighlightMaterial.color = new THREE.Color(0x353b47);
  obsidianHighlightMaterial.emissive = new THREE.Color(0xc8a45c);
  obsidianHighlightMaterial.emissiveIntensity = 0.45;

  const brassCollarMaterial = new THREE.MeshStandardMaterial({
    color: 0xc8a45c,
    metalness: 0.9,
    roughness: 0.26,
  });

  const collarGeometries: Record<PieceCode, THREE.TorusGeometry> = {
    P: new THREE.TorusGeometry(0.245, 0.014, 10, 28),
    R: new THREE.TorusGeometry(0.312, 0.015, 10, 32),
    N: new THREE.TorusGeometry(0.33, 0.015, 10, 32),
    B: new THREE.TorusGeometry(0.275, 0.015, 10, 32),
    Q: new THREE.TorusGeometry(0.348, 0.016, 10, 36),
    K: new THREE.TorusGeometry(0.356, 0.016, 10, 36),
  };
  for (const torus of Object.values(collarGeometries)) {
    torus.rotateX(Math.PI / 2);
  }

  const actors: PieceActor[] = [];
  const byStartSquare = new Map<string, PieceActor>();

  for (const record of records) {
    const group = new THREE.Group();
    const baseMat = record.isWhite ? ivoryMaterial : obsidianMaterial;
    const hiMat = record.isWhite ? ivoryHighlightMaterial : obsidianHighlightMaterial;

    const bodyMesh = new THREE.Mesh(geometries[record.code], baseMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;

    if (!record.isWhite) {
      bodyMesh.rotation.y = Math.PI;
    }

    const collar = new THREE.Mesh(collarGeometries[record.code], brassCollarMaterial);
    collar.position.y = 0.016;
    collar.receiveShadow = true;

    group.add(bodyMesh, collar);

    const initial = record.history[0]!;
    const [wx, wz] = boardToWorld(initial.x, initial.y);
    group.position.set(wx, 0, wz);

    boardGroup.add(group);

    const actor: PieceActor = {
      record,
      group,
      bodyMesh,
      baseMaterial: baseMat,
      highlightMaterial: hiMat,
      highlightWeight: 0,
    };

    actors.push(actor);
    byStartSquare.set(record.startSquare, actor);
  }

  const dispose = () => {
    for (const geo of Object.values(geometries)) geo.dispose();
    for (const geo of Object.values(collarGeometries)) geo.dispose();
    ivoryMaterial.dispose();
    obsidianMaterial.dispose();
    ivoryHighlightMaterial.dispose();
    obsidianHighlightMaterial.dispose();
    brassCollarMaterial.dispose();
  };

  return { actors, byStartSquare, dispose };
}
