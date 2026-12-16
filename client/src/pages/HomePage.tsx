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
  type CardSelection,
  type CdkProvider,
  type G3mMaintenanceState,
  type QueueActivityData,
  type SavedCardEntry,
  type ServiceSettings,
  type TaskItem,
  type TaskStatusFilter,
  type WorkspaceTab,
} from '@/lib/api';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import { runPageSweep } from '@/lib/sweepConfig';
import {
  filterTasksByStatus,
  isActiveStatus,
  isFailureStatus,
  isSuccessStatus,
  runWithConcurrency,
  sortUnifiedTasks,
} from '@/lib/taskUtils';
import { useCardSession } from '@/hooks/useCardSession';
import { useTaskStream } from '@/hooks/useTaskStream';
import { useCreateTaskForm } from '@/hooks/useCreateTaskForm';
import { CdkHeroEntry } from '@/components/dashboard/CdkHeroEntry';

const UNIFIED_PAGE_SIZE = 10;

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
const AddCardsModal = React.lazy(() =>
  import('@/components/modals/AddCardsModal').then((m) => ({
    default: m.AddCardsModal,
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

  // Single-card tasks & queue state
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [totalTaskCount, setTotalTaskCount] = React.useState(0);
  const [queueActivity, setQueueActivity] =
    React.useState<QueueActivityData | null>(null);

  // Unified multi-card tasks state
  const [unifiedTasks, setUnifiedTasks] = React.useState<TaskItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<TaskStatusFilter>('all');
  const [activeCountByCard, setActiveCountByCard] = React.useState<
    Record<string, number>
  >({});
  const [createTargetCardKey, setCreateTargetCardKey] = React.useState<string>('');

  // Shared search & pagination
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);

  // Modals (lazy-mounted on first open)
  const [rechargeOpen, setRechargeOpen] = React.useState(false);
  const [rechargeMounted, setRechargeMounted] = React.useState(false);
  const [batchCheckOpen, setBatchCheckOpen] = React.useState(false);
  const [batchCheckMounted, setBatchCheckMounted] = React.useState(false);
  const [addCardsOpen, setAddCardsOpen] = React.useState(false);
  const [addCardsMounted, setAddCardsMounted] = React.useState(false);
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
  const unifiedTasksRef = React.useRef<TaskItem[]>(unifiedTasks);
  pageRef.current = page;
  searchQueryRef.current = debouncedSearchQuery;
  unifiedTasksRef.current = unifiedTasks;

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

  const handleWorkspaceActivated = React.useCallback(
    (
      nextSelection: CardSelection,
      cards: SavedCardEntry[],
      isRestoreFromCache: boolean
    ) => {
      setTasksLoading(true);
      if (nextSelection === 'all' && cards.length > 1) {
        setActiveTab('tasks');
      } else {
        const target =
          cards.find((c) => c.cardKey === nextSelection) || cards[0];
        setActiveTab(
          target && target.cardInfo.remaining_quota_units > 0 ? 'create' : 'tasks'
        );
      }
      if (!isRestoreFromCache) {
        setTasks([]);
        setUnifiedTasks([]);
        setTotalTaskCount(0);
        setQueueActivity(null);
        setSearchInput('');
        setDebouncedSearchQuery('');
        setStatusFilter('all');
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
    setUnifiedTasks([]);
    setActiveCountByCard({});
    setTotalTaskCount(0);
    setQueueActivity(null);
    setSearchInput('');
    setDebouncedSearchQuery('');
    setStatusFilter('all');
    setPage(1);
    setCreateTargetCardKey('');
    resetFormRef.current();
  }, []);

  const {
    cdkInput,
    setCdkInput,
    savedCards,
    selection,
    isAllCardsMode,
    selectedCard,
    activeCardKey,
    cardInfo,
    verifying,
    activeProvider,
    isG3m,
    selectCard,
    verifyCard,
    prepareVerifyCard,
    addCards,
    removeCard,
    changeCard,
    updateCardInfo,
    switchActiveKey,
  } = useCardSession({
    lang,
    t,
    pushToast,
    onWorkspaceActivated: handleWorkspaceActivated,
    onCardCleared: handleCardCleared,
  });

  const savedCardsRef = React.useRef(savedCards);
  savedCardsRef.current = savedCards;

  // Keep createTargetCardKey valid when savedCards changes
  React.useEffect(() => {
    if (savedCards.length === 0) {
      setCreateTargetCardKey('');
      return;
    }
    if (
      createTargetCardKey &&
      savedCards.some((c) => c.cardKey === createTargetCardKey)
    ) {
      return;
    }
    const withQuota = savedCards.find(
      (c) => c.cardInfo.remaining_quota_units > 0
    );
    setCreateTargetCardKey((withQuota || savedCards[0]).cardKey);
  }, [savedCards, createTargetCardKey]);

  React.useEffect(() => {
    if (savedCards.length > 0 || cdkInput.trim().length < 6) return;
    preloadDashboardChunks();
  }, [savedCards.length, cdkInput]);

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
        if (!q.trim()) {
          const activeCount = tasksRes.tasks.filter((item) =>
            isActiveStatus(item.status)
          ).length;
          setActiveCountByCard((prev) =>
            prev[cardKey] === activeCount
              ? prev
              : { ...prev, [cardKey]: activeCount }
          );
        }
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

  const loadUnifiedTasks = React.useCallback(
    async (
      cards: SavedCardEntry[],
      options?: { silent?: boolean; onlyCardKeys?: string[] }
    ) => {
      const silent = Boolean(options?.silent);
      const isPartial = Boolean(options?.onlyCardKeys?.length);
      let seq = loadSeqRef.current;
      let signal: AbortSignal | undefined;

      if (!isPartial) {
        seq = ++loadSeqRef.current;
        dashboardAbortRef.current?.abort();
        const controller = new AbortController();
        dashboardAbortRef.current = controller;
        signal = controller.signal;
      }

      if (!silent) {
        setTasksLoading(true);
      }

      const targetKeySet = isPartial ? new Set(options!.onlyCardKeys) : null;
      const cardsToFetch = targetKeySet
        ? cards.filter((c) => targetKeySet.has(c.cardKey))
        : cards;

      try {
        const fetchedByCard = await runWithConcurrency(
          cardsToFetch,
          4,
          async (entry) => {
            try {
              const res = await api.listTasks(
                entry.cardKey,
                1,
                '',
                50,
                entry.provider,
                signal
              );
              const tagged: TaskItem[] = res.tasks.map((item) => ({
                ...item,
                source_card_key: entry.cardKey,
                source_masked_key: entry.cardInfo.masked_key,
                source_provider: entry.provider,
              }));
              return { ok: true as const, cardKey: entry.cardKey, tasks: tagged };
            } catch (err) {
              if (isAbortError(err)) throw err;
              return { ok: false as const, cardKey: entry.cardKey, tasks: [] as TaskItem[] };
            }
          }
        );

        if (!isPartial && seq !== loadSeqRef.current) return;

        const prevActiveByCard = new Map<string, number>();
        for (const tItem of unifiedTasksRef.current) {
          if (tItem.source_card_key && isActiveStatus(tItem.status)) {
            prevActiveByCard.set(
              tItem.source_card_key,
              (prevActiveByCard.get(tItem.source_card_key) || 0) + 1
            );
          }
        }

        const fetchedMap = new Map(
          fetchedByCard.filter((r) => r.ok).map((r) => [r.cardKey, r.tasks])
        );
        const validCardKeys = new Set(cards.map((c) => c.cardKey));

        let merged: TaskItem[];
        if (isPartial) {
          const retained = unifiedTasksRef.current.filter(
            (item) =>
              item.source_card_key &&
              validCardKeys.has(item.source_card_key) &&
              !fetchedMap.has(item.source_card_key)
          );
          merged = [
            ...retained,
            ...Array.from(fetchedMap.values()).flat(),
          ];
        } else {
          merged = Array.from(fetchedMap.values()).flat();
        }

        const sorted = sortUnifiedTasks(merged);
        setUnifiedTasks(sorted);

        const nextActiveCounts: Record<string, number> = {};
        for (const c of cards) {
          nextActiveCounts[c.cardKey] = 0;
        }
        for (const item of sorted) {
          if (item.source_card_key && isActiveStatus(item.status)) {
            nextActiveCounts[item.source_card_key] =
              (nextActiveCounts[item.source_card_key] || 0) + 1;
          }
        }
        setActiveCountByCard(nextActiveCounts);

        // If any polled card finished active task(s), refresh its quota silently
        if (isPartial) {
          const completedCardKeys = cardsToFetch
            .map((c) => c.cardKey)
            .filter(
              (k) => (prevActiveByCard.get(k) || 0) > (nextActiveCounts[k] || 0)
            );
          if (completedCardKeys.length > 0) {
            void runWithConcurrency(completedCardKeys, 4, async (cardKey) => {
              try {
                const info = await api.verifyCard(cardKey);
                updateCardInfo(info, cardKey);
              } catch {
                // ignore background refresh error
              }
            });
          }
        }
      } catch (err) {
        if (isAbortError(err)) return;
        throw err;
      } finally {
        if (!silent && (!isPartial || seq === loadSeqRef.current)) {
          setTasksLoading(false);
        }
      }
    },
    [updateCardInfo]
  );

  React.useEffect(() => {
    return () => {
      dashboardAbortRef.current?.abort();
    };
  }, []);

  // Determine which card is targeted by CreateTaskWorkspace
  const effectiveCreateCard: SavedCardEntry | null = React.useMemo(() => {
    if (!isAllCardsMode) return selectedCard;
    return (
      savedCards.find((c) => c.cardKey === createTargetCardKey) ||
      savedCards.find((c) => c.cardInfo.remaining_quota_units > 0) ||
      savedCards[0] ||
      null
    );
  }, [isAllCardsMode, selectedCard, savedCards, createTargetCardKey]);

  const effectiveCreateCardKey = effectiveCreateCard?.cardKey ?? null;
  const effectiveCreateIsG3m = effectiveCreateCard?.provider === 'g3m';

  const form = useCreateTaskForm({
    activeCardKey: effectiveCreateCardKey,
    isG3m: effectiveCreateIsG3m,
    settings,
    lang,
    t,
    pushToast,
    onCardRefreshed: (info) => {
      if (effectiveCreateCardKey) {
        updateCardInfo(info, effectiveCreateCardKey);
      }
    },
    onPreloadTasksAfterSubmit: async () => {
      if (isAllCardsMode) {
        skipNextAutoLoadRef.current = true;
        await loadUnifiedTasks(savedCardsRef.current, { silent: true });
      } else if (activeCardKey) {
        skipNextAutoLoadRef.current = true;
        await loadDashboardData(activeCardKey, 1, searchQueryRef.current, {
          silent: true,
          includeQueueActivity: true,
        });
      }
    },
    onSubmittedSuccess: () => {
      setPage(1);
      setActiveTab('tasks');
    },
  });
  resetFormRef.current = form.resetForm;

  const savedCardKeysSignature = React.useMemo(
    () => savedCards.map((c) => c.cardKey).join('|'),
    [savedCards]
  );

  // Load data when selection / page / search / saved cards change
  React.useEffect(() => {
    if (savedCards.length === 0) {
      prevLoadedCardRef.current = null;
      return;
    }

    if (isAllCardsMode) {
      if (skipNextAutoLoadRef.current) {
        skipNextAutoLoadRef.current = false;
        prevLoadedCardRef.current = '__all__';
        return;
      }
      prevLoadedCardRef.current = '__all__';
      loadUnifiedTasks(savedCardsRef.current).catch(() => {});
      return;
    }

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
  }, [
    isAllCardsMode,
    savedCardKeysSignature,
    savedCards.length,
    activeCardKey,
    page,
    debouncedSearchQuery,
    loadDashboardData,
    loadUnifiedTasks,
  ]);

  // Single-card SSE streaming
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
    api
      .verifyCard(activeCardKey)
      .then((info) => updateCardInfo(info, activeCardKey))
      .catch(() => {});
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
    activeCardKey: isAllCardsMode ? null : activeCardKey,
    activeProvider,
    isG3m,
    tasks,
    onTasksPatch: handleTasksPatch,
    onTerminalTask: handleTerminalTask,
    onFallbackRefresh: handleFallbackRefresh,
  });

  // Smart active-only polling in All Cards mode
  const activeUnifiedCardKeysStr = React.useMemo(() => {
    if (!isAllCardsMode) return '';
    return Object.entries(activeCountByCard)
      .filter(([, count]) => count > 0)
      .map(([key]) => key)
      .sort()
      .join('|');
  }, [isAllCardsMode, activeCountByCard]);

  React.useEffect(() => {
    if (!isAllCardsMode || !activeUnifiedCardKeysStr) return;
    const activeKeys = activeUnifiedCardKeysStr.split('|').filter(Boolean);
    if (activeKeys.length === 0) return;

    const poll = () => {
      if (document.visibilityState === 'hidden') return;
      loadUnifiedTasks(savedCardsRef.current, {
        silent: true,
        onlyCardKeys: activeKeys,
      }).catch(() => {});
    };

    const timer = window.setInterval(poll, 8000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        poll();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAllCardsMode, activeUnifiedCardKeysStr, loadUnifiedTasks]);

  // Derived unified view filtering & pagination
  const unifiedView = React.useMemo(() => {
    if (!isAllCardsMode) {
      return {
        pageTasks: tasks,
        totalFiltered: totalTaskCount,
        totalPages: totalPages,
        safePage: page,
        statusCounts: { all: 0, active: 0, success: 0, failed: 0 },
      };
    }

    const q = debouncedSearchQuery.trim().toLowerCase();
    const searchMatched = q
      ? unifiedTasks.filter((item) =>
          [
            item.email,
            item.account,
            item.status,
            item.status_text,
            item.error_code,
            item.task_id,
            item.source_masked_key,
          ]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        )
      : unifiedTasks;

    let activeCount = 0;
    let successCount = 0;
    let failedCount = 0;
    for (const item of searchMatched) {
      if (isActiveStatus(item.status)) activeCount += 1;
      else if (isSuccessStatus(item.status)) successCount += 1;
      else if (isFailureStatus(item.status) || item.status === 'cancelled') {
        failedCount += 1;
      }
    }

    const filtered = filterTasksByStatus(searchMatched, statusFilter);
    const computedTotalPages = Math.max(
      1,
      Math.ceil(filtered.length / UNIFIED_PAGE_SIZE)
    );
    const safePage = Math.min(page, computedTotalPages);
    const start = (safePage - 1) * UNIFIED_PAGE_SIZE;

    return {
      pageTasks: filtered.slice(start, start + UNIFIED_PAGE_SIZE),
      totalFiltered: filtered.length,
      totalPages: computedTotalPages,
      safePage,
      statusCounts: {
        all: searchMatched.length,
        active: activeCount,
        success: successCount,
        failed: failedCount,
      },
    };
  }, [
    isAllCardsMode,
    tasks,
    totalTaskCount,
    totalPages,
    page,
    debouncedSearchQuery,
    unifiedTasks,
    statusFilter,
  ]);

  const handleSelectCard = React.useCallback(
    (next: CardSelection) => {
      selectCard(next);
      setPage(1);
      setStatusFilter('all');
    },
    [selectCard]
  );

  const handleRefreshQuota = React.useCallback(async () => {
    if (refreshing || savedCards.length === 0) return;
    setRefreshing(true);
    try {
      if (isAllCardsMode) {
        const cardsSnapshot = savedCardsRef.current;
        const [, dashRes] = await Promise.allSettled([
          runWithConcurrency(cardsSnapshot, 4, async (entry) => {
            try {
              const info = await api.verifyCard(entry.cardKey);
              updateCardInfo(info, entry.cardKey);
            } catch {
              // keep existing card info on transient error
            }
          }),
          loadUnifiedTasks(cardsSnapshot, { silent: true }),
        ]);
        if (dashRes.status === 'rejected') {
          throw dashRes.reason;
        }
        pushToast(t('refresh'), 'info');
      } else if (activeCardKey) {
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
          updateCardInfo(verifyRes.value, activeCardKey);
        }
        if (dashRes.status === 'rejected') {
          throw dashRes.reason;
        }
        pushToast(t('refresh'), 'info');
      }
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
    isAllCardsMode,
    lang,
    loadDashboardData,
    loadUnifiedTasks,
    pushToast,
    refreshing,
    savedCards.length,
    t,
    updateCardInfo,
  ]);

  const handleCancelAccount = React.useCallback(
    async (
      accountId: string,
      overrideCardKey?: string,
      overrideProvider?: CdkProvider
    ) => {
      const targetCardKey = overrideCardKey || activeCardKey;
      if (!targetCardKey || !accountId) return;
      const targetProvider =
        overrideProvider || detectCdkProvider(targetCardKey);
      try {
        const res = await api.cancelAccount(
          targetCardKey,
          accountId,
          targetProvider
        );
        const refreshed = await api.verifyCard(targetCardKey);
        updateCardInfo(refreshed, targetCardKey);
        if (isAllCardsMode) {
          await loadUnifiedTasks(savedCardsRef.current, {
            silent: true,
            onlyCardKeys: [targetCardKey],
          });
        } else {
          await loadDashboardData(
            targetCardKey,
            pageRef.current,
            searchQueryRef.current,
            {
              silent: true,
              includeQueueActivity: true,
            }
          );
        }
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
    [
      activeCardKey,
      isAllCardsMode,
      lang,
      loadDashboardData,
      loadUnifiedTasks,
      pushToast,
      t,
      updateCardInfo,
    ]
  );

  const handleExportAll = React.useCallback(async () => {
    try {
      let items: Array<{ email?: string; result_link?: string }> = [];
      if (isAllCardsMode) {
        const results = await runWithConcurrency(
          savedCardsRef.current,
          4,
          async (entry) => {
            try {
              const res = await api.exportByCard(
                entry.cardKey,
                searchQueryRef.current,
                entry.provider
              );
              return res.accounts || [];
            } catch {
              return [];
            }
          }
        );
        items = results.flat();
      } else if (activeCardKey) {
        const res = await api.exportByCard(
          activeCardKey,
          searchQueryRef.current,
          activeProvider
        );
        items = res.accounts || [];
      }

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
  }, [activeCardKey, activeProvider, isAllCardsMode, lang, pushToast, t]);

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

  const handleStatusFilterChange = React.useCallback(
    (next: TaskStatusFilter) => {
      setStatusFilter(next);
      setPage(1);
    },
    []
  );

  const handleToggleExpand = React.useCallback((taskKey: string) => {
    setExpandedTaskIds((prev) => ({
      ...prev,
      [taskKey]: !prev[taskKey],
    }));
  }, []);

  const handleOpenBatchCheck = React.useCallback(() => {
    setBatchCheckMounted(true);
    setBatchCheckOpen(true);
  }, []);

  const handleOpenAddCards = React.useCallback(() => {
    setAddCardsMounted(true);
    setAddCardsOpen(true);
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

  if (savedCards.length === 0) {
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
  const g3mMaintenance: G3mMaintenanceState | null = effectiveCreateIsG3m
    ? (!isAllCardsMode ? queueActivity?.maintenance : null) ||
      effectiveCreateCard?.cardInfo.maintenance ||
      null
    : null;
  const remainingQuotaNumber = Number(cardInfo?.remaining_quota || 0);
  const sidebarTaskCount = isAllCardsMode
    ? unifiedTasks.length
    : totalTaskCount;
  const isMultiCard = savedCards.length > 1;

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-6">
      {effectiveCreateIsG3m && g3mMaintenance?.enabled && (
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
            savedCards={savedCards}
            selection={selection}
            isAllCardsMode={isAllCardsMode}
            cardInfo={cardInfo}
            isG3m={isG3m}
            refreshing={refreshing}
            isDashboardLoading={isDashboardLoading}
            totalTaskCount={sidebarTaskCount}
            activeCountByCard={activeCountByCard}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onSelectCard={handleSelectCard}
            onRemoveCard={removeCard}
            onOpenAddCards={handleOpenAddCards}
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
                isAllCardsMode={isAllCardsMode}
                tasks={unifiedView.pageTasks}
                totalTaskCount={unifiedView.totalFiltered}
                isDashboardLoading={isDashboardLoading}
                searchQuery={searchInput}
                onSearchChange={handleSearchChange}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                statusCounts={unifiedView.statusCounts}
                page={unifiedView.safePage}
                totalPages={unifiedView.totalPages}
                onPageChange={setPage}
                queueActivity={queueActivity}
                expandedTaskIds={expandedTaskIds}
                onToggleExpand={handleToggleExpand}
                onSelectSourceCard={handleSelectCard}
                onExportAll={handleExportAll}
                onCopyLink={handleCopy}
                onRequestCancel={handleRequestCancel}
              />
            ) : (
              <CreateTaskWorkspace
                isG3m={effectiveCreateIsG3m}
                g3mMaintenance={g3mMaintenance}
                targetCards={isAllCardsMode ? savedCards : undefined}
                selectedTargetCardKey={
                  isAllCardsMode ? effectiveCreateCardKey || undefined : undefined
                }
                onSelectTargetCardKey={
                  isAllCardsMode ? setCreateTargetCardKey : undefined
                }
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

      {rechargeMounted && activeCardKey && (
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
                  switchActiveKey(res.new_card_key, refreshed, activeCardKey);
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
                  updateCardInfo(refreshed, activeCardKey);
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
                switchActiveKey(res.new_card_key, refreshed, activeCardKey);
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
                  switchActiveKey(firstKey, refreshed, activeCardKey);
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

      {addCardsMounted && (
        <React.Suspense fallback={null}>
          <AddCardsModal
            open={addCardsOpen}
            onOpenChange={setAddCardsOpen}
            onAddCards={addCards}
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
              await handleCancelAccount(
                id,
                pendingCancelTask.source_card_key,
                pendingCancelTask.source_provider
              );
            }}
          />
        </React.Suspense>
      )}

      {changeCardModalMounted && (
        <React.Suspense fallback={null}>
          <ConfirmModal
            open={changeCardConfirmOpen}
            onOpenChange={setChangeCardConfirmOpen}
            title={
              isMultiCard
                ? t('clear_all_confirm_title')
                : t('change_card_confirm_title')
            }
            description={
              isMultiCard
                ? t('clear_all_confirm_desc', { count: savedCards.length })
                : t('change_card_confirm_desc', {
                    card: cardInfo?.masked_key || '',
                  })
            }
            warningText={
              isMultiCard
                ? t('clear_all_confirm_warning')
                : t('change_card_confirm_warning')
            }
            confirmLabel={
              isMultiCard
                ? t('clear_all_confirm_btn')
                : t('change_card_confirm_btn')
            }
            cancelLabel={t('keep_btn')}
            confirmVariant={isMultiCard ? 'destructive' : 'yellow'}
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
