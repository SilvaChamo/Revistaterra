import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteShell from '@/components/Terra/SiteShell';
import Sidebar from '@/components/Terra/Sidebar';
import NewsGrid from '@/components/Terra/NewsGrid';
import ShareBar from '@/components/Terra/ShareBar';
import CommentsSection from '@/components/Comments/CommentsSection';
import { Heading, Tag } from '@/components/Terra/Bits';
import ExclusivaGate from '@/components/Terra/ExclusivaGate';
import { GREEN } from '@/lib/terra';
import { loadExclusivas } from '@/lib/assinaturas';
import { inicioDoTexto } from '@/lib/assinaturas-types';
import { cleanContent, label, loadCards, loadPost, longDate, slugify } from '@/lib/terra-news';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await loadPost((await params).slug);
  return { title: p ? `${p.title} — Revista Terra` : 'Notícia — Revista Terra', description: p?.summary, robots: { index: false, follow: false } };
}

export default async function Artigo({ params }: { params: Promise<{ slug: string }> }) {
  const post = await loadPost((await params).slug);
  if (!post) notFound();
  const cat = label(post.category);
  const exclusive = (await loadExclusivas()).includes(post.slug);
  // O resumo só se mostra se o texto não começar já por ele (as notícias do WordPress repetem-no)
  const plain = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const head = plain(post.summary).slice(0, 40).toLowerCase();
  const showSummary = !!post.summary && !plain(post.content).toLowerCase().startsWith(head);
  const related = (await loadCards()).filter((c) => c.category === cat && c.url !== `/noticias/${post.slug}`).slice(0, 3);
  return (
    <SiteShell trail={[{ label: 'Início', href: '/' }, { label: 'Notícias', href: '/noticias' }, { label: cat, href: `/categoria/${slugify(cat)}` }]}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1fr_300px] min-[1160px]:grid-cols-[1fr_320px]">
        <main className="min-w-0">
          <article className="bg-white shadow-sm">
            {post.image_url && (
              <figure className="relative">
                <img src={post.image_url} alt={post.image_caption || ''} className="h-[260px] w-full object-cover sm:h-[425px]" />
                {post.image_caption && <figcaption className="absolute inset-x-0 bottom-0 bg-black/55 backdrop-blur-[4px] px-5 py-2 text-center text-[11px] italic text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.8)] sm:px-8 lg:text-xs">{post.image_caption}</figcaption>}
              </figure>
            )}
            <div className="border-t-4 p-5 sm:p-8" style={{ borderColor: GREEN }}>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/categoria/${slugify(cat)}`}><Tag>{cat}</Tag></Link>
                {exclusive && <span className="inline-block whitespace-nowrap px-2 py-[3px] text-[9px] font-bold uppercase tracking-wide text-white" style={{ background: GREEN }}>★ Exclusiva</span>}
              </div>
              <h1 className="mt-3 text-[19px] font-extrabold leading-tight text-[#064E3B] sm:text-[22px] lg:text-[25px] xl:text-[28px]">{post.title}</h1>
              <div className="mt-3 text-[10px] text-neutral-500 sm:text-[11px] xl:text-xs">Publicado a {longDate(post.date)} · {post.author_name}</div>
              {showSummary && <p className="mt-5 text-[13px] font-semibold leading-relaxed text-neutral-700 sm:text-[13.5px] lg:text-[14px] xl:text-[15px]">{post.summary}</p>}
              {exclusive ? (
                <ExclusivaGate slug={post.slug} inicio={inicioDoTexto(cleanContent(post.content))} />
              ) : (
                <div className="terra-prose mt-6" dangerouslySetInnerHTML={{ __html: cleanContent(post.content) }} />
              )}
              <p className="mt-6 text-right text-[12.5px] font-bold text-neutral-700 sm:text-[13px] lg:text-[13.5px] xl:text-sm">Por {post.author_name}</p>
              <ShareBar title={post.title} />
              <CommentsSection slug={post.slug} title={post.title} />
            </div>
          </article>
          {related.length > 0 && (
            <>
              <Heading>Notícias relacionadas</Heading>
              <NewsGrid cards={related} />
            </>
          )}
        </main>
        <Sidebar only={['tempo', 'radio', 'lidas', 'recentes']} />
      </div>
    </SiteShell>
  );
}
