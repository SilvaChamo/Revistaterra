import SiteShell from '@/components/Terra/SiteShell';
import Sidebar from '@/components/Terra/Sidebar';
import AreaAssinante from '@/components/Terra/AreaAssinante';

export const metadata = { title: 'Área de assinantes — Revista Terra', robots: { index: false, follow: false } };

export default function Assinante() {
  return (
    <SiteShell trail={[{ label: 'Início', href: '/' }, { label: 'Área de assinantes' }]}>
      <div className="grid gap-5 lg:grid-cols-[1fr_300px] min-[1160px]:grid-cols-[1fr_320px]">
        <main className="min-w-0"><AreaAssinante /></main>
        <Sidebar only={['tempo', 'radio', 'capa']} />
      </div>
    </SiteShell>
  );
}
