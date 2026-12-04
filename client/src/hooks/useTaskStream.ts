import * as React from 'react';
import type { CdkProvider, TaskItem } from '@/lib/api';
import { isTerminalStatus } from '@/lib/taskUtils';

interface UseTaskStreamOptions {
  activeCardKey: string | null;
  activeProvider: CdkProvider;
  isG3m: boolean;
  tasks: TaskItem[];
  onTaskPatch: (patch: Partial<TaskItem> & { task_id: string }) => void;
  onTerminalTask: () => void;
  onFallbackRefresh: () => void;
}

export function useTaskStream({
  activeCardKey,
  activeProvider,
  isG3m,
  tasks,
  onTaskPatch,
  onTerminalTask,
  onFallbackRefresh,
}: UseTaskStreamOptions) {
  const onTaskPatchRef = React.useRef(onTaskPatch);
  const onTerminalTaskRef = React.useRef(onTerminalTask);
  const onFallbackRefreshRef = React.useRef(onFallbackRefresh);

  onTaskPatchRef.current = onTaskPatch;
  onTerminalTaskRef.current = onTerminalTask;
  onFallbackRefreshRef.current = onFallbackRefresh;

  const activeTaskIdsKey = React.useMemo(
    () =>
      tasks
        .filter((item) => !isTerminalStatus(item.status))
        .map((item) => item.task_id)
        .join(','),
    [tasks]
  );

  React.useEffect(() => {
    if (!activeCardKey || !activeTaskIdsKey) return;
    const taskIds = activeTaskIdsKey.split(',').filter(Boolean);
    const controller = new AbortController();
    let stopped = false;

    const startStream = async () => {
      try {
        const resp = await fetch('/api/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({
            card_key: activeCardKey,
            provider: activeProvider,
            task_ids: taskIds,
          }),
          signal: controller.signal,
        });
        if (!resp.ok || !resp.body) return;

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(5).trim());
              if (payload?.task_id) {
                onTaskPatchRef.current(payload);
                if (isTerminalStatus(payload.status)) {
                  onTerminalTaskRef.current();
                }
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        // stream aborted or closed
      }
    };

    startStream();

    const fallbackTimer = setInterval(
      () => {
        onFallbackRefreshRef.current();
      },
      isG3m ? 10000 : 8000
    );

    return () => {
      stopped = true;
      controller.abort();
      clearInterval(fallbackTimer);
    };
  }, [activeCardKey, activeProvider, isG3m, activeTaskIdsKey]);
}
