import * as React from 'react';
import { Plus, Send, Sparkles } from 'lucide-react';
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { GlassSelect } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { PasteButton } from '@/components/ui/PasteButton';
import { AccountRowEditor } from '@/components/dashboard/AccountRowEditor';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  AccountRow,
  G3mMaintenanceState,
  SavedCardEntry,
  ServicePlan,
  ServiceSettings,
  VerificationMethod,
} from '@/lib/api';
import type { QuickParseStats } from '@/lib/accountParser';
import { localizePlanName } from '@/lib/localize';
import {
  LIQUID_SWEEP_TUNE,
  LIQUID_WAVE_COLORS,
  useWarmSweep,
} from '@/lib/sweepConfig';
import { cn } from '@/lib/utils';

interface CreateTaskWorkspaceProps {
  isG3m: boolean;
  g3mMaintenance?: G3mMaintenanceState | null;
  targetCards?: SavedCardEntry[];
  selectedTargetCardKey?: string;
  onSelectTargetCardKey?: (cardKey: string) => void;
  settings: ServiceSettings;
  plans: ServicePlan[];
  selectedPlanId: string;
  onSelectPlanId: (id: string) => void;
  serviceType: 'link_only' | 'subscribe';
  onSelectServiceType: (type: 'link_only' | 'subscribe') => void;
  default2faMethod: VerificationMethod;
  onSelect2faMethod: (method: VerificationMethod) => void;
  quickText: string;
  onQuickTextChange: (text: string) => void;
  quickStats: QuickParseStats;
  onSplitQuickAccounts: () => void;
  rows: AccountRow[];
  onUpdateRow: (id: string, patch: Partial<AccountRow>) => void;
  onRemoveRow: (id: string) => void;
  onAddRow: () => void;
  duplicateNotice: string;
  submitting: boolean;
  onPrepareSubmit: () => Promise<() => void>;
}

