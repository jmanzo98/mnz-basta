import { useEffect, useRef } from 'react';

// Recortes de papel: tomate, lápiz nº2, tinta azul, tinta verde y hoja.
const COLORS = ['#C7361F', '#F2B705', '#254084', '#2F6B47', '#FBF6EA', '#E2968C'];

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
}

/** Lluvia de confeti en canvas (sin dependencias). Respeta "reducir movimiento". */
export function Confetti({ duration = 3500 }: { duration?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const w = () => window.innerWidth;
    const pieces: Piece[] = Array.from({ length: 140 }, (_, i) => ({
      x: w() * (i % 2 ? 0.15 : 0.85),
      y: window.innerHeight * 0.75,
      vx: (Math.random() - 0.5) * 9 + (i % 2 ? 4 : -4),
      vy: -(8 + Math.random() * 10),
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length]!,
    }));

    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, w(), window.innerHeight);
      const fade = t > duration - 800 ? Math.max(0, (duration - t) / 800) : 1;
      for (const p of pieces) {
        p.vy += 0.32;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (t < duration) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w(), window.innerHeight);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [duration]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-testid="confetti"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
