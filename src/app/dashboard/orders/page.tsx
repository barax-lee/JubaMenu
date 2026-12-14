import { redirect } from 'next/navigation';
import { StaffOrdersScreen } from '@/components/staff-orders-screen';
import { staffOrders } from '@/lib/data';
import { DomainError } from '@/lib/domain';
import { isStaffAuthConfigured } from '@/lib/supabase';

export default async function OrdersPage() {
  if (!isStaffAuthConfigured()) redirect('/login');
  const snapshot = await staffOrders().catch((error: unknown) => {
    if (error instanceof DomainError && error.status === 401) redirect('/login?expired=1');
    if (error instanceof DomainError && error.status === 403) redirect('/dashboard');
    throw error;
  });

  return <StaffOrdersScreen snapshot={snapshot} backHref="/dashboard" backLabel="Dashboard" />;
}
