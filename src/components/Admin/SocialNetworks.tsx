'use client';

import { ExternalLink, Share2 } from 'lucide-react';
import { SocialGlyph } from '@/components/Terra/SocialProvider';

export type SocialNet = 'facebook' | 'reels' | 'instagram' | 'linkedin' | 'twitter' | 'threads' | 'bluesky';
export type SocialInfo = { network: SocialNet; enabled: boolean; configured: boolean; shared: boolean };
export type MetricoolInfo = { configured: boolean; error: string | null };

/** Nome, ícone e cor própria de cada rede. */
const REDES: Record<SocialNet, { nome: string; icone: string; cor: string }> = {
  facebook: { nome: 'Facebook (Página)', icone: 'facebook', cor: '#1877F2' },
  reels: { nome: 'Facebook Reels', icone: 'facebook', cor: '#1877F2' },
  instagram: { nome: 'Instagram', icone: 'instagram', cor: '#E4405F' },
  linkedin: { nome: 'LinkedIn (Página)', icone: 'linkedin', cor: '#0A66C2' },
  twitter: { nome: 'X (Twitter)', icone: 'x', cor: '#000000' },
  threads: { nome: 'Threads', icone: 'threads', cor: '#000000' },
  bluesky: { nome: 'Bluesky', icone: 'bluesky', cor: '#0085FF' },
};
export const SOCIAL_LABEL = Object.fromEntries(Object.entries(REDES).map(([k, v]) => [k, v.nome])) as Record<SocialNet, string>;
export const isActive = (n: SocialInfo) => n.enabled && n.configured;

const METRICOOL = 'https://app.metricool.com';
const linha = 'flex w-full items-center gap-2 whitespace-nowrap';

function Icone({ rede, cor }: { rede: SocialNet; cor?: string }) {
  return <span className="flex shrink-0" style={cor ? { color: cor } : undefined}><SocialGlyph link={{ id: REDES[rede].icone, name: REDES[rede].nome, href: '' }} className="h-4 w-4" /></span>;
}

interface Props {
  networks: SocialInfo[];
  metricool: MetricoolInfo;
  picked: SocialNet[];
  /** Notícia que já esteve no ar: as redes vêm desmarcadas. */
  jaPublicada: boolean;
  onToggle: (n: SocialNet) => void;
  onActivate: (n: SocialNet) => void;
  busy: SocialNet | null;
  canConfigure: boolean;
}

/** Corpo do card «Redes sociais»: as activas (com a cor da rede) para escolher e as inactivas (desfocadas) para activar. */
export default function SocialNetworks({ networks, metricool, picked, jaPublicada, onToggle, onActivate, busy, canConfigure }: Props) {
  const activas = networks.filter(isActive);
  // Os Reels não passam pela Metricool: sem os dados da Página não há o que activar.
  const inactivas = networks.filter((n) => !isActive(n) && (n.network !== 'reels' || n.configured));
  return (
    <>
      {activas.length === 0 && <p className="text-[#50575e]">Ainda não há redes activas.</p>}
      {activas.map((n) => (
        <label key={n.network} className={`${linha} ${n.shared ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
          <input
            type="checkbox"
            className="rounded border-[#8c8f94] text-[#047857] focus:ring-[#047857]"
            disabled={n.shared}
            checked={picked.includes(n.network)}
            onChange={() => onToggle(n.network)}
          />
          <Icone rede={n.network} cor={REDES[n.network].cor} />
          <span className="text-[#2c3338]">{REDES[n.network].nome}</span>
          {n.shared && <span className="ml-auto text-[11px] text-[#646970]">já partilhada</span>}
        </label>
      ))}

      {inactivas.length > 0 && (
        <div className="space-y-2 border-t border-[#f0f0f1] pt-2">
          <p className="text-[12px] font-medium text-[#1d2327]">Active mais redes</p>
          {inactivas.map((n) => {
            const apagada = (
              <span className="flex items-center gap-2 text-[#50575e] opacity-60 blur-[1px] grayscale">
                <Icone rede={n.network} />
                {REDES[n.network].nome}
              </span>
            );
            const accao = <span className="ml-auto text-[12px] font-medium text-[#047857]">{busy === n.network ? 'A activar…' : 'Activar'}</span>;
            // Já ligada mas desligada nas definições: activa-se aqui. Por ligar: liga-se na Metricool.
            if (!n.configured) {
              return <a key={n.network} href={METRICOOL} target="_blank" rel="noopener noreferrer" aria-label={`Activar ${REDES[n.network].nome} em app.metricool.com`} className={linha}>{apagada}{accao}</a>;
            }
            return (
              <button key={n.network} type="button" disabled={!canConfigure || busy !== null} title={canConfigure ? undefined : 'Só o administrador activa redes'} onClick={() => onActivate(n.network)} aria-label={`Activar ${REDES[n.network].nome}`} className={`${linha} text-left disabled:cursor-not-allowed`}>
                {apagada}{canConfigure ? accao : <span className="ml-auto text-[11px] text-[#646970]">desligada</span>}
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-1.5 border-t border-[#f0f0f1] pt-2 text-[12px]">
        {metricool.error && <p className="text-[#d63638]">{metricool.error}</p>}
        <a href={METRICOOL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 whitespace-nowrap text-[#2271b1] underline">
          <ExternalLink className="h-3.5 w-3.5 shrink-0" /> Configurar em app.metricool.com
        </a>
        {!metricool.configured && canConfigure && (
          <a href="/admin/redes-sociais" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 whitespace-nowrap text-[#2271b1] underline">
            <Share2 className="h-3.5 w-3.5 shrink-0" /> Ligar a Metricool ao site
          </a>
        )}
        {activas.length > 0 && <p className="text-[#646970]">{jaPublicada ? 'Notícia já publicada: marque as redes para onde a quer enviar.' : 'Ao publicar, a notícia segue para as redes marcadas.'} Uma falha numa rede nunca impede a publicação no site.</p>}
      </div>
    </>
  );
}
