import { boardToWorld, createOperaGamePieces, formatPlyLabel, OPERA_GAME } from './game';
import { createPiecesRig } from './pieces';
import { createChessScene } from './scene';
import { createScrollController } from './scroll';

export async function mountChessExperience(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#board');
  const hud = document.querySelector<HTMLElement>('#hud');
  const moveOutput = document.querySelector<HTMLElement>('#move');
  const commentOutput = document.querySelector<HTMLElement>('#move-comment');
  const progressFill = document.querySelector<HTMLElement>('#progress-fill');

  if (!canvas) return;

  const ctx = createChessScene(canvas);
  if (!ctx) {
    document.documentElement.classList.add('no-webgl');
    canvas.hidden = true;
    if (hud) hud.hidden = true;
    return;
  }

  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const pieceRecords = createOperaGamePieces();
  const piecesRig = await createPiecesRig(ctx.boardGroup, pieceRecords, `${base}/models/chess-pieces.glb`);
  const scrollState = createScrollController();

  document.documentElement.classList.add('webgl-ready');
  if (hud) hud.hidden = false;

  const updateHud = (plyCursor: number) => {
    const { moveText, comment } = formatPlyLabel(plyCursor);
    if (moveOutput) moveOutput.textContent = moveText;
    if (commentOutput) commentOutput.textContent = comment;
    if (progressFill) {
      progressFill.style.width = `${(plyCursor / OPERA_GAME.length) * 100}%`;
    }
  };
  updateHud(0);

  let highlightedSquare: string | null = null;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;
  let lastTime = performance.now();

  document.addEventListener('chess:highlight', ((event: CustomEvent<{ square: string | null }>) => {
    highlightedSquare = event.detail.square;
  }) as EventListener);

  window.addEventListener(
    'pointermove',
    (event) => {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
    },
    { passive: true },
  );

  window.addEventListener('resize', ctx.resize, { passive: true });
  document.addEventListener('chess:board-mode', ctx.resize);

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const blend = ctx.reducedMotion ? 1 : 1 - Math.exp(-dt * 8);

    smoothPointerX += (pointerX - smoothPointerX) * blend;
    smoothPointerY += (pointerY - smoothPointerY) * blend;

    const activeActor = highlightedSquare ? (piecesRig.byStartSquare.get(highlightedSquare) ?? null) : null;
    let haloVisible = false;

    for (const actor of piecesRig.actors) {
      const targetWeight = actor === activeActor ? 1 : 0;
      actor.highlightWeight += (targetWeight - actor.highlightWeight) * blend;
      if (Math.abs(targetWeight - actor.highlightWeight) < 0.004) {
        actor.highlightWeight = targetWeight;
      }

      const useHi = actor.highlightWeight > 0.15;
      if (actor.bodyMesh.material !== (useHi ? actor.highlightMaterial : actor.baseMaterial)) {
        actor.bodyMesh.material = useHi ? actor.highlightMaterial : actor.baseMaterial;
      }

      const step = actor.record.history[0]!;
      const [wx, wz] = boardToWorld(step.x, step.y);
      const lift = ctx.reducedMotion ? 0 : actor.highlightWeight * 0.22;
      actor.group.position.set(wx, lift, wz);

      if (actor === activeActor && step.alive) {
        haloVisible = true;
        const pulse = ctx.reducedMotion ? 1 : 1 + Math.sin(now * 0.005) * 0.06;
        ctx.markers.focusHalo.position.set(wx, 0.012, wz);
        ctx.markers.focusHalo.scale.setScalar(pulse);
        ctx.markers.focusLight.position.set(wx, 2.3, wz);
      }
    }

    ctx.markers.focusHalo.visible = haloVisible;
    const targetLightIntensity = haloVisible ? 16 : 0;
    ctx.markers.focusLight.intensity += (targetLightIntensity - ctx.markers.focusLight.intensity) * blend;

    const parallaxAzimuth = ctx.reducedMotion ? 0 : smoothPointerX * 0.22;
    const parallaxElevation = ctx.reducedMotion ? 0 : -smoothPointerY * 0.55;
    const baseAngle = -0.52 + parallaxAzimuth;
    const distance = 14.2;
    const height = 8.4 + parallaxElevation;

    ctx.camera.position.set(Math.sin(baseAngle) * distance, height, Math.cos(baseAngle) * distance);
    ctx.camera.lookAt(0, 0.15, 0);

    void scrollState;
    ctx.renderer.render(ctx.scene, ctx.camera);
  };

  requestAnimationFrame(animate);
}
