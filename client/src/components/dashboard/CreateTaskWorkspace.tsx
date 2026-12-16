import * as React from 'react';
import { ChevronDown, ChevronUp, Plus, Send, Sparkles } from 'lucide-react';
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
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
  const [showManualRows, setShowManualRows] = React.useState(false);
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

  const showTargetCardSelector = Boolean(
    targetCards &&
      targetCards.length > 1 &&
      selectedTargetCardKey &&
      onSelectTargetCardKey
  );
  const showPlanSelector = !isG3m && plans.length > 1;
  const showServiceSelector =
    !isG3m && settings.enable_link_only && settings.enable_subscribe;
  const hasSelectors =
    showTargetCardSelector || showPlanSelector || showServiceSelector;

  const filledRowsCount = React.useMemo(
    () => rows.filter((r) => r.email.trim() || r.password.trim()).length,
    [rows]
  );

  const handleAction = async () => {
    const commit = await onPrepareSubmit();
    pendingCommitRef.current = commit;
  };

  const handleSweepChange = () => {
    const commit = pendingCommitRef.current;
    pendingCommitRef.current = null;
    commit?.();
  };

  const handleSplitAndExpand = () => {
    onSplitQuickAccounts();
    setShowManualRows(true);
  };

  return (
    <Card>
      <div className="overflow-hidden rounded-[inherit]">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-900/[0.02] px-3.5 py-3 sm:p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <CardTitle className="text-base sm:text-xl">{t('new_task')}</CardTitle>
          <Badge
            variant="default"
            className="shrink-0 whitespace-nowrap font-mono text-xs"
          >
            {isG3m
              ? t('g3m_price')
              : serviceType === 'subscribe'
              ? subPriceText
              : linkPriceText}
          </Badge>
        </CardHeader>

        <div className="space-y-4 p-3.5 sm:p-5">
          {/* Render selectors ONLY when there are >= 2 real options to pick */}
          {hasSelectors && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {showTargetCardSelector && (
                <GlassSelect
                  label={
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                      {t('target_card_label')}
                    </span>
                  }
                  value={selectedTargetCardKey!}
                  onValueChange={(next) => {
                    if (next) onSelectTargetCardKey!(next);
                  }}
                  className="!w-full"
                  options={targetCards!.map((entry) => ({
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

              {showPlanSelector && (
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

              {showServiceSelector && (
                <div className="space-y-1.5 sm:col-span-2">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65">
                    {t('service_type')}
                  </span>
                  <GlassTabs<'link_only' | 'subscribe'>
                    aria-label={t('service_type')}
                    size="lg"
                    value={serviceType}
                    onValueChange={onSelectServiceType}
                    highlightClassName="bg-white shadow-sm border border-slate-900/8 dark:bg-sky-500/30 dark:border-sky-300/30 dark:shadow-none"
                    className="w-full *:flex-1 border border-slate-900/10 !bg-slate-900/[0.04] sm:w-auto sm:*:flex-none dark:border-white/10 dark:!bg-white/[0.04]"
                    options={[
                      { value: 'subscribe', label: t('full_sub') },
                      { value: 'link_only', label: t('link_only') },
                    ]}
                  />
                </div>
              )}
            </div>
          )}

          {/* Primary full-width account list input */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quickAccountInput"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65"
              >
                {t('account_list')}
              </label>
              <Badge variant="neutral" className="font-mono text-xs">
                {t('quick_stats_summary', {
                  valid: quickStats.validCount,
                  dup: quickStats.duplicateCount,
                })}
              </Badge>
            </div>
            <Textarea
              id="quickAccountInput"
              rows={6}
              value={quickText}
              onChange={(e) => onQuickTextChange(e.target.value)}
              placeholder={
                isG3m
                  ? t('quick_fill_placeholder_g3m')
                  : t('quick_fill_placeholder')
              }
              className="min-h-[156px] w-full font-mono text-xs sm:text-sm"
              spellCheck={false}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PasteButton size="md" onPaste={onQuickTextChange} />
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  onClick={() => setShowManualRows((v) => !v)}
                >
                  <span>
                    {t('edit_rows_toggle')}
                    {filledRowsCount > 0 ? ` (${filledRowsCount})` : ''}
                  </span>
                  {showManualRows ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </div>
              {quickStats.validCount > 0 && (
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  onClick={handleSplitAndExpand}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t('quick_fill_button')}</span>
                </Button>
              )}
            </div>
          </div>

          {/* Collapsible manual row editor */}
          {showManualRows && (
            <div className="space-y-3 rounded-2xl border border-slate-900/10 bg-slate-900/[0.015] p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
              <div className="flex items-center justify-between gap-2">
                {isG3m ? (
                  <GlassTabs<VerificationMethod>
                    aria-label={t('verification_method')}
                    size="sm"
                    value={default2faMethod}
                    onValueChange={onSelect2faMethod}
                    highlightClassName="bg-white shadow-sm border border-slate-900/8 dark:bg-sky-500/30 dark:border-sky-300/30 dark:shadow-none"
                    className="shrink-0 border border-slate-900/10 !bg-slate-900/[0.04] [&_[role=radio]]:!h-8 [&_[role=radio]]:!px-2.5 sm:[&_[role=radio]]:!px-3 dark:border-white/10 dark:!bg-white/[0.04]"
                    options={[
                      {
                        value: 'authenticator',
                        'aria-label': 'Authenticator',
                        label: (
                          <>
                            <span className="sm:hidden">2FA</span>
                            <span className="hidden sm:inline">Authenticator</span>
                          </>
                        ),
                      },
                      {
                        value: 'backup_code',
                        'aria-label': 'Backup Codes',
                        label: (
                          <>
                            <span className="sm:hidden">Backup</span>
                            <span className="hidden sm:inline">Backup Codes</span>
                          </>
                        ),
                      },
                    ]}
                  />
                ) : (
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-white/55">
                    {t('account_list')}
                  </span>
                )}
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  onClick={onAddRow}
                  className="shrink-0 !h-10 !px-3 text-xs sm:!px-4 sm:text-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('add_account')}</span>
                </Button>
              </div>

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
            </div>
          )}

          {duplicateNotice && (
            <Alert variant="warning" className="py-2.5 text-xs font-semibold">
              {duplicateNotice}
            </Alert>
          )}

          {isMaintenanceBlocked && (
            <Alert variant="destructive" className="text-xs font-semibold">
              {isG3mMaintenance
                ? g3mMaintenance?.reason
                  ? `${t('g3m_maintenance_banner')}: ${g3mMaintenance.reason}`
                  : t('g3m_maintenance_banner')
                : t('maintenance_mode')}
            </Alert>
          )}

          <div className="border-t border-slate-900/10 pt-3.5 dark:border-white/10">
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
              icon={<Send className="h-5 w-5" />}
              sweep={{
                from: 'center',
                colors: LIQUID_WAVE_COLORS,
                tune: LIQUID_SWEEP_TUNE,
                change: handleSweepChange,
              }}
              className="h-13 w-full justify-between bg-emerald-600 text-base text-white transition-colors duration-300 disabled:!opacity-70 data-[state=success]:bg-sky-500 data-[state=success]:text-white"
            >
              {t('submit_task')}
            </GlassActionButton>
          </div>
        </div>
      </div>
    </Card>
  );
}
