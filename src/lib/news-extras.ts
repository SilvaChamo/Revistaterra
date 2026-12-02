/** O que se guarda de uma notícia fora da tabela `news` (sem mexer na base de dados), numa linha de `site_content`. */
export const EXTRAS_SLUG = 'revistaterra_noticias_extra';
export type CropRect = { x: number; y: number; width: number; height: number };
/** `url` é a foto recortada que a notícia usa; `original` e `rect` permitem voltar a editar ou repor. */
export type Recorte = { url: string; original: string; rect: CropRect };
/** Todas as notícias publicadas vão ao destaque da página inicial; `semDestaque` lista as excepções. */
export type NewsExtras = { semDestaque?: string[]; recortes?: Record<string, Recorte>; antesDoLixo?: Record<string, string>; publicadaEm?: Record<string, string> };

const MAX = 500; // shortcut: guarda só as 500 notícias mais recentes; passar a tabela própria se for pouco
const isUrl = (v: unknown): v is string => typeof v === 'string' && v.length <= 600 && /^(https?:\/\/|\/)\S+$/.test(v);

/** Recorte válido para a foto que a notícia fica a usar, ou null. */
export function recorteValido(input: unknown, url: unknown): Recorte | null {
  const r = input as { original?: unknown; rect?: Partial<CropRect> } | null;
  const { x, y, width, height } = r?.rect ?? {};
  if (!isUrl(url) || !isUrl(r?.original) || r.original === url) return null;
  if (![x, y, width, height].every((n) => typeof n === 'number' && Number.isFinite(n)) || !(width! > 0 && height! > 0)) return null;
  return { url, original: r.original, rect: { x: x!, y: y!, width: width!, height: height! } };
}

/** Notícias que o destaque pode mostrar (todas menos as excepções). */
export const comDestaque = <T extends { id: unknown }>(posts: T[], extras: NewsExtras | null) => {
  const out = new Set(extras?.semDestaque ?? []);
  return posts.filter((p) => !out.has(String(p.id)));
};

/** Linha actualizada com o que o editor mandou para esta notícia: o que vier `undefined` não mexe; `recorte: null` apaga. */
export function applyExtras(current: NewsExtras | null, id: string, change: { destacar?: boolean; recorte?: Recorte | null }): NewsExtras {
  const next: NewsExtras = { ...current };
  if (change.destacar !== undefined) {
    const others = (next.semDestaque ?? []).filter((x) => x !== id);
    next.semDestaque = (change.destacar ? others : [...others, id]).slice(-MAX);
  }
  if (change.recorte !== undefined) {
    const entries = Object.entries(next.recortes ?? {}).filter(([k]) => k !== id);
    if (change.recorte) entries.push([id, change.recorte]);
    next.recortes = Object.fromEntries(entries.slice(-MAX));
  }
  return next;
}

/** Guarda o estado que cada notícia tinha ao ir para o lixo; `null` esquece-o, depois de restaurada. */
export function lembrarEstados(current: NewsExtras | null, changes: [string, string | null][]): NewsExtras {
  const antes = { ...current?.antesDoLixo };
  for (const [id, status] of changes) {
    delete antes[id];
    if (status) antes[id] = status;
  }
  return { ...current, antesDoLixo: Object.fromEntries(Object.entries(antes).slice(-MAX)) };
}

/** Guarda quando cada notícia (por slug) foi para o ar pela primeira vez; voltar a publicar não conta como nova. */
export function lembrarPublicacao(current: NewsExtras | null, slugs: string[], at: string): NewsExtras {
  const antes = { ...current?.publicadaEm };
  for (const slug of slugs) if (slug) antes[slug] ??= at;
  return { ...current, publicadaEm: Object.fromEntries(Object.entries(antes).slice(-MAX)) };
}

/** Momento em que a notícia conta para a newsletter: a data dela ou, se foi aprovada depois, a da publicação. */
export const horaNaFila = (date: string, publicada?: string) => Math.max(Date.parse(date) || 0, Date.parse(publicada ?? '') || 0);
