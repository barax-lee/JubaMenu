'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { selectRestaurant } from '@/lib/data';
import { DomainError } from '@/lib/domain';
import { isStaffAuthConfigured } from '@/lib/supabase';

export async function switchRestaurant(form: FormData) {
  if (!isStaffAuthConfigured()) redirect('/login');
  const id = z.uuid().safeParse(form.get('restaurant_id'));
  if (!id.success) redirect('/dashboard?error=restaurant');
  try {
    await selectRestaurant(id.data);
  } catch (error) {
    if (error instanceof DomainError && error.status === 401) redirect('/login');
    if (error instanceof DomainError && error.status === 403) redirect('/dashboard?error=restaurant');
    throw error;
  }
  redirect('/dashboard');
}
