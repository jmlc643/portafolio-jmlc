import * as THREE from 'three';
import {
  boardToWorld,
  createOperaGamePieces,
  formatPlyLabel,
  OPERA_GAME,
  parseSquare,
  pieceGlyph,
  trophyRailWorld,
  type PieceRecord,
} from './game';
import { createPiecesRig } from './pieces';
import { createChessScene } from './scene';
import { createScrollController } from './scroll';

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface CameraDramaSample {
  readonly weight: number;
  readonly focusX: number;
  readonly focusZ: number;
}

function sampleCameraDrama(curPly: number): CameraDramaSample {
  let complementProduct = 1;
  let sumWeight = 0;
  let sumX = 0;
  let sumZ = 0;
  const sigma = 1.05;

  for (let idx = 0; idx < OPERA_GAME.length; idx++) {
    const def = OPERA_GAME[idx]!;
    if (!def.drama || !def.focusSquare) continue;
    const plyNumber = idx + 1;
    const dist = (curPly - plyNumber) / sigma;
    if (Math.abs(dist) > 3.2) continue;

    const bell = def.drama * Math.exp(-0.5 * dist * dist);
    complementProduct *= 1 - bell;
    const [file, rank] = parseSquare(def.focusSquare);
    const [wx, wz] = boardToWorld(file, rank);
    sumWeight += bell;
    sumX += wx * bell;
    sumZ += wz * bell;
  }

  const weight = Math.max(0, Math.min(1, 1 - complementProduct));
  if (sumWeight < 0.001) {
    return { weight: 0, focusX: 0, focusZ: 0 };
  }
  return {
    weight,
    focusX: sumX / sumWeight,
    focusZ: sumZ / sumWeight,
  };
}

function drawMiniBoard(
  miniCanvas: HTMLCanvasElement,
  records: readonly PieceRecord[],
  plyNumber: number,
  highlightedStartSquare: string | null,
): void {
  const ctx2d = miniCanvas.getContext('2d');
  if (!ctx2d) return;

  const size = miniCanvas.width;
  const cell = size / 8;
  const safePly = Math.max(0, Math.min(OPERA_GAME.length, Math.round(plyNumber)));
  ctx2d.clearRect(0, 0, size, size);

  let fromFile = -1;
  let fromRank = -1;
  let toFile = -1;
  let toRank = -1;
  if (safePly >= 1) {
    const primaryMove = OPERA_GAME[safePly - 1]?.moves[0];
    if (primaryMove) {
      [fromFile, fromRank] = parseSquare(primaryMove.slice(0, 2));
      [toFile, toRank] = parseSquare(primaryMove.slice(2, 4));
    }
  }

  for (let file = 0; file < 8; file++) {
    for (let rank = 0; rank < 8; rank++) {
      const drawX = file * cell;
      const drawY = (7 - rank) * cell;
      const isLight = (file + rank) % 2 === 1;
      ctx2d.fillStyle = isLight ? '#45433e' : '#1b1e25';
      ctx2d.fillRect(drawX, drawY, cell, cell);

      if ((file === fromFile && rank === fromRank) || (file === toFile && rank === toRank)) {
        ctx2d.fillStyle = 'rgba(200, 164, 92, 0.45)';
        ctx2d.fillRect(drawX, drawY, cell, cell);
      }

      if (safePly === OPERA_GAME.length && file === 4 && rank === 7) {
        ctx2d.fillStyle = 'rgba(208, 69, 58, 0.65)';
        ctx2d.fillRect(drawX, drawY, cell, cell);
      }
    }
  }

  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.font = `${Math.round(cell * 0.78)}px "Segoe UI Symbol", "Apple Symbols", sans-serif`;

  for (const piece of records) {
    const state = piece.history[safePly];
    if (!state || !state.alive) continue;
    const cx = (state.x + 0.5) * cell;
    const cy = (7 - state.y + 0.54) * cell;

    if (piece.startSquare === highlightedStartSquare) {
      ctx2d.strokeStyle = '#f3c979';
      ctx2d.lineWidth = 2;
      ctx2d.strokeRect(state.x * cell + 1, (7 - state.y) * cell + 1, cell - 2, cell - 2);
    }

    ctx2d.fillStyle = piece.isWhite ? '#f3ecdc' : '#c8a45c';
    ctx2d.fillText(pieceGlyph(piece.code, true), cx, cy);
  }
}