export function CreateTaskWorkspace({
  isG3m,
  g3mMaintenance,
  targetCards,
  selectedTargetCardKey,
  onSelectTargetCardKey,
  settings,
  plans,
  selectedPlanId,
  onSelectPlanId,
  serviceType,
  onSelectServiceType,
  default2faMethod,
  onSelect2faMethod,
  quickText,
  onQuickTextChange,
  quickStats,
  onSplitQuickAccounts,
  rows,
  onUpdateRow,
  onRemoveRow,
  onAddRow,
  duplicateNotice,
  submitting,
  onPrepareSubmit,
}: CreateTaskWorkspaceProps) {
  const { lang, t } = useLanguage();
  const pendingCommitRef = React.useRef<(() => void) | null>(null);
  useWarmSweep('submitTaskActionBtn', 'center');

  const currentPlan = plans.find((p) => String(p.id) === selectedPlanId);
  const linkPriceText = currentPlan?.link_quota
    ? t('quota_per_account', { quota: currentPlan.link_quota })
    : t('link_only_price');
  const subPriceText = currentPlan?.subscribe_quota
    ? t('quota_per_account', { quota: currentPlan.subscribe_quota })
    : t('full_sub_price');

  const isG3mMaintenance = isG3m && Boolean(g3mMaintenance?.enabled);
  const isMaintenanceBlocked = settings.maintenance_mode || isG3mMaintenance;

  const handleAction = async () => {
    const commit = await onPrepareSubmit();
    pendingCommitRef.current = commit;
  };

  const handleSweepChange = () => {
    const commit = pendingCommitRef.current;
    pendingCommitRef.current = null;
    commit?.();
  };

  return (
    <Card>
      <div className="overflow-hidden rounded-[inherit]">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-900/[0.02] p-4 sm:p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="min-w-0">
            <CardTitle className="text-lg sm:text-xl">{t('new_task')}</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {t('select_service')}
            </CardDescription>
          </div>
          <Badge
            variant="default"
            className="shrink-0 whitespace-nowrap font-mono text-[11px] sm:text-xs"
          >
            {isG3m
              ? t('g3m_price')
              : serviceType === 'subscribe'
              ? subPriceText
              : linkPriceText}
          </Badge>
        </CardHeader>

        <div className="divide-y divide-slate-900/10 dark:divide-white/10">
          <div className="grid grid-cols-1 divide-y divide-slate-900/10 lg:grid-cols-12 lg:items-stretch lg:divide-x lg:divide-y-0 dark:divide-white/10">
            <div className="space-y-4 p-4 sm:p-5 lg:col-span-5">
              {targetCards &&
                targetCards.length > 1 &&
                selectedTargetCardKey &&
                onSelectTargetCardKey && (
                  <GlassSelect
                    label={
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                        {t('target_card_label')}
                      </span>
                    }
                    value={selectedTargetCardKey}
                    onValueChange={(next) => {
                      if (next) onSelectTargetCardKey(next);
                    }}
                    className="!w-full"
                    options={targetCards.map((entry) => ({
                      value: entry.cardKey,
                      label: t('target_card_option', {
                        provider: entry.provider === 'g3m' ? 'G3M' : 'P3M',
                        card: entry.cardInfo.masked_key,
                        remaining: entry.cardInfo.remaining_quota,
                        total: entry.cardInfo.total_quota,
                      }),
                    }))}
                  />
                )}
              {isG3m ? (
                <>
                  <div className="rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-4 dark:border-white/12 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-slate-900 dark:text-white">
                        {t('g3m_plan_name')}
                      </strong>
                      <Badge variant="default" className="font-mono text-[11px]">
                        G3M
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-white/65">
                      {t('g3m_plan_desc')}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                      {t('verification_method')}
                    </h4>
                    <div className="divide-y divide-slate-900/10 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-900/[0.02] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
                      {(
                        [
                          {
                            id: 'authenticator' as const,
                            label: t('method_authenticator'),
                          },
                          {
                            id: 'backup_code' as const,
                            label: t('method_backup_code'),
                          },
                        ]
                      ).map((opt) => {
                        const active = default2faMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onSelect2faMethod(opt.id)}
                            className={cn(
                              'flex w-full cursor-pointer items-center gap-3 p-3.5 text-left text-sm font-semibold transition-colors',
                              active
                                ? 'bg-sky-500/14 text-slate-950 dark:bg-sky-500/18 dark:text-white'
                                : 'text-slate-700 hover:bg-slate-900/[0.04] hover:text-slate-950 dark:text-white/75 dark:hover:bg-white/[0.05] dark:hover:text-white'
                            )}
                          >
                            <span
                              className={cn(
                                'h-4 w-4 shrink-0 rounded-full border transition-all',
                                active
                                  ? 'border-sky-500 bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.45)] dark:border-sky-300 dark:bg-sky-400 dark:shadow-[0_0_10px_rgba(56,189,248,0.6)]'
                                  : 'border-slate-900/25 bg-white dark:border-white/30 dark:bg-white/5'
                              )}
                            />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {plans.length > 0 && (
                    <GlassSelect
                      label={
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                          {t('plan_label')}
                        </span>
                      }
                      value={selectedPlanId}
                      onValueChange={(next) => {
                        if (next) onSelectPlanId(next);
                      }}
                      className="!w-full"
                      options={plans.map((plan) => ({
                        value: String(plan.id),
                        label: localizePlanName(plan.name, lang),
                      }))}
                    />
                  )}

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                      {t('service_type')}
                    </h4>
                    <div className="divide-y divide-slate-900/10 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-900/[0.02] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
                      {settings.enable_link_only && (
                        <button
                          type="button"
                          onClick={() => onSelectServiceType('link_only')}
                          className={cn(
                            'flex w-full cursor-pointer items-start gap-3 p-3.5 text-left transition-colors',
                            serviceType === 'link_only'
                              ? 'bg-sky-500/14 dark:bg-sky-500/18'
                              : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-1 h-4 w-4 shrink-0 rounded-full border transition-all',
                              serviceType === 'link_only'
                                ? 'border-sky-500 bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.45)] dark:border-sky-300 dark:bg-sky-400 dark:shadow-[0_0_10px_rgba(56,189,248,0.6)]'
                                : 'border-slate-900/25 bg-white dark:border-white/30 dark:bg-white/5'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-sm text-slate-900 dark:text-white">
                                {t('link_only')}
                              </strong>
                              <Badge
                                variant="neutral"
                                className="font-mono text-[11px]"
                              >
                                {linkPriceText}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-white/65">
                              {t('link_only_desc')}
                            </p>
                          </div>
                        </button>
                      )}

                      {settings.enable_subscribe && (
                        <button
                          type="button"
                          onClick={() => onSelectServiceType('subscribe')}
                          className={cn(
                            'flex w-full cursor-pointer items-start gap-3 p-3.5 text-left transition-colors',
                            serviceType === 'subscribe'
                              ? 'bg-sky-500/14 dark:bg-sky-500/18'
                              : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-1 h-4 w-4 shrink-0 rounded-full border transition-all',
                              serviceType === 'subscribe'
                                ? 'border-sky-500 bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.45)] dark:border-sky-300 dark:bg-sky-400 dark:shadow-[0_0_10px_rgba(56,189,248,0.6)]'
                                : 'border-slate-900/25 bg-white dark:border-white/30 dark:bg-white/5'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-sm text-slate-900 dark:text-white">
                                {t('full_sub')}
                              </strong>
                              <Badge
                                variant="default"
                                className="font-mono text-[11px]"
                              >
                                {subPriceText}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-white/70">
                              {t('full_sub_desc')}
                            </p>
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-3 bg-slate-900/[0.015] p-4 sm:p-5 lg:col-span-7 dark:bg-white/[0.015]">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="quickAccountInput"
                  className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65"
                >
                  {t('quick_fill_title')}
                </label>
                <Badge variant="neutral" className="text-[11px]">
                  {t('quick_fill_badge')}
                </Badge>
              </div>
              <Textarea
                id="quickAccountInput"
                rows={4}
                value={quickText}
                onChange={(e) => onQuickTextChange(e.target.value)}
                placeholder={
                  isG3m
                    ? t('quick_fill_placeholder_g3m')
                    : t('quick_fill_placeholder')
                }
                className="min-h-[112px] flex-1 font-mono text-xs"
                spellCheck={false}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-white/65">
                  {t('quick_stats_summary', {
                    valid: quickStats.validCount,
                    dup: quickStats.duplicateCount,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <PasteButton size="sm" onPaste={onQuickTextChange} />
                  <Button
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={onSplitQuickAccounts}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{t('quick_fill_button')}</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-white/75">
                {t('account_list')}
              </h4>
              <Badge variant="neutral" className="font-mono text-[11px]">
                {rows.length}
              </Badge>
            </div>

            <div className="space-y-2">
              <div className="hidden md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] md:gap-2 md:pr-1.5 md:text-[11px] md:font-bold md:uppercase md:text-slate-500 dark:md:text-white/55">
                <span>{t('email')}</span>
                <span>{t('password')}</span>
                <span>{t('twofa')}</span>
                <span className="w-10" />
              </div>

              <div className="max-h-96 divide-y divide-slate-900/10 overflow-x-hidden overflow-y-auto md:max-h-72 md:pr-1.5 dark:divide-white/10">
                {rows.map((row, idx) => (
                  <AccountRowEditor
                    key={row.id}
                    row={row}
                    index={idx}
                    isG3m={isG3m}
                    onChange={onUpdateRow}
                    onRemove={onRemoveRow}
                  />
                ))}
              </div>

              {duplicateNotice && (
                <Alert variant="warning" className="py-2.5 text-xs font-semibold">
                  {duplicateNotice}
                </Alert>
              )}
            </div>

            {isMaintenanceBlocked && (
              <Alert variant="destructive" className="text-xs font-semibold">
                {isG3mMaintenance
                  ? g3mMaintenance?.reason
                    ? `${t('g3m_maintenance_banner')}: ${g3mMaintenance.reason}`
                    : t('g3m_maintenance_banner')
                  : t('maintenance_mode')}
              </Alert>
            )}

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-900/10 pt-4 sm:grid-cols-12 sm:gap-3 dark:border-white/10">
              <Button
                type="button"
                variant="neutral"
                size="lg"
                onClick={onAddRow}
                className="sm:col-span-4"
              >
                <Plus className="h-4 w-4" />
                <span>{t('add_account')}</span>
              </Button>

              <GlassActionButton
                id="submitTaskActionBtn"
                material="tinted"
                size="lg"
                aria-label={t('submit_task')}
                disabled={submitting || isMaintenanceBlocked}
                pendingLabel={t('submitting')}
                successLabel={t('submitted_label')}
                errorLabel={t('submit_task')}
                onAction={handleAction}
                icon={<Send className="h-4 w-4" />}
                sweep={{
                  from: 'center',
                  colors: LIQUID_WAVE_COLORS,
                  tune: LIQUID_SWEEP_TUNE,
                  change: handleSweepChange,
                }}
                className="w-full justify-between bg-emerald-600 text-white transition-colors duration-300 disabled:!opacity-70 data-[state=success]:bg-sky-500 data-[state=success]:text-white sm:col-span-8"
              >
                {t('submit_task')}
              </GlassActionButton>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
