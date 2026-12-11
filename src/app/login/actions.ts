'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAuthClient, isStaffAuthConfigured, sessionClient } from '@/lib/supabase';

const emailSchema = z.string().trim().max(254).pipe(z.email());
const unavailable = 'Staff sign-in is unavailable in this environment.';

export async function signIn(_state: string, form: FormData) {
  if (!isStaffAuthConfigured()) return unavailable;
  const email = emailSchema.safeParse(form.get('email'));
  const password = z.string().min(1).max(128).safeParse(form.get('password'));
  if (!email.success || !password.success) return 'Enter your staff email and password.';
  const db = await sessionClient();
  const { error } = await db.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return 'Sign-in failed. Check your email and password and try again.';
  (await cookies()).delete('active_restaurant');
  redirect('/dashboard');
}

export async function requestPasswordReset(_state: string, form: FormData) {
  if (!isStaffAuthConfigured()) return unavailable;
  const email = emailSchema.safeParse(form.get('email'));
  if (!email.success) return 'Enter a valid staff email address.';
  await createAuthClient().auth.resetPasswordForEmail(email.data);
  return 'If this email belongs to a staff account, a reset code will arrive shortly. Check your spam folder too.';
}
