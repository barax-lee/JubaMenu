'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAuthClient, isStaffAuthConfigured, sessionClient } from '@/lib/supabase';

const emailSchema = z.string().trim().max(254).pipe(z.email());
const passwordSchema = z.string().min(12).max(128);
const recoverySchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6,10}$/),
  password: passwordSchema,
});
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

export async function resetPassword(_state: string, form: FormData) {
  if (!isStaffAuthConfigured()) return unavailable;
  const input = recoverySchema.safeParse(Object.fromEntries(form));
  if (!input.success) return 'Enter your email, the reset code, and a password of 12–128 characters.';
  const { email, code, password } = input.data;
  if (form.get('confirmation') !== password) return 'The passwords must match.';
  const db = createAuthClient();
  const { error: verificationError } = await db.auth.verifyOtp({ type: 'recovery', email, token: code });
  if (verificationError) return 'The reset code is invalid or expired. Request a new code.';
  const { error } = await db.auth.updateUser({ password });
  await db.auth.signOut();
  if (error) return 'The password could not be updated. Request a new code and choose a stronger password.';
  redirect('/login?reset=1');
}

export async function signOut() {
  if (isStaffAuthConfigured()) {
    const db = await sessionClient();
    const { error } = await db.auth.signOut({ scope: 'local' });
    if (error) redirect('/dashboard?error=signout');
  }
  (await cookies()).delete('active_restaurant');
  redirect('/login');
}