export async function mountChessExperience(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#board');
  const boardStage = document.querySelector<HTMLElement>('#board-stage');
  const chessDock = document.querySelector<HTMLElement>('#chess-dock');
  const hud = document.querySelector<HTMLElement>('#hud');
  const moveOutput = document.querySelector<HTMLElement>('#move');
  const commentOutput = document.querySelector<HTMLElement>('#move-comment');
  const progressFill = document.querySelector<HTMLElement>('#progress-fill');
  const capturesByWhiteEl = document.querySelector<HTMLElement>('#captures-by-white');
  const capturesByBlackEl = document.querySelector<HTMLElement>('#captures-by-black');
  const plyCounterEl = document.querySelector<HTMLElement>('#ply-counter');
  const prevPlyBtn = document.querySelector<HTMLButtonElement>('#prev-ply');
  const nextPlyBtn = document.querySelector<HTMLButtonElement>('#next-ply');
  const miniBoardCanvas = document.querySelector<HTMLCanvasElement>('#mini-board');

  if (!canvas) return;

  const maybeCtx = createChessScene(canvas);
  if (!maybeCtx) {
    document.documentElement.classList.add('no-webgl');
    canvas.hidden = true;
    if (chessDock) chessDock.hidden = true;
    return;
  }
  const ctx = maybeCtx;

  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const yieldFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  await yieldFrame();
  const pieceRecords = createOperaGamePieces();
  const piecesRig = await createPiecesRig(ctx.boardGroup, pieceRecords, `${base}/models/chess-pieces.glb`);
  await yieldFrame();
  const blackKingActor = piecesRig.byStartSquare.get('e8') ?? null;

  let running = false;
  let rafId = 0;
  let lastTime = -1;
  let wakeUntil = performance.now() + 1200;
  let requestWake: (durationMs?: number) => void = () => {};

  const scrollController = createScrollController(ctx.reducedMotion, () => {
    requestWake(1200);
  });

  let curPly = scrollController.getTargetPly();
  let lastHudPlyNumber = -1;
  let lastMiniHighlight: string | null = '__init__';
  let highlightedSquare: string | null = null;

  document.documentElement.classList.add('webgl-ready');
  if (chessDock) chessDock.hidden = false;

  const syncHud = (plyCursor: number) => {
    const { plyNumber, moveText, comment } = formatPlyLabel(plyCursor);
    if (progressFill) {
      progressFill.style.width = `${(plyCursor / OPERA_GAME.length) * 100}%`;
    }

    if (plyNumber !== lastHudPlyNumber || highlightedSquare !== lastMiniHighlight) {
      lastHudPlyNumber = plyNumber;
      lastMiniHighlight = highlightedSquare;

      if (moveOutput) moveOutput.textContent = moveText;
      if (commentOutput) commentOutput.textContent = comment;
      if (plyCounterEl) plyCounterEl.textContent = `${plyNumber} / ${OPERA_GAME.length}`;
      if (prevPlyBtn) prevPlyBtn.disabled = plyNumber <= 0;
      if (nextPlyBtn) nextPlyBtn.disabled = plyNumber >= OPERA_GAME.length;
      if (hud) hud.dataset.checkmate = String(plyNumber >= OPERA_GAME.length);

      if (capturesByWhiteEl && capturesByBlackEl) {
        const wonByWhite = pieceRecords
          .filter((p) => !p.isWhite && p.capturedAtPly !== null && p.capturedAtPly <= plyNumber)
          .sort((a, b) => a.captureSlot - b.captureSlot)
          .map((p) => pieceGlyph(p.code, false))
          .join('');
        const sacrificedByWhite = pieceRecords
          .filter((p) => p.isWhite && p.capturedAtPly !== null && p.capturedAtPly <= plyNumber)
          .sort((a, b) => a.captureSlot - b.captureSlot)
          .map((p) => pieceGlyph(p.code, true))
          .join('');

        capturesByWhiteEl.textContent = wonByWhite ? `+${wonByWhite}` : '';
        capturesByBlackEl.textContent = sacrificedByWhite ? `-${sacrificedByWhite}` : '';
      }

      if (miniBoardCanvas) {
        drawMiniBoard(miniBoardCanvas, pieceRecords, plyNumber, highlightedSquare);
      }
    }
  };

  prevPlyBtn?.addEventListener('click', () => {
    const currentInt = Math.ceil(curPly - 0.05);
    scrollController.scrollToPly(Math.max(0, currentInt - 1));
  });

  nextPlyBtn?.addEventListener('click', () => {
    const currentInt = Math.floor(curPly + 0.05);
    scrollController.scrollToPly(Math.min(OPERA_GAME.length, currentInt + 1));
  });

  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;

  let dragOrbitAzimuth = 0;
  let dragOrbitElevation = 0;
  let smoothDragAzimuth = 0;
  let smoothDragElevation = 0;
  let isDraggingBoard = false;
  let lastDragX = 0;
  let lastDragY = 0;

  boardStage?.addEventListener('pointerdown', (event) => {
    if (!document.body.classList.contains('board-only')) return;
    isDraggingBoard = true;
    lastDragX = event.clientX;
    lastDragY = event.clientY;
  });

  window.addEventListener(
    'pointerup',
    () => {
      isDraggingBoard = false;
    },
    { passive: true },
  );

  window.addEventListener(
    'pointercancel',
    () => {
      isDraggingBoard = false;
    },
    { passive: true },
  );

  document.addEventListener('chess:highlight', ((event: CustomEvent<{ square: string | null }>) => {
    highlightedSquare = event.detail.square;
    syncHud(curPly);
    requestWake(1200);
  }) as EventListener);

  window.addEventListener(
    'pointermove',
    (event) => {
      if (isDraggingBoard && document.body.classList.contains('board-only')) {
        const dx = event.clientX - lastDragX;
        const dy = event.clientY - lastDragY;
        lastDragX = event.clientX;
        lastDragY = event.clientY;
        dragOrbitAzimuth -= dx * 0.0065;
        dragOrbitElevation = Math.max(-2.2, Math.min(3.5, dragOrbitElevation + dy * 0.018));
        requestWake(900);
        return;
      }
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      if (!ctx.reducedMotion) requestWake(700);
    },
    { passive: true },
  );

  window.addEventListener(
    'resize',
    () => {
      ctx.resize();
      requestWake(600);
    },
    { passive: true },
  );

  document.addEventListener('chess:board-mode', () => {
    if (!document.body.classList.contains('board-only')) {
      dragOrbitAzimuth = 0;
      dragOrbitElevation = 0;
    }
    ctx.resize();
    requestWake(900);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      requestWake(600);
    } else if (running) {
      cancelAnimationFrame(rafId);
      running = false;
    }
  });

  const lookTarget = new THREE.Vector3();

  const animate = (now: number): void => {
    if (document.hidden) {
      running = false;
      return;
    }

    const rawDt = lastTime < 0 ? 1 / 60 : (now - lastTime) / 1000;
    const dt = Math.max(0, Math.min(0.05, rawDt));
    lastTime = now;
    const blend = ctx.reducedMotion ? 1 : 1 - Math.exp(-dt * 7.5);

    const targetPly = Math.max(0, Math.min(OPERA_GAME.length, scrollController.getTargetPly()));
    if (ctx.reducedMotion) {
      curPly = Math.round(targetPly);
    } else {
      curPly += (targetPly - curPly) * (1 - Math.exp(-dt * 8.2));
      if (Math.abs(targetPly - curPly) < 0.0015) {
        curPly = targetPly;
      }
    }
    curPly = Math.max(0, Math.min(OPERA_GAME.length, curPly));

    smoothPointerX += (pointerX - smoothPointerX) * blend;
    smoothPointerY += (pointerY - smoothPointerY) * blend;
    smoothDragAzimuth += (dragOrbitAzimuth - smoothDragAzimuth) * blend;
    smoothDragElevation += (dragOrbitElevation - smoothDragElevation) * blend;

    const plyIdx = Math.max(0, Math.min(Math.floor(curPly), OPERA_GAME.length - 1));
    const frac = Math.max(0, Math.min(1, curPly - plyIdx));
    const easedFrac = easeInOutCubic(frac);

    const activeActor = highlightedSquare ? (piecesRig.byStartSquare.get(highlightedSquare) ?? null) : null;
    let haloVisible = false;
    let anyHighlightSettling = false;

    for (const actor of piecesRig.actors) {
      const targetWeight = actor === activeActor ? 1 : 0;
      actor.highlightWeight += (targetWeight - actor.highlightWeight) * blend;
      if (Math.abs(targetWeight - actor.highlightWeight) < 0.003) {
        actor.highlightWeight = targetWeight;
      } else {
        anyHighlightSettling = true;
      }

      const useHi = actor.highlightWeight > 0.14;
      const desiredMat = useHi ? actor.highlightMaterial : actor.baseMaterial;
      if (actor.bodyMesh.material !== desiredMat) {
        actor.bodyMesh.material = desiredMat;
      }

      const stepA = actor.record.history[plyIdx];
      if (!stepA) continue;
      const stepB = actor.record.history[plyIdx + 1] ?? stepA;
      const hoverLift = ctx.reducedMotion ? 0 : actor.highlightWeight * 0.24;

      actor.group.rotation.set(0, 0, 0);

      if (stepA.alive && stepB.alive) {
        const [ax, az] = boardToWorld(stepA.x, stepA.y);
        const [bx, bz] = boardToWorld(stepB.x, stepB.y);
        const moved = stepA.x !== stepB.x || stepA.y !== stepB.y;
        const isCastlingRook = plyIdx === 22 && actor.record.code === 'R';
        const arcPeak = actor.record.code === 'N' ? 1.28 : isCastlingRook ? 1.05 : 0.4;
        const moveArc = moved && !ctx.reducedMotion ? Math.sin(easedFrac * Math.PI) * arcPeak : 0;

        const wx = lerp(ax, bx, easedFrac);
        const wz = lerp(az, bz, easedFrac);
        actor.group.position.set(wx, moveArc + hoverLift, wz);
        actor.group.scale.setScalar(1);

        if (actor === activeActor) {
          haloVisible = true;
          ctx.markers.focusHalo.position.set(wx, 0.012, wz);
          ctx.markers.focusLight.position.set(wx, 2.35, wz);
        }
      } else if (stepA.alive && !stepB.alive) {
        const [ax, az] = boardToWorld(stepA.x, stepA.y);
        const [tx, ty, tz] = trophyRailWorld(actor.record.isWhite, actor.record.captureSlot);
        const tCap = easeInOutCubic((frac - 0.32) / 0.68);
        const capArc = ctx.reducedMotion ? 0 : Math.sin(tCap * Math.PI) * 1.55;
        const wx = lerp(ax, tx, tCap);
        const wy = lerp(0, ty, tCap) + capArc + hoverLift;
        const wz = lerp(az, tz, tCap);

        actor.group.position.set(wx, wy, wz);
        actor.group.scale.setScalar(lerp(1, 0.76, tCap));

        if (actor === activeActor) {
          haloVisible = true;
          ctx.markers.focusHalo.position.set(ax, 0.012, az);
          ctx.markers.focusLight.position.set(wx, 2.35, wz);
        }
      } else {
        const [tx, ty, tz] = trophyRailWorld(actor.record.isWhite, actor.record.captureSlot);
        actor.group.position.set(tx, ty + hoverLift, tz);
        actor.group.scale.setScalar(0.76);

        if (actor === activeActor) {
          const sacIdx = Math.max(0, (actor.record.capturedAtPly ?? 1) - 1);
          const lastBoardStep = actor.record.history[sacIdx]!;
          const [sx, sz] = boardToWorld(lastBoardStep.x, lastBoardStep.y);
          haloVisible = true;
          ctx.markers.focusHalo.position.set(sx, 0.012, sz);
          ctx.markers.focusLight.position.set(tx, 2.1, tz);
        }
      }
    }

    ctx.markers.focusHalo.visible = haloVisible;
    if (haloVisible) {
      const pulse = ctx.reducedMotion ? 1 : 1 + Math.sin(now * 0.005) * 0.06;
      ctx.markers.focusHalo.scale.setScalar(pulse);
    }
    const targetFocusIntensity = haloVisible ? 18 : 0;
    ctx.markers.focusLight.intensity += (targetFocusIntensity - ctx.markers.focusLight.intensity) * blend;

    const activePlyNumber = Math.ceil(curPly - 0.05);
    const showMoveMarkers = activePlyNumber >= 1;
    ctx.markers.from.visible = showMoveMarkers;
    ctx.markers.to.visible = showMoveMarkers;
    if (showMoveMarkers) {
      const clampedPly = Math.min(activePlyNumber, OPERA_GAME.length);
      const primaryMove = OPERA_GAME[clampedPly - 1]!.moves[0]!;
      const [fromF, fromR] = parseSquare(primaryMove.slice(0, 2));
      const [toF, toR] = parseSquare(primaryMove.slice(2, 4));
      const [fx, fz] = boardToWorld(fromF, fromR);
      const [tx, tz] = boardToWorld(toF, toR);
      ctx.markers.from.position.set(fx, 0.008, fz);
      ctx.markers.to.position.set(tx, 0.009, tz);
    }

    const mateRaw = Math.max(0, Math.min(1, (curPly - 32.45) / 0.55));
    const mateEase = easeInOutCubic(mateRaw);
    ctx.markers.checkmate.visible = mateEase > 0.01;
    if (mateEase > 0.01) {
      const [kx, kz] = boardToWorld(4, 7); // e8
      ctx.markers.checkmate.position.set(kx, 0.011, kz);
      (ctx.markers.checkmate.material as THREE.MeshBasicMaterial).opacity = 0.88 * mateEase;

      if (blackKingActor) {
        blackKingActor.group.rotation.z = -mateEase * 1.24;
        blackKingActor.group.rotation.x = mateEase * 0.24;
        blackKingActor.group.position.y += Math.sin(mateEase * Math.PI * 0.65) * 0.27;
      }
    }

    const progress = curPly / OPERA_GAME.length;
    const drama = sampleCameraDrama(curPly);
    const zoomScale = ctx.reducedMotion ? 0.45 : 1;
    const dramaZoom = drama.weight * zoomScale;

    const parallaxAzimuth = ctx.reducedMotion ? 0 : smoothPointerX * 0.2;
    const parallaxElevation = ctx.reducedMotion ? 0 : -smoothPointerY * 0.45;

    const isDesktop = window.innerWidth > 860;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const portraitScale = isDesktop ? 1 : Math.max(1.06, Math.min(1.62, 0.72 / aspect));

    const azimuth = -0.52 + progress * 0.98 + parallaxAzimuth + smoothDragAzimuth;
    const distance = (14.3 - progress * 1.45 - dramaZoom * 3.1) * portraitScale;
    const height =
      (8.45 - Math.sin(progress * Math.PI) * 1.25 - dramaZoom * 1.55) * portraitScale +
      parallaxElevation +
      smoothDragElevation;

    const baseLookX = 0;
    const baseLookZ = -progress * 0.95;
    const panWeight = dramaZoom * 0.48;
    lookTarget.set(
      lerp(baseLookX, drama.focusX, panWeight),
      0.15 - dramaZoom * 0.08,
      lerp(baseLookZ, drama.focusZ, panWeight),
    );

    ctx.camera.position.set(Math.sin(azimuth) * distance, height, Math.cos(azimuth) * distance);
    ctx.camera.lookAt(lookTarget);

    syncHud(curPly);
    ctx.renderer.render(ctx.scene, ctx.camera);

    const plyStillMoving = Math.abs(targetPly - curPly) > 0.0005;
    const pointerStillMoving =
      Math.abs(pointerX - smoothPointerX) > 0.002 ||
      Math.abs(pointerY - smoothPointerY) > 0.002 ||
      Math.abs(dragOrbitAzimuth - smoothDragAzimuth) > 0.002 ||
      Math.abs(dragOrbitElevation - smoothDragElevation) > 0.002;
    if (plyStillMoving || pointerStillMoving || anyHighlightSettling || haloVisible || now < wakeUntil) {
      rafId = requestAnimationFrame(animate);
    } else {
      running = false;
    }
  };

  requestWake = (durationMs = 900) => {
    wakeUntil = Math.max(wakeUntil, performance.now() + durationMs);
    if (!running && !document.hidden) {
      running = true;
      lastTime = -1;
      rafId = requestAnimationFrame(animate);
    }
  };

  syncHud(curPly);
  requestWake(1500);
}
