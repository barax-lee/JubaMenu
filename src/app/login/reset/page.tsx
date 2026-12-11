import Link from 'next/link';
import { Brand } from '@/components/shared';
import { isStaffAuthConfigured } from '@/lib/supabase';
import { RecoveryForms } from '../forms';

export default function ResetPage() {
  return <div className="wrap">
    <header className="topbar"><Brand /></header>
    <main id="main" className="panel auth">
      <h1 className="!text-4xl">Reset password</h1>
      {isStaffAuthConfigured()
        ? <RecoveryForms />
        : <p className="notice">Password reset requires a configured Supabase environment.</p>}
      <p className="mt-4"><Link href="/login" className="underline">Back to sign-in</Link></p>
    </main>
  </div>;
}
