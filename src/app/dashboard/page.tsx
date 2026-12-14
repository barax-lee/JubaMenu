import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/shared';
import { activeRestaurantId, memberships } from '@/lib/data';
import { DomainError } from '@/lib/domain';
import { isStaffAuthConfigured } from '@/lib/supabase';
import { signOut } from '../login/actions';
import { switchRestaurant } from './actions';

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const selectedId = await activeRestaurantId();
  if (!isStaffAuthConfigured()) redirect('/login');
  const restaurants = await memberships().catch((error: unknown) => {
    if (error instanceof DomainError && error.status === 401) redirect(selectedId ? '/login?expired=1' : '/login');
    throw error;
  });
  const selected = restaurants.find(restaurant => restaurant.id === selectedId);
  const { error } = await searchParams;

  return <div className="wrap">
    <header className="topbar">
      <Brand />
      <form action={signOut}><button className="btn">Sign out</button></form>
    </header>
    <main id="main">
      <div className="dash-heading"><h1>Staff dashboard</h1></div>
      {error === 'signout' && <p className="error" role="alert">Sign-out failed. Please try again.</p>}
      {error === 'restaurant' && <p className="error" role="alert">You do not have access to that restaurant.</p>}
      {restaurants.length > 0 ? <section className="panel max-w-xl">
        <h2>{selected ? selected.name : 'Choose a restaurant'}</h2>
        {selected && <p className="muted">{selected.role === 'owner' ? 'Owner' : 'Staff'} access · {selected.currency}</p>}
        <form action={switchRestaurant}>
          <label className="field">Active restaurant
            <select name="restaurant_id" defaultValue={selected?.id ?? ''} required>
              <option value="" disabled>Select a restaurant</option>
              {restaurants.map(restaurant => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}
            </select>
          </label>
          <button className="btn primary">{selected ? 'Switch restaurant' : 'Open restaurant'}</button>
        </form>
        {selected && <Link className="btn mt-4" href="/dashboard/orders">View orders</Link>}
        {selected && <p className="mt-4"><Link className="underline" href={`/r/${selected.slug}`}>View public menu</Link></p>}
      </section> : <p className="notice">Your account has no active restaurant access. Contact your restaurant administrator.</p>}
    </main>
  </div>;
}
