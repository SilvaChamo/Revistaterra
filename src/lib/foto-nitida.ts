// Sem imports: o teste carrega este ficheiro directamente.

/** Só desta pasta é que todas as medidas existem; noutros endereços há medidas que dão erro. */
const PASTA = 'https://revistaterraonline.com/wp-content/uploads/';
const MINIMA = 700; // largura do texto de uma notícia, em píxeis

/**
 * Fotos antigas (do WordPress): o `src` é muitas vezes uma miniatura, que perde nitidez quando enche a coluna.
 * Do `srcset` tira-se a primeira medida que chega para o texto (ou a maior que houver). Nunca troca por uma menor.
 */
export function fotoNitida(src: string, srcset = ''): string {
  const medidas = srcset
    .split(',')
    .map((s) => s.trim().split(/\s+/))
    .filter(([url, w]) => url.startsWith(PASTA) && /^\d+w$/.test(w ?? ''))
    .map(([url, w]) => ({ url, w: parseInt(w, 10) }))
    .sort((a, b) => a.w - b.w);
  const actual = medidas.find((m) => m.url === src);
  if (!actual || actual.w >= MINIMA) return src;
  return (medidas.find((m) => m.w >= MINIMA) ?? medidas[medidas.length - 1]).url;
}
