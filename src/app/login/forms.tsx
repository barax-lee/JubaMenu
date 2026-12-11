'use client';

import { useActionState } from 'react';
import { requestPasswordReset, resetPassword, signIn } from './actions';

export function SignInForm() {
  const [message, action, pending] = useActionState(signIn, '');
  return <form action={action}>
    <label className="field">Staff email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
    <label className="field">Password<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
    {message && <p className="error" role="alert">{message}</p>}
    <button className="btn primary full" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
  </form>;
}

export function RecoveryForms() {
  const [requestMessage, requestAction, requesting] = useActionState(requestPasswordReset, '');
  const [resetMessage, resetAction, resetting] = useActionState(resetPassword, '');
  return <>
    <form action={requestAction}>
      <label className="field">Staff email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <button className="btn full" disabled={requesting}>{requesting ? 'Sending…' : 'Send reset code'}</button>
      {requestMessage && <p className="notice" role="status">{requestMessage}</p>}
    </form>
    <form action={resetAction} className="mt-6 border-t border-[var(--line)] pt-4">
      <h2>Choose a new password</h2>
      <label className="field">Email used for the reset<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label className="field">Reset code<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required /></label>
      <label className="field">New password (12 characters minimum)<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <label className="field">Confirm password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      {resetMessage && <p className="error" role="alert">{resetMessage}</p>}
      <button className="btn primary full" disabled={resetting}>{resetting ? 'Updating…' : 'Update password'}</button>
    </form>
  </>;
}
