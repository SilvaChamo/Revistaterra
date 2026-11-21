import { NextRequest, NextResponse } from 'next/server';
import { loadIcm } from '@/lib/icm';

export const dynamic = 'force-dynamic';

/**
 * Cotações oficiais do Instituto de Cereais de Moçambique (ICM).
 * Partilhadas por todos os visitantes e renovadas automaticamente.
 */
export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get('force') === '1';
  try {
    const data = await loadIcm(force);
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
      },
    });
  } catch {
    return NextResponse.json(null, { status: 502 });
  }
}
