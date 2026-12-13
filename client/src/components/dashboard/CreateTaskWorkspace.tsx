import { Plus, Send, Sparkles } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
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
import { AccountRowEditor } from '@/components/dashboard/AccountRowEditor';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  AccountRow,
  G3mMaintenanceState,
  ServicePlan,
  ServiceSettings,
  VerificationMethod,
} from '@/lib/api';
import type { QuickParseStats } from '@/lib/accountParser';
import { localizePlanName } from '@/lib/localize';
import { cn } from '@/lib/utils';

interface CreateTaskWorkspaceProps {
  isG3m: boolean;
  g3mMaintenance?: G3mMaintenanceState | null;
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
  onSubmit: () => void;
}

export function CreateTaskWorkspace({
  isG3m,
  g3mMaintenance,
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
  onSubmit,
}: CreateTaskWorkspaceProps) {
  const { lang, t } = useLanguage();

  const currentPlan = plans.find((p) => String(p.id) === selectedPlanId);
  const linkPriceText = currentPlan?.link_quota
    ? t('quota_per_account', { quota: currentPlan.link_quota })
    : t('link_only_price');
  const subPriceText = currentPlan?.subscribe_quota
    ? t('quota_per_account', { quota: currentPlan.subscribe_quota })
    : t('full_sub_price');

  const isG3mMaintenance = isG3m && Boolean(g3mMaintenance?.enabled);
  const isMaintenanceBlocked = settings.maintenance_mode || isG3mMaintenance;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b-2 border-black bg-white p-3.5 sm:p-5">
        <div className="min-w-0">
          <CardTitle className="text-lg sm:text-xl">{t('new_task')}</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {t('select_service')}
          </CardDescription>
        </div>
        <Badge
          variant="yellow"
          className="shrink-0 whitespace-nowrap font-mono text-[11px] sm:text-xs"
        >
          {isG3m
            ? t('g3m_price')
            : serviceType === 'subscribe'
            ? subPriceText
            : linkPriceText}
        </Badge>
      </CardHeader>

      <div className="divide-y-2 divide-black">
        <div className="grid grid-cols-1 divide-y-2 divide-black lg:grid-cols-12 lg:items-stretch lg:divide-x-2 lg:divide-y-0">
          <div className="space-y-4 p-3.5 sm:p-5 lg:col-span-5">
            {isG3m ? (
              <>
                <div className="rounded-[5px] border-2 border-black bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">{t('g3m_plan_name')}</strong>
                    <Badge variant="neutral" className="font-mono text-[11px]">
                      G3M
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-medium text-neutral-800">
                    {t('g3m_plan_desc')}
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider">
                    {t('verification_method')}
                  </h4>
                  <div className="divide-y-2 divide-black overflow-hidden rounded-[5px] border-2 border-black">
                    {(
                      [
                        {
                          id: 'authenticator' as const,
                          label: t('method_authenticator'),
                          activeBg: 'bg-nb-yellow',
                        },
                        {
                          id: 'backup_code' as const,
                          label: t('method_backup_code'),
                          activeBg: 'bg-nb-yellow',
                        },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelect2faMethod(opt.id)}
                        className={cn(
                          'flex w-full items-center gap-3 p-3 text-left text-sm font-bold transition-colors cursor-pointer',
                          default2faMethod === opt.id
                            ? opt.activeBg
                            : 'bg-white hover:bg-neutral-100'
                        )}
                      >
                        <span
                          className={cn(
                            'h-4 w-4 shrink-0 rounded-full border-2 border-black',
                            default2faMethod === opt.id
                              ? 'bg-black'
                              : 'bg-white'
                          )}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                {plans.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider">
                      {t('plan_label')}
                    </label>
                    <Select value={selectedPlanId} onValueChange={onSelectPlanId}>
                      <SelectTrigger className="bg-white">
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
                        onClick={() => onSelectServiceType('link_only')}
                        className={cn(
                          'flex w-full items-start gap-3 p-3.5 text-left transition-colors cursor-pointer',
                          serviceType === 'link_only'
                            ? 'bg-nb-yellow'
                            : 'bg-white hover:bg-neutral-100'
                        )}
                      >
                        <span
                          className={cn(
                            'mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-black',
                            serviceType === 'link_only'
                              ? 'bg-black'
                              : 'bg-white'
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
                        onClick={() => onSelectServiceType('subscribe')}
                        className={cn(
                          'flex w-full items-start gap-3 p-3.5 text-left transition-colors cursor-pointer',
                          serviceType === 'subscribe'
                            ? 'bg-nb-yellow'
                            : 'bg-white hover:bg-neutral-100'
                        )}
                      >
                        <span
                          className={cn(
                            'mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-black',
                            serviceType === 'subscribe'
                              ? 'bg-black'
                              : 'bg-white'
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
              </>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-2.5 bg-background/60 p-3.5 sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quickAccountInput"
                className="text-xs font-bold uppercase tracking-wider"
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
              <span className="font-mono text-[11px] font-bold text-neutral-700">
                {t('quick_stats_summary', {
                  valid: quickStats.validCount,
                  dup: quickStats.duplicateCount,
                })}
              </span>
              <div className="flex items-center gap-1.5">
                <PasteButton
                  size="sm"
                  onPaste={onQuickTextChange}
                  className="h-8 w-8 shadow-[3px_3px_0px_0px_#000] active:translate-x-[3px] active:translate-y-[3px]"
                />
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

        <div className="space-y-4 p-3.5 sm:p-5">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider">
              {t('account_list')}
            </h4>
            <Badge variant="neutral" className="font-mono text-[11px]">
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
                <AccountRowEditor
                  key={row.id}
                  row={row}
                  index={idx}
                  isG3m={isG3m}
                  onChange={(patch) => onUpdateRow(row.id, patch)}
                  onRemove={() => onRemoveRow(row.id)}
                />
              ))}
            </div>

            {duplicateNotice && (
              <p className="border-l-4 border-black bg-nb-yellow px-3 py-2 text-xs font-bold">
                {duplicateNotice}
              </p>
            )}
          </div>

          {isMaintenanceBlocked && (
            <Alert variant="destructive" className="text-xs font-bold">
              {isG3mMaintenance
                ? g3mMaintenance?.reason
                  ? `${t('g3m_maintenance_banner')}: ${g3mMaintenance.reason}`
                  : t('g3m_maintenance_banner')
                : t('maintenance_mode')}
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-2.5 border-t-2 border-black pt-4 sm:grid-cols-12 sm:gap-3">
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

            <Button
              type="button"
              variant="lime"
              size="lg"
              disabled={submitting || isMaintenanceBlocked}
              onClick={onSubmit}
              className="sm:col-span-8"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? t('submitting') : t('submit_task')}</span>
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
