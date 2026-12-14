'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { staffOrders } from '@/lib/data';
import { money, statuses, type Status } from '@/lib/domain';

type Snapshot = Awaited<ReturnType<typeof staffOrders>>;
type Order = Snapshot['orders'][number];
type Action = 'status' | 'bill' | 'payment';

const nextStatus: Partial<Record<Status, { value: Status; label: string }>> = {
  new: { value: 'accepted', label: 'Accept order' },
  accepted: { value: 'preparing', label: 'Start preparing' },
  preparing: { value: 'ready', label: 'Mark ready' },
  ready: { value: 'served', label: 'Mark served' },
};

export function StaffOrderBoard({ initial, backHref }: { initial: Snapshot; backHref: string }) {
  const { restaurant } = initial;
  const [orders, setOrders] = useState(initial.orders);
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [connection, setConnection] = useState<'online' | 'offline' | 'denied'>('online');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const mutation = useRef(false);
  const url = '/api/staff/orders';

  const refresh = useCallback(async () => {
    if (request.current || mutation.current) return;
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch(`${url}?restaurantId=${restaurant.id}`, {
        cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if ([401, 403, 409].includes(response.status)) {
        setOrders([]);
        setConnection('denied');
        return;
      }
      if (!response.ok) throw new Error('Orders unavailable');
      const data: Snapshot = await response.json();
      if (!controller.signal.aborted) {
        setOrders(data.orders);
        setConnection('online');
      }
    } catch {
      if (!controller.signal.aborted) setConnection('offline');
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [restaurant.id]);

  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request.current?.abort();
      request.current = null;
      clearInterval(timer);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  async function update(order: Order, action: Action, value: string) {
    if (mutation.current || connection === 'denied') return;
    mutation.current = true;
    request.current?.abort();
    request.current = null;
    setBusy(order.id);
    setError('');
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, id: order.id, action, value }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || 'Unable to save this update.');
      }
    } catch {
      setError('The update could not be confirmed. Check the latest order before retrying.');
    } finally {
      mutation.current = false;
      await refresh();
      setBusy('');
    }
  }

  const visible = orders.filter(order => filter === 'all' || order.status === filter);
  return <>
    <p className="connection mb-4" role="status">
      {connection === 'online' && 'Connected. Checking for orders every 5 seconds.'}
      {connection === 'offline' && 'Connection interrupted. Orders may be out of date. Retrying automatically.'}
      {connection === 'denied' && 'Restaurant access changed or your session ended.'}
    </p>
    {connection === 'denied' ? <Link className="btn" href={backHref}>Return to dashboard</Link> : <>
      <div className="stats">
        <div className="stat"><p>New orders</p><strong>{orders.filter(order => order.status === 'new').length}</strong></div>
        <div className="stat"><p>In progress</p><strong>{orders.filter(order => ['accepted', 'preparing', 'ready'].includes(order.status)).length}</strong></div>
        <div className="stat"><p>Bill requests</p><strong>{orders.filter(order => order.status !== 'cancelled' && order.bill_status === 'pending').length}</strong></div>
        <div className="stat"><p>Paid orders</p><strong>{orders.filter(order => order.paid).length}</strong></div>
      </div>
      <label className="field max-w-xs">Order status
        <select value={filter} onChange={event => setFilter(event.target.value as 'all' | Status)}>
          <option value="all">All statuses</option>
          {statuses.map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="muted">Showing up to 100 recent orders.</p>
      {visible.length ? <div className="order-grid">
        {visible.map(order => <StaffOrderCard key={order.id} order={order} timezone={restaurant.timezone}
          disabled={Boolean(busy) || connection !== 'online'} saving={busy === order.id}
          update={(action, value) => update(order, action, value)} />)}
      </div> : <p className="panel">No orders match this view.</p>}
    </>}
  </>;
}

function StaffOrderCard({ order, timezone, disabled, saving, update }: {
  order: Order;
  timezone: string;
  disabled: boolean;
  saving: boolean;
  update: (action: Action, value: string) => Promise<void>;
}) {
  const next = nextStatus[order.status];
  const cancelled = order.status === 'cancelled';
  const canCancel = !order.paid && (order.status === 'new' || order.status === 'accepted');

  function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const method = new FormData(event.currentTarget).get('method');
    if (typeof method === 'string' && window.confirm(`Record full payment of ${money(order.total, order.currency)}?`)) {
      void update('payment', method);
    }
  }

  return <article className="order-card" aria-labelledby={`order-${order.id}`}>
    <div className="row">
      <h3 id={`order-${order.id}`}>Order #{order.number}</h3>
      <span className={`status ${order.status}`}>{order.status}</span>
    </div>
    <p className="muted mt-2">
      {order.table_name} · <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString('en-GB', { timeZone: timezone })}</time>
    </p>
    <ul className="order-lines">
      {order.items.map((item, index) => <li key={index} className="mb-2">
        <span>{item.quantity} × {item.name}</span>
        {item.instructions && <p className="muted">{item.instructions}</p>}
      </li>)}
      {order.instructions && <li>Order instructions: {order.instructions}</li>}
    </ul>
    <p className="row"><strong>{money(order.total, order.currency)}</strong><span>{order.paid ? 'Paid' : 'Unpaid'}</span></p>
    <div className="order-actions">
      {next && <button className="btn primary" disabled={disabled} onClick={() => void update('status', next.value)}>{next.label}</button>}
      {canCancel && <button className="btn" disabled={disabled} onClick={() => {
        if (window.confirm(`Cancel order #${order.number}?`)) void update('status', 'cancelled');
      }}>Cancel order</button>}
    </div>
    {!cancelled && !order.paid && <>
      {order.bill_status !== 'none' && <p className="notice">Bill request: {order.bill_status}</p>}
      {order.bill_status === 'pending' && <button className="btn" disabled={disabled} onClick={() => void update('bill', 'acknowledged')}>Acknowledge bill</button>}
      {order.bill_status === 'acknowledged' && <button className="btn" disabled={disabled} onClick={() => void update('bill', 'resolved')}>Resolve bill</button>}
      <form onSubmit={recordPayment}>
        <label className="field">Payment method
          <select name="method" defaultValue="" required disabled={disabled}>
            <option value="" disabled>Select a method</option>
            <option value="cash">Cash</option>
            <option value="mobile_money">Mobile money (manual)</option>
            <option value="other">Other</option>
          </select>
        </label>
        <button className="btn" disabled={disabled}>Record payment</button>
      </form>
    </>}
    {saving && <p role="status" className="muted">Saving order update…</p>}
  </article>;
}
