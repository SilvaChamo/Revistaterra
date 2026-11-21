import fs from 'fs';
import path from 'path';
import { terra } from '@/lib/terra';

export type IcmTickerItem = { k: string; label: string; value: string };

export type IcmData = {
  ticker: IcmTickerItem[];
  table: string[][];
  updatedAt: string;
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

const CACHE_FILE = path.join(process.cwd(), 'data', 'icm-cache.json');
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let memoryCache: { data: IcmData; timestamp: number } | null = null;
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
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

/** Tenta ler cache do ficheiro em disco */
function readDiskCache(): IcmData | null {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const content = fs.readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed?.table && parsed?.ticker) {
        return parsed as IcmData;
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
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    /* falha silenciosa ao escrever cache de ficheiro */
  }
}

/** Executa a busca das 10 províncias em lotes com concorrência suave para evitar bloqueios do WordPress */
async function fetchFromIcm(): Promise<IcmData> {
  const fallback = readDiskCache() || buildFallback();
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

  // Se pelo menos uma província foi obtida com sucesso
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
    updatedAt: new Date().toISOString(),
    source: 'live',
  };

  writeDiskCache(data);
  memoryCache = { data, timestamp: Date.now() };
  return data;
}

/**
 * Cotações oficiais do Instituto de Cereais de Moçambique (ICM).
 * Obtém os preços reais por província via API de tabelas do ICM,
 * com renovação automática, cache em disco e protecção contra falhas de rede.
 */
export async function loadIcm(force = false): Promise<IcmData> {
  const now = Date.now();

  // 1. Verificar cache em memória se ainda fresca
  if (!force && memoryCache && now - memoryCache.timestamp < CACHE_TTL_MS) {
    return memoryCache.data;
  }

  // 2. Se já houver um pedido activo em curso, aguardar por ele para não duplicar requisições
  if (activeFetchPromise) {
    return activeFetchPromise;
  }

  // 3. Tentar carregar de cache de disco primeiro se memória vazia
  const disk = readDiskCache();
  if (disk && !memoryCache) {
    memoryCache = { data: disk, timestamp: now };
  }

  // 4. Iniciar busca aos servidores do ICM
  activeFetchPromise = fetchFromIcm()
    .catch((err) => {
      console.error('[ICM] Erro ao actualizar cotações:', err?.message || err);
      return disk || buildFallback();
    })
    .finally(() => {
      activeFetchPromise = null;
    });

  // Se já temos cache em disco/memória, podemos retornar imediatamente se não for force,
  // enquanto a promessa actualiza em background (ISR pattern)
  if (!force && disk) {
    return disk;
  }

  return activeFetchPromise;
}
