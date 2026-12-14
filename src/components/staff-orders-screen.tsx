import Link from 'next/link';
import type { staffOrders } from '@/lib/data';
import { Brand, DemoBanner } from './shared';
import { StaffOrderBoard } from './staff-order-board';

export function StaffOrdersScreen({ snapshot, backHref, backLabel, demo = false }: {
  snapshot: Awaited<ReturnType<typeof staffOrders>>;
  backHref: string;
  backLabel: string;
  demo?: boolean;
}) {
  return <>
    {demo && <DemoBanner />}
    <div className="wrap">
      <header className="topbar">
        <Brand />
        <Link className="btn" href={backHref}>{backLabel}</Link>
      </header>
      <main id="main" className="pb-10">
        <div className="dash-heading">
          <div><h1>Orders</h1><p>{snapshot.restaurant.name}</p></div>
        </div>
        <StaffOrderBoard initial={snapshot} backHref={backHref} />
      </main>
    </div>
  </>;
}
