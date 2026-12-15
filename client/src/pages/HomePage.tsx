import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  api,
  ApiError,
  detectCdkProvider,
  type CardInfo,
  type G3mMaintenanceState,
  type QueueActivityData,
  type ServiceSettings,
  type TaskItem,
  type WorkspaceTab,
} from '@/lib/api';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import { runPageSweep } from '@/lib/sweepConfig';
import { useCardSession } from '@/hooks/useCardSession';
import { useTaskStream } from '@/hooks/useTaskStream';
import { useCreateTaskForm } from '@/hooks/useCreateTaskForm';
import { CdkHeroEntry } from '@/components/dashboard/CdkHeroEntry';

const loadCardSidebar = () => import('@/components/dashboard/CardSidebar');
const loadTasksWorkspace = () => import('@/components/dashboard/TasksWorkspace');
const loadCreateTaskWorkspace = () =>
  import('@/components/dashboard/CreateTaskWorkspace');

const CardSidebar = React.lazy(() =>
  loadCardSidebar().then((m) => ({ default: m.CardSidebar }))
);
const TasksWorkspace = React.lazy(() =>
  loadTasksWorkspace().then((m) => ({ default: m.TasksWorkspace }))
);
const CreateTaskWorkspace = React.lazy(() =>
  loadCreateTaskWorkspace().then((m) => ({ default: m.CreateTaskWorkspace }))
);
const RechargeModal = React.lazy(() =>
  import('@/components/modals/RechargeModal').then((m) => ({
    default: m.RechargeModal,
  }))
);
const BatchCheckModal = React.lazy(() =>
  import('@/components/modals/BatchCheckModal').then((m) => ({
    default: m.BatchCheckModal,
  }))
);
const ConfirmModal = React.lazy(() =>
  import('@/components/modals/ConfirmModal').then((m) => ({
    default: m.ConfirmModal,
  }))
);

function DashboardPanelFallback() {
  return (
    <div className="liquid-glass-card rounded-[24px] p-5 sm:p-6">
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    </div>
  );
}

