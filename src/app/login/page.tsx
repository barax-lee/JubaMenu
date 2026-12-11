import Link from 'next/link';
import { Brand } from '@/components/shared';
import { isStaffAuthConfigured } from '@/lib/supabase';
import { SignInForm } from './forms';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; expired?: string }> }) {
  const { reset, expired } = await searchParams;
  const available = isStaffAuthConfigured();

  return <div className="wrap">
    <header className="topbar"><Brand /></header>
    <main id="main" className="panel auth">
      <h1 className="!text-4xl">Staff sign-in</h1>
      {reset === '1' && <p className="notice" role="status">Password updated. Sign in with your new password.</p>}
      {expired === '1' && <p className="notice" role="status">Your session ended. Sign in again to continue.</p>}
      {available ? <>
        <SignInForm />
        <p className="mt-4"><Link href="/login/reset" className="underline">Forgot your password?</Link></p>
      </> : <p className="notice">Staff sign-in requires a configured Supabase environment.</p>}
      <p className="muted">Ask your restaurant administrator for staff access.</p>
    </main>
  </div>;
}
