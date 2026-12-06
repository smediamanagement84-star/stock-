import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export function AuthScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Could not sign in with Google. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 sm:p-10">
      <header className="max-w-5xl w-full mx-auto">
        <span className="text-lg font-bold tracking-tight text-slate-900 font-[var(--font-display)]">
          StockBook
        </span>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
            Simple live stock register for your dealership.
          </h1>
          <p className="mt-4 text-base text-slate-600 max-w-lg leading-relaxed">
            Track everything in inventory, price per unit, pending orders, automatic stock deductions when items go out, and returns in one clean sheet.
          </p>

          <dl className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm">
            <div>
              <dt className="font-semibold text-slate-900">Inventory</dt>
              <dd className="mt-1 text-slate-500">Live qty &amp; unit price</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">Orders</dt>
              <dd className="mt-1 text-slate-500">One-click receive</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">Stock Out</dt>
              <dd className="mt-1 text-slate-500">Auto stock update</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">Returns</dt>
              <dd className="mt-1 text-slate-500">Restock or damaged</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-lg p-8">
            <h2 className="text-lg font-semibold text-slate-900">Sign in to your ledger</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Use the same Google account on your phone or desk computer to keep stock synced live.
            </p>

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="mt-6 w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.72 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.5s4.01 9.3 8.97 9.3c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.17-1.48l.74-.45z"
                />
              </svg>
              {signingIn ? 'Signing in...' : 'Continue with Google'}
            </button>

            {error && (
              <p className="mt-3 text-xs text-red-600" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-400">
        StockBook · Real-time dealership stock tracking
      </footer>
    </div>
  );
}
