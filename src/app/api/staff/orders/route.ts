import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { mutateOrder, staffOrders } from '@/lib/data';
import { fail, sameOrigin } from '@/lib/http';

const selection = z.object({ restaurantId: z.uuid() });
const operation = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), value: z.enum(['accepted', 'preparing', 'ready', 'served', 'cancelled']) }),
  z.object({ action: z.literal('bill'), value: z.enum(['acknowledged', 'resolved']) }),
  z.object({ action: z.literal('payment'), value: z.enum(['cash', 'mobile_money', 'other']) }),
]);

export async function GET(req: NextRequest) {
  try {
    const { restaurantId } = selection.parse({ restaurantId: req.nextUrl.searchParams.get('restaurantId') });
    return NextResponse.json(await staffOrders(restaurantId), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const body = await req.json();
    const { restaurantId } = selection.parse(body);
    const { id } = z.object({ id: z.uuid() }).parse(body);
    const { action, value } = operation.parse(body);
    await mutateOrder(id, action, value, restaurantId);
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return fail(error);
  }
}
