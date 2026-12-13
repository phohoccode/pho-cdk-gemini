import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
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
import { useCardSession } from '@/hooks/useCardSession';
import { useTaskStream } from '@/hooks/useTaskStream';
import { useCreateTaskForm } from '@/hooks/useCreateTaskForm';
import { CdkHeroEntry } from '@/components/dashboard/CdkHeroEntry';
import { CardSidebar } from '@/components/dashboard/CardSidebar';
import { TasksWorkspace } from '@/components/dashboard/TasksWorkspace';
import { CreateTaskWorkspace } from '@/components/dashboard/CreateTaskWorkspace';
import { RechargeModal } from '@/components/modals/RechargeModal';
import { BatchCheckModal } from '@/components/modals/BatchCheckModal';
import { ConfirmModal } from '@/components/modals/ConfirmModal';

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
  const [searchQuery, setSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [queueActivity, setQueueActivity] =
    React.useState<QueueActivityData | null>(null);

  // Modals
  const [rechargeOpen, setRechargeOpen] = React.useState(false);
  const [batchCheckOpen, setBatchCheckOpen] = React.useState(false);
  const [pendingCancelTask, setPendingCancelTask] =
    React.useState<TaskItem | null>(null);
  const [changeCardConfirmOpen, setChangeCardConfirmOpen] =
    React.useState(false);

  const pageRef = React.useRef(page);
  const searchQueryRef = React.useRef(searchQuery);
  const loadSeqRef = React.useRef(0);
  const prevLoadedCardRef = React.useRef<string | null>(null);
  const resetFormRef = React.useRef<() => void>(() => {});
  pageRef.current = page;
  searchQueryRef.current = searchQuery;

  const handleCardActivated = React.useCallback(
    (info: CardInfo, isRestoreFromCache: boolean) => {
      setTasksLoading(true);
      setActiveTab(info.remaining_quota_units > 0 ? 'create' : 'tasks');
      if (!isRestoreFromCache) {
        setTasks([]);
        setTotalTaskCount(0);
        setQueueActivity(null);
        setSearchQuery('');
        setPage(1);
        resetFormRef.current();
      }
    },
    []
  );

  const handleCardCleared = React.useCallback(() => {
    loadSeqRef.current += 1;
    setTasksLoading(false);
    setTasks([]);
    setTotalTaskCount(0);
    setQueueActivity(null);
    setSearchQuery('');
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
        const provider = detectCdkProvider(cardKey);
        const [tasksRes, activityRes] = await Promise.all([
          api.listTasks(cardKey, currentPage, q, 8, provider),
          api.getQueueActivity(cardKey, provider),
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

  const form = useCreateTaskForm({
    activeCardKey,
    isG3m,
    settings,
    lang,
    t,
    pushToast,
    onCardRefreshed: updateCardInfo,
    onSubmittedSuccess: async () => {
      setPage(1);
      setActiveTab('tasks');
      if (activeCardKey) {
        await loadDashboardData(activeCardKey, 1, searchQuery, { silent: true });
      }
    },
  });
  resetFormRef.current = form.resetForm;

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

  useTaskStream({
    activeCardKey,
    activeProvider,
    isG3m,
    tasks,
    onTaskPatch: (patch) => {
      setTasks((prev) =>
        prev.map((item) =>
          item.task_id === patch.task_id ? { ...item, ...patch } : item
        )
      );
    },
    onTerminalTask: () => {
      if (!activeCardKey) return;
      api.verifyCard(activeCardKey).then(updateCardInfo).catch(() => {});
      api
        .getQueueActivity(activeCardKey, activeProvider)
        .then(setQueueActivity)
        .catch(() => {});
    },
    onFallbackRefresh: () => {
      if (!activeCardKey) return;
      loadDashboardData(
        activeCardKey,
        pageRef.current,
        searchQueryRef.current,
        { silent: true }
      ).catch(() => {});
    },
  });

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
  };

  const handleCancelAccount = async (accountId: string) => {
    if (!activeCardKey || !accountId) return;
    try {
      const res = await api.cancelAccount(
        activeCardKey,
        accountId,
        activeProvider
      );
      const refreshed = await api.verifyCard(activeCardKey);
      updateCardInfo(refreshed);
      await loadDashboardData(activeCardKey, page, searchQuery, {
        silent: true,
      });
      pushToast(
        localizeUpstreamMessage(res.message, lang) || t('cancelled_task_toast'),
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
  };

  const handleExportAll = async () => {
    if (!activeCardKey) return;
    try {
      const res = await api.exportByCard(
        activeCardKey,
        searchQuery,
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
  };

  const handleCopy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    pushToast(t('copied'), 'success');
  };

  if (!activeCardKey || !cardInfo) {
    return (
      <>
        <CdkHeroEntry
          cdkInput={cdkInput}
          onCdkInputChange={setCdkInput}
          verifying={verifying}
          onSubmit={(e) => {
            e.preventDefault();
            void verifyCard();
          }}
          onOpenBatchCheck={() => setBatchCheckOpen(true)}
        />
        <BatchCheckModal
          open={batchCheckOpen}
          onOpenChange={setBatchCheckOpen}
          onSelectCardKey={(key) => void verifyCard(key)}
        />
      </>
    );
  }

  const isDashboardLoading = refreshing || tasksLoading;
  const g3mMaintenance: G3mMaintenanceState | null = isG3m
    ? queueActivity?.maintenance || cardInfo.maintenance || null
    : null;
  const remainingQuotaNumber = Number(cardInfo.remaining_quota || 0);

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      {isG3m && g3mMaintenance?.enabled && (
        <Alert variant="destructive" className="mb-4 text-xs font-bold">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div>
              {g3mMaintenance.reason
                ? `${t('g3m_maintenance_banner')}: ${g3mMaintenance.reason}`
                : t('g3m_maintenance_banner')}
            </div>
            <div className="mt-0.5 font-medium">
              {t('g3m_maintenance_readonly')}
            </div>
          </div>
        </Alert>
      )}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        <CardSidebar
          cardInfo={cardInfo}
          isG3m={isG3m}
          refreshing={refreshing}
          isDashboardLoading={isDashboardLoading}
          totalTaskCount={totalTaskCount}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenChangeCard={() => setChangeCardConfirmOpen(true)}
          onOpenRecharge={() => setRechargeOpen(true)}
          onOpenBatchCheck={() => setBatchCheckOpen(true)}
          onRefreshQuota={handleRefreshQuota}
        />

        <section className="min-w-0 lg:col-span-9">
          {activeTab === 'tasks' ? (
            <TasksWorkspace
              provider={activeProvider}
              tasks={tasks}
              totalTaskCount={totalTaskCount}
              isDashboardLoading={isDashboardLoading}
              searchQuery={searchQuery}
              onSearchChange={(q) => {
                setSearchQuery(q);
                setPage(1);
              }}
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              queueActivity={queueActivity}
              expandedTaskIds={expandedTaskIds}
              onToggleExpand={(taskId) =>
                setExpandedTaskIds((prev) => ({
                  ...prev,
                  [taskId]: !prev[taskId],
                }))
              }
              onExportAll={handleExportAll}
              onCopyLink={handleCopy}
              onRequestCancel={setPendingCancelTask}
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
              onSubmit={form.submitTasks}
            />
          )}
        </section>
      </div>

      <RechargeModal
        open={rechargeOpen}
        onOpenChange={setRechargeOpen}
        provider={activeProvider}
        remainingQuota={Number.isFinite(remainingQuotaNumber) ? remainingQuotaNumber : 0}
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
              loadDashboardData(res.new_card_key, 1, searchQuery, {
                silent: true,
              }).catch(() => {});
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
            loadDashboardData(res.new_card_key, 1, searchQuery, {
              silent: true,
            }).catch(() => {});
            pushToast(
              t('replace_success_toast', {
                quota: res.remaining_quota || refreshed.remaining_quota || '0',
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
              loadDashboardData(firstKey, 1, searchQuery, {
                silent: true,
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

      <BatchCheckModal
        open={batchCheckOpen}
        onOpenChange={setBatchCheckOpen}
        onSelectCardKey={(key) => void verifyCard(key)}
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
        onConfirm={changeCard}
      />
    </main>
  );
}