let dashboardPreloaded = false;
function preloadDashboardChunks(): void {
  if (dashboardPreloaded) return;
  dashboardPreloaded = true;
  void loadCardSidebar();
  void loadTasksWorkspace();
  void loadCreateTaskWorkspace();
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

interface HomePageProps {
  settings: ServiceSettings;
}

export function HomePage({ settings }: HomePageProps) {
  const { lang, t } = useLanguage();
  const { pushToast } = useToast();

  const [refreshing, setRefreshing] = React.useState(false);
  const [tasksLoading, setTasksLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>('tasks');
  const [expandedTaskIds, setExpandedTaskIds] = React.useState<
    Record<string, boolean>
  >({});

  // Tasks & queue state
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [totalTaskCount, setTotalTaskCount] = React.useState(0);
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [queueActivity, setQueueActivity] =
    React.useState<QueueActivityData | null>(null);

  // Modals (lazy-mounted on first open)
  const [rechargeOpen, setRechargeOpen] = React.useState(false);
  const [rechargeMounted, setRechargeMounted] = React.useState(false);
  const [batchCheckOpen, setBatchCheckOpen] = React.useState(false);
  const [batchCheckMounted, setBatchCheckMounted] = React.useState(false);
  const [pendingCancelTask, setPendingCancelTask] =
    React.useState<TaskItem | null>(null);
  const [cancelModalMounted, setCancelModalMounted] = React.useState(false);
  const [changeCardConfirmOpen, setChangeCardConfirmOpen] =
    React.useState(false);
  const [changeCardModalMounted, setChangeCardModalMounted] =
    React.useState(false);

  const pageRef = React.useRef(page);
  const searchQueryRef = React.useRef(debouncedSearchQuery);
  const loadSeqRef = React.useRef(0);
  const dashboardAbortRef = React.useRef<AbortController | null>(null);
  const prevLoadedCardRef = React.useRef<string | null>(null);
  const skipNextAutoLoadRef = React.useRef(false);
  const resetFormRef = React.useRef<() => void>(() => {});
  pageRef.current = page;
  searchQueryRef.current = debouncedSearchQuery;

  React.useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearchQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchInput);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleCardActivated = React.useCallback(
    (info: CardInfo, isRestoreFromCache: boolean) => {
      setTasksLoading(true);
      setActiveTab(info.remaining_quota_units > 0 ? 'create' : 'tasks');
      if (!isRestoreFromCache) {
        setTasks([]);
        setTotalTaskCount(0);
        setQueueActivity(null);
        setSearchInput('');
        setDebouncedSearchQuery('');
        setPage(1);
        resetFormRef.current();
      }
    },
    []
  );

  const handleCardCleared = React.useCallback(() => {
    loadSeqRef.current += 1;
    dashboardAbortRef.current?.abort();
    dashboardAbortRef.current = null;
    setTasksLoading(false);
    setTasks([]);
    setTotalTaskCount(0);
    setQueueActivity(null);
    setSearchInput('');
    setDebouncedSearchQuery('');
    setPage(1);
    resetFormRef.current();
  }, []);

  const {
    cdkInput,
    setCdkInput,
    activeCardKey,
    cardInfo,
    verifying,
    activeProvider,
    isG3m,
    verifyCard,
    prepareVerifyCard,
    changeCard,
    updateCardInfo,
    switchActiveKey,
  } = useCardSession({
    lang,
    t,
    pushToast,
    onCardActivated: handleCardActivated,
    onCardCleared: handleCardCleared,
  });

  React.useEffect(() => {
    if (activeCardKey || cdkInput.trim().length < 6) return;
    preloadDashboardChunks();
  }, [activeCardKey, cdkInput]);

  const loadDashboardData = React.useCallback(
    async (
      cardKey: string,
      currentPage = 1,
      q = '',
      options?: { silent?: boolean; includeQueueActivity?: boolean }
    ) => {
      const seq = ++loadSeqRef.current;
      dashboardAbortRef.current?.abort();
      const controller = new AbortController();
      dashboardAbortRef.current = controller;

      const silent = Boolean(options?.silent);
      const includeQueueActivity = options?.includeQueueActivity !== false;
      if (!silent) {
        setTasksLoading(true);
      }
      try {
        const provider = detectCdkProvider(cardKey);
        const tasksPromise = api.listTasks(
          cardKey,
          currentPage,
          q,
          8,
          provider,
          controller.signal
        );
        const activityPromise = includeQueueActivity
          ? api.getQueueActivity(cardKey, provider, controller.signal)
          : Promise.resolve(null);

        const [tasksRes, activityRes] = await Promise.all([
          tasksPromise,
          activityPromise,
        ]);
        if (seq !== loadSeqRef.current) return;
        setTasks(tasksRes.tasks);
        setTotalTaskCount(tasksRes.pagination.total);
        setPage(tasksRes.pagination.page);
        setTotalPages(tasksRes.pagination.total_pages);
        if (includeQueueActivity && activityRes) {
          setQueueActivity(activityRes);
        }
      } catch (err) {
        if (isAbortError(err)) return;
        throw err;
      } finally {
        if (!silent && seq === loadSeqRef.current) {
          setTasksLoading(false);
        }
      }
    },
    []
  );

  React.useEffect(() => {
    return () => {
      dashboardAbortRef.current?.abort();
    };
  }, []);

  const form = useCreateTaskForm({
    activeCardKey,
    isG3m,
    settings,
    lang,
    t,
    pushToast,
    onCardRefreshed: updateCardInfo,
    onPreloadTasksAfterSubmit: async () => {
      if (!activeCardKey) return;
      skipNextAutoLoadRef.current = true;
      await loadDashboardData(activeCardKey, 1, searchQueryRef.current, {
        silent: true,
        includeQueueActivity: true,
      });
    },
    onSubmittedSuccess: () => {
      setPage(1);
      setActiveTab('tasks');
    },
  });
  resetFormRef.current = form.resetForm;

  React.useEffect(() => {
    if (!activeCardKey) {
      prevLoadedCardRef.current = null;
      return;
    }
    if (skipNextAutoLoadRef.current) {
      skipNextAutoLoadRef.current = false;
      prevLoadedCardRef.current = activeCardKey;
      return;
    }
    const isCardTransition = prevLoadedCardRef.current !== activeCardKey;
    prevLoadedCardRef.current = activeCardKey;
    loadDashboardData(activeCardKey, page, debouncedSearchQuery, {
      includeQueueActivity: isCardTransition,
    }).catch(() => {});
  }, [activeCardKey, page, debouncedSearchQuery, loadDashboardData]);

  const handleTasksPatch = React.useCallback(
    (patches: Array<Partial<TaskItem> & { task_id: string }>) => {
      const patchMap = new Map(patches.map((p) => [p.task_id, p]));
      setTasks((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          const patch = patchMap.get(item.task_id);
          if (!patch) return item;
          changed = true;
          return { ...item, ...patch };
        });
        return changed ? next : prev;
      });
    },
    []
  );

  const handleTerminalTask = React.useCallback(() => {
    if (!activeCardKey) return;
    api.verifyCard(activeCardKey).then(updateCardInfo).catch(() => {});
    api
      .getQueueActivity(activeCardKey, activeProvider)
      .then(setQueueActivity)
      .catch(() => {});
  }, [activeCardKey, activeProvider, updateCardInfo]);

  const handleFallbackRefresh = React.useCallback(() => {
    if (!activeCardKey) return;
    loadDashboardData(
      activeCardKey,
      pageRef.current,
      searchQueryRef.current,
      { silent: true, includeQueueActivity: true }
    ).catch(() => {});
  }, [activeCardKey, loadDashboardData]);

  useTaskStream({
    activeCardKey,
    activeProvider,
    isG3m,
    tasks,
    onTasksPatch: handleTasksPatch,
    onTerminalTask: handleTerminalTask,
    onFallbackRefresh: handleFallbackRefresh,
  });

  const handleRefreshQuota = React.useCallback(async () => {
    if (!activeCardKey || refreshing) return;
    setRefreshing(true);
    try {
      const [verifyRes, dashRes] = await Promise.allSettled([
        api.verifyCard(activeCardKey),
        loadDashboardData(
          activeCardKey,
          pageRef.current,
          searchQueryRef.current,
          { silent: true, includeQueueActivity: true }
        ),
      ]);

      if (verifyRes.status === 'fulfilled') {
        updateCardInfo(verifyRes.value);
      }
      if (dashRes.status === 'rejected') {
        throw dashRes.reason;
      }
      pushToast(t('refresh'), 'info');
    } catch (err) {
      pushToast(
        err instanceof ApiError
          ? localizeErrorCode(err.errorCode, err.message, lang)
          : err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('refresh_failed'),
        'error'
      );
    } finally {
      setRefreshing(false);
    }
  }, [
    activeCardKey,
    lang,
    loadDashboardData,
    pushToast,
    refreshing,
    t,
    updateCardInfo,
  ]);

  const handleCancelAccount = React.useCallback(
    async (accountId: string) => {
      if (!activeCardKey || !accountId) return;
      try {
        const res = await api.cancelAccount(
          activeCardKey,
          accountId,
          activeProvider
        );
        const refreshed = await api.verifyCard(activeCardKey);
        updateCardInfo(refreshed);
        await loadDashboardData(
          activeCardKey,
          pageRef.current,
          searchQueryRef.current,
          {
            silent: true,
            includeQueueActivity: true,
          }
        );
        pushToast(
          localizeUpstreamMessage(res.message, lang) ||
            t('cancelled_task_toast'),
          'info'
        );
      } catch (err) {
        pushToast(
          err instanceof ApiError
            ? localizeErrorCode(err.errorCode, err.message, lang)
            : err instanceof Error
            ? localizeUpstreamMessage(err.message, lang)
            : t('cancel_failed'),
          'error'
        );
      }
    },
    [activeCardKey, activeProvider, lang, loadDashboardData, pushToast, t, updateCardInfo]
  );

  const handleExportAll = React.useCallback(async () => {
    if (!activeCardKey) return;
    try {
      const res = await api.exportByCard(
        activeCardKey,
        searchQueryRef.current,
        activeProvider
      );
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
      pushToast(t('exported_links_toast', { count: items.length }), 'success');
    } catch (err) {
      pushToast(
        err instanceof ApiError
          ? localizeErrorCode(err.errorCode, err.message, lang)
          : err instanceof Error
          ? localizeUpstreamMessage(err.message, lang)
          : t('export_failed'),
        'error'
      );
    }
  }, [activeCardKey, activeProvider, lang, pushToast, t]);

  const handleCopy = React.useCallback(
    async (value: string) => {
      await navigator.clipboard.writeText(value);
      pushToast(t('copied'), 'success');
    },
    [pushToast, t]
  );

  const handleSearchChange = React.useCallback((q: string) => {
    setSearchInput(q);
    setPage(1);
  }, []);

  const handleToggleExpand = React.useCallback((taskId: string) => {
    setExpandedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  }, []);

  const handleOpenBatchCheck = React.useCallback(() => {
    setBatchCheckMounted(true);
    setBatchCheckOpen(true);
  }, []);

  const handleOpenRecharge = React.useCallback(() => {
    setRechargeMounted(true);
    setRechargeOpen(true);
  }, []);

  const handleOpenChangeCard = React.useCallback(() => {
    setChangeCardModalMounted(true);
    setChangeCardConfirmOpen(true);
  }, []);

  const handleRequestCancel = React.useCallback((task: TaskItem) => {
    setCancelModalMounted(true);
    setPendingCancelTask(task);
  }, []);

  if (!activeCardKey || !cardInfo) {
    return (
      <>
        <CdkHeroEntry
          cdkInput={cdkInput}
          onCdkInputChange={setCdkInput}
          verifying={verifying}
          onPrepareVerify={() => prepareVerifyCard()}
          onOpenBatchCheck={handleOpenBatchCheck}
        />
        {batchCheckMounted && (
          <React.Suspense fallback={null}>
            <BatchCheckModal
              open={batchCheckOpen}
              onOpenChange={setBatchCheckOpen}
              onSelectCardKey={(key) => void verifyCard(key)}
            />
          </React.Suspense>
        )}
      </>
    );
  }

  const isDashboardLoading = refreshing || tasksLoading;
  const g3mMaintenance: G3mMaintenanceState | null = isG3m
    ? queueActivity?.maintenance || cardInfo.maintenance || null
    : null;
  const remainingQuotaNumber = Number(cardInfo.remaining_quota || 0);

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-6">
      {isG3m && g3mMaintenance?.enabled && (
        <Alert variant="destructive" className="mb-4 text-xs font-semibold">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" />
          <div>
            <div>
              {g3mMaintenance.reason
                ? `${t('g3m_maintenance_banner')}: ${g3mMaintenance.reason}`
                : t('g3m_maintenance_banner')}
            </div>
            <div className="mt-0.5 font-medium text-rose-800/80 dark:text-rose-200/80">
              {t('g3m_maintenance_readonly')}
            </div>
          </div>
        </Alert>
      )}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        <React.Suspense
          fallback={
            <aside className="lg:sticky lg:top-20 lg:col-span-3">
              <DashboardPanelFallback />
            </aside>
          }
        >
          <CardSidebar
            cardInfo={cardInfo}
            isG3m={isG3m}
            refreshing={refreshing}
            isDashboardLoading={isDashboardLoading}
            totalTaskCount={totalTaskCount}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenChangeCard={handleOpenChangeCard}
            onOpenRecharge={handleOpenRecharge}
            onOpenBatchCheck={handleOpenBatchCheck}
            onRefreshQuota={handleRefreshQuota}
          />
        </React.Suspense>

        <section className="min-w-0 lg:col-span-9">
          <React.Suspense fallback={<DashboardPanelFallback />}>
            {activeTab === 'tasks' ? (
              <TasksWorkspace
                provider={activeProvider}
                tasks={tasks}
                totalTaskCount={totalTaskCount}
                isDashboardLoading={isDashboardLoading}
                searchQuery={searchInput}
                onSearchChange={handleSearchChange}
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                queueActivity={queueActivity}
                expandedTaskIds={expandedTaskIds}
                onToggleExpand={handleToggleExpand}
                onExportAll={handleExportAll}
                onCopyLink={handleCopy}
                onRequestCancel={handleRequestCancel}
              />
            ) : (
              <CreateTaskWorkspace
                isG3m={isG3m}
                g3mMaintenance={g3mMaintenance}
                settings={settings}
                plans={form.plans}
                selectedPlanId={form.selectedPlanId}
                onSelectPlanId={form.setSelectedPlanId}
                serviceType={form.serviceType}
                onSelectServiceType={form.setServiceType}
                default2faMethod={form.default2faMethod}
                onSelect2faMethod={form.select2faMethod}
                quickText={form.quickText}
                onQuickTextChange={form.setQuickText}
                quickStats={form.quickStats}
                onSplitQuickAccounts={form.splitQuickAccounts}
                rows={form.rows}
                onUpdateRow={form.updateRow}
                onRemoveRow={form.removeRow}
                onAddRow={form.addRow}
                duplicateNotice={form.duplicateNotice}
                submitting={form.submitting}
                onPrepareSubmit={form.prepareSubmitTasks}
              />
            )}
          </React.Suspense>
        </section>
      </div>

      {rechargeMounted && (
        <React.Suspense fallback={null}>
          <RechargeModal
            open={rechargeOpen}
            onOpenChange={setRechargeOpen}
            provider={activeProvider}
            remainingQuota={
              Number.isFinite(remainingQuotaNumber) ? remainingQuotaNumber : 0
            }
            onRecharge={async (sourceInput) => {
              try {
                const sourceList = sourceInput
                  .split(/[\r\n,;]+/)
                  .map((s) => {
                    const trimmed = s.trim();
                    return isG3m ? trimmed : trimmed.toUpperCase();
                  })
                  .filter(Boolean);
                const res = await api.redeemCard(
                  activeCardKey,
                  sourceList[0] || sourceInput,
                  {
                    provider: activeProvider,
                    ...(isG3m ? { source_card_keys: sourceList } : {}),
                  }
                );
                const nextKey = res.new_card_key || activeCardKey;
                const refreshed = await api.verifyCard(nextKey);
                if (res.new_card_key) {
                  switchActiveKey(res.new_card_key, refreshed);
                  setPage(1);
                  loadDashboardData(
                    res.new_card_key,
                    1,
                    searchQueryRef.current,
                    {
                      silent: true,
                      includeQueueActivity: true,
                    }
                  ).catch(() => {});
                } else {
                  updateCardInfo(refreshed);
                }
                pushToast(
                  res.new_card_key
                    ? t('merge_success_toast', {
                        quota:
                          res.remaining_quota || refreshed.remaining_quota || '0',
                      })
                    : t('recharge_success_toast', {
                        quota: res.transferred_quota || '0',
                      }),
                  'success'
                );
                return res.new_card_key
                  ? { newCardKey: res.new_card_key }
                  : undefined;
              } catch (err) {
                pushToast(
                  err instanceof ApiError
                    ? localizeErrorCode(err.errorCode, err.message, lang)
                    : err instanceof Error
                    ? localizeUpstreamMessage(err.message, lang)
                    : t('recharge_failed'),
                  'error'
                );
                throw err;
              }
            }}
            onReplace={async () => {
              try {
                const res = await api.replaceG3mCard(activeCardKey);
                const refreshed = await api.verifyCard(res.new_card_key);
                switchActiveKey(res.new_card_key, refreshed);
                setPage(1);
                loadDashboardData(res.new_card_key, 1, searchQueryRef.current, {
                  silent: true,
                  includeQueueActivity: true,
                }).catch(() => {});
                pushToast(
                  t('replace_success_toast', {
                    quota:
                      res.remaining_quota || refreshed.remaining_quota || '0',
                  }),
                  'success'
                );
                return { newCardKey: res.new_card_key };
              } catch (err) {
                pushToast(
                  err instanceof ApiError
                    ? localizeErrorCode(err.errorCode, err.message, lang)
                    : err instanceof Error
                    ? localizeUpstreamMessage(err.message, lang)
                    : t('recharge_failed'),
                  'error'
                );
                throw err;
              }
            }}
            onSplit={async (payload) => {
              try {
                const res = await api.splitG3mCard(activeCardKey, payload);
                const firstKey = res.keys[0]?.cdk;
                if (firstKey) {
                  const refreshed = await api.verifyCard(firstKey);
                  switchActiveKey(firstKey, refreshed);
                  setPage(1);
                  loadDashboardData(firstKey, 1, searchQueryRef.current, {
                    silent: true,
                    includeQueueActivity: true,
                  }).catch(() => {});
                }
                pushToast(
                  t('split_success_toast', { count: res.keys.length }),
                  'success'
                );
                return res.keys;
              } catch (err) {
                pushToast(
                  err instanceof ApiError
                    ? localizeErrorCode(err.errorCode, err.message, lang)
                    : err instanceof Error
                    ? localizeUpstreamMessage(err.message, lang)
                    : t('recharge_failed'),
                  'error'
                );
                throw err;
              }
            }}
          />
        </React.Suspense>
      )}

      {batchCheckMounted && (
        <React.Suspense fallback={null}>
          <BatchCheckModal
            open={batchCheckOpen}
            onOpenChange={setBatchCheckOpen}
            onSelectCardKey={(key) => void verifyCard(key)}
          />
        </React.Suspense>
      )}

      {cancelModalMounted && (
        <React.Suspense fallback={null}>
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
        </React.Suspense>
      )}

      {changeCardModalMounted && (
        <React.Suspense fallback={null}>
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
            closeOnConfirm={false}
            onConfirm={(triggerEl) => {
              runPageSweep({
                control: triggerEl,
                from: 'top',
                change: () => {
                  setChangeCardConfirmOpen(false);
                  changeCard();
                },
              });
            }}
          />
        </React.Suspense>
      )}
    </main>
  );
}
