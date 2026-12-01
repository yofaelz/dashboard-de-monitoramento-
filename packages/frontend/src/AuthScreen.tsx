import { useState, type FormEvent } from 'react';
import { Activity, LoaderCircle } from 'lucide-react';
import { apiRequest, type User } from './api';

type AuthScreenProps = {
  onAuthenticated: (user: User) => void;
};

function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = await apiRequest<{ user: User }>(path, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'login' ? { email, password } : { name, email, password },
        ),
      });
      onAuthenticated(payload.user);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível autenticar.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-9 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-950">
            <Activity aria-hidden="true" size={22} strokeWidth={2.5} />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Pulse<span className="text-sky-500">Watch</span>
          </span>
        </div>

        <p className="text-xs font-semibold tracking-[0.16em] text-sky-600 uppercase dark:text-sky-400">
          Monitoramento de serviços
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {mode === 'login'
            ? 'Entre para acompanhar a saúde dos seus serviços.'
            : 'Cadastre-se para começar a monitorar seus serviços.'}
        </p>

        <form className="mt-7 space-y-4" onSubmit={submit}>
          {mode === 'register' && (
            <label className="block space-y-1.5 text-sm font-medium">
              Nome
              <input
                autoComplete="name"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-950"
                maxLength={80}
                minLength={2}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label className="block space-y-1.5 text-sm font-medium">
            E-mail
            <input
              autoComplete="email"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-950"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Senha
            <input
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-950"
              minLength={mode === 'register' ? 12 : 1}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            {mode === 'register' && (
              <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                Use pelo menos 12 caracteres.
              </span>
            )}
          </label>

          {error && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting && (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin"
                size={17}
              />
            )}
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          {mode === 'login' ? 'Ainda não tem uma conta?' : 'Já tem uma conta?'}{' '}
          <button
            className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-400"
            onClick={() => {
              setMode((currentMode) =>
                currentMode === 'login' ? 'register' : 'login',
              );
              setError(null);
            }}
            type="button"
          >
            {mode === 'login' ? 'Cadastre-se' : 'Entrar'}
          </button>
        </p>
      </section>
    </main>
  );
}

export default AuthScreen;
