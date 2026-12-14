import { NextRequest, NextResponse } from 'next/server';
import { listPendingQueue, pbRequest } from '@/lib/publisher-radar';

export async function GET() {
  try {
    const items = await listPendingQueue();
    return NextResponse.json({ items });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao carregar fila do Publicador.' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    const status = body?.status;

    if (!id || (status !== 'published' && status !== 'dismissed')) {
      return NextResponse.json(
        { error: 'Informe id e status válido (published ou dismissed).' },
        { status: 400 },
      );
    }

    const patch: Record<string, any> = { status };
    if (typeof body.published_news_id === 'string') {
      patch.published_news_id = body.published_news_id;
    }

    const record = await pbRequest(`/api/collections/publisher_queue/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });

    return NextResponse.json({ item: record });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao atualizar item da fila.' },
      { status: 500 },
    );
  }
}
