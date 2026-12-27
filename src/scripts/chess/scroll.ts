import { OPERA_GAME } from './game';

export interface ScrollController {
  readonly totalPlies: number;
  getTargetPly: () => number;
  scrollToPly: (ply: number) => void;
  measure: () => void;
  dispose: () => void;
}

type Anchor = readonly [scrollY: number, ply: number];

export function createScrollController(
  reducedMotion: boolean,
  onChange?: (targetPly: number) => void,
): ScrollController {
  const sections = [...document.querySelectorAll<HTMLElement>('section[data-ply]')];
  let anchors: Anchor[] = [
    [0, 0],
    [1, OPERA_GAME.length],
  ];
  let targetPly = 0;

  const updateFromScroll = () => {
    const y = window.scrollY;
    let index = 0;
    while (index < anchors.length - 2 && y > anchors[index + 1]![0]) {
      index++;
    }

    const [y0, p0] = anchors[index]!;
    const [y1, p1] = anchors[index + 1]!;
    const span = Math.max(1, y1 - y0);
    const t = Math.max(0, Math.min(1, (y - y0) / span));
    const nextTarget = Math.max(0, Math.min(OPERA_GAME.length, p0 + (p1 - p0) * t));

    if (Math.abs(nextTarget - targetPly) > 0.0001) {
      targetPly = nextTarget;
      onChange?.(targetPly);
    }
  };

  const measure = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (sections.length >= 2) {
      let prevY = 0;
      anchors = sections.map((section, idx) => {
        const ply = Number(section.dataset.ply ?? 0);
        if (idx === 0) return [0, ply] as const;
        if (idx === sections.length - 1) return [maxScroll, ply] as const;
        const rawY = Math.min(maxScroll - 1, Math.max(prevY + 1, section.offsetTop - window.innerHeight * 0.22));
        prevY = rawY;
        return [rawY, ply] as const;
      });
    } else {
      anchors = [
        [0, 0],
        [maxScroll, OPERA_GAME.length],
      ];
    }
    updateFromScroll();
  };

  const scrollToPly = (desiredPly: number) => {
    const clamped = Math.max(0, Math.min(OPERA_GAME.length, desiredPly));
    let index = 0;
    while (index < anchors.length - 2 && clamped > anchors[index + 1]![1]) {
      index++;
    }
    const [y0, p0] = anchors[index]!;
    const [y1, p1] = anchors[index + 1]!;
    const plySpan = Math.max(0.001, p1 - p0);
    const ratio = Math.max(0, Math.min(1, (clamped - p0) / plySpan));
    const targetY = y0 + (y1 - y0) * ratio;

    window.scrollTo({
      top: targetY,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  window.addEventListener('scroll', updateFromScroll, { passive: true });
  window.addEventListener('resize', measure, { passive: true });

  let resizeObserver: ResizeObserver | null = null;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(document.body);
  }

  measure();

  const dispose = () => {
    window.removeEventListener('scroll', updateFromScroll);
    window.removeEventListener('resize', measure);
    resizeObserver?.disconnect();
  };

  return {
    totalPlies: OPERA_GAME.length,
    getTargetPly: () => targetPly,
    scrollToPly,
    measure,
    dispose,
  };
}
