import { NextResponse } from 'next/server';
import { staffOrders } from '@/lib/data';
import { fail } from '@/lib/http';

export async function GET() {
  try {
    return NextResponse.json(await staffOrders(), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return fail(error);
  }
}
