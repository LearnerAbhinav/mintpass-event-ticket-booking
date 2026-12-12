import { AlertCircle, Loader2, Sparkles, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const DEMO_ACCOUNTS: Array<{
  role: 'user' | 'admin';
  label: string;
  email: string;
  summary: string;
  buttonLabel: string;
}> = [
  {
    role: 'user',
    label: 'Demo User',
    email: 'demo@mintpass.app',
    summary: 'Browse events, book tickets & manage bookings',
    buttonLabel: 'Sign in as User',
  },
  {
    role: 'admin',
    label: 'Demo Admin',
    email: 'demo-admin@mintpass.app',
    summary: 'Create/edit events, add seats & manage inventory',
    buttonLabel: 'Sign in as Admin',
  },
];

/**
 * Modal dialog for email/password sign-in, registration, and 1-click dual-role
 * demo testing (`Demo User` and `Demo Admin`).
 */
export function AuthModal({ initialMode, isOpen, onClose, onSuccess }: AuthModalProps) {
  const { login, loginDemo, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<'user' | 'admin' | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (mode === 'register' && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (mode === 'login' && !password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name.trim(), trimmedEmail, password);
      } else {
        await login(trimmedEmail, password);
      }
      setName('');
      setPassword('');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to connect to the authentication server.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: 'user' | 'admin') => {
    setError(null);
    setDemoLoadingRole(role);
    try {
      await loginDemo(role);
      setName('');
      setPassword('');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to connect to the authentication server.');
      }
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#081d15]/60 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="my-auto w-full max-w-md rounded-2xl border border-[#d4e2d9] bg-white shadow-2xl">
        <div className="flex items-center justify-between rounded-t-2xl bg-[#0f3829] px-6 py-4 text-white">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold tracking-tight">
              {mode === 'login' ? 'Sign in to MintPass' : 'Create your account'}
            </h2>
            <p className="text-xs text-[#b7d6c5]">
              {mode === 'login'
                ? 'Access your bookings or manage upcoming events.'
                : 'Register to reserve tickets for live events.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-[#d9ece1] transition hover:bg-[#194c39]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#dce8e0] bg-[#f3f8f5] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-[#0f3829] text-white shadow-xs'
                  : 'text-[#315544] hover:text-[#0f3829]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-[#0f3829] text-white shadow-xs'
                  : 'text-[#315544] hover:text-[#0f3829]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3.5 py-2.5 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3.5 py-2.5 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3.5 py-2.5 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || demoLoadingRole !== null}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#a3e635] px-4 py-2.5 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 space-y-2.5 rounded-xl border border-[#d6e4db] bg-[#f4f9f6] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0f3829]">
                  <Sparkles className="h-3.5 w-3.5 text-[#3f7a1c]" aria-hidden="true" />
                  Demo Accounts
                </span>
                <span className="text-[11px] font-medium text-[#4e6b5d]">
                  1-click role preview
                </span>
              </div>

              <div className="space-y-2.5">
                {DEMO_ACCOUNTS.map((account) => {
                  const isBusy = demoLoadingRole === account.role;
                  return (
                    <div
                      key={account.role}
                      className="rounded-xl border border-[#d7e5dc] bg-white p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0f3829]">{account.label}</p>
                          <p className="truncate font-mono text-xs font-semibold text-[#1c4635]">
                            {account.email}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#4e6b5d]">{account.summary}</p>
                        </div>
                        <span className="shrink-0 rounded-full border border-[#c7dccf] bg-[#f4f9f6] px-2 py-0.5 text-[11px] font-semibold text-[#23523f]">
                          Role: {account.role}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDemoLogin(account.role)}
                        disabled={submitting || demoLoadingRole !== null}
                        className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold shadow-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          account.role === 'admin'
                            ? 'border border-[#194c39] bg-[#eef6f1] text-[#0f3829] hover:bg-[#e1efe6]'
                            : 'bg-[#0f3829] text-white hover:bg-[#194c39]'
                        }`}
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        {account.buttonLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
