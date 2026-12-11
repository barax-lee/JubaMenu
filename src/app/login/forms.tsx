'use client';

import { useActionState } from 'react';
import { signIn } from './actions';

export function SignInForm() {
  const [message, action, pending] = useActionState(signIn, '');
  return <form action={action}>
    <label className="field">Staff email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
    <label className="field">Password<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
    {message && <p className="error" role="alert">{message}</p>}
    <button className="btn primary full" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
  </form>;
}
