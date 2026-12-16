import { NextRequest, NextResponse } from 'next/server';
import {
  listPendingQueue,
  listRadarQueueWithTodayHistory,
  pbRequest,
} from '@/lib/publisher-radar';

export async function GET(req: NextRequest) {
  try {
    const includeToday = req.nextUrl.searchParams.get('includeTodayPublished') === '1';
    const items = includeToday
      ? await listRadarQueueWithTodayHistory()
      : await listPendingQueue();

    const metrics = {
      pending: 0,
      publishedToday: 0,
      pushSent: 0,
      pushFailed: 0,
      totalDelivered: 0,
      totalFailedDeliveries: 0,
    };

    for (const item of items) {
      if (item.status === 'pending') {
        metrics.pending++;
      } else if (item.status === 'published') {
        metrics.publishedToday++;
        if (item.push_status === 'sent') {
          metrics.pushSent++;
          metrics.totalDelivered += Number(item.push_sent_count || 0);
          metrics.totalFailedDeliveries += Number(item.push_failed_count || 0);
        } else if (item.push_status === 'failed') {
          metrics.pushFailed++;
          metrics.totalFailedDeliveries += Number(item.push_failed_count || 0);
        }
      }
    }

    return NextResponse.json({ items, metrics });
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
