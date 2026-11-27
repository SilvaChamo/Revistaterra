'use client';

import { useEffect, useState } from 'react';
import type { IcmTickerItem } from '@/lib/icm';

export default function CotacoesTicker({ initial }: { initial: IcmTickerItem[] }) {
  const [items, setItems] = useState<IcmTickerItem[]>(initial);
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    // Consulta em segundo plano pouco depois de abrir e a cada 15 minutos
    const actualizar = async () => {
      try {
        const res = await fetch('/api/cotacoes');
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json?.ticker) && json.ticker.length > 0) {
          const changed = JSON.stringify(json.ticker) !== JSON.stringify(items);
          if (changed) {
            setPulsing(true);
            setItems(json.ticker);
            setTimeout(() => setPulsing(false), 800);
          }
        }
      } catch {
        // Falha de rede silenciosa; mantém os valores actuais
      }
    };
    const primeira = setTimeout(actualizar, 30 * 1000);
    const interval = setInterval(actualizar, 15 * 60 * 1000);

    return () => {
      clearTimeout(primeira);
      clearInterval(interval);
    };
  }, [items]);

  const Row = ({ dup = false }: { dup?: boolean }) => (
    <div className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={dup}>
      {items.map((r) => (
        <span key={r.k} className="whitespace-nowrap">
          <b>{r.label}</b> {r.value}
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`terra-marquee-wrap flex min-w-0 flex-1 items-center overflow-hidden py-2.5 transition-opacity duration-300 ${
        pulsing ? 'opacity-40' : 'opacity-100'
      }`}
    >
      <div className="terra-marquee">
        <Row />
        <Row dup />
      </div>
    </div>
  );
}
