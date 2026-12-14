import 'server-only';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { adminClient, isDemo, isStaffAuthConfigured, sessionClient } from './supabase';
import { seed } from './seed';
import { assertTransition, DomainError, priceLines, type Checkout, type Membership, type Restaurant, type Order, type Store, type Status } from './domain';
const file=path.join(process.cwd(),'.demo','store.json');
let queue:Promise<unknown>=Promise.resolve();
export async function demoRead():Promise<Store>{try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;return demoWrite(s=>s);}}
export function demoWrite<T>(fn:(s:Store)=>T):Promise<T>{const task=queue.then(async()=>{await mkdir(path.dirname(file),{recursive:true});let s:Store;try{s=JSON.parse(await readFile(file,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;s=seed();}const value=fn(s);await writeFile(file+'.tmp',JSON.stringify(s));await rename(file+'.tmp',file);return value;});queue=task.catch(()=>{});return task;}
export async function publicMenu(slug:string){if(isDemo()){const s=await demoRead();const r=s.restaurants.find(r=>r.slug===slug&&r.active);if(!r)return null;return {restaurant:r,categories:s.categories.filter(c=>c.restaurant_id===r.id&&c.active),items:s.items.filter(i=>i.restaurant_id===r.id&&i.active)};}const db=await sessionClient();const {data:r}=await db.from('restaurants').select('id,slug,name,description,currency,timezone,opening_info,active,ordering_enabled,logo_url').eq('slug',slug).eq('active',true).maybeSingle();if(!r)return null;const [c,i]=await Promise.all([db.from('categories').select('*').eq('restaurant_id',r.id).eq('active',true).order('sort_order'),db.from('menu_items').select('*').eq('restaurant_id',r.id).eq('active',true).order('sort_order')]);return {restaurant:r as Store['restaurants'][number],categories:(c.data??[]) as Store['categories'],items:(i.data??[]) as Store['items']};}
export async function publicTable(restaurantId:string,token:string){if(isDemo())return (await demoRead()).tables.find(t=>t.restaurant_id===restaurantId&&t.token===token&&t.active)??null;const {data,error}=await adminClient().from('restaurant_tables').select('id,restaurant_id,name,token,active').eq('restaurant_id',restaurantId).eq('token',token).eq('active',true).maybeSingle();if(error)throw new DomainError('Unable to check table',503);return data as Store['tables'][number]|null;}
const restaurantFields = 'id,slug,name,description,currency,timezone,opening_info,active,ordering_enabled,logo_url';

export async function activeRestaurantId() {
  const jar = await cookies();
  return jar.get(isDemo() ? 'demo_restaurant' : 'active_restaurant')?.value;
}

async function staffIdentity() {
  if (!isStaffAuthConfigured()) throw new DomainError('Staff sign-in is unavailable.', 503);
  const db = await sessionClient();
  const { data, error } = await db.auth.getUser();
  if (error && (!error.status || error.status >= 500)) {
    if (error.name !== 'AuthSessionMissingError') throw new DomainError('Staff sign-in is temporarily unavailable.', 503);
  }
  if (!data.user) throw new DomainError('Please sign in.', 401);
  return { db, userId: data.user.id };
}

async function restaurantMemberships(identity: Awaited<ReturnType<typeof staffIdentity>>, id?: string) {
  let query = identity.db.from('memberships')
    .select(`role, restaurant:restaurants!inner(${restaurantFields})`)
    .eq('user_id', identity.userId)
    .eq('restaurant.active', true);
  if (id) query = query.eq('restaurant_id', id);

  const { data, error } = await query;
  if (error) throw new DomainError('Unable to check restaurant access.', 503);
  return ((data ?? []) as unknown as { role: Membership['role']; restaurant: Restaurant }[])
    .map(({ role, restaurant }) => ({ ...restaurant, role }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function memberships() {
  if (isDemo()) return (await demoRead()).restaurants.filter(r => r.active).map(r => ({ ...r, role: 'owner' as const }));
  return restaurantMemberships(await staffIdentity());
}

export async function selectRestaurant(id: string) {
  const demo = isDemo();
  const allowed = demo
    ? (await memberships()).some(restaurant => restaurant.id === id)
    : (await restaurantMemberships(await staffIdentity(), id)).length > 0;
  if (!allowed) throw new DomainError('Restaurant access denied.', 403);
  (await cookies()).set(demo ? 'demo_restaurant' : 'active_restaurant', id, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/',
  });
}

export async function context(owner = false) {
  const id = await activeRestaurantId();
  if (isDemo()) {
    const restaurants = await memberships();
    const restaurant = id ? restaurants.find(r => r.id === id) : restaurants[0];
    if (!restaurant) throw new DomainError('Restaurant access denied.', 403);
    return { restaurant, restaurantId: restaurant.id, userId: 'local-demo-owner', role: 'owner' as const, demo: true };
  }

  const identity = await staffIdentity();
  if (!id) throw new DomainError('Choose an active restaurant.', 403);
  if (!z.uuid().safeParse(id).success) throw new DomainError('Choose an active restaurant.', 403);
  const [restaurant] = await restaurantMemberships(identity, id);
  if (!restaurant || (owner && restaurant.role !== 'owner')) throw new DomainError('You do not have permission.', 403);
  return { restaurant, restaurantId: restaurant.id, userId: identity.userId, role: restaurant.role, demo: false };
}

export async function staffOrders(expectedRestaurant?: string) {
  const ctx = await context();
  if (expectedRestaurant && ctx.restaurantId !== expectedRestaurant) {
    throw new DomainError('The active restaurant changed. Reopen the orders screen.', 409);
  }
  type StaffOrder = Pick<Order, 'id' | 'number' | 'table_name' | 'status' | 'currency' | 'total' | 'instructions' | 'created_at' | 'paid' | 'bill_status'>
    & { items: Pick<Order['items'][number], 'name' | 'quantity' | 'instructions'>[] };
  const restaurant = { id: ctx.restaurant.id, name: ctx.restaurant.name, timezone: ctx.restaurant.timezone };
  if (ctx.demo) {
    const store = await demoRead();
    const orders: StaffOrder[] = store.orders
      .filter(order => order.restaurant_id === restaurant.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 100)
      .map(({ id, number, table_name, status, currency, total, instructions, created_at, paid, bill_status, items }) => ({
        id, number, table_name, status, currency, total, instructions, created_at, paid, bill_status,
        items: items.map(({ name, quantity, instructions }) => ({ name, quantity, instructions })),
      }));
    return { restaurant, orders };
  }

  const db = await sessionClient();
  const { data, error } = await db.from('orders')
    .select('id,number,table_name,status,currency,total,instructions,created_at,paid,bill_status,items:order_items(name,quantity,instructions)')
    .eq('restaurant_id', restaurant.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new DomainError('Unable to load restaurant orders.', 503);
  return { restaurant, orders: data as StaffOrder[] };
}


export async function staffData(){const ctx=await context();if(ctx.demo){const s=await demoRead();return {...s,restaurants:s.restaurants.filter(r=>r.id===ctx.restaurantId),items:s.items.filter(i=>i.restaurant_id===ctx.restaurantId),categories:s.categories.filter(i=>i.restaurant_id===ctx.restaurantId),tables:s.tables.filter(i=>i.restaurant_id===ctx.restaurantId),orders:s.orders.filter(i=>i.restaurant_id===ctx.restaurantId),payments:s.payments.filter(i=>i.restaurant_id===ctx.restaurantId),memberships:[]};}const db=await sessionClient();const tables=['restaurants','categories','menu_items','restaurant_tables','orders','payments','memberships'] as const;const rows=await Promise.all(tables.map(t=>db.from(t).select(t==='restaurants'?restaurantFields:t==='orders'?'*,items:order_items(*),history:order_status_history(*)':'*').eq(t==='restaurants'?'id':'restaurant_id',ctx.restaurantId)));for(const r of rows)if(r.error)throw new DomainError(r.error.message,500);return {restaurants:rows[0].data,categories:rows[1].data,items:rows[2].data,tables:rows[3].data,orders:rows[4].data,payments:rows[5].data,memberships:rows[6].data} as unknown as Store;}
export async function createOrder(input:Checkout){if(isDemo())return demoWrite(s=>{const old=s.orders.find(o=>o.restaurant_id===input.restaurant_id&&o.idempotency_key===input.idempotency_key);if(old)return old.public_token;const r=s.restaurants.find(r=>r.id===input.restaurant_id&&r.active&&r.ordering_enabled);const table=s.tables.find(t=>t.restaurant_id===r?.id&&t.token===input.table_token&&t.active);if(!r||!table)throw new DomainError('Ordering is unavailable or your table link is invalid.',409);const items=priceLines(input,s.items);const now=new Date().toISOString();const o:Order={id:randomUUID(),restaurant_id:r.id,table_id:table.id,table_name:table.name,number:Math.max(0,...s.orders.filter(o=>o.restaurant_id===r.id).map(o=>o.number))+1,public_token:randomUUID()+randomUUID(),idempotency_key:input.idempotency_key,status:'new',currency:r.currency,total:items.reduce((sum,l)=>sum+l.line_total,0),instructions:input.instructions,items,created_at:now,paid:false,bill_status:'none',history:[{status:'new',at:now,actor:'Customer'}]};s.orders.push(o);return o.public_token;});const {data,error}=await adminClient().rpc('place_order',{payload:input});if(error)throw new DomainError(error.message,409);return data as string;}
export async function tracking(token:string){let order:Order|null;if(isDemo())order=(await demoRead()).orders.find(o=>o.public_token===token)??null;else {const {data,error}=await adminClient().rpc('track_order',{tracking_token:token});if(error)throw new DomainError('Tracking unavailable',503);order=data as Order|null;}if(!order)return null;const restaurant=isDemo()?(await demoRead()).restaurants.find(r=>r.id===order.restaurant_id):(await adminClient().from('restaurants').select('name').eq('id',order.restaurant_id).maybeSingle()).data;return {restaurant_name:restaurant?.name??'Restaurant',public_token:order.public_token,number:order.number,restaurant_id:order.restaurant_id,table_name:order.table_name,status:order.status,paid:order.paid,total:order.total,currency:order.currency,items:order.items.map(i=>({name:i.name,unit_price:i.unit_price,quantity:i.quantity,line_total:i.line_total,instructions:i.instructions})),instructions:order.instructions,bill_status:order.bill_status,created_at:order.created_at};}
export async function bill(token:string){if(isDemo())return demoWrite(s=>{const o=s.orders.find(o=>o.public_token===token);if(!o)throw new DomainError('Order not found',404);if(o.status==='cancelled'||o.paid)throw new DomainError('This order does not need a bill.');if(o.bill_status==='none'||o.bill_status==='resolved')o.bill_status='pending';});const {error}=await adminClient().rpc('request_bill',{tracking_token:token});if(error)throw new DomainError(error.message);}
export async function mutateOrder(id:string,action:string,value:string,expectedRestaurant?:string){const ctx=await context();if(expectedRestaurant&&ctx.restaurantId!==expectedRestaurant)throw new DomainError('The active restaurant changed. Reopen the orders screen.',409);if(ctx.demo)return demoWrite(s=>{const o=s.orders.find(o=>o.id===id&&o.restaurant_id===ctx.restaurantId);if(!o)throw new DomainError('Order not found',404);if(action==='status'){assertTransition(o.status,value as Status,o.paid);o.status=value as Status;o.history.push({status:o.status,at:new Date().toISOString(),actor:ctx.userId});}else if(action==='payment'){if(o.paid)return;if(o.status==='cancelled')throw new DomainError('Cancelled orders cannot be paid.');s.payments.push({id:randomUUID(),restaurant_id:o.restaurant_id,order_id:o.id,amount:o.total,method:value as 'cash'|'mobile_money'|'other',created_at:new Date().toISOString(),actor:ctx.userId});o.paid=true;o.bill_status='resolved';}else {if(!['pending','acknowledged'].includes(o.bill_status))throw new DomainError('No open bill request.');o.bill_status=value as 'acknowledged'|'resolved';}});const db=await sessionClient();const {error}=await db.rpc('operate_order',{target_restaurant:ctx.restaurantId,target_order:id,operation:action,new_value:value});if(error)throw new DomainError(error.message,409);}
