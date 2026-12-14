import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { staffOrders } from '@/lib/data';
import { fail } from '@/lib/http';

const selection = z.object({ restaurantId: z.uuid() });
export async function GET(req: NextRequest) {
  try {
    const { restaurantId } = selection.parse({ restaurantId: req.nextUrl.searchParams.get('restaurantId') });
    return NextResponse.json(await staffOrders(restaurantId), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return fail(error);
  }
}
