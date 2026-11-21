import Link from 'next/link';
import { Home } from 'lucide-react';
import HeaderSwitch from './HeaderSwitch';
import WeatherProvider from './WeatherProvider';
import SocialProvider from './SocialProvider';
import CotacoesTicker from './CotacoesTicker';
import { loadSocialLinks } from '@/lib/social-links';
import { loadWeather } from '@/lib/weather';
import { loadIcm } from '@/lib/icm';
import { DARK, GREEN } from '@/lib/terra';

export type Crumb = { label: string; href?: string };

/** `trail`: caminho da página (páginas interiores). Sem `trail` (página inicial) a barra mostra as cotações do dia actualizadas do ICM. */
export default async function SiteShell({ children, trail }: { children: React.ReactNode; trail?: Crumb[] }) {
  const [weather, socialLinks, icmData] = await Promise.all([loadWeather(), loadSocialLinks(), loadIcm()]);
  return (
    <WeatherProvider initial={weather}>
    <SocialProvider links={socialLinks}>
    <div className="min-h-screen bg-[#ececec] text-[#222]" style={{ fontFamily: 'Verdana, sans-serif' }}>
      <HeaderSwitch />

      <div className={`mx-auto max-w-[1300px] px-3 ${trail ? '' : 'mt-5'}`}>
        {/* barra de cotações: só na largura do conteúdo */}
        <div className="mb-5 flex items-stretch bg-white text-[11px] text-neutral-600 shadow-sm">
          <div className="z-10 flex shrink-0 items-stretch text-white" style={{ background: DARK }}>
            {trail ? (
              // páginas interiores: ícone da casa (volta ao início)
              <Link href="/" aria-label="Início" title="Início" className="flex w-10 items-center justify-center text-white transition-colors hover:!bg-[#8DF43A] hover:!text-[#064E3B]" style={{ background: GREEN }}><Home size={18} aria-hidden /></Link>
            ) : (
              // página inicial: símbolo R do ícone do site
              <span className="flex w-8 items-center justify-center sm:w-10" style={{ background: GREEN }}>
                <svg viewBox="11 2 46 48" className="h-5 w-5 sm:h-7 sm:w-7" aria-hidden><path fillRule="evenodd" d="M18 16H35C43 16 49 20.5 49 28C49 33.5 45.8 37.2 41 38.8L50 48H40L32 40H26V48H18ZM26 23V33H34.5C38 33 40.5 31.4 40.5 28C40.5 24.7 38 23 34.5 23Z" fill="#fff" /><path d="M44 15C44 8 48 4 55 4C55 11 51 15 44 15Z" fill="#bef264" /></svg>
              </span>
            )}
            {!trail && (
              <Link href="/cotacoes" title="Ver cotações do ICM" className="flex items-center px-2 text-[9px] uppercase tracking-wide transition-opacity hover:opacity-90 sm:px-4 sm:text-[11px]">
                <b>Cotações do dia</b>
              </Link>
            )}
          </div>
          {trail ? (
            <nav aria-label="Caminho" className="flex min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap px-4 py-2.5 text-xs text-neutral-600">
              {trail.map((c, k) => (
                <span key={c.label + k} className={`flex min-w-0 items-center ${k === trail.length - 1 ? 'font-bold text-neutral-800' : 'shrink-0'}`}>
                  {k > 0 && <span className="mx-2 text-neutral-400">›</span>}
                  {c.href && k < trail.length - 1 ? <Link href={c.href} className="hover:underline">{c.label}</Link> : <span className="truncate">{c.label}</span>}
                </span>
              ))}
            </nav>
          ) : (
            <CotacoesTicker initial={icmData.ticker} />
          )}
        </div>
        {children}
      </div>

      <footer className="mt-8 text-sm text-white" style={{ background: DARK }}>
        <div className="mx-auto grid max-w-[1300px] gap-8 px-6 py-8 md:grid-cols-4">
          <div>
            <span className="inline-block bg-white px-3 py-2"><img src="/terra/logo-revista-terra.webp" alt="Revista Terra" width={446} height={220} className="h-14 w-auto" /></span>
            <p className="mt-2 text-xs text-white/70">Jornalismo ao serviço do agro e do ambiente</p>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white/60">Institucional</h4>
            <ul className="space-y-2 text-xs"><li><Link href="/quem-somos">Quem Somos</Link></li><li><Link href="/contacto">Publicidade & Mídia Kit</Link></li><li><Link href="/contacto">Nossos Colunistas</Link></li><li>Política de Privacidade</li></ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white/60">Links rápidos</h4>
            <ul className="space-y-2 text-xs"><li><Link href="/planos">Planos de subscrição</Link></li><li><Link href="/newsletter">Assinar Newsletter</Link></li><li><Link href="/assinante">Área de assinantes</Link></li><li><Link href="/contacto">Contactos</Link></li></ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white/60">App Revista Terra</h4>
            <p className="text-xs text-white/70">A aplicação da Revista Terra estará disponível em breve.</p>
            <span className="mt-2 inline-block bg-white/10 px-3 py-1 text-[10px] font-bold uppercase">Brevemente</span>
          </div>
        </div>
        <div className="border-t border-white/10 px-6 py-4 text-center text-[11px] text-white/60">© 2026 Revista Terra. Todos os direitos reservados. · Proposta de redesign</div>
      </footer>
    </div>
    </SocialProvider>
    </WeatherProvider>
  );
}
