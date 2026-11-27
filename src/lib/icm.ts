import fs from 'fs';
import path from 'path';
import { terra } from '@/lib/terra';

export type IcmTickerItem = { k: string; label: string; value: string };

export type IcmData = {
  ticker: IcmTickerItem[];
  table: string[][];
  /** Consulta com sucesso mais antiga entre os valores mostrados; null se alguma data não for conhecida. */
  updatedAt: string | null;
  /** Data da última consulta com sucesso de cada província. */
  provinceDates: Record<string, string>;
  /** A última consulta não renovou todas as províncias. */
  partial: boolean;
  source: 'live' | 'cache' | 'fallback';
};

export const ICM_PROVINCES = [
  { name: 'Niassa', defaultTableId: 7370, pageUrl: 'https://icm.gov.mz/niassa/' },
  { name: 'Cabo Delgado', defaultTableId: 7304, pageUrl: 'https://icm.gov.mz/cabo-delgado/' },
  { name: 'Nampula', defaultTableId: 7366, pageUrl: 'https://icm.gov.mz/precos-indicativos-de-referencia/nampula/' },
  { name: 'Zambézia', defaultTableId: 7368, pageUrl: 'https://icm.gov.mz/precos-indicativos-de-referencia/zambezia/' },
  { name: 'Tete', defaultTableId: 7362, pageUrl: 'https://icm.gov.mz/tete-3/' },
  { name: 'Sofala', defaultTableId: 7360, pageUrl: 'https://icm.gov.mz/sofala/' },
  { name: 'Manica', defaultTableId: 7364, pageUrl: 'https://icm.gov.mz/precos-indicativos-de-referencia/manica/' },
  { name: 'Inhambane', defaultTableId: 7358, pageUrl: 'https://icm.gov.mz/precos-indicativos-de-referencia/inhambane/' },
  { name: 'Gaza', defaultTableId: 7356, pageUrl: 'https://icm.gov.mz/gaza/' },
  { name: 'Maputo', defaultTableId: 7354, pageUrl: 'https://icm.gov.mz/maputo/' },
];

// No servidor, ICM_CACHE_FILE permite escolher um local que se mantenha entre actualizações do site.
const CACHE_FILE = /*turbopackIgnore: true*/ process.env.ICM_CACHE_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), 'data', 'icm-cache.json');
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora
const RETRY_MS = 5 * 60 * 1000; // depois de uma falha total
const FIRST_WAIT_MS = 2500; // espera máxima, só no primeiro pedido e sem preços guardados

let memoryCache: { data: IcmData; nextAt: number } | null = null;
let activeFetchPromise: Promise<IcmData> | null = null;

function cleanNum(val: unknown): number | null {
  if (val == null) return null;
  const s = String(val).trim().replace(',', '.');
  if (s === '-' || s === '—' || s === '' || s === '0') return null;
  const n = parseFloat(s);
  return isNaN(n) || n <= 0 ? null : n;
}

function formatPrice(n: number | null): string {
  if (n == null) return '—';
  return n.toFixed(2).replace('.', ',');
}

/** Tenta extrair o ID da tabela Ninja Tables do HTML da página da província se o ID padrão falhar ou mudar. */
async function fetchTableIdFromPage(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'RevistaTerra/1.0' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/ninja_tables_dt_public&table_id=(\d+)/) || html.match(/id=["']ninja_dt_(\d+)["']/);
    return match ? parseInt(match[1], 10) : null;
  } catch {
    return null;
  }
}

