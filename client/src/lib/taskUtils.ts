import type { Language } from '../i18n/translations.ts';
import type {
  AccountRow,
  TaskItem,
  TaskProgressStep,
  TaskStatusFilter,
  VerificationMethod,
} from '../types/cdk.ts';
import { normalizeCardKeyInput } from './http.ts';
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

export function isSuccessStatus(status: string): boolean {
  return ['done', 'success', 'bind_success'].includes(status);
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

export function isActiveStatus(status: string): boolean {
  return !isTerminalStatus(status);
}

export function parseCardKeysInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\r\n,;]+/)) {
    const normalized = normalizeCardKeyInput(part);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function getTaskUniqueKey(task: Pick<TaskItem, 'task_id' | 'source_card_key'>): string {
  return task.source_card_key ? `${task.source_card_key}:${task.task_id}` : task.task_id;
}

function getTaskTimestamp(task: TaskItem): number {
  const raw = task.updated_at || task.created_at;
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? 0 : ms;
}

export function sortUnifiedTasks(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    const aActive = isActiveStatus(a.status) ? 1 : 0;
    const bActive = isActiveStatus(b.status) ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    const timeDiff = getTaskTimestamp(b) - getTaskTimestamp(a);
    if (timeDiff !== 0) return timeDiff;
    return String(b.task_id).localeCompare(String(a.task_id));
  });
}

export function filterTasksByStatus(
  tasks: TaskItem[],
  filter: TaskStatusFilter
): TaskItem[] {
  if (filter === 'all') return tasks;
  if (filter === 'active') return tasks.filter((t) => isActiveStatus(t.status));
  if (filter === 'success') return tasks.filter((t) => isSuccessStatus(t.status));
  if (filter === 'failed') {
    return tasks.filter(
      (t) => isFailureStatus(t.status) || t.status === 'cancelled'
    );
  }
  return tasks;
}

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, limit), items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const current = nextIndex++;
        results[current] = await worker(items[current], current);
      }
    })
  );
  return results;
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
