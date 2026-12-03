import * as React from 'react';
import {
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Download,
  Trash2,
  Copy,
  Send,
  Sparkles,
  XCircle,
  ExternalLink,
  CheckCircle2,
  LayoutList,
  PlusSquare,
  ArrowRight,
  LogOut,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { PasteButton } from '@/components/ui/PasteButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Language } from '@/i18n/translations';
import {
  api,
  type CardInfo,
  type ServicePlan,
  type ServiceSettings,
  type TaskItem,
  type TaskProgressStep,
  type QueueActivityData,
} from '@/lib/api';
import { parseQuickAccounts } from '@/lib/accountParser';
import {
  localizePlanName,
  localizeStatusText,
  localizeStepLabel,
  localizeUpstreamMessage,
} from '@/lib/localize';
import { QueueActivityHeatmap } from '@/components/dashboard/QueueActivityHeatmap';
import { RechargeModal } from '@/components/modals/RechargeModal';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { cn } from '@/lib/utils';

interface HomePageProps {
  settings: ServiceSettings;
}

interface AccountRow {
  id: string;
  email: string;
  password: string;
  twofa_key: string;
}

type WorkspaceTab = 'tasks' | 'create';

const CARD_STORAGE_KEY = 'pho_active_card_key';
const CARD_INFO_STORAGE_KEY = 'pho_cached_card_info';

function createEmptyRow(): AccountRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: '',
    password: '',
    twofa_key: '',
  };
}

function getStatusBadgeVariant(
  status: string
): 'lime' | 'yellow' | 'red' | 'cyan' | 'neutral' {
  if (status === 'done' || status === 'success' || status === 'bind_success') {
    return 'lime';
  }
  if (status === 'running') return 'cyan';
  if (status === 'queued' || status === 'pending') return 'yellow';
  if (status === 'bind_failed' || status === 'failed' || status === 'daohao') {
    return 'red';
  }
  return 'neutral';
}

function isFailureStatus(status: string): boolean {
  return ['failed', 'bind_failed', 'daohao'].includes(status);
}

function formatQuotaFromUnits(units: number): string {
  return (units / 2).toFixed(1);
}

function formatTaskTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const dd = d.getDate();
  const mo = d.getMonth() + 1;
  const yy = String(d.getFullYear()).slice(-2);
  return `${hh}:${mm}:${ss} ${dd}/${mo}/${yy}`;
}

function isTerminalStatus(status: string): boolean {
  return [
    'done',
    'success',
    'bind_success',
    'failed',
    'bind_failed',
    'daohao',
    'cancelled',
  ].includes(status);
}

function summarizeTimeline(steps: TaskProgressStep[], lang: Language): string {
  if (steps.length === 0) return '';
  const doneCount = steps.filter((s) => s.state === 'done').length;
  const activeStep = steps.find((s) => s.state === 'active');
  const failedStep = steps.find(
    (s) => s.state === 'failed' || s.state === 'cancelled'
  );

  if (activeStep) {
    const idx = steps.indexOf(activeStep) + 1;
    return `${idx}/${steps.length} · ${localizeStepLabel(activeStep, lang)}`;
  }
  if (failedStep) {
    const idx = steps.indexOf(failedStep) + 1;
    return `${idx}/${steps.length} · ${localizeStepLabel(failedStep, lang)}`;
  }
  if (doneCount === steps.length) {
    return `${doneCount}/${steps.length} · ${localizeStepLabel(
      steps[steps.length - 1],
      lang
    )}`;
  }
  return `${doneCount}/${steps.length}`;
}

