'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Play,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  computeElapsedSeconds,
  computeRemainingSeconds,
  createFocusRepository,
  FOCUS_DURATION_PRESETS,
  FOCUS_MODES,
  formatCountdown,
  sumFocusedMinutes,
  type FocusMode,
  type FocusSession,
  type Habit,
  type Task,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';

function playCompletionTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18); // A5
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Ignore audio context restriction errors
  }
}

export function FocusWorkspace({
  userId,
  todayStr,
  dailyGoalMinutes,
  initialActiveSession,
  initialTodaySessions,
  openTasks,
  activeHabits,
}: {
  userId: string;
  todayStr: string;
  dailyGoalMinutes: number;
  initialActiveSession: FocusSession | null;
  initialTodaySessions: FocusSession[];
  openTasks: Task[];
  activeHabits: Habit[];
}) {
  const [activeSession, setActiveSession] = useState<FocusSession | null>(
    initialActiveSession
  );
  const [todaySessions, setTodaySessions] =
    useState<FocusSession[]>(initialTodaySessions);

  const [mode, setMode] = useState<FocusMode>(
    initialActiveSession?.mode ?? 'pomodoro'
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialActiveSession
      ? Math.round(initialActiveSession.plannedDurationSec / 60)
      : 25
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    initialActiveSession?.taskId ?? ''
  );
  const [selectedHabitId, setSelectedHabitId] = useState<string>(
    initialActiveSession?.habitId ?? ''
  );
  const [note, setNote] = useState<string>(initialActiveSession?.note ?? '');

  const [remainingSec, setRemainingSec] = useState<number>(() =>
    initialActiveSession
      ? computeRemainingSeconds(initialActiveSession)
      : 25 * 60
  );
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const autoCompletedRef = useRef<string | null>(null);

  const taskMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of openTasks) map.set(t.id, t.title);
    return map;
  }, [openTasks]);

  const habitMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of activeHabits) map.set(h.id, h.title);
    return map;
  }, [activeHabits]);

  const finishActiveSession = useCallback(
    async (
      session: FocusSession,
      status: 'completed' | 'abandoned',
      playSound = false
    ) => {
      setBusy(true);
      setErrorMessage(null);
      try {
        const elapsed =
          status === 'completed'
            ? Math.max(
                computeElapsedSeconds(session),
                computeRemainingSeconds(session) === 0
                  ? session.plannedDurationSec
                  : computeElapsedSeconds(session)
              )
            : computeElapsedSeconds(session);

        const supabase = createBrowserSupabaseClient();
        const repo = createFocusRepository(supabase);
        const res = await repo.finishSession(userId, session.id, status, {
          actualDurationSec: elapsed,
          note: note.trim() || null,
        });

        if (!res.ok) {
          setErrorMessage(res.error.message);
          return;
        }

        if (playSound) {
          playCompletionTone();
        }
        setActiveSession(null);
        setNote('');
        setTodaySessions((prev) => [res.data, ...prev]);
      } finally {
        setBusy(false);
      }
    },
    [userId, note]
  );

  // Drift-free timestamp tick while a session is running
  useEffect(() => {
    if (!activeSession) {
      setRemainingSec(durationMinutes * 60);
      document.title = 'Focus Timer — Disciplo';
      return;
    }

    const updateTick = () => {
      const rem = computeRemainingSeconds(activeSession);
      setRemainingSec(rem);
      document.title = `${formatCountdown(rem)} · Focus — Disciplo`;

      if (rem === 0 && autoCompletedRef.current !== activeSession.id) {
        autoCompletedRef.current = activeSession.id;
        void finishActiveSession(activeSession, 'completed', true);
      }
    };

    updateTick();
    const timer = window.setInterval(updateTick, 250);
    return () => {
      window.clearInterval(timer);
      document.title = 'Disciplo — Personal Discipline & Productivity';
    };
  }, [activeSession, durationMinutes, finishActiveSession]);

  async function handleStart() {
    setBusy(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createFocusRepository(supabase);
      const res = await repo.startSession(userId, {
        mode,
        plannedDurationSec: durationMinutes * 60,
        sessionDate: todayStr,
        taskId: selectedTaskId || null,
        habitId: selectedHabitId || null,
        note: note.trim() || null,
      });

      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }

      autoCompletedRef.current = null;
      setActiveSession(res.data);
      setRemainingSec(res.data.plannedDurationSec);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSession(sessionId: string) {
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createFocusRepository(supabase);
    const res = await repo.deleteSession(userId, sessionId);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setTodaySessions((prev) => prev.filter((s) => s.id !== sessionId));
  }

  const focusedMinutesToday = useMemo(
    () => sumFocusedMinutes(todaySessions),
    [todaySessions]
  );
  const goalPct = Math.min(
    100,
    Math.round((focusedMinutesToday / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const plannedSec = activeSession
    ? activeSession.plannedDurationSec
    : durationMinutes * 60;
  const progressRatio =
    plannedSec > 0 ? Math.max(0, Math.min(1, remainingSec / plannedSec)) : 0;
  const ringRadius = 104;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Focus Timer
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Timestamp-accurate deep work and Pomodoro sessions tied to your
            goals.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-2.5 text-right">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Today&apos;s Focus Goal
          </p>
          <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {focusedMinutesToday} / {dailyGoalMinutes} min ({goalPct}%)
          </p>
        </div>
      </div>

      {/* Goal Progress Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${goalPct}%` }}
        />
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Timer Card */}
        <Card className="lg:col-span-7 flex flex-col items-center justify-between space-y-6 py-8">
          {/* Mode Selector */}
          <div className="inline-flex flex-wrap justify-center gap-1.5 rounded-xl border border-border bg-surface-muted p-1">
            {FOCUS_MODES.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={Boolean(activeSession)}
                  onClick={() => {
                    setMode(opt.value);
                    setDurationMinutes(opt.defaultMinutes);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                    active
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Circular Countdown */}
          <div className="relative flex h-60 w-60 items-center justify-center">
            <svg className="-rotate-90 h-60 w-60" viewBox="0 0 240 240">
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className="text-surface-muted"
              />
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="text-accent transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-foreground">
                {formatCountdown(remainingSec)}
              </span>
              <span className="mt-1 text-xs font-medium uppercase tracking-wider text-muted">
                {activeSession ? 'Session Running' : `${durationMinutes} min`}
              </span>
            </div>
          </div>

          {/* Duration Presets (when idle) */}
          {!activeSession ? (
            <div className="flex flex-wrap justify-center gap-1.5">
              {FOCUS_DURATION_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(mins)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    durationMinutes === mins
                      ? 'border-accent bg-accent-subtle text-accent'
                      : 'border-border bg-surface text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          ) : null}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!activeSession ? (
              <Button size="lg" loading={busy} onClick={handleStart}>
                <Play className="h-4 w-4" />
                <span>Start Focus Session</span>
              </Button>
            ) : (
              <>
                <Button
                  size="lg"
                  loading={busy}
                  onClick={() =>
                    finishActiveSession(activeSession, 'completed', false)
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Complete Now</span>
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  loading={busy}
                  onClick={() =>
                    finishActiveSession(activeSession, 'abandoned', false)
                  }
                >
                  <Square className="h-4 w-4" />
                  <span>Stop Early</span>
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Session Context & Notes */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader
              title="Session Context"
              description="Link this session to a task or habit for structured reporting."
            />
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="focus-task"
                  className="block text-sm font-medium text-foreground"
                >
                  Linked Task (optional)
                </label>
                <select
                  id="focus-task"
                  disabled={Boolean(activeSession)}
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground disabled:opacity-60"
                >
                  <option value="">No task linked</option>
                  {openTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="focus-habit"
                  className="block text-sm font-medium text-foreground"
                >
                  Linked Habit (optional)
                </label>
                <select
                  id="focus-habit"
                  disabled={Boolean(activeSession)}
                  value={selectedHabitId}
                  onChange={(e) => setSelectedHabitId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground disabled:opacity-60"
                >
                  <option value="">No habit linked</option>
                  {activeHabits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="focus-note"
                  className="block text-sm font-medium text-foreground"
                >
                  Session Intention / Note
                </label>
                <textarea
                  id="focus-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What is the single deliverable for this block?"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title={`Today's Sessions (${todaySessions.length})`}
              description="Completed and stopped blocks logged today."
            />
            {todaySessions.length === 0 ? (
              <p className="text-sm text-foreground-secondary">
                No sessions completed today yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {todaySessions.map((session) => {
                  const taskTitle = session.taskId
                    ? taskMap.get(session.taskId)
                    : null;
                  const habitTitle = session.habitId
                    ? habitMap.get(session.habitId)
                    : null;
                  const minutes = Math.max(
                    1,
                    Math.round(session.actualDurationSec / 60)
                  );
                  const completed = session.status === 'completed';

                  return (
                    <div
                      key={session.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-muted" />
                          )}
                          <span className="text-sm font-medium capitalize text-foreground">
                            {session.mode.replace('_', ' ')}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-foreground-secondary">
                            {minutes}m
                          </span>
                        </div>
                        {taskTitle || habitTitle ? (
                          <p className="truncate text-xs text-accent">
                            {taskTitle || habitTitle}
                          </p>
                        ) : null}
                        {session.note ? (
                          <p className="truncate text-xs text-foreground-secondary">
                            {session.note}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(session.id)}
                        className="rounded-md p-1 text-muted hover:bg-danger-subtle hover:text-danger"
                        aria-label="Delete focus session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
