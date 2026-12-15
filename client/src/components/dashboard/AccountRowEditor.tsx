import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useLanguage } from '@/contexts/LanguageContext';
import type { AccountRow } from '@/lib/api';

interface AccountRowEditorProps {
  row: AccountRow;
  index: number;
  isG3m: boolean;
  onChange: (id: string, patch: Partial<AccountRow>) => void;
  onRemove: (id: string) => void;
}

export const AccountRowEditor = React.memo(function AccountRowEditor({
  row,
  index,
  isG3m,
  onChange,
  onRemove,
}: AccountRowEditorProps) {
  const { t } = useLanguage();

  return (
    <div className="cv-auto grid grid-cols-[1fr_auto] items-center gap-2 py-2.5 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] md:gap-2 md:py-2">
      <span className="col-start-1 row-start-1 inline-flex w-fit items-center rounded-full border border-sky-500/30 bg-sky-500/12 px-2.5 py-0.5 font-mono text-[11px] font-bold text-sky-700 md:hidden dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200">
        #{index + 1}
      </span>
      <Input
        value={row.email}
        onChange={(e) => onChange(row.id, { email: e.target.value })}
        placeholder={t('email')}
        className="col-span-2 row-start-2 h-10 px-3 font-mono text-xs md:col-span-1 md:col-start-1 md:row-start-1"
        spellCheck={false}
      />
      <Input
        value={row.password}
        onChange={(e) => onChange(row.id, { password: e.target.value })}
        placeholder={t('password')}
        className="col-span-2 row-start-3 h-10 px-3 font-mono text-xs md:col-span-1 md:col-start-2 md:row-start-1"
        spellCheck={false}
      />
      {isG3m && row.verification_method === 'backup_code' ? (
        <div className="col-span-2 row-start-4 grid grid-cols-2 gap-2 md:col-span-1 md:col-start-3 md:row-start-1">
          <Input
            value={row.backup_code_1}
            onChange={(e) => onChange(row.id, { backup_code_1: e.target.value })}
            placeholder={t('backup_code_1')}
            maxLength={8}
            className="h-10 px-3 font-mono text-xs"
            spellCheck={false}
          />
          <Input
            value={row.backup_code_2}
            onChange={(e) => onChange(row.id, { backup_code_2: e.target.value })}
            placeholder={t('backup_code_2')}
            maxLength={8}
            className="h-10 px-3 font-mono text-xs"
            spellCheck={false}
          />
        </div>
      ) : (
        <Input
          value={row.twofa_key}
          onChange={(e) => onChange(row.id, { twofa_key: e.target.value })}
          placeholder={t('twofa')}
          className="col-span-2 row-start-4 h-10 px-3 font-mono text-xs md:col-span-1 md:col-start-3 md:row-start-1"
          spellCheck={false}
        />
      )}
      <button
        type="button"
        onClick={() => onRemove(row.id)}
        title={t('remove_row')}
        aria-label={t('remove_row')}
        className="col-start-2 row-start-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/12 text-rose-600 transition-colors hover:bg-rose-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] md:col-start-4 md:row-start-1 md:h-10 md:w-10 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/30"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
});
