'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Search, X } from 'lucide-react';
import { DARK, DARKER, LIME, TOPBAR, terra } from '@/lib/terra';
import { SocialGlyph, useSocialLinks } from './SocialProvider';
import { useWeather } from './WeatherProvider';
import { useRadio } from './RadioProvider';

export const THIN_BAR = 36; // altura da barra fina, em px

const WMO: Record<number, string> = { 0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️', 51: '🌦️', 53: '🌦️', 55: '🌧️', 61: '🌧️', 63: '🌧️', 65: '🌧️', 80: '🌦️', 81: '🌧️', 82: '⛈️', 95: '⛈️', 96: '⛈️', 99: '⛈️' };

/** Temperatura actual em Maputo: vem do WeatherProvider (já com a página), sem pedido próprio. */
const MAPUTO = terra.provinces.findIndex((p) => p.key === 'maputo-cidade');
function MiniTemp() {
  const { data } = useWeather();
  const w = data?.[MAPUTO];
  const t = w ? { temp: w.temp, icon: WMO[w.code] ?? '⛅' } : null;
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap font-semibold" title="Temperatura em Maputo">
      <span aria-hidden>{t ? t.icon : '🌡️'}</span>
      <span>{t ? `${t.temp}°C` : '--°C'}</span>
      <span className="hidden font-normal text-white/70 sm:inline">Maputo</span>
    </span>
  );
}

const ic = 'flex h-9 w-8 items-center justify-center transition-colors hover:text-[#9BCB3C]';

/** Barra fina por cima do cabeçalho. Ao fazer scroll sobe e esconde todo o conteúdo (rádio, temperatura, redes), deixando só a parte saliente do separador em trapézio sobre o menu: rádio à esquerda, separador central com os contactos, temperatura, redes e pesquisa à direita. */
export default function TopThinBar({ offset = 0 }: { offset?: number }) {
  const social = useSocialLinks();
  const radio = useRadio();
  const [search, setSearch] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // o separador central: a sua base recta (sem os cantos inclinados de 12px) tem exactamente a largura do menu, para o fundo verde do item activo nunca sair dela
  const [tabW, setTabW] = useState<number | null>(null);
  useEffect(() => {
    const nav = document.querySelector('header nav[aria-label="Menu principal"]') as HTMLElement | null;
    if (!nav) return;
    const sync = () => {
      const w = nav.getBoundingClientRect().width;
      setTabW(w > 0 ? w + 24 : null);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(nav);
    window.addEventListener('resize', sync);
    document.fonts?.ready.then(sync);
    return () => { ro.disconnect(); window.removeEventListener('resize', sync); };
  }, []);
  useEffect(() => {
    if (!search) return;
    input.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setSearch(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [search]);

  return (
    <div style={{ height: THIN_BAR }}>
    <div className="fixed inset-x-0 top-0 z-[60] text-xs text-white" style={{ height: THIN_BAR, background: TOPBAR, transform: `translateY(-${offset}px)` }}>
      <div className="relative mx-auto flex h-full max-w-[1300px] items-center justify-between gap-3 px-3">
        <div className="relative z-10 flex items-center gap-4 sm:gap-6">
          <Link href="/radio" className="flex items-center gap-3 whitespace-nowrap font-medium transition-colors hover:text-[#9BCB3C]">
            <span className="relative flex h-2.5 w-2.5" aria-hidden>
              <span className="absolute inline-flex h-full w-full rounded-full" style={{ background: '#39FF14', animation: 'terra-live 1.4s cubic-bezier(0,0,0.2,1) infinite' }} />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: '#39FF14', boxShadow: '0 0 6px 1px #39FF14' }} />
            </span>
            Rádio ao vivo
          </Link>
          {/* A rádio continua ao mudar de página: o botão fica sempre à vista (Parar enquanto toca; depois de parar, volta a Ouvir) */}
          <button type="button" onClick={radio.toggle} aria-label={radio.playing ? 'Desligar a rádio' : 'Ouvir a rádio'} className="-ml-2 flex h-5 items-center gap-1 border border-white/60 px-1.5 text-[9px] font-bold uppercase tracking-wide transition-colors hover:border-[#9BCB3C] hover:text-[#9BCB3C] sm:-ml-4">{radio.playing ? '❚❚' : '▶'}<span className="hidden sm:inline">{radio.playing ? ' Parar' : ' Ouvir'}</span></button>
        </div>
        {/* separador central, em trapézio, por baixo da barra: morada, e-mail e telemóvel */}
        {/* lg:w-[546px] e min-[1160px]:w-[690px] são a largura do menu + 24px, para já aparecer do tamanho certo antes da medição. Sem menu (tablet) ocupa o espaço livre entre a rádio e a temperatura, com a morada a partir de 980px. No telemóvel fica por baixo da barra, na margem livre do cabeçalho, e sobe para fora do ecrã com ela. */}
        <div className="pointer-events-auto absolute left-1/2 top-[36px] flex h-[14px] -translate-x-1/2 items-center justify-center whitespace-nowrap px-3.5 text-[9px] font-normal max-md:mt-[var(--ec-sobe)] md:top-[13px] md:h-[33px] md:text-[10px] md:w-[calc(100%-468px)] md:max-w-[calc(100%-468px)] lg:w-[546px] min-[1160px]:w-[690px] xl:text-[11px]" style={{ '--ec-sobe': `${(-offset * 14) / THIN_BAR}px`, width: tabW ?? undefined, background: TOPBAR, color: '#C9FDD8', clipPath: 'polygon(0 0, 100% 0, 100% 70%, calc(100% - 12px) 100%, 12px 100%, 0 70%)' } as CSSProperties}>
          <span className="hidden min-[980px]:inline">Rua da Resistência, Nº 1642, 3º Andar M</span>
          <span className="mx-2 hidden opacity-60 min-[980px]:inline">|</span>
          <a href="mailto:comercial@revistaterra.co.mz" className="transition-colors hover:text-[#9BCB3C]">comercial@revistaterra.co.mz</a>
          <span className="mx-2 opacity-60">|</span>
          <a href="tel:+258821233910" className="transition-colors hover:text-[#9BCB3C]">+258821233910</a>
        </div>
        <div className="relative z-10 flex items-center gap-3 sm:gap-4">
          <MiniTemp />
          <div className="flex items-center">
            {social.map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.name} title={s.name} className={ic}>
                <SocialGlyph link={s} className="h-[15px] w-[15px]" />
              </a>
            ))}
            <button aria-label={search ? 'Fechar pesquisa' : 'Pesquisar'} aria-expanded={search} onClick={() => setSearch(!search)} className={ic} style={search ? { color: LIME } : undefined}>{search ? <X size={15} /> : <Search size={15} />}</button>
          </div>
        </div>
        <form role="search" action="/noticias" method="get" className={`absolute inset-x-3 top-full z-10 overflow-hidden shadow-lg transition-[max-height,opacity] duration-300 ${search ? 'max-h-24 opacity-100' : 'pointer-events-none max-h-0 opacity-0'}`} style={{ background: DARKER }}>
          <div className="flex gap-2 p-3">
            <input ref={input} name="q" required tabIndex={search ? 0 : -1} type="search" placeholder="O que procura?" className="min-w-0 flex-1 bg-white px-3 py-2 text-sm text-neutral-900 outline-none" />
            <button type="submit" tabIndex={search ? 0 : -1} className="px-4 text-xs font-bold uppercase" style={{ background: LIME, color: DARK }}>Procurar</button>
          </div>
        </form>
      </div>
    </div>
    </div>
  );
}
