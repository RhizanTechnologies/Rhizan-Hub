'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useAlert } from '@/context/AlertContext';
import { Header } from '@/components/Header';
import { StatCard } from '@/components/StatCard';
import { PriorityBadge } from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { CustomSelect } from '@/components/CustomSelect';
import {
  CheckSquare,
  AlertCircle,
  Clock,
  FolderKanban,
  Users,
  Building2,
  TrendingUp,
  ArrowRight,
  Plus,
  CheckCircle2,
  Calendar,
  Play,
  Square,
  DollarSign,
  Tag,
  Trash2,
  ExternalLink,
  Sparkles,
  Zap,
  Target,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Moon,
  MessageSquareQuote,
} from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { DashboardSummary, Project, Task, TimeEntry, Standup } from '@/types';

const TIMER_STORAGE_KEY = 'rhizan_active_timer_state';

export default function DashboardPage() {
  const { user } = useAuth();
  const { showAlert, showConfirm } = useAlert();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  // Live Timer states (synchronized with /time page)
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const [timerDescription, setTimerDescription] = useState('');
  const [timerProjectId, setTimerProjectId] = useState<string>('');
  const [timerTaskId, setTimerTaskId] = useState<string>('');
  const [timerBillable, setTimerBillable] = useState(true);

  // Quick Modals
  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [isActivityFeedOpen, setIsActivityFeedOpen] = useState(false);
  const [selectedActivityLog, setSelectedActivityLog] = useState<any | null>(null);
  const [selectedLoggedWork, setSelectedLoggedWork] = useState<any | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Quick Log Time Form State
  const [manualDate, setManualDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [manualHours, setManualHours] = useState('1');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualDescription, setManualDescription] = useState('');
  const [manualProjectId, setManualProjectId] = useState('');
  const [manualTaskId, setManualTaskId] = useState('');
  const [manualBillable, setManualBillable] = useState(true);

  // Quick New Task Form State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProjectId, setTaskProjectId] = useState('');
  const [taskPriority, setTaskPriority] = useState<'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [taskDueDate, setTaskDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [taskEstimatedHours, setTaskEstimatedHours] = useState('2');

  // Daily EOD Standup States (Optional)
  const [isStandupModalOpen, setIsStandupModalOpen] = useState(false);
  const [isStandupFeedOpen, setIsStandupFeedOpen] = useState(false);
  const [todayStandups, setTodayStandups] = useState<Standup[]>([]);
  const [myStandup, setMyStandup] = useState<Standup | null>(null);
  const [standupCompleted, setStandupCompleted] = useState('');
  const [standupPriorities, setStandupPriorities] = useState('');
  const [standupBlockers, setStandupBlockers] = useState('');
  const [isSubmittingStandup, setIsSubmittingStandup] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Format seconds into HH:MM:SS
  const formatStopwatch = (totalSecs: number): string => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Format duration into e.g. "2h 30m"
  const formatDurationText = (hours: number, minutes: number): string => {
    if (hours === 0 && minutes === 0) return '0m';
    if (hours === 0) return `${minutes}m`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}m`;
  };

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const [summaryRes, projectsRes, tasksRes] = await Promise.all([
        apiFetch<DashboardSummary>('/dashboard/summary'),
        apiFetch<Project[]>('/projects').catch(() => []),
        apiFetch<Task[]>('/tasks').catch(() => []),
      ]);

      if (summaryRes) setData(summaryRes);
      if (projectsRes) {
        setProjects(projectsRes);
        if (projectsRes.length > 0 && !timerProjectId) {
          setTimerProjectId(projectsRes[0]._id);
          setManualProjectId(projectsRes[0]._id);
        }
      }
      if (tasksRes) setTasks(tasksRes);
      loadStandups();
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadStandups = async () => {
    try {
      const res = await apiFetch<{ standups: Standup[]; myStandup: Standup | null }>('/standups/today');
      if (res) {
        setTodayStandups(res.standups || []);
        setMyStandup(res.myStandup || null);
        if (res.myStandup) {
          setStandupCompleted(res.myStandup.completedToday);
          setStandupPriorities(res.myStandup.prioritiesTomorrow);
          setStandupBlockers(res.myStandup.blockers || '');
        }
      }
    } catch (e) {
      console.error('Failed to load standups', e);
    }
  };

  const openStandupModal = () => {
    if (!myStandup) {
      const completedTaskTitles = (data?.myTasks || [])
        .filter((t) => t.status === 'DONE')
        .map((t) => `• ${t.title}`)
        .join('\n');

      const timeSummary = myHoursToday > 0 ? `Logged ${myHoursToday}h today across active deliverables.` : '';
      const autoFilled = [timeSummary, completedTaskTitles].filter(Boolean).join('\n');
      if (autoFilled && !standupCompleted) {
        setStandupCompleted(autoFilled);
      }
    }
    setIsStandupModalOpen(true);
  };

  const handleStandupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!standupCompleted.trim() || !standupPriorities.trim()) {
      showAlert('Please fill out what you completed today and priorities for tomorrow', { type: 'warning' });
      return;
    }

    try {
      setIsSubmittingStandup(true);
      await apiFetch<Standup>('/standups', {
        method: 'POST',
        body: JSON.stringify({
          completedToday: standupCompleted.trim(),
          prioritiesTomorrow: standupPriorities.trim(),
          blockers: standupBlockers.trim(),
          hoursWorked: myHoursToday,
        }),
      });

      setIsStandupModalOpen(false);
      showToast('🎉 Daily EOD Standup submitted successfully!');
      loadStandups();
    } catch (err: any) {
      showAlert(err.message || 'Failed to submit standup', { type: 'error' });
    } finally {
      setIsSubmittingStandup(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Restore active timer from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(TIMER_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.isRunning && parsed.startTimestamp) {
          const now = Date.now();
          const elapsed = Math.max(0, Math.floor((now - parsed.startTimestamp) / 1000));
          setElapsedSeconds(elapsed);
          setIsRunning(true);
          if (parsed.description) setTimerDescription(parsed.description);
          if (parsed.projectId) setTimerProjectId(parsed.projectId);
          if (parsed.taskId) setTimerTaskId(parsed.taskId);
          if (parsed.billable !== undefined) setTimerBillable(parsed.billable);

          timerRef.current = setInterval(() => {
            const currentElapsed = Math.max(0, Math.floor((Date.now() - parsed.startTimestamp) / 1000));
            setElapsedSeconds(currentElapsed);
          }, 1000);
        }
      } catch (e) {
        console.error('Failed to restore active timer', e);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Start Live Timer
  const startTimer = () => {
    const now = Date.now();
    setIsRunning(true);
    setElapsedSeconds(0);

    const timerData = {
      isRunning: true,
      startTimestamp: now,
      description: timerDescription,
      projectId: timerProjectId,
      taskId: timerTaskId,
      billable: timerBillable,
    };
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerData));

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const currentElapsed = Math.max(0, Math.floor((Date.now() - now) / 1000));
      setElapsedSeconds(currentElapsed);
    }, 1000);
    showToast('⏱️ Timer started! Tracking time on dashboard.');
  };

  // Stop Timer and Log to Backend
  const stopTimer = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const saved = localStorage.getItem(TIMER_STORAGE_KEY);
    let startTimestamp = Date.now() - elapsedSeconds * 1000;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.startTimestamp) startTimestamp = parsed.startTimestamp;
      } catch (e) {}
    }

    const startTimeFormatted = new Date(startTimestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const endTimeFormatted = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const totalMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    const projectId = timerProjectId || (projects.length > 0 ? projects[0]._id : '');

    try {
      await apiFetch<TimeEntry>('/time', {
        method: 'POST',
        body: JSON.stringify({
          project: projectId,
          task: timerTaskId || undefined,
          description: timerDescription.trim() || 'Work session',
          date: new Date().toISOString(),
          startTime: startTimeFormatted,
          endTime: endTimeFormatted,
          hours,
          minutes,
          billable: timerBillable,
          tag: 'Development',
        }),
      });

      localStorage.removeItem(TIMER_STORAGE_KEY);
      setIsRunning(false);
      setElapsedSeconds(0);
      setTimerDescription('');
      showToast(`✅ Successfully logged ${formatDurationText(hours, minutes)} for today!`);
      loadDashboard();
    } catch (err: any) {
      console.error('Failed to log timer entry', err);
      showAlert(err.message || 'Failed to save time entry', { type: 'error' });
    }
  };

  // Quick Preset Log (e.g. +30m, +1h)
  const handleQuickPresetLog = async (presetMins: number) => {
    const projectId = timerProjectId || (projects.length > 0 ? projects[0]._id : '');
    if (!projectId) {
      showAlert('Please select a project first', { type: 'warning' });
      return;
    }

    const hours = Math.floor(presetMins / 60);
    const minutes = presetMins % 60;

    try {
      await apiFetch<TimeEntry>('/time', {
        method: 'POST',
        body: JSON.stringify({
          project: projectId,
          task: timerTaskId || undefined,
          description: timerDescription.trim() || `Quick ${formatDurationText(hours, minutes)} session`,
          date: new Date().toISOString(),
          hours,
          minutes,
          billable: timerBillable,
          tag: 'Development',
        }),
      });

      showToast(`⚡ Logged ${formatDurationText(hours, minutes)} to today's timesheet!`);
      loadDashboard();
    } catch (err: any) {
      showAlert(err.message || 'Failed to log preset time', { type: 'error' });
    }
  };

  // Submit Manual Log Time Modal
  const handleManualLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualProjectId) {
      showAlert('Please select a project', { type: 'warning' });
      return;
    }

    const hrs = parseInt(manualHours) || 0;
    const mins = parseInt(manualMinutes) || 0;
    if (hrs === 0 && mins === 0) {
      showAlert('Please enter hours or minutes', { type: 'warning' });
      return;
    }

    try {
      await apiFetch<TimeEntry>('/time', {
        method: 'POST',
        body: JSON.stringify({
          project: manualProjectId,
          task: manualTaskId || undefined,
          description: manualDescription.trim() || 'Work session',
          date: manualDate ? new Date(manualDate).toISOString() : new Date().toISOString(),
          hours: hrs,
          minutes: mins,
          billable: manualBillable,
          tag: 'Development',
        }),
      });

      setIsLogTimeOpen(false);
      setManualDescription('');
      showToast(`✅ Successfully logged ${formatDurationText(hrs, mins)}!`);
      loadDashboard();
    } catch (err: any) {
      showAlert(err.message || 'Failed to log time', { type: 'error' });
    }
  };

  // Submit Quick New Task Modal
  const handleCreateTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    const chosenProj = projects.find((p) => p._id === taskProjectId);
    const isNonDev =
      chosenProj?.developmentPhase === 'NON_DEVELOPMENT' || chosenProj?.hasDevelopmentPhase === false;

    try {
      await apiFetch<Task>('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          priority: isNonDev ? undefined : taskPriority,
          status: 'TODO',
          project: taskProjectId || undefined,
          assignedTo: (user as any)?.id || undefined,
          dueDate: !isNonDev && taskDueDate ? new Date(taskDueDate).toISOString() : undefined,
          estimatedHours: !isNonDev ? parseFloat(taskEstimatedHours) || 2 : 0,
        }),
      });

      setIsNewTaskOpen(false);
      setTaskTitle('');
      showToast('✅ New task added to your board!');
      loadDashboard();
    } catch (err: any) {
      showAlert(err.message || 'Failed to create task', { type: 'error' });
    }
  };

  // Delete today's time entry
  const handleDeleteTimeEntry = (id: string) => {
    showConfirm(
      'Are you sure you want to delete this time entry? This cannot be undone.',
      async () => {
        try {
          await apiFetch(`/time/${id}`, { method: 'DELETE' });
          showToast('🗑️ Time entry removed');
          loadDashboard();
        } catch (err: any) {
          showAlert(err.message || 'Failed to delete time entry', { type: 'error' });
        }
      },
      {
        title: 'Delete Time Entry',
        confirmText: 'Delete',
        isDestructive: true,
      }
    );
  };

  // Toggle Task Completion directly from Dashboard
  const toggleTaskDone = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!data) return;

    const task = data.myTasks.find((t) => t._id === taskId);
    if (!task) return;

    const newStatus = task.status === 'DONE' ? 'TODO' : 'DONE';

    // Optimistic UI update
    setData({
      ...data,
      myTasks: data.myTasks.map((t) => (t._id === taskId ? { ...t, status: newStatus } : t)),
    });

    try {
      await apiFetch(`/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });
      showToast(newStatus === 'DONE' ? '🎉 Task marked as complete!' : 'Task moved back to To Do');
    } catch (err) {
      console.error('Failed to update task status:', err);
      loadDashboard();
    }
  };

  // 1-Click Track Time on a Specific Task
  const startTrackingForTask = (task: Task) => {
    const projId = typeof task.project === 'object' ? task.project?._id : (task.project as any);
    if (projId) setTimerProjectId(projId);
    setTimerTaskId(task._id);
    setTimerDescription(task.title);

    // Scroll smoothly to timer widget
    const timerElem = document.getElementById('dashboard-timer-section');
    if (timerElem) {
      timerElem.scrollIntoView({ behavior: 'smooth' });
    }

    if (!isRunning) {
      startTimer();
    } else {
      showToast(`🎯 Updated active timer to "${task.title}"`);
    }
  };

  // Calculations for Today's Time
  const todayTracking = data?.todayTimeTracking;
  const myHoursToday = todayTracking?.myHoursToday ?? 0;
  const teamHoursToday = todayTracking?.teamHoursToday ?? 0;
  const dailyTarget = todayTracking?.dailyTargetHours ?? 8;
  const todayProgressPercent = Math.min(100, Math.round((myHoursToday / dailyTarget) * 100));
  const todayEntries = todayTracking?.myEntriesToday || [];

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white dark:bg-[#151d2a] border border-teal-500/40 text-slate-900 dark:text-white px-4 py-3 rounded-2xl shadow-2xl shadow-black/80 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
          <span className="text-xs font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <Header
        title="Rhizan Operations Hub"
        subtitle={`Welcome back, ${user?.name || 'Abdulaziz'} 👋 • ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`}
      />

      <main className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Top 6 KPIs Grid (Uniform Cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-3.5">
          <StatCard
            label="Today's Hours"
            value={`${myHoursToday}h / 8h`}
            subtitle={`${todayProgressPercent}% daily goal`}
            icon={Clock}
            variant="teal"
          />
          <StatCard
            label="Due Today"
            value={data?.stats.tasksDueToday ?? 0}
            subtitle="Requires attention"
            icon={Calendar}
            variant={(data?.stats.tasksDueToday ?? 0) > 0 ? 'warning' : 'default'}
          />
          <StatCard
            label="Overdue Tasks"
            value={data?.stats.overdueTasks ?? 0}
            subtitle="Past deadline"
            icon={AlertCircle}
            variant={(data?.stats.overdueTasks ?? 0) > 0 ? 'danger' : 'default'}
          />
          <StatCard
            label="Active Projects"
            value={data?.stats.activeProjectsCount ?? 0}
            subtitle="In progress"
            icon={FolderKanban}
            variant="teal"
          />
          <StatCard
            label="Active Clients"
            value={data?.stats.activeClientsCount ?? 0}
            subtitle="In pipeline"
            icon={Building2}
            variant="success"
          />
          <StatCard
            label="Hours This Week"
            value={`${data?.stats.hoursThisWeek ?? 0}h`}
            subtitle="Team total"
            icon={TrendingUp}
          />
        </div>

        {/* Daily EOD Standup Banner / Feed Toggle (After Cards) */}
        <div className="p-3.5 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <Moon className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-white">Daily EOD Wrap-Up</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-neutral-700">
                  Optional
                </span>
                {todayStandups.length > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    • {todayStandups.length} checked in today
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {myStandup
                  ? 'You submitted your EOD wrap-up today. Great work!'
                  : 'Keep your team asynchronously aligned — share what you completed, tomorrow\'s plan, and any blockers.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {todayStandups.length > 0 && (
              <button
                type="button"
                onClick={() => setIsStandupFeedOpen(!isStandupFeedOpen)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#1a2436] text-slate-700 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-[#1e2a3c] text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Users className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>{isStandupFeedOpen ? 'Hide Standups' : `View Standups (${todayStandups.length})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={openStandupModal}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-md shadow-indigo-950/20 flex items-center gap-1.5"
            >
              <span>{myStandup ? 'Update My Standup' : '+ Share EOD Check-in'}</span>
            </button>
          </div>
        </div>

        {/* Standup Feed Drawer (when opened) */}
        {isStandupFeedOpen && todayStandups.length > 0 && (
          <div className="p-4 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-2xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#1e2a3c]">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>Today's Team Standup Check-ins ({todayStandups.length})</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {todayStandups.map((s) => (
                <div key={s._id} className="p-3.5 rounded-xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#1e2a3c] space-y-2.5 text-xs shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-[9px] flex items-center justify-center">
                        {s.userName?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">{s.userName}</span>
                        <span className="text-[10px] text-slate-500 dark:text-neutral-400">{s.userRole || 'Team Member'}</span>
                      </div>
                    </div>
                    {s.hoursWorked ? (
                      <span className="text-[10px] font-mono font-bold text-teal-700 dark:text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20">
                        {s.hoursWorked}h logged
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-[#1e2a3c]">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider block">
                        Completed Today:
                      </span>
                      <p className="text-[11px] text-slate-700 dark:text-neutral-200 whitespace-pre-line leading-relaxed">
                        {s.completedToday}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-teal-700 dark:text-teal-400 tracking-wider block">
                        Planning Tomorrow:
                      </span>
                      <p className="text-[11px] text-slate-700 dark:text-neutral-300 whitespace-pre-line leading-relaxed">
                        {s.prioritiesTomorrow}
                      </p>
                    </div>

                    {s.blockers && (
                      <div>
                        <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 tracking-wider block">
                          Blockers / Impediments:
                        </span>
                        <p className="text-[11px] text-rose-700 dark:text-rose-300/90 whitespace-pre-line leading-relaxed">
                          {s.blockers}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TODAY'S TIME TRACKING & LIVE TIMER HUB (High-Priority User Feature)       */}
        {/* ========================================================================= */}
        <div
          id="dashboard-timer-section"
          className="bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden"
        >
          {/* Subtle Ambient Background Glow */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />

          {/* Section Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100 dark:border-[#1e2a3c]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">Today's Time Tracking Hub</h2>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 font-bold border border-teal-500/20">
                    Live
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Track hours in real time, monitor your daily 8h capacity, and review today's logged work
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/time"
                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1 transition px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#151d2a] border border-slate-200 dark:border-[#1e2a3c]"
              >
                <span>View Full Timesheet</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Live Stopwatch & Quick Logging (6 Cols) */}
            <div className="lg:col-span-6 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isRunning ? 'bg-emerald-500 dark:bg-emerald-400 animate-ping' : 'bg-slate-400 dark:bg-neutral-600'
                    }`}
                  />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
                    {isRunning ? 'Timer Running' : 'Live Stopwatch'}
                  </span>
                </div>

                <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400 bg-teal-500/10 px-2.5 py-1 rounded-lg border border-teal-500/20">
                  {formatStopwatch(elapsedSeconds)}
                </span>
              </div>

              {/* Description Input */}
              <div>
                <input
                  type="text"
                  placeholder="What are you working on right now?"
                  value={timerDescription}
                  onChange={(e) => setTimerDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 outline-none focus:border-teal-500 transition"
                />
              </div>

              {/* Project & Task Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <CustomSelect
                  value={timerProjectId}
                  onChange={(val) => setTimerProjectId(val)}
                  placeholder="Select Project *"
                  options={projects.map((p) => ({
                    value: p._id,
                    label: p.name,
                    sublabel: p.clientName || 'Internal',
                  }))}
                  size="sm"
                  className="w-full"
                />

                <CustomSelect
                  value={timerTaskId}
                  onChange={(val) => setTimerTaskId(val)}
                  placeholder="(Optional) Link Task"
                  options={[
                    { value: '', label: '(Optional) Link Task' },
                    ...tasks
                      .filter((t) => !timerProjectId || (typeof t.project === 'object' ? t.project?._id === timerProjectId : t.project === timerProjectId))
                      .map((t) => ({
                        value: t._id,
                        label: t.title,
                      })),
                  ]}
                  size="sm"
                  className="w-full"
                />
              </div>

              {/* Timer Controls & Quick Presets */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-[#1e2a3c]">
                <div className="flex items-center gap-2">
                  {!isRunning ? (
                    <button
                      type="button"
                      onClick={startTimer}
                      className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-teal-900/20 transition active:scale-95"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start Timer</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopTimer}
                      className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-900/20 transition active:scale-95 animate-pulse"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop & Log</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTimerBillable(!timerBillable)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 transition ${
                      timerBillable
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-[#151d2a] border-slate-200 dark:border-[#222e42] text-slate-600 dark:text-neutral-400'
                    }`}
                    title={timerBillable ? 'Client Work (Billable)' : 'Internal Work'}
                  >
                    <DollarSign className="w-3 h-3" />
                    <span>{timerBillable ? 'Client' : 'Internal'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Daily Capacity Dial & Today's Logged Entries (6 Cols) */}
            <div className="lg:col-span-6 space-y-4">
              {/* Daily Capacity Meter Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">Daily Target Progress</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">{myHoursToday}h</span>
                    <span className="text-xs text-slate-500 dark:text-neutral-400"> / {dailyTarget}h target</span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-200 dark:bg-[#151d2a] h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-200 dark:border-[#222e42]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      todayProgressPercent >= 100
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-r from-teal-500 to-teal-400'
                    }`}
                    style={{ width: `${todayProgressPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 pt-1">
                  <span>
                    {todayProgressPercent >= 100
                      ? '🎉 Daily goal achieved!'
                      : `${Math.max(0, Math.round((dailyTarget - myHoursToday) * 10) / 10)}h remaining today`}
                  </span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">{todayProgressPercent}% of 8h</span>
                  <span className="text-slate-400 dark:text-neutral-500">Team today: {teamHoursToday}h</span>
                </div>
              </div>

              {/* Today's Logged Sessions List */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#1e2a3c]">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Today's Logged Work ({todayEntries.length})</span>
                  </span>
                </div>

                <div className="max-h-[175px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {todayEntries.length > 0 ? (
                    todayEntries.map((entry) => (
                      <div
                        key={entry._id}
                        onClick={() => setSelectedLoggedWork(entry)}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] hover:border-teal-500/50 hover:bg-slate-50/60 dark:hover:bg-[#182232] cursor-pointer transition text-xs group shadow-xs"
                        title="Click to view full log details"
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">
                              {entry.project?.name || 'Project'}
                            </span>
                            {entry.task && (
                              <span className="text-[10px] text-teal-700 dark:text-teal-400/90 truncate max-w-[130px]">
                                • {entry.task.title}
                              </span>
                            )}
                          </div>
                          {entry.description && (
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                              {entry.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-bold text-slate-800 dark:text-white bg-slate-100 dark:bg-[#101724] px-2 py-0.5 rounded-md border border-slate-200 dark:border-[#1e2a3c]">
                            {formatDurationText(entry.hours, entry.minutes)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTimeEntry(entry._id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-400 dark:text-neutral-500 text-xs">
                      No hours logged yet today. Click <strong className="text-teal-600 dark:text-teal-400">Start Timer</strong> to get started!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CORE SECTION: ACTIVE PROJECTS & MY WORK QUEUE                            */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Projects (7 columns) */}
          <div className="lg:col-span-7 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1e2a3c]">
              <div>
                <h2 className="font-heading text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  Active Project Deliverables
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">Ongoing client contracts & internal roadmap</p>
              </div>
              <Link
                href="/projects"
                className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1 font-semibold transition"
              >
                <span>All Projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {(data?.activeProjects || []).length > 0 ? (
                data?.activeProjects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="block p-4 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40 transition group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-heading text-sm font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition truncate">
                          {project.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-neutral-400 shrink-0">
                          ({project.clientName})
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400 shrink-0">
                        {project.progress}%
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 dark:bg-[#151d2a] h-2 rounded-full overflow-hidden border border-slate-200 dark:border-[#222e42]">
                      <div
                        className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-500 dark:text-neutral-400">
                      <span>{project.totalTasks} tasks connected</span>
                      <span className="text-slate-400 dark:text-neutral-500">
                        Deadline: <strong className="text-slate-700 dark:text-neutral-300">
                          {project.deadline
                            ? new Date(project.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                            : 'Upcoming'}
                        </strong>
                      </span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 dark:text-neutral-500 text-xs">No active projects found.</div>
              )}
            </div>
          </div>

          {/* My Tasks with 1-Click Timer Integration (5 columns) */}
          <div className="lg:col-span-5 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1e2a3c] mb-3">
                <div>
                  <h2 className="font-heading text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    My Active Tasks
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">Assigned directly to you</p>
                </div>
                <Link
                  href="/tasks"
                  className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1 font-semibold transition"
                >
                  <span>Board</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-0.5 custom-scrollbar">
                {(data?.myTasks || []).length > 0 ? (
                  data?.myTasks.map((task) => {
                    const isDone = task.status === 'DONE';
                    return (
                      <div
                        key={task._id}
                        className={`p-3 rounded-2xl border transition flex items-start gap-3 select-none ${
                          isDone
                            ? 'bg-slate-100/60 dark:bg-[#101724]/60 border-slate-200 dark:border-[#1e2a3c] opacity-60'
                            : 'bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => toggleTaskDone(task._id, e)}
                          className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center transition shrink-0 ${
                            isDone
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-slate-300 dark:border-neutral-600 hover:border-teal-500 text-transparent'
                          }`}
                          title={isDone ? 'Mark Incomplete' : 'Mark Done'}
                        >
                          <CheckCircle2 className="w-3 h-3 fill-current" />
                        </button>

                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-xs font-semibold leading-snug ${
                              isDone ? 'line-through text-slate-400 dark:text-neutral-500' : 'text-slate-800 dark:text-neutral-200'
                            }`}
                          >
                            {task.title}
                          </div>

                          <div className="flex items-center gap-2 mt-2 flex-wrap">
                            {task.project?.developmentPhase !== 'NON_DEVELOPMENT' && task.project?.hasDevelopmentPhase !== false ? (
                              <PriorityBadge priority={task.priority} />
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                Non-Dev
                              </span>
                            )}
                            {task.project && (
                              <span className="text-[10px] text-slate-500 dark:text-neutral-400 truncate max-w-[120px]">
                                {task.project.name}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 1-Click Track Time Button */}
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => startTrackingForTask(task)}
                            className="p-1.5 rounded-lg bg-white dark:bg-[#151d2a] hover:bg-teal-600 hover:text-white text-slate-500 dark:text-neutral-400 border border-slate-200 dark:border-[#222e42] transition shrink-0"
                            title="Start timer for this task"
                          >
                            <Play className="w-3 h-3 fill-current" />
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-8 text-slate-400 dark:text-neutral-500 text-xs">
                    No active tasks assigned. Great job!
                  </div>
                )}
              </div>
            </div>

            <Link
              href="/tasks"
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#151d2a] text-xs font-semibold text-slate-700 dark:text-neutral-200 text-center transition block border border-slate-200 dark:border-[#1e2a3c]"
            >
              Open Full Task Board
            </Link>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* BOTTOM SECTION: TEAM 48H CAPACITY & RECENT ACTIVITY FEED                 */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Team Weekly Status (5 cols) - 48h Weekly Target */}
          <div className="lg:col-span-5 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1e2a3c]">
              <div>
                <h2 className="font-heading text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  Team Weekly Capacity
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">Target: 48h / member (6 days × 8h)</p>
              </div>
              <Link
                href="/team"
                className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 font-semibold transition"
              >
                Team Page
              </Link>
            </div>

            <div className="space-y-3">
              {(data?.teamWeeklyBreakdown || [
                { id: '1', name: 'Abdulaziz', role: 'Development', hours: 32, capacity: 48, percentage: 67 },
                { id: '2', name: 'Nebiyu', role: 'Sales / Client Relations', hours: 28, capacity: 48, percentage: 58 },
                { id: '3', name: 'Sadam', role: 'Operations & Strategy', hours: 24, capacity: 48, percentage: 50 },
              ]).map((member) => (
                <Link
                  key={member.id}
                  href={`/team/${member.id}`}
                  className="block p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40 transition group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-teal-600/10 text-teal-700 dark:text-teal-300 font-bold text-xs flex items-center justify-center border border-teal-500/30">
                        {member.name?.charAt(0) || 'M'}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition">
                          {member.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-neutral-400">{member.role}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{member.hours}h</span>
                      <span className="text-[10px] text-slate-500 dark:text-neutral-500"> / {member.capacity || 48}h</span>
                    </div>
                  </div>

                  {/* Capacity Progress Bar */}
                  <div className="w-full bg-slate-200 dark:bg-[#151d2a] h-1.5 rounded-full overflow-hidden border border-slate-200 dark:border-[#222e42]">
                    <div
                      className="bg-teal-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, member.percentage || 0)}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Activity Feed (7 cols) */}
          <div className="lg:col-span-7 bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1e2a3c]">
              <div>
                <h2 className="font-heading text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  Recent Operations Feed
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">Live updates across deliverables, clients, and time logs (click any log to view details)</p>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-0.5 custom-scrollbar">
              {(data?.recentActivities || []).length > 0 ? (
                data?.recentActivities.map((act) => (
                  <div
                    key={act._id}
                    onClick={() => setSelectedActivityLog(act)}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/50 cursor-pointer active:scale-[0.99] transition text-xs gap-3 group"
                    title="Click to view details"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold text-xs shrink-0">
                        {act.userName?.charAt(0) || 'U'}
                      </div>
                      <div className="truncate">
                        <span className="font-semibold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition">{act.userName}</span>{' '}
                        <span className="text-slate-600 dark:text-neutral-400">{act.action}</span>{' '}
                        <span className="font-medium text-teal-700 dark:text-teal-300">"{act.entityTitle}"</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-neutral-500 shrink-0">
                      {act.createdAt}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 dark:text-neutral-500 text-xs">
                  No activity recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ========================================================================= */}
      {/* MODAL: QUICK LOG TIME ENTRY DIRECTLY FROM DASHBOARD                      */}
      {/* ========================================================================= */}
      <Modal isOpen={isLogTimeOpen} onClose={() => setIsLogTimeOpen(false)} title="Log Time for Today">
        <form onSubmit={handleManualLogSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Project *</label>
            <CustomSelect
              value={manualProjectId}
              onChange={(val) => setManualProjectId(val)}
              placeholder="Select Project"
              options={projects.map((p) => ({
                value: p._id,
                label: p.name,
                sublabel: p.clientName || 'Internal',
              }))}
              size="md"
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Task (Optional)</label>
            <CustomSelect
              value={manualTaskId}
              onChange={(val) => setManualTaskId(val)}
              placeholder="No linked task"
              options={[
                { value: '', label: 'No linked task' },
                ...tasks
                  .filter((t) => !manualProjectId || (typeof t.project === 'object' ? t.project?._id === manualProjectId : t.project === manualProjectId))
                  .map((t) => ({
                    value: t._id,
                    label: t.title,
                  })),
              ]}
              size="md"
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Hours *</label>
              <input
                type="number"
                min="0"
                max="24"
                value={manualHours}
                onChange={(e) => setManualHours(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white focus:border-teal-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Minutes *</label>
              <input
                type="number"
                min="0"
                max="59"
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white focus:border-teal-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Work Description</label>
            <textarea
              rows={2}
              value={manualDescription}
              onChange={(e) => {
                setManualDescription(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(68, e.target.scrollHeight)}px`;
              }}
              placeholder="What deliverables did you complete in this session?"
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-teal-500 outline-none resize-none leading-relaxed overflow-hidden transition-[height]"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#1e2a3c]">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-neutral-300">
              <input
                type="checkbox"
                checked={manualBillable}
                onChange={(e) => setManualBillable(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#222e42] text-teal-600 focus:ring-0"
              />
              <span className="font-medium text-xs">
                {manualBillable ? 'Client Work (Billable)' : 'Internal Work'}
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLogTimeOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-lg shadow-teal-950 transition"
              >
                Log Time
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: QUICK ADD NEW TASK DIRECTLY FROM DASHBOARD                         */}
      {/* ========================================================================= */}
      <Modal isOpen={isNewTaskOpen} onClose={() => setIsNewTaskOpen(false)} title="Create New Task">
        <form onSubmit={handleCreateTaskSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Prepare API schema documentation"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-teal-500 outline-none"
            />
          </div>

          {(() => {
            const chosenProj = projects.find((p) => p._id === taskProjectId);
            const isNonDev =
              chosenProj?.developmentPhase === 'NON_DEVELOPMENT' || chosenProj?.hasDevelopmentPhase === false;

            return isNonDev ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Project</label>
                <CustomSelect
                  value={taskProjectId}
                  onChange={(val) => setTaskProjectId(val)}
                  placeholder="No Project"
                  options={[
                    { value: '', label: 'No Project' },
                    ...projects.map((p) => ({
                      value: p._id,
                      label: p.name,
                    })),
                  ]}
                  size="md"
                  className="w-full"
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Project</label>
                    <CustomSelect
                      value={taskProjectId}
                      onChange={(val) => setTaskProjectId(val)}
                      placeholder="No Project"
                      options={[
                        { value: '', label: 'No Project' },
                        ...projects.map((p) => ({
                          value: p._id,
                          label: p.name,
                        })),
                      ]}
                      size="md"
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Priority</label>
                    <CustomSelect
                      value={taskPriority}
                      onChange={(val) => setTaskPriority(val as any)}
                      options={[
                        { value: 'URGENT', label: '🔴 Urgent' },
                        { value: 'HIGH', label: '🟠 High' },
                        { value: 'MEDIUM', label: '🟡 Medium' },
                        { value: 'LOW', label: '🟢 Low' },
                      ]}
                      size="md"
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={taskDueDate}
                      onChange={(e) => setTaskDueDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white focus:border-teal-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">Estimated Hours</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={taskEstimatedHours}
                      onChange={(e) => setTaskEstimatedHours(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white focus:border-teal-500 outline-none"
                    />
                  </div>
                </div>
              </>
            );
          })()}

          <div className="sticky bottom-0 bg-white dark:bg-[#151d2a] flex items-center justify-end gap-2 pt-3 pb-1 border-t border-slate-100 dark:border-[#1e2a3c] z-10">
            <button
              type="button"
              onClick={() => setIsNewTaskOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-lg shadow-teal-950 transition shrink-0"
            >
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: DAILY EOD STANDUP SUMMARY (OPTIONAL ASYNCHRONOUS CHECK-IN)         */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isStandupModalOpen}
        onClose={() => setIsStandupModalOpen(false)}
        title={myStandup ? "Update Today's EOD Standup" : "Daily EOD Standup Check-in (Optional)"}
      >
        <form onSubmit={handleStandupSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between">
            <span className="font-medium">
              💡 Asynchronous end-of-day summary to keep team members aligned without meetings.
            </span>
            {myHoursToday > 0 && (
              <span className="font-mono font-bold text-teal-600 dark:text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20 shrink-0 ml-2">
                {myHoursToday}h logged today
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">
              1. What did you accomplish today? *
            </label>
            <textarea
              rows={3}
              required
              value={standupCompleted}
              onChange={(e) => {
                setStandupCompleted(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(84, e.target.scrollHeight)}px`;
              }}
              placeholder="e.g. Completed client onboarding wireframes, fixed API auth bug..."
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-indigo-500 outline-none resize-none leading-relaxed overflow-hidden transition-[height]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">
              2. What are your key priorities for tomorrow? *
            </label>
            <textarea
              rows={2}
              required
              value={standupPriorities}
              onChange={(e) => {
                setStandupPriorities(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(68, e.target.scrollHeight)}px`;
              }}
              placeholder="e.g. Deliverable review with Nebiyu, deploy production hotfix..."
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-indigo-500 outline-none resize-none leading-relaxed overflow-hidden transition-[height]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">
              3. Any blockers or dependencies? (Optional)
            </label>
            <input
              type="text"
              value={standupBlockers}
              onChange={(e) => setStandupBlockers(e.target.value)}
              placeholder="e.g. Waiting on client API credentials, need feedback on proposal..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-[#1e2a3c]">
            <button
              type="button"
              onClick={() => setIsStandupModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingStandup}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-950 transition disabled:opacity-50"
            >
              {isSubmittingStandup ? 'Saving...' : myStandup ? 'Update Standup' : 'Submit Check-in'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: RECENT OPERATIONS FEED POPUP (FOR MOBILE & QUICK ACCESS)          */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isActivityFeedOpen}
        onClose={() => setIsActivityFeedOpen(false)}
        title="Recent Operations Feed"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            Live updates across deliverables, project milestones, clients, and time logs. Tap any log to view complete details.
          </p>

          <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-0.5 custom-scrollbar">
            {(data?.recentActivities || []).length > 0 ? (
              data?.recentActivities.map((act) => (
                <div
                  key={act._id}
                  onClick={() => setSelectedActivityLog(act)}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/50 cursor-pointer active:scale-[0.99] transition text-xs gap-3 group"
                  title="Click to view full details"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold text-xs shrink-0">
                      {act.userName?.charAt(0) || 'U'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition">{act.userName}</span>{' '}
                      <span className="text-slate-600 dark:text-neutral-400">{act.action}</span>{' '}
                      <span className="font-medium text-teal-700 dark:text-teal-300">"{act.entityTitle}"</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 dark:text-neutral-500 shrink-0 font-mono">
                    {act.createdAt}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 dark:text-neutral-500 text-xs">
                No activity recorded yet.
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: SINGLE ACTIVITY LOG DETAIL POPUP (FOR MOBILE & FULL DETAILS)       */}
      {/* ========================================================================= */}
      <Modal
        isOpen={!!selectedActivityLog}
        onClose={() => setSelectedActivityLog(null)}
        title="Operation Log Details"
      >
        {selectedActivityLog && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c]">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold text-sm shrink-0">
                {selectedActivityLog.userName?.charAt(0) || 'U'}
              </div>
              <div>
                <span className="font-bold text-sm text-slate-900 dark:text-white block">
                  {selectedActivityLog.userName}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  {selectedActivityLog.userRole || 'Team Member'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Action
              </label>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] font-medium text-slate-800 dark:text-neutral-200">
                {selectedActivityLog.action}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Target Deliverable / Entity
              </label>
              <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-300 font-semibold break-words leading-relaxed text-sm">
                "{selectedActivityLog.entityTitle}"
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Timestamp
              </label>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] text-slate-600 dark:text-neutral-400 font-mono text-[11px]">
                {selectedActivityLog.createdAt}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSelectedActivityLog(null)}
                className="w-full py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-[#1e2a3c] dark:hover:bg-[#25334a] text-slate-800 dark:text-white font-semibold transition"
              >
                Close Details
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: TODAY'S LOGGED WORK DETAIL POPUP (CLICKABLE FOR FULL DETAILS)      */}
      {/* ========================================================================= */}
      {selectedLoggedWork && (
        <Modal
          isOpen={!!selectedLoggedWork}
          onClose={() => setSelectedLoggedWork(null)}
          title="Logged Work Details"
          footer={
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => {
                  handleDeleteTimeEntry(selectedLoggedWork._id);
                  setSelectedLoggedWork(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Entry</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedLoggedWork(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#1e2a3c] text-slate-700 dark:text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Project & Client */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-1">
              <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500">Project & Scope</div>
              <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center justify-between gap-2">
                <span>{selectedLoggedWork.project?.name || 'General Project'}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  selectedLoggedWork.isBillable
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-200 dark:bg-[#151d2a] text-slate-600 dark:text-neutral-400'
                }`}>
                  {selectedLoggedWork.isBillable ? 'Client Billable' : 'Internal'}
                </span>
              </div>
            </div>

            {/* Task (if linked) */}
            {selectedLoggedWork.task && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500">Connected Task</div>
                <div className="font-semibold text-xs text-teal-600 dark:text-teal-400">
                  {selectedLoggedWork.task.title}
                </div>
              </div>
            )}

            {/* Duration and Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500">Duration</div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-white">
                  {formatDurationText(selectedLoggedWork.hours, selectedLoggedWork.minutes)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500">Logged Date</div>
                <div className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  {new Date(selectedLoggedWork.date || selectedLoggedWork.createdAt).toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </div>
              </div>
            </div>

            {/* Work Description / Notes */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-1.5">
              <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500">Work Description / Details</div>
              <p className="text-xs text-slate-700 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap break-words">
                {selectedLoggedWork.description || 'No detailed description was entered for this session.'}
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