async function fetchSingleProvince(p: (typeof ICM_PROVINCES)[number]) {
  let tableId = p.defaultTableId;
  let res: Response | null = null;

  try {
    res = await fetch(`https://icm.gov.mz/wp-admin/admin-ajax.php?action=ninja_tables_dt_public&table_id=${tableId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(7000),
    });
  } catch {
    const freshId = await fetchTableIdFromPage(p.pageUrl);
    if (freshId && freshId !== tableId) {
      tableId = freshId;
      res = await fetch(`https://icm.gov.mz/wp-admin/admin-ajax.php?action=ninja_tables_dt_public&table_id=${tableId}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(7000),
      });
    }
  }

  if (!res || !res.ok) throw new Error(`HTTP error ${res?.status} for ${p.name}`);

  const json = await res.json();
  const rows: Record<string, string>[] = json?.data;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Empty rows for ${p.name}`);
  }

  // Preço Médio row
  const mediaRow = rows.find((r) => {
    const first = String(Object.values(r)[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return first.includes('preco medio') || first.includes('media');
  });

  const getCol = (r: Record<string, string>, keys: string[]) => {
    for (const k of keys) {
      if (r[k] !== undefined) {
        const val = cleanNum(r[k]);
        if (val !== null) return val;
      }
    }
    return null;
  };

  const calcAvg = (keys: string[]) => {
    const vals: number[] = [];
    for (const row of rows) {
      const v = getCol(row, keys);
      if (v !== null) vals.push(v);
    }
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };

  const milhoKeys = ['milho', 'milhobranco', 'milho_branco'];
  const arrozKeys = ['arroz'];
  const arrozCascaKeys = ['arrozcasca', 'arroz_casca', 'arrozemcasca'];
  const mapiraKeys = ['mapira'];
  const mexoeiraKeys = ['mexoeira'];

  const milhoVal = mediaRow ? getCol(mediaRow, milhoKeys) : calcAvg(milhoKeys);
  const arrozVal = mediaRow ? getCol(mediaRow, arrozKeys) : calcAvg(arrozKeys);
  const arrozCascaVal = mediaRow ? getCol(mediaRow, arrozCascaKeys) : calcAvg(arrozCascaKeys);
  const mapiraVal = mediaRow ? getCol(mediaRow, mapiraKeys) : calcAvg(mapiraKeys);
  const mexoeiraVal = mediaRow ? getCol(mediaRow, mexoeiraKeys) : calcAvg(mexoeiraKeys);

  // Resposta sem nenhum preço reconhecido conta como falha: não apaga os valores guardados.
  if ([milhoVal, arrozVal, arrozCascaVal, mapiraVal, mexoeiraVal].every((v) => v === null)) {
    throw new Error(`No prices for ${p.name}`);
  }

  return {
    prov: p.name,
    milho: formatPrice(milhoVal),
    arroz: formatPrice(arrozVal),
    arrozCasca: formatPrice(arrozCascaVal),
    mapira: formatPrice(mapiraVal),
    mexoeira: formatPrice(mexoeiraVal),
    rawMilho: milhoVal,
  };
}

/** Constrói o fallback a partir de terra.icm */
function buildFallback(): IcmData {
  const table = terra.icm;
  const rows = table.slice(1);
  const ticker: IcmTickerItem[] = rows
    .map((r) => ({ prov: r[0], milho: r[1] }))
    .filter((r) => r.milho && r.milho !== '—')
    .map((r) => ({ k: 'm' + r.prov, label: `Milho · ${r.prov}`, value: `${r.milho} MT/kg` }));

  return {
    ticker,
    table,
    updatedAt: null,
    provinceDates: {},
    partial: false,
    source: 'fallback',
  };
}

function oldestDate(dates: Record<string, string>): string | null {
  const all = ICM_PROVINCES.map((p) => dates[p.name]);
  return all.every(Boolean) ? all.sort()[0] : null;
}

/** Tenta ler cache do ficheiro em disco */
function readDiskCache(): IcmData | null {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const content = fs.readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed?.table && parsed?.ticker) {
        // Ficheiros do formato antigo não têm datas fiáveis: ficam sem data confirmada.
        const dates: Record<string, string> = parsed.provinceDates || {};
        return { ...parsed, provinceDates: dates, updatedAt: oldestDate(dates), partial: !!parsed.partial, source: 'cache' } as IcmData;
      }
    }
  } catch {
    /* falha silenciosa ao ler cache de ficheiro */
  }
  return null;
}

/** Salva dados no ficheiro de cache em disco */
function writeDiskCache(data: IcmData) {
  try {
    const dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // Grava primeiro num ficheiro temporário, para nunca deixar o principal a meio.
    const tmp = `${CACHE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, CACHE_FILE);
  } catch (err) {
    console.error('[ICM] Não foi possível guardar os preços:', err instanceof Error ? err.message : err);
  }
}