export function HomePage({ settings }: HomePageProps) {
  const { lang, t } = useLanguage();
  const { pushToast } = useToast();

  // Screen 1 vs Screen 2 state
  const [cdkInput, setCdkInput] = React.useState(
    () => localStorage.getItem(CARD_STORAGE_KEY) || ''
  );
  const [activeCardKey, setActiveCardKey] = React.useState<string | null>(null);
  const [cardInfo, setCardInfo] = React.useState<CardInfo | null>(null);
  const [verifying, setVerifying] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [tasksLoading, setTasksLoading] = React.useState(false);

  // Sidebar workspace tab
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>('tasks');
  const [expandedTaskIds, setExpandedTaskIds] = React.useState<Record<string, boolean>>({});

  // Dashboard form state
  const [plans, setPlans] = React.useState<ServicePlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = React.useState('');
  const [serviceType, setServiceType] = React.useState<'link_only' | 'subscribe'>(
    'subscribe'
  );
  const [quickText, setQuickText] = React.useState('');
  const [rows, setRows] = React.useState<AccountRow[]>([createEmptyRow()]);
  const [duplicateNotice, setDuplicateNotice] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  // Tasks & Heatmap state
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [totalTaskCount, setTotalTaskCount] = React.useState(0);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [queueActivity, setQueueActivity] = React.useState<QueueActivityData | null>(
    null
  );

  const pageRef = React.useRef(page);
  const searchQueryRef = React.useRef(searchQuery);
  const cdkInputRef = React.useRef<HTMLInputElement | null>(null);
  const loadSeqRef = React.useRef(0);
  const prevLoadedCardRef = React.useRef<string | null>(null);
  pageRef.current = page;
  searchQueryRef.current = searchQuery;

  // Modals
  const [rechargeOpen, setRechargeOpen] = React.useState(false);
  const [pendingCancelTask, setPendingCancelTask] = React.useState<TaskItem | null>(
    null
  );
  const [changeCardConfirmOpen, setChangeCardConfirmOpen] = React.useState(false);

  const quickStats = React.useMemo(() => parseQuickAccounts(quickText), [quickText]);

  React.useEffect(() => {
    if (
      !settings.enable_link_only &&
      serviceType === 'link_only' &&
      settings.enable_subscribe
    ) {
      setServiceType('subscribe');
    } else if (
      !settings.enable_subscribe &&
      serviceType === 'subscribe' &&
      settings.enable_link_only
    ) {
      setServiceType('link_only');
    }
  }, [settings.enable_link_only, settings.enable_subscribe, serviceType]);

  const loadDashboardData = React.useCallback(
    async (
      cardKey: string,
      currentPage = 1,
      q = '',
      options?: { silent?: boolean; minDelayMs?: number }
    ) => {
      const seq = ++loadSeqRef.current;
      const silent = Boolean(options?.silent);
      if (!silent) {
        setTasksLoading(true);
      }
      try {
        const minDelay = options?.minDelayMs
          ? new Promise((resolve) => setTimeout(resolve, options.minDelayMs))
          : Promise.resolve();
        const [tasksRes, activityRes] = await Promise.all([
          api.listTasks(cardKey, currentPage, q, 8),
          api.getQueueActivity(),
          minDelay,
        ]);
        if (seq !== loadSeqRef.current) return;
        setTasks(tasksRes.tasks);
        setTotalTaskCount(tasksRes.pagination.total);
        setPage(tasksRes.pagination.page);
        setTotalPages(tasksRes.pagination.total_pages);
        setQueueActivity(activityRes);
      } finally {
        if (!silent && seq === loadSeqRef.current) {
          setTasksLoading(false);
        }
      }
    },
    []
  );

  // Initial plans + auto-restore card session
  React.useEffect(() => {
    api
      .getPlans()
      .then((res) => {
        setPlans(res.plans);
        if (res.plans.length > 0) {
          setSelectedPlanId((prev) => prev || String(res.plans[0].id));
        }
      })
      .catch(() => {});

    const saved = localStorage.getItem(CARD_STORAGE_KEY);
    if (saved) {
      const normalized = saved.trim().toUpperCase();
      const cachedRaw = localStorage.getItem(CARD_INFO_STORAGE_KEY);
      if (cachedRaw) {
        try {
          const cached = JSON.parse(cachedRaw) as CardInfo;
          setTasksLoading(true);
          setActiveTab(cached.remaining_quota_units > 0 ? 'create' : 'tasks');
          setActiveCardKey(normalized);
          setCardInfo(cached);
        } catch {
          // ignore corrupted cache
        }
      }

      setVerifying(!cachedRaw);
      api
        .verifyCard(normalized)
        .then((info) => {
          localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
          if (!cachedRaw) {
            setTasksLoading(true);
            setActiveTab(info.remaining_quota_units > 0 ? 'create' : 'tasks');
          }
          setActiveCardKey(normalized);
          setCardInfo(info);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : '';
          const isTransient = msg.includes('Gioi han') || msg.includes('429') || msg.includes('502');
          if (!isTransient && !cachedRaw) {
            localStorage.removeItem(CARD_STORAGE_KEY);
            localStorage.removeItem(CARD_INFO_STORAGE_KEY);
          }
        })
        .finally(() => setVerifying(false));
    }
  }, []);

  // Reload tasks when card, search, or page changes
  React.useEffect(() => {
    if (!activeCardKey) {
      prevLoadedCardRef.current = null;
      return;
    }
    const isCardTransition = prevLoadedCardRef.current !== activeCardKey;
    prevLoadedCardRef.current = activeCardKey;
    loadDashboardData(activeCardKey, page, searchQuery, {
      minDelayMs: isCardTransition ? 320 : 0,
    }).catch(() => {});
  }, [activeCardKey, page, searchQuery, loadDashboardData]);

  // Poll / stream active tasks while any task is non-terminal
  const activeTaskIdsKey = React.useMemo(
    () =>
      tasks
        .filter((item) => !isTerminalStatus(item.status))
        .map((item) => item.task_id)
        .join(','),
    [tasks]
  );

  React.useEffect(() => {
    if (!activeCardKey || !activeTaskIdsKey) return;
    const taskIds = activeTaskIdsKey.split(',').filter(Boolean);
    const controller = new AbortController();
    let stopped = false;

    const startStream = async () => {
      try {
        const resp = await fetch('/api/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({ card_key: activeCardKey, task_ids: taskIds }),
          signal: controller.signal,
        });
        if (!resp.ok || !resp.body) return;

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(5).trim());
              if (payload?.task_id) {
                setTasks((prev) =>
                  prev.map((item) =>
                    item.task_id === payload.task_id
                      ? { ...item, ...payload }
                      : item
                  )
                );
                if (isTerminalStatus(payload.status)) {
                  api.verifyCard(activeCardKey).then(setCardInfo).catch(() => {});
                  api.getQueueActivity().then(setQueueActivity).catch(() => {});
                }
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        // stream aborted or closed
      }
    };

    startStream();

    const fallbackTimer = setInterval(() => {
      loadDashboardData(
        activeCardKey,
        pageRef.current,
        searchQueryRef.current,
        { silent: true }
      ).catch(() => {});
    }, 8000);

    return () => {
      stopped = true;
      controller.abort();
      clearInterval(fallbackTimer);
    };
  }, [activeCardKey, activeTaskIdsKey, loadDashboardData]);

  const handleVerifyCard = async (e?: React.FormEvent, overrideKey?: string) => {
    e?.preventDefault();
    const key = (overrideKey ?? cdkInput).trim().toUpperCase();
    if (!key) return;
    setVerifying(true);
    try {
      const info = await api.verifyCard(key);
      localStorage.setItem(CARD_STORAGE_KEY, key);
      localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
      setTasksLoading(true);
      setTasks([]);
      setTotalTaskCount(0);
      setQueueActivity(null);
      setSearchQuery('');
      setPage(1);
      setCdkInput(key);
      setActiveTab(info.remaining_quota_units > 0 ? 'create' : 'tasks');
      setActiveCardKey(key);
      setCardInfo(info);
      pushToast(
        info.is_used_up
          ? localizeUpstreamMessage(info.message, lang) ||
              `${info.masked_key} (0 / ${info.total_quota})`
          : `${t('verify_card')}: ${info.masked_key}`,
        info.is_used_up ? 'info' : 'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('verify_failed'),
        'error'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleChangeCard = () => {
    loadSeqRef.current += 1;
    localStorage.removeItem(CARD_STORAGE_KEY);
    localStorage.removeItem(CARD_INFO_STORAGE_KEY);
    setTasksLoading(false);
    setActiveCardKey(null);
    setCardInfo(null);
    setTasks([]);
    setTotalTaskCount(0);
    setQueueActivity(null);
    setSearchQuery('');
    setPage(1);
  };

  const handleRefreshQuota = async () => {
    if (!activeCardKey || refreshing) return;
    setRefreshing(true);
    try {
      const minDelay = new Promise((resolve) => setTimeout(resolve, 450));
      const [verifyRes, dashRes] = await Promise.allSettled([
        api.verifyCard(activeCardKey),
        loadDashboardData(activeCardKey, page, searchQuery, { silent: true }),
        minDelay,
      ]);

      if (verifyRes.status === 'fulfilled') {
        setCardInfo(verifyRes.value);
      }
      if (dashRes.status === 'rejected') {
        throw dashRes.reason;
      }
      pushToast(t('refresh'), 'info');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('refresh_failed'),
        'error'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleSplitQuickAccounts = () => {
    if (quickStats.accounts.length === 0) {
      pushToast(t('account_list'), 'error');
      return;
    }
    setRows(
      quickStats.accounts.map((acc) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ...acc,
      }))
    );
    if (quickStats.duplicateCount > 0) {
      setDuplicateNotice(
        t('duplicate_skipped', {
          count: quickStats.duplicateCount,
          emails: quickStats.duplicateEmails.join(', '),
        })
      );
    } else {
      setDuplicateNotice('');
    }
    pushToast(
      t('quick_accounts_ready', { count: quickStats.validCount }),
      'success'
    );
  };

  const handleSubmitTasks = async () => {
    if (!activeCardKey) return;

    let candidateRows = rows.filter((r) => r.email.trim() || r.password.trim());
    if (candidateRows.length === 0 && quickStats.accounts.length > 0) {
      candidateRows = quickStats.accounts.map((a) => ({
        id: `${Math.random()}`,
        ...a,
      }));
      setRows(candidateRows);
    }

    if (candidateRows.length === 0) {
      pushToast(t('no_tasks_desc'), 'error');
      return;
    }

    const accountsText = candidateRows
      .map((r) =>
        [r.email.trim(), r.password.trim(), r.twofa_key.trim()]
          .filter((part, idx) => idx < 2 || part !== '')
          .join('|')
      )
      .join('\n');

    setSubmitting(true);
    try {
      const planNumeric = Number(selectedPlanId);
      const res = await api.submitTasks({
        card_key: activeCardKey,
        service_type: serviceType,
        plan_id: selectedPlanId
          ? Number.isFinite(planNumeric)
            ? planNumeric
            : selectedPlanId
          : undefined,
        accounts_text: accountsText,
      });

      const refreshed = await api.verifyCard(activeCardKey);
      setCardInfo(refreshed);
      setPage(1);
      await loadDashboardData(activeCardKey, 1, searchQuery, { silent: true });

      const submittedCount = res.submitted?.length ?? 0;
      const failedCount = res.failed?.length ?? 0;
      if (submittedCount > 0) {
        setQuickText('');
        setRows([createEmptyRow()]);
        setDuplicateNotice('');
        setActiveTab('tasks');
        pushToast(
          failedCount
            ? t('submitted_tasks_partial_toast', {
                count: submittedCount,
                failed: failedCount,
              })
            : t('submitted_tasks_toast', { count: submittedCount }),
          'success'
        );
      } else {
        pushToast(
          localizeUpstreamMessage(
            res.failed?.[0]?.reason ||
              res.failed?.[0]?.message ||
              res.message,
            lang
          ) || t('no_tasks_submitted'),
          'error'
        );
      }
    } catch (err) {
      pushToast(
        err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('submit_failed'),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAccount = async (accountId: string) => {
    if (!activeCardKey || !accountId) return;
    try {
      const res = await api.cancelAccount(activeCardKey, accountId);
      const refreshed = await api.verifyCard(activeCardKey);
      setCardInfo(refreshed);
      await loadDashboardData(activeCardKey, page, searchQuery, { silent: true });
      pushToast(
        localizeUpstreamMessage(res.message, lang) || t('cancelled_task_toast'),
        'info'
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('cancel_failed'),
        'error'
      );
    }
  };

  const handleExportAll = async () => {
    if (!activeCardKey) return;
    try {
      const res = await api.exportByCard(activeCardKey, searchQuery);
      const items = res.accounts || [];
      if (items.length === 0) {
        pushToast(t('no_tasks'), 'info');
        return;
      }
      const text = items
        .map((i) => `${i.email || ''}\t${i.result_link || ''}`)
        .join('\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ket_qua_link.txt';
      a.click();
      URL.revokeObjectURL(url);
      pushToast(
        t('exported_links_toast', { count: items.length }),
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('export_failed'),
        'error'
      );
    }
  };

  const handleCopy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    pushToast(t('copied'), 'success');
  };

  const currentPlan = plans.find((p) => String(p.id) === selectedPlanId);
  const linkPriceText = currentPlan?.link_quota
    ? t('quota_per_account', { quota: currentPlan.link_quota })
    : t('link_only_price');
  const subPriceText = currentPlan?.subscribe_quota
    ? t('quota_per_account', { quota: currentPlan.subscribe_quota })
    : t('full_sub_price');

  // ===== SCREEN 1: HERO 2-COLUMN SPLIT =====
  if (!activeCardKey || !cardInfo) {
    const heroSteps = [
      { num: '01', text: t('hero_step1'), bg: 'bg-nb-yellow' },
      { num: '02', text: t('hero_step2'), bg: 'bg-nb-coral' },
      { num: '03', text: t('hero_step3'), bg: 'bg-nb-lime' },
    ];

    return (
      <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-3 py-5 sm:px-6 sm:py-10">
        <div className="grid w-full grid-cols-1 items-stretch gap-4 sm:gap-6 lg:grid-cols-12">
          <Card className="order-2 flex flex-col justify-between overflow-hidden bg-white lg:order-1 lg:col-span-7">
            <div className="space-y-3 p-4 sm:space-y-4 sm:p-8">
              <Badge variant="yellow" className="px-2.5 py-0.5 font-mono text-[11px] sm:px-3 sm:py-1 sm:text-xs">
                {t('hero_badge')}
              </Badge>
              <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
                {t('hero_title')}
              </h1>
              <p className="max-w-xl text-sm font-medium leading-relaxed text-neutral-700 sm:text-base">
                {t('hero_desc')}
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y-2 divide-black border-t-2 border-black bg-background sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
              {heroSteps.map((step) => (
                <div
                  key={step.num}
                  className="flex items-center gap-3 p-3.5 sm:flex-col sm:items-start sm:justify-between sm:gap-2.5 sm:p-4"
                >
                  <span
                    className={cn(
                      'inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-[4px] border-2 border-black font-mono text-xs font-bold',
                      step.bg
                    )}
                  >
                    {step.num}
                  </span>
                  <p className="text-xs font-bold leading-snug">{step.text}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="order-1 flex flex-col overflow-hidden bg-white lg:order-2 lg:col-span-5">
            <div className="flex items-center justify-between border-b-2 border-black bg-nb-yellow px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-[5px] border-2 border-black bg-white sm:h-9 sm:w-9">
                  <KeyRound className="h-4 w-4" />
                </span>
                <h2 className="text-base font-bold sm:text-lg">{t('enter_cdk')}</h2>
              </div>
              <Badge variant="neutral" className="font-mono text-[11px]">
                CDK
              </Badge>
            </div>

            <form
              onSubmit={handleVerifyCard}
              className="flex flex-1 flex-col justify-center space-y-4 p-4 sm:p-6"
            >
              <div className="space-y-2">
                <label
                  htmlFor="cdkInput"
                  className="block text-xs font-bold uppercase tracking-wider text-neutral-700"
                >
                  {t('card_key')}
                </label>
                <div className="relative">
                  <Input
                    ref={cdkInputRef}
                    id="cdkInput"
                    value={cdkInput}
                    onChange={(e) => setCdkInput(e.target.value)}
                    placeholder={t('cdk_placeholder')}
                    className="h-12 pr-12 font-mono text-sm uppercase"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
                    <PasteButton
                      size="md"
                      onPaste={(text) => {
                        setCdkInput(text.trim().toUpperCase());
                        cdkInputRef.current?.focus();
                      }}
                      className="pointer-events-auto"
                    />
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                variant="default"
                size="lg"
                disabled={verifying || !cdkInput.trim()}
                className="w-full justify-between px-5"
              >
                <span>{verifying ? t('verifying') : t('verify_card')}</span>
                <ArrowRight className="h-5 w-5" />
              </Button>
            </form>

            <div className="border-t-2 border-black bg-background px-4 py-3 text-xs font-medium text-neutral-800 sm:px-6">
              {t('enter_to_start')}
            </div>
          </Card>
        </div>
      </main>
    );
  }

  const isDashboardLoading = refreshing || tasksLoading;

  const quotaPct =
    cardInfo.total_quota_units > 0
      ? Math.min(
          100,
          Math.round(
            (cardInfo.remaining_quota_units / cardInfo.total_quota_units) * 100
          )
        )
      : 0;

  // ===== SCREEN 2: CLEAN SIDEBAR + SINGLE FOCUSED WORKSPACE =====
  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        {/* LEFT SIDEBAR: Single unified flat panel separated by 2px lines */}
        <aside className="lg:sticky lg:top-20 lg:col-span-3">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-nb-yellow px-3.5 py-2.5 sm:px-4">
              <span className="truncate font-mono text-xs font-bold sm:text-sm">
                {cardInfo.masked_key}
              </span>
              <button
                type="button"
                onClick={() => setChangeCardConfirmOpen(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border-2 border-black bg-white px-2 py-0.5 text-[11px] font-bold shadow-[2px_2px_0px_0px_#000] transition-all hover:bg-nb-coral active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                <span>{t('change_card')}</span>
              </button>
            </div>

            <div className="space-y-3 p-3.5 sm:space-y-3.5 sm:p-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold uppercase text-neutral-600">
                    {t('remaining_quota')}
                  </span>
                  {refreshing ? (
                    <Skeleton className="h-6 w-14" />
                  ) : (
                    <span className="font-mono text-lg font-bold sm:text-xl">
                      {cardInfo.remaining_quota}{' '}
                      <span className="text-xs font-bold text-neutral-600">
                        / {cardInfo.total_quota}
                      </span>
                    </span>
                  )}
                </div>
                {refreshing ? (
                  <Skeleton className="h-2.5 w-full" />
                ) : (
                  <div className="h-2.5 w-full overflow-hidden rounded-[4px] border-2 border-black bg-background">
                    <div
                      className={cn(
                        'h-full transition-all',
                        quotaPct > 0 ? 'bg-nb-lime' : 'bg-nb-red'
                      )}
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="yellow"
                  size="sm"
                  onClick={() => setRechargeOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('recharge')}</span>
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={refreshing}
                  onClick={handleRefreshQuota}
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
                  <span>{t('refresh')}</span>
                </Button>
              </div>
            </div>

            {/* 2-Tab View Switcher integrated cleanly via divider lines */}
            <div className="grid grid-cols-2 divide-x-2 divide-black border-t-2 border-black lg:grid-cols-1 lg:divide-x-0 lg:divide-y-2">
              {[
                {
                  id: 'tasks' as WorkspaceTab,
                  label: t('nav_tasks'),
                  icon: LayoutList,
                  badge: totalTaskCount,
                  activeBg: 'bg-nb-lime',
                },
                {
                  id: 'create' as WorkspaceTab,
                  label: t('nav_create'),
                  icon: PlusSquare,
                  activeBg: 'bg-nb-coral',
                },
              ].map(({ id, label, icon: Icon, badge, activeBg }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-1.5 px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer sm:px-4 sm:py-3 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black',
                      isActive ? activeBg : 'bg-white hover:bg-nb-yellow/40'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {badge !== undefined &&
                      (isDashboardLoading ? (
                        <Skeleton className="h-4 w-7 shrink-0" />
                      ) : (
                        <Badge
                          variant="neutral"
                          className="shrink-0 px-1.5 py-0 font-mono text-[10px] sm:px-2 sm:text-[11px]"
                        >
                          {badge}
                        </Badge>
                      ))}
                  </button>
                );
              })}
            </div>
          </Card>
        </aside>

        {/* RIGHT WORKSPACE */}
        <section className="min-w-0 lg:col-span-9">
          {activeTab === 'tasks' ? (
            <Card className="flex flex-col overflow-hidden">
              <CardHeader className="flex flex-col gap-3 border-b-2 border-black bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex items-center gap-2.5">
                  <CardTitle className="text-lg sm:text-xl">{t('my_tasks')}</CardTitle>
                  {isDashboardLoading ? (
                    <Skeleton className="h-6 w-9" />
                  ) : (
                    <Badge variant="yellow" className="font-mono">
                      {totalTaskCount}
                    </Badge>
                  )}
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={t('search_account')}
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={handleExportAll}
                    className="h-9 shrink-0 px-3"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t('export_all')}</span>
                  </Button>
                </div>
              </CardHeader>

              <QueueActivityHeatmap data={queueActivity} loading={isDashboardLoading} />

              <div className="flex flex-1 flex-col">
                {isDashboardLoading ? (
                  <div
                    className="divide-y-2 divide-black"
                    aria-busy="true"
                    aria-label={t('loading_tasks_aria')}
                  >
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={idx} className="p-3.5 sm:px-5 sm:py-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Skeleton className="h-4 w-44 sm:w-56" />
                            <Skeleton className="h-5 w-20" />
                          </div>
                          <Skeleton className="h-7 w-7" />
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                          <div className="flex w-full items-center gap-1 sm:flex-1">
                            {Array.from({ length: 11 }).map((__, segIdx) => (
                              <Skeleton key={segIdx} className="h-2.5 flex-1 rounded-[2px]" />
                            ))}
                          </div>
                          <div className="flex items-center justify-between gap-2 sm:justify-end">
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-5 w-14" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : tasks.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center bg-background/60 px-6 py-14 text-center">
                    <CheckCircle2 className="mb-3 h-10 w-10 text-neutral-700" />
                    <p className="text-base font-bold">{t('no_tasks')}</p>
                    <p className="mt-1 text-xs font-medium text-neutral-600">
                      {t('no_tasks_desc')}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-black">
                    {tasks.map((task) => {
                      const displayEmail =
                        task.email || task.account || task.task_id;
                      const steps = Array.isArray(task.progress_steps)
                        ? task.progress_steps
                        : [];
                      const timelineSummary = summarizeTimeline(steps, lang);
                      const rawDetail =
                        task.error_message ||
                        task.message ||
                        (steps.length === 0 ? task.progress_message : '');
                      const detailMessage = localizeUpstreamMessage(rawDetail, lang);
                      const isFailure =
                        Boolean(task.error_message) || isFailureStatus(task.status);
                      const shouldShowDetail = Boolean(
                        detailMessage &&
                          (isFailure ||
                            task.status === 'cancelled' ||
                            steps.length === 0 ||
                            (rawDetail !== 'Hoàn tất' &&
                              rawDetail !== task.progress_message))
                      );
                      const timeText = formatTaskTime(
                        task.updated_at || task.created_at
                      );
                      const metaParts: string[] = [];
                      if (task.service_type) {
                        metaParts.push(
                          task.service_type === 'link_only'
                            ? t('link_only')
                            : t('full_sub')
                        );
                      }
                      if (task.plan_name) {
                        metaParts.push(localizePlanName(task.plan_name, lang));
                      }
                      if (timeText) {
                        metaParts.push(timeText);
                      }
                      if (
                        typeof task.charged_units === 'number' &&
                        task.charged_units > 0
                      ) {
                        metaParts.push(
                          t('task_charged', {
                            quota: formatQuotaFromUnits(task.charged_units),
                          })
                        );
                      }
                      if (
                        typeof task.refunded_units === 'number' &&
                        task.refunded_units > 0
                      ) {
                        metaParts.push(
                          t('task_refunded', {
                            quota: formatQuotaFromUnits(task.refunded_units),
                          })
                        );
                      }
                      const isExpanded = Boolean(expandedTaskIds[task.task_id]);

                      return (
                        <div key={task.task_id} className="p-3.5 sm:px-5 sm:py-4">
                          {/* Row 1: Email + Status + Actions */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <strong className="min-w-0 max-w-full truncate font-mono text-xs sm:text-sm">
                                  {displayEmail}
                                </strong>
                                <Badge variant={getStatusBadgeVariant(task.status)} className="shrink-0 text-[11px]">
                                  {localizeStatusText(task, lang)}
                                  {task.queue_position !== undefined &&
                                    task.queue_position > 0 &&
                                    !isTerminalStatus(task.status) &&
                                    ` #${task.queue_position}`}
                                </Badge>
                              </div>
                              {metaParts.length > 0 && (
                                <p className="font-mono text-[11px] font-medium text-neutral-600">
                                  {metaParts.join(' · ')}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {task.result_link && (
                                <Button
                                  type="button"
                                  variant="lime"
                                  size="sm"
                                  onClick={() => handleCopy(task.result_link!)}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">{t('copy_link')}</span>
                                </Button>
                              )}
                              {(task.status === 'queued' ||
                                task.status === 'pending') && (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  aria-label={t('cancel_task_aria')}
                                  onClick={() => setPendingCancelTask(task)}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Failure / status reason banner */}
                          {shouldShowDetail && (
                            <div
                              className={cn(
                                'mt-2.5 flex items-start gap-2 border-l-4 border-black px-3 py-2 text-xs leading-relaxed',
                                isFailure
                                  ? 'bg-nb-red/20 font-bold text-black'
                                  : 'bg-neutral-100 font-medium text-neutral-800'
                              )}
                            >
                              {isFailure ? (
                                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                              ) : (
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-neutral-700" />
                              )}
                              <span>{detailMessage}</span>
                            </div>
                          )}

                          {/* Row 2: Compact 1-line Segmented Timeline */}
                          {steps.length > 0 && (
                            <div className="mt-2.5 space-y-2.5">
                              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                                <div
                                  className="flex w-full items-center gap-1 sm:flex-1"
                                  role="progressbar"
                                  aria-label={timelineSummary}
                                >
                                  {steps.map((step, idx) => (
                                    <span
                                      key={step.key || `${task.task_id}-${idx}`}
                                      title={`${idx + 1}. ${localizeStepLabel(step, lang)}`}
                                      className={cn(
                                        'h-2.5 flex-1 rounded-[2px] border border-black',
                                        step.state === 'done' && 'bg-nb-lime',
                                        step.state === 'active' &&
                                          'bg-nb-cyan animate-pulse',
                                        (step.state === 'failed' ||
                                          step.state === 'cancelled') &&
                                          'bg-nb-red',
                                        step.state === 'pending' && 'bg-background'
                                      )}
                                    />
                                  ))}
                                </div>

                                <div className="flex w-full items-center justify-between gap-2 text-xs font-bold text-neutral-800 sm:w-auto sm:justify-end">
                                  <span className="truncate font-mono text-[11px]">
                                    {timelineSummary}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTaskIds((prev) => ({
                                        ...prev,
                                        [task.task_id]: !prev[task.task_id],
                                      }))
                                    }
                                    className="inline-flex shrink-0 items-center gap-0.5 rounded-[4px] border border-black bg-background px-1.5 py-0.5 text-[10px] font-bold shadow-[2px_2px_0px_0px_#000] transition-all hover:bg-nb-yellow active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
                                  >
                                    <span>
                                      {lang === 'vi' ? 'Chi tiết' : 'Steps'}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp className="h-3 w-3" />
                                    ) : (
                                      <ChevronDown className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="grid grid-cols-2 gap-1.5 border-t border-black/20 pt-2.5 sm:grid-cols-3 md:grid-cols-4">
                                  {steps.map((step, idx) => (
                                    <div
                                      key={step.key || `${task.task_id}-exp-${idx}`}
                                      className={cn(
                                        'flex items-center gap-1.5 rounded-[3px] border border-black px-2 py-1 text-[11px] font-bold',
                                        step.state === 'done' && 'bg-nb-lime/70',
                                        step.state === 'active' && 'bg-nb-cyan/70',
                                        (step.state === 'failed' ||
                                          step.state === 'cancelled') &&
                                          'bg-nb-red/70',
                                        step.state === 'pending' && 'bg-white text-neutral-600'
                                      )}
                                    >
                                      <span className="font-mono text-[10px]">
                                        {idx + 1}.
                                      </span>
                                      <span className="truncate">
                                        {localizeStepLabel(step, lang)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Row 3: Result link if present */}
                          {task.result_link && (
                            <div className="mt-2.5 flex items-center gap-2 border-l-4 border-black bg-nb-yellow/40 px-2.5 py-1.5 font-mono text-xs">
                              <a
                                href={task.result_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-blue-800 underline"
                              >
                                {task.result_link}
                              </a>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalPages > 1 && (
                  <nav
                    aria-label={t('pagination_aria')}
                    className="mt-auto flex items-center justify-between border-t-2 border-black px-3.5 py-3 sm:px-5"
                  >
                    <Button
                      type="button"
                      variant="neutral"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      {t('task_prev')}
                    </Button>
                    <span className="font-mono text-xs font-bold" aria-live="polite">
                      {t('page_of', { page, total: totalPages })}
                    </span>
                    <Button
                      type="button"
                      variant="neutral"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      {t('task_next')}
                    </Button>
                  </nav>
                )}
              </div>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b-2 border-black bg-white p-3.5 sm:p-5">
                <div className="min-w-0">
                  <CardTitle className="text-lg sm:text-xl">{t('new_task')}</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">{t('select_service')}</CardDescription>
                </div>
                <Badge
                  variant="yellow"
                  className="shrink-0 whitespace-nowrap font-mono text-[11px] sm:text-xs"
                >
                  {serviceType === 'subscribe' ? subPriceText : linkPriceText}
                </Badge>
              </CardHeader>

              <div className="divide-y-2 divide-black">
                <div className="grid grid-cols-1 divide-y-2 divide-black lg:grid-cols-12 lg:items-stretch lg:divide-x-2 lg:divide-y-0">
                  <div className="space-y-4 p-3.5 sm:p-5 lg:col-span-5">
                    {plans.length > 0 && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider">
                          {t('plan_label')}
                        </label>
                        <Select
                          value={selectedPlanId}
                          onValueChange={setSelectedPlanId}
                        >
                          <SelectTrigger className="bg-nb-yellow">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {plans.map((plan) => (
                              <SelectItem
                                key={String(plan.id)}
                                value={String(plan.id)}
                              >
                                {localizePlanName(plan.name, lang)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider">
                        {t('service_type')}
                      </h4>
                      <div className="divide-y-2 divide-black overflow-hidden rounded-[5px] border-2 border-black">
                        {settings.enable_link_only && (
                          <button
                            type="button"
                            onClick={() => setServiceType('link_only')}
                            className={cn(
                              'flex w-full items-start gap-3 p-3.5 text-left transition-colors cursor-pointer',
                              serviceType === 'link_only'
                                ? 'bg-nb-yellow'
                                : 'bg-white hover:bg-neutral-50'
                            )}
                          >
                            <span
                              className={cn(
                                'mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-black',
                                serviceType === 'link_only' ? 'bg-black' : 'bg-white'
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="text-sm">{t('link_only')}</strong>
                                <Badge
                                  variant="neutral"
                                  className="font-mono text-[11px]"
                                >
                                  {linkPriceText}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs font-medium text-neutral-800">
                                {t('link_only_desc')}
                              </p>
                            </div>
                          </button>
                        )}

                        {settings.enable_subscribe && (
                          <button
                            type="button"
                            onClick={() => setServiceType('subscribe')}
                            className={cn(
                              'flex w-full items-start gap-3 p-3.5 text-left transition-colors cursor-pointer',
                              serviceType === 'subscribe'
                                ? 'bg-main'
                                : 'bg-white hover:bg-neutral-50'
                            )}
                          >
                            <span
                              className={cn(
                                'mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-black',
                                serviceType === 'subscribe' ? 'bg-black' : 'bg-white'
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="text-sm">{t('full_sub')}</strong>
                                <Badge
                                  variant="yellow"
                                  className="font-mono text-[11px]"
                                >
                                  {subPriceText}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs font-medium text-neutral-900">
                                {t('full_sub_desc')}
                              </p>
                            </div>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between space-y-2.5 bg-background/60 p-3.5 sm:p-5 lg:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="quickAccountInput"
                        className="text-xs font-bold uppercase tracking-wider"
                      >
                        {t('quick_fill_title')}
                      </label>
                      <Badge variant="cyan" className="text-[11px]">
                        {t('quick_fill_badge')}
                      </Badge>
                    </div>
                    <Textarea
                      id="quickAccountInput"
                      rows={4}
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      placeholder={t('quick_fill_placeholder')}
                      className="min-h-[112px] flex-1 font-mono text-xs"
                      spellCheck={false}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-neutral-700">
                        {t('quick_stats_summary', {
                          valid: quickStats.validCount,
                          dup: quickStats.duplicateCount,
                        })}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PasteButton
                          size="sm"
                          onPaste={(text) => setQuickText(text)}
                          className="h-8 w-8 shadow-[3px_3px_0px_0px_#000] active:translate-x-[3px] active:translate-y-[3px]"
                        />
                        <Button
                          type="button"
                          variant="yellow"
                          size="sm"
                          onClick={handleSplitQuickAccounts}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{t('quick_fill_button')}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 p-3.5 sm:p-5">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider">
                      {t('account_list')}
                    </h4>
                    <Badge variant="yellow" className="font-mono text-[11px]">
                      {rows.length}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <div className="hidden md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] md:gap-2 md:pr-1.5 md:text-[11px] md:font-bold md:uppercase md:text-neutral-700">
                      <span>{t('email')}</span>
                      <span>{t('password')}</span>
                      <span>{t('twofa')}</span>
                      <span className="w-10" />
                    </div>

                    <div className="max-h-96 divide-y divide-black/20 overflow-x-hidden overflow-y-auto md:max-h-72 md:divide-black/15 md:pr-1.5">
                      {rows.map((row, idx) => (
                        <div
                          key={row.id}
                          className="grid grid-cols-[1fr_auto] items-center gap-2 py-2.5 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] md:gap-2 md:py-2"
                        >
                          <span className="col-start-1 row-start-1 inline-flex w-fit items-center rounded-[4px] border border-black bg-nb-yellow px-2 py-0.5 font-mono text-[11px] font-bold md:hidden">
                            #{idx + 1}
                          </span>
                          <Input
                            value={row.email}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, email: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder={t('email')}
                            className="col-span-2 row-start-2 h-10 px-2.5 font-mono text-xs md:col-span-1 md:col-start-1 md:row-start-1"
                            spellCheck={false}
                          />
                          <Input
                            value={row.password}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, password: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder={t('password')}
                            className="col-span-2 row-start-3 h-10 px-2.5 font-mono text-xs md:col-span-1 md:col-start-2 md:row-start-1"
                            spellCheck={false}
                          />
                          <Input
                            value={row.twofa_key}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, twofa_key: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder={t('twofa')}
                            className="col-span-2 row-start-4 h-10 px-2.5 font-mono text-xs md:col-span-1 md:col-start-3 md:row-start-1"
                            spellCheck={false}
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="col-start-2 row-start-1 h-8 w-8 md:col-start-4 md:row-start-1 md:h-10 md:w-10"
                            title={t('remove_row')}
                            aria-label={t('remove_row')}
                            onClick={() =>
                              setRows((prev) =>
                                prev.length > 1
                                  ? prev.filter((r) => r.id !== row.id)
                                  : [createEmptyRow()]
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>

                    {duplicateNotice && (
                      <p className="border-l-4 border-black bg-nb-yellow px-3 py-2 text-xs font-bold">
                        {duplicateNotice}
                      </p>
                    )}
                  </div>

                  {settings.maintenance_mode && (
                    <Alert variant="destructive" className="text-xs font-bold">
                      {t('maintenance_mode')}
                    </Alert>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 border-t-2 border-black pt-4 sm:grid-cols-12 sm:gap-3">
                    <Button
                      type="button"
                      variant="neutral"
                      size="lg"
                      onClick={() => setRows((prev) => [...prev, createEmptyRow()])}
                      className="sm:col-span-4"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t('add_account')}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="lime"
                      size="lg"
                      disabled={submitting || settings.maintenance_mode}
                      onClick={handleSubmitTasks}
                      className="sm:col-span-8"
                    >
                      <Send className="h-4 w-4" />
                      <span>{submitting ? t('submitting') : t('submit_task')}</span>
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </section>
      </div>

      <RechargeModal
        open={rechargeOpen}
        onOpenChange={setRechargeOpen}
        onRecharge={async (sourceKey) => {
          try {
            const res = await api.redeemCard(activeCardKey, sourceKey);
            const refreshed = await api.verifyCard(activeCardKey);
            setCardInfo(refreshed);
            pushToast(
              t('recharge_success_toast', {
                quota: res.transferred_quota || '0',
              }),
              'success'
            );
          } catch (err) {
            pushToast(
              err instanceof Error
                ? localizeUpstreamMessage(err.message, lang)
                : t('recharge_failed'),
              'error'
            );
            throw err;
          }
        }}
      />
      <ConfirmModal
        open={Boolean(pendingCancelTask)}
        onOpenChange={(open) => {
          if (!open) setPendingCancelTask(null);
        }}
        title={t('cancel_confirm_title')}
        description={t('cancel_confirm_desc', {
          email:
            pendingCancelTask?.email ||
            pendingCancelTask?.account ||
            pendingCancelTask?.task_id ||
            '',
        })}
        warningText={t('cancel_confirm_warning')}
        confirmLabel={t('cancel_confirm_btn')}
        cancelLabel={t('keep_btn')}
        confirmVariant="destructive"
        onConfirm={async () => {
          if (!pendingCancelTask) return;
          const id = String(
            pendingCancelTask.account_id || pendingCancelTask.task_id
          );
          await handleCancelAccount(id);
        }}
      />

      <ConfirmModal
        open={changeCardConfirmOpen}
        onOpenChange={setChangeCardConfirmOpen}
        title={t('change_card_confirm_title')}
        description={t('change_card_confirm_desc', {
          card: cardInfo.masked_key,
        })}
        warningText={t('change_card_confirm_warning')}
        confirmLabel={t('change_card_confirm_btn')}
        cancelLabel={t('keep_btn')}
        confirmVariant="yellow"
        onConfirm={() => {
          handleChangeCard();
        }}
      />
    </main>
  );
}
