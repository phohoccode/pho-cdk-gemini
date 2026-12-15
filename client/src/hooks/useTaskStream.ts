import * as React from 'react';
import type { CdkProvider, TaskItem } from '@/lib/api';
import { isTerminalStatus } from '@/lib/taskUtils';

interface UseTaskStreamOptions {
  activeCardKey: string | null;
  activeProvider: CdkProvider;
  isG3m: boolean;
  tasks: TaskItem[];
  onTasksPatch: (patches: Array<Partial<TaskItem> & { task_id: string }>) => void;
  onTerminalTask: () => void;
  onFallbackRefresh: () => void;
}

export function useTaskStream({
  activeCardKey,
  activeProvider,
  isG3m,
  tasks,
  onTasksPatch,
  onTerminalTask,
  onFallbackRefresh,
}: UseTaskStreamOptions) {
  const onTasksPatchRef = React.useRef(onTasksPatch);
  const onTerminalTaskRef = React.useRef(onTerminalTask);
  const onFallbackRefreshRef = React.useRef(onFallbackRefresh);

  onTasksPatchRef.current = onTasksPatch;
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
    let streamHealthy = false;
    let lastEventAt = 0;
    const staleThresholdMs = isG3m ? 30000 : 25000;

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
        if (!resp.ok || !resp.body) {
          streamHealthy = false;
          return;
        }

        streamHealthy = true;
        lastEventAt = Date.now();

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          lastEventAt = Date.now();
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          const batchPatches: Array<Partial<TaskItem> & { task_id: string }> = [];
          let hasTerminal = false;

          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(5).trim());
              if (payload?.task_id) {
                batchPatches.push(payload);
                if (isTerminalStatus(payload.status)) {
                  hasTerminal = true;
                }
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }

          if (batchPatches.length > 0) {
            onTasksPatchRef.current(batchPatches);
          }
          if (hasTerminal) {
            onTerminalTaskRef.current();
          }
        }
        streamHealthy = false;
      } catch {
        streamHealthy = false;
        // stream aborted or closed
      }
    };

    startStream();

    const fallbackTimer = setInterval(
      () => {
        if (document.visibilityState === 'hidden') return;
        if (streamHealthy && Date.now() - lastEventAt < staleThresholdMs) {
          return;
        }
        onFallbackRefreshRef.current();
      },
      isG3m ? 10000 : 8000
    );

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !stopped) {
        onFallbackRefreshRef.current();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopped = true;
      streamHealthy = false;
      controller.abort();
      clearInterval(fallbackTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeCardKey, activeProvider, isG3m, activeTaskIdsKey]);
}
