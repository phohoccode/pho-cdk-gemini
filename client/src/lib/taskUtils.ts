import type { Language } from '../i18n/translations.ts';
import type {
  AccountRow,
  TaskProgressStep,
  VerificationMethod,
} from '../types/cdk.ts';
import { localizeStepLabel } from './localize.ts';

export function createEmptyRow(
  method: VerificationMethod = 'authenticator'
): AccountRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: '',
    password: '',
    twofa_key: '',
    verification_method: method,
    backup_code_1: '',
    backup_code_2: '',
  };
}

export function getStatusBadgeVariant(
  status: string
): 'lime' | 'yellow' | 'red' | 'cyan' | 'neutral' {
  if (status === 'done' || status === 'success' || status === 'bind_success') {
    return 'lime';
  }
  if (status === 'running') return 'cyan';
  if (status === 'queued' || status === 'pending') return 'neutral';
  if (status === 'bind_failed' || status === 'failed' || status === 'daohao') {
    return 'red';
  }
  return 'neutral';
}

export function isFailureStatus(status: string): boolean {
  return ['failed', 'bind_failed', 'daohao'].includes(status);
}

export function isTerminalStatus(status: string): boolean {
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

export function formatQuotaFromUnits(units: number): string {
  return (units / 2).toFixed(1);
}

export function formatTaskTime(iso?: string): string {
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

export function summarizeTimeline(steps: TaskProgressStep[], lang: Language): string {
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
