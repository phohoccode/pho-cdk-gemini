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
  type CardTaskStats,
  type CdkProvider,
  type G3mMaintenanceState,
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

const PAGE_SIZE = 10;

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
const AddCardsModal = React.lazy(() =>
  import('@/components/modals/AddCardsModal').then((m) => ({
    default: m.AddCardsModal,
  }))
);
const CardListModal = React.lazy(() =>
  import('@/components/modals/CardListModal').then((m) => ({
    default: m.CardListModal,
  }))
);
const ConfirmModal = React.lazy(() =>
  import('@/components/modals/ConfirmModal').then((m) => ({
    default: m.ConfirmModal,
  }))
);

function DashboardPanelFallback() {
  return (
    <div className="liquid-glass-card mobile-flat-card rounded-none p-4 sm:rounded-[24px] sm:p-6">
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

function summarizeTaskStats(items: TaskItem[]): CardTaskStats {
  let active = 0;
  let success = 0;
  let failed = 0;
  for (const item of items) {
    if (isActiveStatus(item.status)) active += 1;
    else if (isSuccessStatus(item.status)) success += 1;
    else if (isFailureStatus(item.status) || item.status === 'cancelled') {
      failed += 1;
    }
  }
  return { active, success, failed };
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

  // Single-card & unified tasks state
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [unifiedTasks, setUnifiedTasks] = React.useState<TaskItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<TaskStatusFilter>('all');
  const [taskStatsByCard, setTaskStatsByCard] = React.useState<
    Record<string, CardTaskStats>
  >({});
  const [createTargetCardKey, setCreateTargetCardKey] = React.useState<string>('');

  // Shared search & pagination
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);

  // Modals (lazy-mounted on first open)
  const [addCardsOpen, setAddCardsOpen] = React.useState(false);
  const [addCardsMounted, setAddCardsMounted] = React.useState(false);
  const [cardListOpen, setCardListOpen] = React.useState(false);
  const [cardListMounted, setCardListMounted] = React.useState(false);
  const [pendingCancelTask, setPendingCancelTask] =
    React.useState<TaskItem | null>(null);
  const [cancelModalMounted, setCancelModalMounted] = React.useState(false);
  const [changeCardConfirmOpen, setChangeCardConfirmOpen] =
    React.useState(false);
  const [changeCardModalMounted, setChangeCardModalMounted] =
    React.useState(false);

  const loadSeqRef = React.useRef(0);
  const dashboardAbortRef = React.useRef<AbortController | null>(null);
  const skipNextAutoLoadRef = React.useRef(false);
  const resetFormRef = React.useRef<() => void>(() => {});
  const unifiedTasksRef = React.useRef<TaskItem[]>(unifiedTasks);
  const taskStatsByCardRef = React.useRef<Record<string, CardTaskStats>>(taskStatsByCard);
  unifiedTasksRef.current = unifiedTasks;
  taskStatsByCardRef.current = taskStatsByCard;

  React.useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearchQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchInput);
    }, 250);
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
    setTaskStatsByCard({});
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
    prepareVerifyCard,
    addCards,
    removeCard,
    changeCard,
    updateCardInfo,
  } = useCardSession({
    lang,
    t,
    pushToast,
    onWorkspaceActivated: handleWorkspaceActivated,
    onCardCleared: handleCardCleared,
  });

  const savedCardsRef = React.useRef(savedCards);
  savedCardsRef.current = savedCards;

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

  const loadSingleCardTasks = React.useCallback(
    async (cardKey: string, options?: { silent?: boolean }) => {
      const seq = ++loadSeqRef.current;
      dashboardAbortRef.current?.abort();
      const controller = new AbortController();
      dashboardAbortRef.current = controller;

      const silent = Boolean(options?.silent);
      if (!silent) {
        setTasksLoading(true);
      }
      try {
        const provider = detectCdkProvider(cardKey);
        const tasksRes = await api.listTasks(
          cardKey,
          1,
          '',
          50,
          provider,
          controller.signal
        );
        if (seq !== loadSeqRef.current) return;
        const sorted = sortUnifiedTasks(tasksRes.tasks);
        setTasks(sorted);
        const cardStats = summarizeTaskStats(sorted);
        setTaskStatsByCard((prev) => {
          const cur = prev[cardKey];
          if (
            cur &&
            cur.active === cardStats.active &&
            cur.success === cardStats.success &&
            cur.failed === cardStats.failed
          ) {
            return prev;
          }
          return { ...prev, [cardKey]: cardStats };
        });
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
              return {
                ok: false as const,
                cardKey: entry.cardKey,
                tasks: [] as TaskItem[],
              };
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
          merged = [...retained, ...Array.from(fetchedMap.values()).flat()];
        } else {
          merged = Array.from(fetchedMap.values()).flat();
        }

        const sorted = sortUnifiedTasks(merged);
        setUnifiedTasks(sorted);

        const nextStatsMap: Record<string, CardTaskStats> = isPartial
          ? { ...taskStatsByCardRef.current }
          : {};
        for (const r of fetchedByCard) {
          if (r.ok || !isPartial) {
            nextStatsMap[r.cardKey] = summarizeTaskStats(r.tasks);
          }
        }
        setTaskStatsByCard(nextStatsMap);

        if (isPartial) {
          const completedCardKeys = cardsToFetch
            .map((c) => c.cardKey)
            .filter(
              (k) =>
                (prevActiveByCard.get(k) || 0) >
                (nextStatsMap[k]?.active || 0)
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
        await loadSingleCardTasks(activeCardKey, { silent: true });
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

  React.useEffect(() => {
    if (savedCards.length === 0) return;

    if (isAllCardsMode) {
      if (skipNextAutoLoadRef.current) {
        skipNextAutoLoadRef.current = false;
        return;
      }
      loadUnifiedTasks(savedCardsRef.current).catch(() => {});
      return;
    }

    if (!activeCardKey) return;
    if (skipNextAutoLoadRef.current) {
      skipNextAutoLoadRef.current = false;
      return;
    }
    loadSingleCardTasks(activeCardKey).catch(() => {});
  }, [
    isAllCardsMode,
    savedCardKeysSignature,
    savedCards.length,
    activeCardKey,
    loadSingleCardTasks,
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
        return changed ? sortUnifiedTasks(next) : prev;
      });
    },
    []
  );

  React.useEffect(() => {
    if (isAllCardsMode || !activeCardKey || tasksLoading) return;
    const nextStats = summarizeTaskStats(tasks);
    setTaskStatsByCard((prev) => {
      const cur = prev[activeCardKey];
      if (
        cur &&
        cur.active === nextStats.active &&
        cur.success === nextStats.success &&
        cur.failed === nextStats.failed
      ) {
        return prev;
      }
      return { ...prev, [activeCardKey]: nextStats };
    });
  }, [isAllCardsMode, activeCardKey, tasks, tasksLoading]);

  const handleTerminalTask = React.useCallback(() => {
    if (!activeCardKey) return;
    api
      .verifyCard(activeCardKey)
      .then((info) => updateCardInfo(info, activeCardKey))
      .catch(() => {});
  }, [activeCardKey, updateCardInfo]);

  const handleFallbackRefresh = React.useCallback(() => {
    if (!activeCardKey) return;
    loadSingleCardTasks(activeCardKey, { silent: true }).catch(() => {});
  }, [activeCardKey, loadSingleCardTasks]);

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
    return Object.entries(taskStatsByCard)
      .filter(([, stats]) => stats.active > 0)
      .map(([key]) => key)
      .sort()
      .join('|');
  }, [isAllCardsMode, taskStatsByCard]);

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

  // Unified search, status filter, and pagination for BOTH single-card and multi-card
  const taskView = React.useMemo(() => {
    const sourceTasks = isAllCardsMode ? unifiedTasks : tasks;
    const q = debouncedSearchQuery.trim().toLowerCase();
    const searchMatched = q
      ? sourceTasks.filter((item) =>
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
      : sourceTasks;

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
      Math.ceil(filtered.length / PAGE_SIZE)
    );
    const safePage = Math.min(page, computedTotalPages);
    const start = (safePage - 1) * PAGE_SIZE;

    return {
      pageTasks: filtered.slice(start, start + PAGE_SIZE),
      totalFiltered: filtered.length,
      totalAll: sourceTasks.length,
      totalPages: computedTotalPages,
      safePage,
      statusCounts: {
        all: searchMatched.length,
        active: activeCount,
        success: successCount,
        failed: failedCount,
      },
    };
  }, [isAllCardsMode, unifiedTasks, tasks, debouncedSearchQuery, statusFilter, page]);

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
          loadSingleCardTasks(activeCardKey, { silent: true }),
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
    loadSingleCardTasks,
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
          await loadSingleCardTasks(targetCardKey, { silent: true });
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
      loadSingleCardTasks,
      loadUnifiedTasks,
      pushToast,
      t,
      updateCardInfo,
    ]
  );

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

  const handleOpenAddCards = React.useCallback(() => {
    setAddCardsMounted(true);
    setAddCardsOpen(true);
  }, []);

  const handleOpenCardList = React.useCallback(() => {
    setCardListMounted(true);
    setCardListOpen(true);
    const missingKeys = savedCardsRef.current
      .map((c) => c.cardKey)
      .filter((k) => !taskStatsByCardRef.current[k]);
    if (missingKeys.length > 0) {
      loadUnifiedTasks(savedCardsRef.current, {
        silent: true,
        onlyCardKeys: missingKeys,
      }).catch(() => {});
    }
  }, [loadUnifiedTasks]);

  const handleOpenChangeCard = React.useCallback(() => {
    setChangeCardModalMounted(true);
    setChangeCardConfirmOpen(true);
  }, []);

  const handleRequestCancel = React.useCallback((task: TaskItem) => {
    setCancelModalMounted(true);
    setPendingCancelTask(task);
  }, []);

  const isMultiCard = savedCards.length > 1;

  React.useEffect(() => {
    if (!isMultiCard && cardListOpen) {
      setCardListOpen(false);
    }
  }, [isMultiCard, cardListOpen]);

  if (savedCards.length === 0) {
    return (
      <CdkHeroEntry
        cdkInput={cdkInput}
        onCdkInputChange={setCdkInput}
        verifying={verifying}
        onPrepareVerify={() => prepareVerifyCard()}
      />
    );
  }

  const isDashboardLoading = refreshing || tasksLoading;
  const g3mMaintenance: G3mMaintenanceState | null = effectiveCreateIsG3m
    ? effectiveCreateCard?.cardInfo.maintenance || null
    : null;

  return (
    <main className="mx-auto w-full max-w-7xl px-0 py-2 sm:px-6 sm:py-6">
      {effectiveCreateIsG3m && g3mMaintenance?.enabled && (
        <Alert
          variant="destructive"
          className="mx-3 mb-3 text-xs font-semibold sm:mx-0 sm:mb-4"
        >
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
      <div className="grid grid-cols-1 items-start gap-2 sm:gap-6 lg:grid-cols-12">
        <React.Suspense
          fallback={
            <aside className="lg:sticky lg:top-20 lg:col-span-3">
              <DashboardPanelFallback />
            </aside>
          }
        >
          <CardSidebar
            savedCards={savedCards}
            isAllCardsMode={isAllCardsMode}
            cardInfo={cardInfo}
            isG3m={isG3m}
            refreshing={refreshing}
            isDashboardLoading={isDashboardLoading}
            totalTaskCount={taskView.totalAll}
            taskStatsByCard={taskStatsByCard}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenCardList={handleOpenCardList}
            onOpenAddCards={handleOpenAddCards}
            onOpenChangeCard={handleOpenChangeCard}
            onRefreshQuota={handleRefreshQuota}
          />
        </React.Suspense>

        <section className="min-w-0 lg:col-span-9">
          <React.Suspense fallback={<DashboardPanelFallback />}>
            {activeTab === 'tasks' ? (
              <TasksWorkspace
                isAllCardsMode={isAllCardsMode}
                tasks={taskView.pageTasks}
                totalTaskCount={taskView.totalFiltered}
                isDashboardLoading={isDashboardLoading}
                searchQuery={searchInput}
                onSearchChange={handleSearchChange}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                statusCounts={taskView.statusCounts}
                page={taskView.safePage}
                totalPages={taskView.totalPages}
                onPageChange={setPage}
                expandedTaskIds={expandedTaskIds}
                onToggleExpand={handleToggleExpand}
                onSelectSourceCard={handleSelectCard}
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

      {cardListMounted && (
        <React.Suspense fallback={null}>
          <CardListModal
            open={cardListOpen}
            onOpenChange={setCardListOpen}
            savedCards={savedCards}
            selection={selection}
            isAllCardsMode={isAllCardsMode}
            taskStatsByCard={taskStatsByCard}
            onSelectCard={handleSelectCard}
            onRemoveCard={removeCard}
            onOpenAddCards={handleOpenAddCards}
            onOpenClearAll={handleOpenChangeCard}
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
