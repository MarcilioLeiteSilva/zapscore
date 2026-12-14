import { NextRequest, NextResponse } from 'next/server';
import { runRadarCycle } from '@/lib/publisher-radar';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const summary = await runRadarCycle({
      sourceId: typeof body?.sourceId === 'string' && body.sourceId.trim() ? body.sourceId.trim() : undefined,
      autoOnly: Boolean(body?.autoOnly),
      force: Boolean(body?.force),
    });
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Falha ao executar ciclo de varredura.' },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const autoOnly = req.nextUrl.searchParams.get('auto') !== '0';
    const summary = await runRadarCycle({ autoOnly, force: !autoOnly });
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Falha ao executar ciclo automático.' },
      { status: 500 },
    );
  }
}
