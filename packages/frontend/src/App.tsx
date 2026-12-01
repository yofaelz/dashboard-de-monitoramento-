import { Suspense, lazy, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock3,
  Database,
  Gauge,
  Globe2,
  LoaderCircle,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AuthScreen from './AuthScreen';
import {
  apiRequest,
  ApiError,
  getSocketUrl,
  type Incident,
  type Metric,
  type Service,
  type Summary,
  type User,
} from './api';

const LatencyChart = lazy(() => import('./LatencyChart'));
type Theme = 'dark' | 'light';

const serviceIcons: Record<string, LucideIcon> = {
  'API Gateway': Activity,
  'Aplicação Web': Globe2,
  'Banco de dados': Database,
};

function getInitialTheme(): Theme {
  const savedTheme = window.localStorage.getItem('monitoring-theme');
  return savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
}

function formatTime(dateString: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString));
}

function StatusBadge({ status }: { status: Service['status'] }) {
  const Icon =
    status === 'online' ? CircleCheck : status === 'offline' ? CircleX : Clock3;
  const style =
    status === 'online'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300'
      : status === 'offline'
        ? 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300'
        : 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300';
  const label =
    status === 'online'
      ? 'Online'
      : status === 'offline'
        ? 'Offline'
        : 'Aguardando';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      <Icon aria-hidden="true" size={14} />
      {label}
    </span>
  );
}

function AddServiceDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await apiRequest<{ service: Service }>('/services', {
        method: 'POST',
        body: JSON.stringify({ name, url }),
      });
      onCreated();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível cadastrar o serviço.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="add-service-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
      >
        <h2 className="text-lg font-semibold" id="add-service-title">
          Adicionar serviço
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Informe um endereço público HTTP ou HTTPS para monitorar.
        </p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-sm font-medium">
            Nome do serviço
            <input
              autoFocus
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-950"
              maxLength={80}
              minLength={2}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            URL
            <input
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-950"
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://meusistema.com/health"
              required
              type="url"
              value={url}
            />
          </label>
          {error && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-1">
            <button
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={onClose}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting && (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin"
                  size={16}
                />
              )}
              Adicionar
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [user, setUser] = useState<User | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [events, setEvents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [showAddService, setShowAddService] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(
    null,
  );
  const isDark = theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem('monitoring-theme', theme);
  }, [isDark, theme]);

  useEffect(() => {
    let active = true;
    apiRequest<{ user: User }>('/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
        } else {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Falha ao carregar sessão.',
          );
        }
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function loadDashboard() {
      try {
        const [serviceData, summaryData, metricData, eventData] =
          await Promise.all([
            apiRequest<{ services: Service[] }>('/services'),
            apiRequest<Summary>('/metrics/summary'),
            apiRequest<{ metrics: Metric[] }>('/metrics?hours=24'),
            apiRequest<{ events: Incident[] }>('/events?limit=20'),
          ]);
        if (!active) return;
        setServices(serviceData.services);
        setSummary(summaryData);
        setMetrics(metricData.metrics);
        setEvents(eventData.events);
        setDashboardError(null);
      } catch (error) {
        if (!active) return;
        setDashboardError(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar o dashboard.',
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    const socket = io(getSocketUrl(), { withCredentials: true });
    socket.on('service:update', () => void loadDashboard());
    socket.on('incident:new', () => void loadDashboard());
    socket.on('connect_error', () => {
      setDashboardError(
        'Conexão em tempo real indisponível. O dashboard continuará atualizando periodicamente.',
      );
    });

    void loadDashboard();
    const refreshTimer = window.setInterval(() => {
      void loadDashboard();
    }, 30_000);

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      socket.disconnect();
    };
  }, [refreshVersion, user]);

  async function logOut() {
    setIsLoggingOut(true);
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' });
      setUser(null);
      setServices([]);
      setMetrics([]);
      setEvents([]);
      setSummary(null);
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'Não foi possível sair.',
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  async function deleteService(service: Service) {
    if (
      !window.confirm(
        `Excluir "${service.name}"? As métricas e os incidentes desse serviço também serão removidos.`,
      )
    ) {
      return;
    }

    setDeletingServiceId(service.id);
    setDashboardError(null);
    try {
      await apiRequest<void>(`/services/${service.id}`, { method: 'DELETE' });
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      setDashboardError(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir o serviço.',
      );
    } finally {
      setDeletingServiceId(null);
    }
  }

  if (isCheckingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <LoaderCircle
          aria-label="Carregando"
          className="animate-spin"
          size={28}
        />
      </main>
    );
  }

  if (!user) {
    return (
      <>
        {sessionError && (
          <div className="fixed inset-x-4 top-4 z-10 mx-auto max-w-lg rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            {sessionError}
          </div>
        )}
        <AuthScreen
          onAuthenticated={(authenticatedUser) => {
            setDashboardError(null);
            setIsLoading(true);
            setUser(authenticatedUser);
          }}
        />
      </>
    );
  }

  const metricCards: {
    label: string;
    value: string;
    detail: string;
    icon: LucideIcon;
    iconStyle: string;
    trend?: 'up' | 'down';
  }[] = [
    {
      label: 'Serviços monitorados',
      value: String(summary?.serviceCount ?? 0),
      detail: `${summary?.onlineCount ?? 0} online · ${summary?.offlineCount ?? 0} offline`,
      icon: Server,
      iconStyle: 'bg-sky-50 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300',
    },
    {
      label: 'Tempo de resposta',
      value:
        summary?.averageResponseTimeMs === null ||
        summary?.averageResponseTimeMs === undefined
          ? '—'
          : `${summary.averageResponseTimeMs} ms`,
      detail: 'média da última hora',
      icon: Gauge,
      iconStyle:
        'bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300',
      trend: 'down',
    },
    {
      label: 'Uptime (30 dias)',
      value:
        summary?.uptimePercent === null || summary?.uptimePercent === undefined
          ? '—'
          : `${summary.uptimePercent.toFixed(2)}%`,
      detail: 'calculado com medições reais',
      icon: ShieldCheck,
      iconStyle:
        'bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300',
    },
    {
      label: 'Incidentes ativos',
      value: String(summary?.activeIncidents ?? 0),
      detail: 'serviços indisponíveis',
      icon: CircleAlert,
      iconStyle:
        'bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300',
      trend: 'up',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a className="flex items-center gap-3" href="#overview">
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-950">
              <Activity aria-hidden="true" size={19} strokeWidth={2.5} />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">
              Pulse<span className="text-sky-500">Watch</span>
            </span>
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-7 text-sm font-medium text-slate-500 md:flex dark:text-slate-400"
          >
            <a
              aria-current="page"
              className="text-slate-900 dark:text-white"
              href="#overview"
            >
              Visão geral
            </a>
            <a
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
              href="#services"
            >
              Serviços
            </a>
            <a
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
              href="#events"
            >
              Eventos
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-32 truncate text-xs font-medium text-slate-500 sm:block dark:text-slate-400">
              {user.name}
            </span>
            <button
              aria-label={`Ativar tema ${isDark ? 'claro' : 'escuro'}`}
              className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              onClick={() =>
                setTheme((currentTheme) =>
                  currentTheme === 'dark' ? 'light' : 'dark',
                )
              }
              title={`Ativar tema ${isDark ? 'claro' : 'escuro'}`}
              type="button"
            >
              {isDark ? (
                <Sun aria-hidden="true" size={18} />
              ) : (
                <Moon aria-hidden="true" size={18} />
              )}
            </button>
            <button
              aria-label="Sair da conta"
              className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              disabled={isLoggingOut}
              onClick={() => void logOut()}
              title="Sair"
              type="button"
            >
              {isLoggingOut ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin"
                  size={17}
                />
              ) : (
                <LogOut aria-hidden="true" size={17} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main
        className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
        id="overview"
      >
        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-sky-600 uppercase dark:text-sky-400">
              Monitoramento / Visão geral
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Visão geral
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Acompanhe a saúde e o desempenho dos seus serviços.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {summary && summary.offlineCount > 0 && (
              <div className="flex w-fit items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
                <CircleAlert aria-hidden="true" size={16} />
                {summary.offlineCount} serviço
                {summary.offlineCount === 1 ? '' : 's'} precisa
                {summary.offlineCount === 1 ? '' : 'm'} de atenção
              </div>
            )}
            <button
              aria-label="Atualizar dados"
              className="flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={() => {
                setIsLoading(true);
                setRefreshVersion((version) => version + 1);
              }}
              title="Atualizar dados"
              type="button"
            >
              <RefreshCw aria-hidden="true" size={17} />
            </button>
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
              onClick={() => setShowAddService(true)}
              type="button"
            >
              <Plus aria-hidden="true" size={17} />
              Adicionar serviço
            </button>
          </div>
        </section>

        {dashboardError && (
          <div
            className="flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200"
            role="alert"
          >
            <span>{dashboardError}</span>
            <button
              aria-label="Tentar atualizar"
              className="shrink-0 rounded-lg p-1.5 hover:bg-amber-100 dark:hover:bg-amber-400/10"
              onClick={() => setRefreshVersion((version) => version + 1)}
              type="button"
            >
              <RefreshCw aria-hidden="true" size={16} />
            </button>
          </div>
        )}

        <section
          aria-label="Indicadores gerais"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {metricCards.map((metric) => {
            const Icon = metric.icon;
            const TrendIcon =
              metric.trend === 'down' ? ArrowDownRight : ArrowUpRight;

            return (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
                key={metric.label}
              >
                <div className="flex items-start justify-between">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {metric.label}
                  </p>
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ${metric.iconStyle}`}
                  >
                    <Icon aria-hidden="true" size={19} />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-bold tracking-tight">
                  {isLoading ? '—' : metric.value}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {metric.trend && (
                    <TrendIcon
                      aria-hidden="true"
                      className={
                        metric.trend === 'down'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                      size={15}
                    />
                  )}
                  {metric.detail}
                </p>
              </article>
            );
          })}
        </section>

        <section className="grid gap-5 xl:grid-cols-5">
          <article
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6 xl:col-span-2 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
            id="services"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Seus serviços</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Status atual dos endpoints
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {summary?.onlineCount ?? 0} de {summary?.serviceCount ?? 0}{' '}
                online
              </span>
            </div>

            {isLoading && services.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Carregando serviços...
              </p>
            ) : services.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700">
                <Server
                  aria-hidden="true"
                  className="mx-auto text-slate-400"
                  size={25}
                />
                <p className="mt-3 text-sm font-medium">
                  Nenhum serviço cadastrado
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Adicione uma URL pública para iniciar o monitoramento.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {services.map((service) => {
                  const Icon = serviceIcons[service.name] ?? Server;
                  return (
                    <li
                      className="flex items-center gap-3 py-4 first:pt-0 last:pb-0"
                      key={service.id}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Icon aria-hidden="true" size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {service.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {service.url}
                        </p>
                      </div>
                      <div className="hidden text-right sm:block">
                        <p className="text-sm font-semibold">
                          {service.responseTimeMs === null
                            ? '—'
                            : `${service.responseTimeMs} ms`}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {service.lastCheckedAt
                            ? formatTime(service.lastCheckedAt)
                            : 'aguardando'}
                        </p>
                      </div>
                      <StatusBadge status={service.status} />
                      <button
                        aria-label={`Excluir ${service.name}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-400/10 dark:hover:text-red-300"
                        disabled={deletingServiceId === service.id}
                        onClick={() => void deleteService(service)}
                        title={`Excluir ${service.name}`}
                        type="button"
                      >
                        {deletingServiceId === service.id ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="animate-spin"
                            size={16}
                          />
                        ) : (
                          <Trash2 aria-hidden="true" size={16} />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6 xl:col-span-3 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">Latência ao longo do dia</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Média do tempo de resposta em milissegundos
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Clock3 aria-hidden="true" size={14} />
                Últimas 24 horas
              </span>
            </div>

            <div
              aria-label="Gráfico de latência média das últimas 24 horas"
              className="h-[280px] w-full pt-4"
              role="img"
            >
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                    Carregando gráfico...
                  </div>
                }
              >
                <LatencyChart isDark={isDark} metrics={metrics} />
              </Suspense>
            </div>
          </article>
        </section>

        <section
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
          id="events"
        >
          <div className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6">
            <div>
              <h2 className="font-semibold">Incidentes recentes</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Serviços que ficaram indisponíveis e suas recuperações
              </p>
            </div>
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:flex dark:text-slate-400">
              <Clock3 aria-hidden="true" size={14} />
              Últimos 30 dias
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-y border-slate-100 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6" scope="col">
                    Serviço
                  </th>
                  <th className="px-5 py-3.5" scope="col">
                    Evento
                  </th>
                  <th className="px-5 py-3.5" scope="col">
                    Horário
                  </th>
                  <th className="px-5 py-3.5 sm:px-6" scope="col">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.map((event) => (
                  <tr
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    key={event.id}
                  >
                    <th
                      className="whitespace-nowrap px-5 py-4 font-medium sm:px-6"
                      scope="row"
                    >
                      {event.serviceName}
                    </th>
                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      {event.message}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {formatTime(event.startedAt)}
                    </td>
                    <td className="px-5 py-4 sm:px-6">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          event.status === 'incident'
                            ? 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300'
                        }`}
                      >
                        {event.status === 'incident'
                          ? 'Incidente'
                          : 'Resolvido'}
                      </span>
                    </td>
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr>
                    <td
                      className="px-5 py-8 text-center text-sm text-slate-500 sm:px-6 dark:text-slate-400"
                      colSpan={4}
                    >
                      {isLoading
                        ? 'Carregando eventos...'
                        : 'Nenhum incidente registrado.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:px-6">
            Atualização automática a cada 30 segundos e em tempo real via
            WebSocket
          </p>
        </section>

        <footer className="flex flex-col items-center justify-between gap-2 pb-2 text-xs text-slate-400 sm:flex-row dark:text-slate-500">
          <span>PulseWatch · Dashboard de Monitoramento</span>
          <span>Monitoramento periódico de endpoints públicos</span>
        </footer>
      </main>

      {showAddService && (
        <AddServiceDialog
          onClose={() => setShowAddService(false)}
          onCreated={() => {
            setShowAddService(false);
            setRefreshVersion((version) => version + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
