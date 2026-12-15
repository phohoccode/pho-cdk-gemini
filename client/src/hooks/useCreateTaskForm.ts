import * as React from 'react';
import {
  api,
  ApiError,
  type AccountRow,
  type CardInfo,
  type ServicePlan,
  type ServiceSettings,
  type SubmitAccountPayload,
  type VerificationMethod,
} from '@/lib/api';
import { parseQuickAccounts } from '@/lib/accountParser';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import { createEmptyRow } from '@/lib/taskUtils';
import type { Language, TranslationKey } from '@/i18n/translations';

let cachedLegacyPlans: ServicePlan[] | null = null;

interface UseCreateTaskFormOptions {
  activeCardKey: string | null;
  isG3m: boolean;
  settings: ServiceSettings;
  lang: Language;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pushToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  onCardRefreshed: (info: CardInfo) => void;
  onSubmittedSuccess: () => Promise<void> | void;
  onPreloadTasksAfterSubmit?: () => Promise<void>;
}

export function useCreateTaskForm({
  activeCardKey,
  isG3m,
  settings,
  lang,
  t,
  pushToast,
  onCardRefreshed,
  onSubmittedSuccess,
  onPreloadTasksAfterSubmit,
}: UseCreateTaskFormOptions) {
  const [plans, setPlans] = React.useState<ServicePlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = React.useState('');
  const [serviceType, setServiceType] = React.useState<
    'link_only' | 'subscribe'
  >('subscribe');
  const [default2faMethod, setDefault2faMethod] =
    React.useState<VerificationMethod>('authenticator');
  const [quickText, setQuickText] = React.useState('');
  const [rows, setRows] = React.useState<AccountRow[]>([createEmptyRow()]);
  const [duplicateNotice, setDuplicateNotice] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const quickStats = React.useMemo(
    () => parseQuickAccounts(quickText),
    [quickText]
  );

  React.useEffect(() => {
    if (!activeCardKey || isG3m) return;
    if (cachedLegacyPlans) {
      setPlans(cachedLegacyPlans);
      if (cachedLegacyPlans.length > 0) {
        setSelectedPlanId((prev) => prev || String(cachedLegacyPlans![0].id));
      }
      return;
    }
    let cancelled = false;
    api
      .getPlans()
      .then((res) => {
        if (cancelled) return;
        cachedLegacyPlans = res.plans;
        setPlans(res.plans);
        if (res.plans.length > 0) {
          setSelectedPlanId((prev) => prev || String(res.plans[0].id));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCardKey, isG3m]);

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

  const resetForm = React.useCallback(() => {
    setDefault2faMethod('authenticator');
    setQuickText('');
    setDuplicateNotice('');
    setRows([createEmptyRow('authenticator')]);
  }, []);

  const select2faMethod = React.useCallback((method: VerificationMethod) => {
    setDefault2faMethod(method);
    setRows((prev) => prev.map((r) => ({ ...r, verification_method: method })));
  }, []);

  const updateRow = React.useCallback(
    (id: string, patch: Partial<AccountRow>) => {
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    []
  );

  const removeRow = React.useCallback(
    (id: string) => {
      setRows((prev) =>
        prev.length > 1
          ? prev.filter((r) => r.id !== id)
          : [createEmptyRow(isG3m ? default2faMethod : 'authenticator')]
      );
    },
    [default2faMethod, isG3m]
  );

  const addRow = React.useCallback(() => {
    setRows((prev) => [
      ...prev,
      createEmptyRow(isG3m ? default2faMethod : 'authenticator'),
    ]);
  }, [default2faMethod, isG3m]);

  const splitQuickAccounts = React.useCallback(() => {
    if (quickStats.accounts.length === 0) {
      pushToast(t('account_list'), 'error');
      return;
    }
    const mappedRows: AccountRow[] = quickStats.accounts.map((acc) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      email: acc.email,
      password: acc.password,
      twofa_key: acc.twofa_key,
      verification_method:
        isG3m && acc.verification_method === 'backup_code'
          ? 'backup_code'
          : isG3m
          ? default2faMethod
          : 'authenticator',
      backup_code_1: acc.backup_code_1 || '',
      backup_code_2: acc.backup_code_2 || '',
    }));
    setRows(mappedRows);
    if (isG3m && mappedRows.every((r) => r.verification_method === 'backup_code')) {
      setDefault2faMethod('backup_code');
    }
    setDuplicateNotice(
      quickStats.duplicateCount > 0
        ? t('duplicate_skipped', {
            count: quickStats.duplicateCount,
            emails: quickStats.duplicateEmails.join(', '),
          })
        : ''
    );
    pushToast(
      t('quick_accounts_ready', { count: quickStats.validCount }),
      'success'
    );
  }, [default2faMethod, isG3m, pushToast, quickStats, t]);

  const prepareSubmitTasks = React.useCallback(async (): Promise<() => void> => {
    if (!activeCardKey) {
      throw new Error('NO_ACTIVE_CARD');
    }

    let candidateRows = rows.filter((r) => r.email.trim() || r.password.trim());
    if (candidateRows.length === 0 && quickStats.accounts.length > 0) {
      candidateRows = quickStats.accounts.map((a) => ({
        id: `${Math.random()}`,
        email: a.email,
        password: a.password,
        twofa_key: a.twofa_key,
        verification_method:
          isG3m && a.verification_method === 'backup_code'
            ? 'backup_code'
            : isG3m
            ? default2faMethod
            : 'authenticator',
        backup_code_1: a.backup_code_1 || '',
        backup_code_2: a.backup_code_2 || '',
      }));
      setRows(candidateRows);
    }

    if (candidateRows.length === 0) {
      pushToast(t('no_tasks_desc'), 'error');
      throw new Error('NO_CANDIDATE_ROWS');
    }

    const accountsText = candidateRows
      .map((r) =>
        [r.email.trim(), r.password.trim(), r.twofa_key.trim()]
          .filter((part, idx) => idx < 2 || part !== '')
          .join('|')
      )
      .join('\n');

    const g3mAccounts: SubmitAccountPayload[] = candidateRows.map((r) =>
      r.verification_method === 'backup_code'
        ? {
            email: r.email.trim(),
            password: r.password.trim(),
            verification_method: 'backup_code',
            backup_code_1: r.backup_code_1.trim(),
            backup_code_2: r.backup_code_2.trim(),
          }
        : {
            email: r.email.trim(),
            password: r.password.trim(),
            verification_method: 'authenticator',
            secret_key: r.twofa_key.trim(),
            twofa_key: r.twofa_key.trim(),
          }
    );

    setSubmitting(true);
    try {
      const planNumeric = Number(selectedPlanId);
      const res = await api.submitTasks(
        isG3m
          ? {
              card_key: activeCardKey,
              provider: 'g3m',
              service_type: 'subscribe',
              accounts: g3mAccounts,
            }
          : {
              card_key: activeCardKey,
              provider: 'legacy',
              service_type: serviceType,
              plan_id: selectedPlanId
                ? Number.isFinite(planNumeric)
                  ? planNumeric
                  : selectedPlanId
                : undefined,
              accounts_text: accountsText,
            }
      );

      const refreshed = await api.verifyCard(activeCardKey);
      onCardRefreshed(refreshed);

      const submittedCount = res.submitted?.length ?? 0;
      const failedCount = res.failed?.length ?? 0;
      const duplicateCount =
        res.submitted?.filter((s) => s.duplicate).length ?? 0;

      if (submittedCount > 0) {
        if (onPreloadTasksAfterSubmit) {
          await onPreloadTasksAfterSubmit().catch(() => {});
        }
        return () => {
          setQuickText('');
          setRows([createEmptyRow(isG3m ? default2faMethod : 'authenticator')]);
          setDuplicateNotice('');
          void onSubmittedSuccess();
          pushToast(
            failedCount
              ? t('submitted_tasks_partial_toast', {
                  count: submittedCount,
                  failed: failedCount,
                })
              : t('submitted_tasks_toast', { count: submittedCount }),
            'success'
          );
          if (duplicateCount > 0) {
            pushToast(t('g3m_duplicate_info', { count: duplicateCount }), 'info');
          }
        };
      }

      const firstFail = res.failed?.[0];
      pushToast(
        localizeErrorCode(
          firstFail?.error_code,
          firstFail?.reason || firstFail?.message || res.message,
          lang
        ) || t('no_tasks_submitted'),
        'error'
      );
      throw new Error('NO_TASKS_SUBMITTED');
    } catch (err) {
      if (
        !(err instanceof Error && err.message === 'NO_TASKS_SUBMITTED')
      ) {
        pushToast(
          err instanceof ApiError
            ? localizeErrorCode(err.errorCode, err.message, lang)
            : err instanceof Error
            ? localizeUpstreamMessage(err.message, lang)
            : t('submit_failed'),
          'error'
        );
      }
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [
    activeCardKey,
    default2faMethod,
    isG3m,
    lang,
    onCardRefreshed,
    onPreloadTasksAfterSubmit,
    onSubmittedSuccess,
    pushToast,
    quickStats.accounts,
    rows,
    selectedPlanId,
    serviceType,
    t,
  ]);

  const submitTasks = React.useCallback(async () => {
    try {
      const commit = await prepareSubmitTasks();
      commit();
    } catch {
      // Error toast already pushed inside prepareSubmitTasks
    }
  }, [prepareSubmitTasks]);

  return {
    plans,
    selectedPlanId,
    setSelectedPlanId,
    serviceType,
    setServiceType,
    default2faMethod,
    select2faMethod,
    quickText,
    setQuickText,
    quickStats,
    rows,
    updateRow,
    removeRow,
    addRow,
    duplicateNotice,
    submitting,
    splitQuickAccounts,
    submitTasks,
    prepareSubmitTasks,
    resetForm,
  };
}
