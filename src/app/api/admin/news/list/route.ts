import { NextRequest, NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { requireAuth } from '@/lib/api-guard';
import { canEditNews, hasPermission } from '@/lib/permissions';
import { sameAuthor } from '@/lib/columnist-utils';
import { displayNameOf } from '@/lib/display-name';
import { lerLinha } from '@/lib/assinaturas';
import { EXTRAS_SLUG, type NewsExtras } from '@/lib/news-extras';
import { todasAsLinhas } from '@/lib/todas-as-linhas';

const SITE_ID = process.env.NEXT_PUBLIC_SITE_ID || 'revistaterra';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/**
 * Índice de pesquisa do painel: todo o texto de cada notícia, de qualquer estado. Fica na cache de dados (etiqueta `news`,
 * que gravar, mudar o estado e eliminar já limpam), por isso só a primeira pesquisa depois de uma alteração é lenta.
 */
const adminSearchIndex = unstable_cache(
  async () => {
    const { data, error } = await todasAsLinhas<any>((de, ate) => supabaseAdmin.from('news').select('id,slug,title,summary,content,category,author_name').eq('site_id', SITE_ID).order('id').range(de, ate));
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({ id: String(r.id), hay: fold([r.title, r.summary, r.category, r.author_name, r.slug, r.content].join(' ')) }));
  },
  ['admin-search-index', 'terra-v2'],
  { tags: ['news'], revalidate: 604800 },
);
const matches = (q: string, hay: string) => fold(q).split(' ').filter(Boolean).every((t) => hay.includes(t));

/** Nome de autor da conta (é o que ficou gravado nos artigos dela); sem conta no Supabase, o nome da sessão. */
async function myAuthorName(userId: string, fallback: string): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return fallback;
  const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
  return data?.user ? displayNameOf(data.user) : fallback;
}

/** Lista de notícias do painel. Lê do Supabase no servidor (com a sessão do painel a decidir quem pode ver). */
export async function GET(req: NextRequest) {
  const guard = await requireAuth('ler_artigos');
  if ('error' in guard) return guard.error;

  // `?id=`: uma notícia inteira para o editor. O browser só lê as publicadas (RLS), por isso lê-se aqui; os outros estados só para quem a pode editar.
  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    const { data } = await supabaseAdmin.from('news').select('*').eq('id', id).eq('site_id', SITE_ID).maybeSingle();
    const visible = data && (canEditNews(guard.session.role, guard.session.id, data) || String(data.status || 'published').toLowerCase() === 'published');
    if (!visible) return NextResponse.json({ error: 'Notícia não encontrada' }, { status: 404 });
    const extras = await lerLinha<NewsExtras>(EXTRAS_SLUG).catch(() => null);
    const featured = !extras?.semDestaque?.includes(String(data.id));
    return NextResponse.json({ item: { ...data, featured, recorte: extras?.recortes?.[String(data.id)] ?? null } });
  }

  // Com `?q=` a pesquisa corre aqui, em todo o texto da notícia (todos os estados). Com `&ids=1` devolve só os ids.
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  let matchIds: Set<string> | null = null;
  if (q) {
    try {
      matchIds = new Set((await adminSearchIndex()).filter((r) => matches(q, r.hay)).map((r) => r.id));
    } catch {
      matchIds = null;
    }
    if (matchIds && req.nextUrl.searchParams.get('ids') === '1') return NextResponse.json({ ids: [...matchIds] });
  }

  try {
    // Tabela base (mais rápida que a vista `news`). Colunas opcionais que ainda possam não existir na tabela
    // (autor, estado) vão caindo uma a uma; sem `status`, todas contam como publicadas.
    const meus = req.nextUrl.searchParams.get('meus') === '1';
    const base = `id,title,slug,category,date,image_url,summary,views${meus ? ',author_id' : ''}`;
    let data: any[] | null = null;
    let error: { message: string } | null = null;
    // `?estado=archived` ou `trash`: o filtro vai à base.
    const estado = req.nextUrl.searchParams.get('estado')?.toLowerCase().replace(/[^a-z]/g, '');
    for (const extra of [',categories,status,author_name', ',status,author_name', ',status', '']) {
      // `id` desempata as datas iguais, para nenhuma notícia se repetir ou faltar entre páginas.
      const res = await todasAsLinhas<any>((de, ate) => {
        let query = supabaseAdmin.from('news').select(`${base}${extra}`).eq('site_id', SITE_ID);
        if (estado) query = query.ilike('status', estado);
        return query.order('date', { ascending: false }).order('id').range(de, ate) as any;
      });
      data = res.data;
      error = res.error;
      if (!error || !/categories|status|author_name/i.test(error.message)) break;
    }
    if (!error && data) {
      // Opinião tem listas próprias (menu Artigos de Opinião): com ?tipo=opiniao só vêm elas; quem publica (administrador, editor)
      // não as vê misturadas com as notícias. Quem só escreve (contribuidor, colunista) continua a ver os seus artigos todos.
      const opinion = (r: any) => String(r.category ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() === 'opiniao';
      const onlyOpinion = req.nextUrl.searchParams.get('tipo') === 'opiniao';
      const hideOpinion = (!estado || estado === 'pending') && !onlyOpinion && req.nextUrl.searchParams.get('meus') !== '1' && hasPermission(guard.session.role, 'publicar_artigos');
      // `?meus=1`: só os artigos do próprio (pelo nome de autor da conta), de qualquer categoria e estado.
      const mine = meus ? await myAuthorName(guard.session.id, guard.session.name) : null;
      const items = (data as any[])
        .filter((r) => mine === null || sameAuthor(String(r.author_name ?? ''), mine))
        .filter((r) => !matchIds || matchIds.has(String(r.id)))
        .filter((r) => (onlyOpinion ? opinion(r) : hideOpinion ? !opinion(r) : true))
        .map((r) => ({ ...r, status: r.status || 'Published' }))
        // A lista é pelo nome de autor, mas editar exige a notícia gravada com a própria conta: o servidor diz quais.
        .map((r) => (meus ? { ...r, editavel: canEditNews(guard.session.role, guard.session.id, r) } : r));
      return NextResponse.json({ items, source: 'supabase' });
    }
    console.warn('[admin/news/list] Supabase recusou:', error?.message);
  } catch (err) {
    console.warn('[admin/news/list] Supabase inacessível:', err instanceof Error ? err.message : err);
  }

  return NextResponse.json({ error: 'Não foi possível ler as notícias da base de dados. Tente de novo.' }, { status: 502 });
}
