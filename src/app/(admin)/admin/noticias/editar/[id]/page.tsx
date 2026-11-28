'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import NewsForm from '@/components/Admin/NewsForm';
import { RefreshCw } from 'lucide-react';
import Spinner from '@/components/Common/Spinner';

export default function EditNewsPage() {
  const { id } = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [newsData, setNewsData] = useState<any>(null);

  useEffect(() => {
    const fetchNews = async () => {
      // Pelo servidor: o browser não lê rascunhos, pendentes nem arquivadas.
      const res = await fetch(`/api/admin/news/list?id=${encodeURIComponent(String(id))}`, { cache: 'no-store' }).catch(() => null);
      const body = await res?.json().catch(() => null);

      if (body?.item) {
        setNewsData(body.item);
        setLoading(false);
        return;
      }

      alert(body?.error || 'Notícia não encontrada');
      router.push('/admin/noticias');
    };

    if (id) fetchNews();
  }, [id, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size={40} className="" />
      </div>
    );
  }

  return <NewsForm initialData={newsData} isEdit={true} />;
}
