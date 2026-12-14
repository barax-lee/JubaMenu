import { notFound } from 'next/navigation';
import { StaffOrdersScreen } from '@/components/staff-orders-screen';
import { staffOrders } from '@/lib/data';
import { isDemo } from '@/lib/supabase';

export default async function DemoOrdersPage() {
  if (!isDemo()) notFound();
  return <StaffOrdersScreen snapshot={await staffOrders()} backHref="/" backLabel="Home" demo />;
}