/** Executa a busca das 10 províncias em lotes com concorrência suave para evitar bloqueios do WordPress */
async function fetchFromIcm(fallback: IcmData): Promise<IcmData> {
  const provinceDates = { ...fallback.provinceDates };
  let successes = 0;
  const fallbackMap = new Map(fallback.table.slice(1).map((r) => [r[0], r]));

  type ProvinceResult = Awaited<ReturnType<typeof fetchSingleProvince>>;
  const collected: ProvinceResult[] = [];

  for (let i = 0; i < ICM_PROVINCES.length; i += 2) {
    const chunk = ICM_PROVINCES.slice(i, i + 2);
    const chunkResults = await Promise.allSettled(chunk.map(fetchSingleProvince));

    for (let j = 0; j < chunkResults.length; j++) {
      const res = chunkResults[j];
      const provName = chunk[j].name;
      if (res.status === 'fulfilled') {
        collected.push(res.value);
        provinceDates[provName] = new Date().toISOString();
        successes++;
      } else {
        // Fallback para esta província específica se falhou
        const prev = fallbackMap.get(provName);
        collected.push({
          prov: provName,
          milho: prev?.[1] ?? '—',
          arroz: prev?.[2] ?? '—',
          arrozCasca: prev?.[3] ?? '—',
          mapira: prev?.[4] ?? '—',
          mexoeira: prev?.[5] ?? '—',
          rawMilho: prev?.[1] ? parseFloat(prev[1].replace(',', '.')) : null,
        });
      }
    }

    if (i + 2 < ICM_PROVINCES.length) {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  // Falha total: não se grava nada nem se muda a data.
  if (successes === 0) throw new Error('nenhuma província respondeu');

  const head = ['Província', 'Milho', 'Arroz', 'Arroz em casca', 'Mapira', 'Mexoeira'];
  const tableRows = collected.map((c) => [c.prov, c.milho, c.arroz, c.arrozCasca, c.mapira, c.mexoeira]);
  const table = [head, ...tableRows];

  const ticker: IcmTickerItem[] = collected
    .filter((c) => c.milho && c.milho !== '—')
    .map((c) => ({
      k: 'm' + c.prov,
      label: `Milho · ${c.prov}`,
      value: `${c.milho} MT/kg`,
    }));

  const data: IcmData = {
    ticker,
    table,
    updatedAt: oldestDate(provinceDates),
    provinceDates,
    partial: successes < ICM_PROVINCES.length,
    source: 'live',
  };

  writeDiskCache(data);
  memoryCache = { data, nextAt: Date.now() + CACHE_TTL_MS };
  return data;
}

/**
 * Cotações oficiais do Instituto de Cereais de Moçambique (ICM).
 * Responde logo com os preços guardados e renova-os em segundo plano, para o ICM não atrasar as páginas.
 */
export async function loadIcm(force = false): Promise<IcmData> {
  const first = !memoryCache;
  const cache = (memoryCache ??= { data: readDiskCache() || buildFallback(), nextAt: 0 });

  if (!activeFetchPromise && (force || Date.now() >= cache.nextAt)) {
    const previous = cache.data;
    activeFetchPromise = fetchFromIcm(previous)
      .catch((err) => {
        console.error('[ICM] Erro ao actualizar cotações:', err?.message || err);
        const data: IcmData = { ...previous, partial: previous.updatedAt !== null, source: previous.source === 'fallback' ? 'fallback' : 'cache' };
        memoryCache = { data, nextAt: Date.now() + RETRY_MS };
        return data;
      })
      .finally(() => {
        activeFetchPromise = null;
      });
  }

  if (activeFetchPromise) {
    if (force) return activeFetchPromise;
    if (first && cache.data.source === 'fallback') {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const limit = new Promise<IcmData>((resolve) => {
        timer = setTimeout(() => resolve(cache.data), FIRST_WAIT_MS);
      });
      return Promise.race([activeFetchPromise, limit]).finally(() => clearTimeout(timer));
    }
  }

  return (memoryCache ?? cache).data;
}
