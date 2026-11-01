'use client';
import { useEffect, useRef, useState } from 'react';

// lottie-web carregado sob demanda, build "light" (sem eval) — chunk dinâmico liberado pelo 'strict-dynamic'.
export function LottieDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('carregando');
  useEffect(() => {
    let anim: { destroy(): void } | undefined;
    let cancelled = false;
    (async () => {
      const { default: lottie } = await import('lottie-web/build/player/lottie_light');
      if (cancelled || !ref.current) return;
      anim = lottie.loadAnimation({
        container: ref.current,
        renderer: 'svg',
        loop: false,
        autoplay: true,
        path: '/brand/lottie/01_correct_answer.json',
      });
      (anim as unknown as { addEventListener(e: string, cb: () => void): void }).addEventListener('DOMLoaded', () =>
        setStatus('lottie-ok'),
      );
    })().catch(() => setStatus('lottie-erro'));
    return () => {
      cancelled = true;
      anim?.destroy();
    };
  }, []);
  return (
    <div>
      <div ref={ref} data-testid="lottie" style={{ width: 120, height: 120 }} />
      <span data-testid="lottie-status">{status}</span>
    </div>
  );
}
