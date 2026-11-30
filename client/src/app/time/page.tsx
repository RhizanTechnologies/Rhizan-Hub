'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Header } from '@/components/Header';
import { Modal } from '@/components/Modal';
import { CustomSelect } from '@/components/CustomSelect';
import { useAuth } from '@/context/AuthContext';
import { useAlert } from '@/context/AlertContext';
import { TimeEntry, Project, Task, WeeklyTeamMemberSummary, OperationTopic } from '@/types';
import { apiFetch } from '@/lib/api';
import {
  Play,
  Square,
  Clock,
  Plus,
  Trash2,
  Calendar,
  DollarSign,
  FolderKanban,
  Check,
  RotateCcw,
  BarChart3,
  Users,
  Search,
  Filter,
  Layers,
  ChevronDown,
  Eye,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Tag,
  Briefcase,
  CheckCircle2,
  Pencil,
  X,
} from 'lucide-react';

const TIMER_STORAGE_KEY = 'rhizan_active_timer_state';

export default function TimeTrackingPage() {
  const { user } = useAuth();
  const { showAlert, showConfirm } = useAlert();

  // Data states
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [weeklySummaries, setWeeklySummaries] = useState<WeeklyTeamMemberSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // View Mode: Personal Tracker vs Team Timesheet
  const [viewTab, setViewTab] = useState<'TRACKER' | 'TEAM_TIMESHEET'>('TRACKER');

  // Input Mode in Tracker: Timer vs Manual
  const [entryMode, setEntryMode] = useState<'TIMER' | 'MANUAL'>('TIMER');

  // Live Timer states
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeStartTimestamp, setActiveStartTimestamp] = useState<number | null>(null);
  const [isEditingStartTime, setIsEditingStartTime] = useState(false);
  const [customStartTime, setCustomStartTime] = useState('');
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeEditRef = useRef<HTMLDivElement>(null);

  // Top Bar Form fields
  const [description, setDescription] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedOperationTopicId, setSelectedOperationTopicId] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [isBillable, setIsBillable] = useState(true);
  const [operationTopics, setOperationTopics] = useState<OperationTopic[]>([]);

  // Manual Entry Form fields
  const [manualDate, setManualDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [manualStartTime, setManualStartTime] = useState('09:00');
  const [manualEndTime, setManualEndTime] = useState('11:30');
  const [manualHours, setManualHours] = useState('2');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualUseTimeRange, setManualUseTimeRange] = useState(false);

  // Filter states
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [dateRangeFilter, setDateRangeFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  // Pagination states
  const [daysPerPage, setDaysPerPage] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Notification / success message
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Inline Start/End Time editing state (Clockify inline editing)
  const [editingTimeEntryId, setEditingTimeEntryId] = useState<string | null>(null);
  const [inlineStartTime, setInlineStartTime] = useState<string>('');
  const [inlineEndTime, setInlineEndTime] = useState<string>('');

  // Week navigation and detailed timesheet states
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedMemberForDetails, setSelectedMemberForDetails] = useState<WeeklyTeamMemberSummary | null>(null);
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('ALL');

  // Week range calculation based on weekOffset (0 = current week, -1 = prev week, +1 = next week)
  const weekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1) + weekOffset * 7;
    const start = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endStr = end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const label = `${startStr} – ${endStr}`;

    return { start, end, label };
  }, [weekOffset]);

  // Helper to format 24-hour clock (e.g. 18:17) Clockify style
  const formatClockTime = (dateObj: Date): string => {
    const hrs = dateObj.getHours().toString().padStart(2, '0');
    const mins = dateObj.getMinutes().toString().padStart(2, '0');
    return `${hrs}:${mins}`;
  };

  // Convert any time string (24h or 12h) into standard 24h HH:mm format for input elements
  const to24Hour = (timeStr?: string): string => {
    if (!timeStr) return '';
    const trimmed = timeStr.trim();
    if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
      const [h, m] = trimmed.split(':');
      return `${h.padStart(2, '0')}:${m}`;
    }
    const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (match) {
      let h = parseInt(match[1], 10);
      const m = match[2];
      const modifier = match[3]?.toUpperCase();
      if (modifier === 'PM' && h < 12) h += 12;
      if (modifier === 'AM' && h === 12) h = 0;
      return `${h.toString().padStart(2, '0')}:${m}`;
    }
    return trimmed;
  };

  // Convert any time string (24h or 12h) to clean 12h format: hh:mm AM/PM for user-facing UI
  const to12Hour = (timeStr?: string): string => {
    if (!timeStr) return '';
    const trimmed = timeStr.trim();
    const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      let h = parseInt(match12[1], 10);
      const m = match12[2];
      const ampm = match12[3].toUpperCase();
      return `${h.toString().padStart(2, '0')}:${m} ${ampm}`;
    }
    const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (match24) {
      let h = parseInt(match24[1], 10);
      const m = match24[2];
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12;
      if (h === 0) h = 12;
      return `${h.toString().padStart(2, '0')}:${m} ${ampm}`;
    }
    return trimmed;
  };

  // Grouped task sessions state for collapse / expand
  const [expandedGroupKeys, setExpandedGroupKeys] = useState<Set<string>>(new Set());

  const toggleGroupExpand = (groupKey: string) => {
    setExpandedGroupKeys((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  };

  // Calculate hours and minutes duration between two 24h HH:mm time strings
  const calcDurationFromRange = (start: string, end: string) => {
    const [sH, sM] = start.split(':').map(Number);
    const [eH, eM] = end.split(':').map(Number);
    const startMins = sH * 60 + sM;
    const endMins = eH * 60 + eM;
    const diffMins = Math.max(1, endMins >= startMins ? endMins - startMins : 24 * 60 - startMins + endMins);
    return {
      hours: Math.floor(diffMins / 60),
      minutes: diffMins % 60,
    };
  };

  // Start editing inline start/end times
  const startEditingTimeRange = (entry: TimeEntry) => {
    setEditingTimeEntryId(entry._id);
    const s = to24Hour(entry.startTime) || '09:00';
    const e = to24Hour(entry.endTime) || '10:00';
    setInlineStartTime(s);
    setInlineEndTime(e);
  };

  // Save inline start/end time updates
  const saveInlineTimeRange = async (entryId: string) => {
    if (!inlineStartTime || !inlineEndTime) {
      setEditingTimeEntryId(null);
      return;
    }

    const { hours, minutes } = calcDurationFromRange(inlineStartTime, inlineEndTime);

    try {
      const updated = await apiFetch<TimeEntry>(`/time/${entryId}`, {
        method: 'PUT',
        body: JSON.stringify({
          startTime: inlineStartTime,
          endTime: inlineEndTime,
          hours,
          minutes,
        }),
      });

      setEntries((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
      setEditingTimeEntryId(null);
      setSuccessToast(`Updated time to ${inlineStartTime} – ${inlineEndTime} (${formatDurationText(hours, minutes)})`);
      setTimeout(() => setSuccessToast(null), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update time range');
    }
  };

  // Helper to format seconds into HH:MM:SS
  const formatStopwatch = (totalSecs: number): string => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Helper to format duration into "2h 45m" or "45m"
  const formatDurationText = (hours: number, minutes: number): string => {
    if (hours === 0 && minutes === 0) return '0m';
    if (hours === 0) return `${minutes}m`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}m`;
  };

  // Load weekly team timesheets for the active weekRange
  const loadWeeklySummaries = async (start: Date, end: Date) => {
    try {
      const data = await apiFetch<WeeklyTeamMemberSummary[]>(
        `/time/weekly-summary?startDate=${start.toISOString()}&endDate=${end.toISOString()}`
      );
      if (data) {
        setWeeklySummaries(data);
        setSelectedMemberForDetails((prev) => {
          if (!prev) return null;
          return data.find((d) => d.user.id === prev.user.id) || null;
        });
      }
    } catch (err) {
      console.error('Failed to load weekly summaries:', err);
    }
  };

  useEffect(() => {
    loadWeeklySummaries(weekRange.start, weekRange.end);
  }, [weekRange]);

  // Breakdown of selected team member's tracked days (Monday through Sunday)
  const memberDailyBreakdown = useMemo(() => {
    if (!selectedMemberForDetails) return [];
    const entries = selectedMemberForDetails.entries || [];
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const days = [];

    for (let i = 0; i < 7; i++) {
      const dayDate = new Date(weekRange.start);
      dayDate.setDate(weekRange.start.getDate() + i);
      const dateStr = dayDate.toISOString().split('T')[0];

      const dayEntries = entries.filter((e) => {
        const eDate = new Date(e.date).toISOString().split('T')[0];
        return eDate === dateStr;
      });

      const dayMinutes = dayEntries.reduce((sum, e) => sum + (e.hours * 60 + e.minutes), 0);
      const dayHours = Math.floor(dayMinutes / 60);
      const dayRemMinutes = dayMinutes % 60;

      days.push({
        dayName: dayNames[i],
        date: dayDate,
        dateKey: dateStr,
        dateFormatted: dayDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isToday: new Date().toISOString().split('T')[0] === dateStr,
        entries: dayEntries,
        totalMinutes: dayMinutes,
        formattedDuration:
          dayMinutes === 0
            ? '0h'
            : dayRemMinutes === 0
            ? `${dayHours}h`
            : `${dayHours}h ${dayRemMinutes}m`,
      });
    }

    return days;
  }, [selectedMemberForDetails, weekRange.start]);

  const selectedMemberStats = useMemo(() => {
    if (!selectedMemberForDetails) return { billableHours: 0, nonBillableHours: 0, totalEntries: 0 };
    const entries = selectedMemberForDetails.entries || [];
    let billableMinutes = 0;
    let nonBillableMinutes = 0;

    entries.forEach((e) => {
      const mins = e.hours * 60 + e.minutes;
      if (e.billable) billableMinutes += mins;
      else nonBillableMinutes += mins;
    });

    return {
      billableHours: Math.round((billableMinutes / 60) * 10) / 10,
      nonBillableHours: Math.round((nonBillableMinutes / 60) * 10) / 10,
      totalEntries: entries.length,
    };
  }, [selectedMemberForDetails]);

  // Load backend data
  const loadData = async () => {
    try {
      setLoading(true);
      const [entriesData, projectsData, tasksData, operationsData] = await Promise.all([
        apiFetch<any>('/time?userId=me'),
        apiFetch<Project[]>('/projects'),
        apiFetch<any>('/tasks'),
        apiFetch<OperationTopic[]>('/operations'),
      ]);

      if (entriesData) {
        const loadedEntries = Array.isArray(entriesData) ? entriesData : (entriesData.entries || []);
        setEntries(loadedEntries);
      }
      if (projectsData) {
        setProjects(projectsData);
      }
      if (tasksData) {
        const loadedTasks = Array.isArray(tasksData) ? tasksData : (tasksData.tasks || []);
        setTasks(loadedTasks);
      }
      if (operationsData) {
        setOperationTopics(operationsData);
      }
    } catch (err) {
      console.error('Failed to load time tracking data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // Check if redirected from Operations page with a preselected topic
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const topicId = params.get('topicId');
      const action = params.get('action');
      if (topicId) {
        setSelectedOperationTopicId(topicId);
        setSelectedProjectId('');
        setSelectedTaskId('');
        setIsBillable(false);
        if (action === 'start') {
          setTimeout(() => {
            startTimer();
          }, 350);
        }
      }
    }
  }, []);

  // Check and restore active running timer from localStorage on mount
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
          setActiveStartTimestamp(parsed.startTimestamp);
          if (parsed.description) setDescription(parsed.description);
          if (parsed.projectId) setSelectedProjectId(parsed.projectId);
          if (parsed.operationTopicId) setSelectedOperationTopicId(parsed.operationTopicId);
          if (parsed.taskId) setSelectedTaskId(parsed.taskId);
          if (parsed.billable !== undefined) setIsBillable(parsed.billable);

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

  // START TIMER
  const startTimer = () => {
    const now = Date.now();
    setIsRunning(true);
    setElapsedSeconds(0);
    setActiveStartTimestamp(now);
    setIsEditingStartTime(false);

    const timerData = {
      isRunning: true,
      startTimestamp: now,
      description,
      projectId: selectedProjectId,
      operationTopicId: selectedOperationTopicId,
      taskId: selectedTaskId,
      billable: selectedOperationTopicId ? false : isBillable,
    };
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerData));

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const currentElapsed = Math.max(0, Math.floor((Date.now() - now) / 1000));
      setElapsedSeconds(currentElapsed);
    }, 1000);
  };

  // STOP TIMER AND LOG ENTRY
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
      } catch (e) {
        // ignore
      }
    }
    localStorage.removeItem(TIMER_STORAGE_KEY);
    setIsRunning(false);
    setActiveStartTimestamp(null);
    setIsEditingStartTime(false);

    const now = new Date();
    const startDateObj = new Date(startTimestamp);
    const startTimeStr = formatClockTime(startDateObj);
    const endTimeStr = formatClockTime(now);

    const totalMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (!selectedProjectId && !selectedOperationTopicId) {
      showAlert('Please choose a project or operations topic before saving your time log.', { type: 'warning' });
      return;
    }

    try {
      const newEntry = await apiFetch<TimeEntry>('/time', {
        method: 'POST',
        body: JSON.stringify({
          project: selectedProjectId || undefined,
          operationTopic: selectedOperationTopicId || undefined,
          task: selectedTaskId || undefined,
          description: description.trim() || (selectedOperationTopicId ? 'Operations activity' : 'General task execution'),
          date: now.toISOString(),
          startTime: startTimeStr,
          endTime: endTimeStr,
          hours,
          minutes,
          billable: selectedOperationTopicId ? false : isBillable,
          tag: selectedOperationTopicId ? 'Operations' : 'Development',
        }),
      });

      setEntries([newEntry, ...entries]);
      setDescription('');
      setSelectedTaskId('');
      setElapsedSeconds(0);
      setSuccessToast(`Logged ${formatDurationText(hours, minutes)} successfully!`);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err: any) {
      showAlert(err.message || 'Failed to save time entry', { type: 'error' });
    }
  };

  // RESTART PAST TIMER (Clockify Signature Feature ▶)
  const restartPastTimer = (entry: TimeEntry) => {
    const projId = typeof entry.project === 'object' ? entry.project?._id : entry.project;
    const opTopicId = typeof entry.operationTopic === 'object' ? entry.operationTopic?._id : entry.operationTopic;
    const taskId = typeof entry.task === 'object' ? entry.task?._id : entry.task;

    setDescription(entry.description || '');
    if (opTopicId) {
      setSelectedOperationTopicId(opTopicId);
      setSelectedProjectId('');
      setSelectedTaskId('');
      setIsBillable(false);
    } else if (projId) {
      setSelectedProjectId(projId);
      setSelectedOperationTopicId('');
      if (taskId) setSelectedTaskId(taskId);
      if (entry.billable !== undefined) setIsBillable(entry.billable);
    }

    // If a timer was already running, stop it first or restart
    if (isRunning) {
      if (timerRef.current) clearInterval(timerRef.current);
      localStorage.removeItem(TIMER_STORAGE_KEY);
    }

    const now = Date.now();
    setIsRunning(true);
    setElapsedSeconds(0);
    setActiveStartTimestamp(now);
    setIsEditingStartTime(false);

    const timerData = {
      isRunning: true,
      startTimestamp: now,
      description: entry.description || '',
      projectId: opTopicId ? '' : projId || '',
      operationTopicId: opTopicId || '',
      taskId: taskId || '',
      billable: opTopicId ? false : entry.billable !== undefined ? entry.billable : true,
    };
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerData));

    timerRef.current = setInterval(() => {
      const currentElapsed = Math.max(0, Math.floor((Date.now() - now) / 1000));
      setElapsedSeconds(currentElapsed);
    }, 1000);

    setSuccessToast(`Timer restarted for "${entry.description || 'Task'}"`);
    setTimeout(() => setSuccessToast(null), 3000);
  };

  // Adjust live timer start time on-the-fly by clicking the counting timer (Clockify feature)
  const handleApplyStartTime = () => {
    if (!customStartTime) {
      setIsEditingStartTime(false);
      return;
    }

    const [hrs, mins] = customStartTime.split(':').map(Number);
    const targetDate = new Date();
    targetDate.setHours(hrs, mins, 0, 0);

    let newStartTimestamp = targetDate.getTime();
    if (newStartTimestamp > Date.now()) {
      if (newStartTimestamp - Date.now() > 5 * 60 * 1000) {
        targetDate.setDate(targetDate.getDate() - 1);
        newStartTimestamp = targetDate.getTime();
      } else {
        newStartTimestamp = Date.now();
      }
    }

    const newElapsed = Math.max(0, Math.floor((Date.now() - newStartTimestamp) / 1000));
    setActiveStartTimestamp(newStartTimestamp);
    setElapsedSeconds(newElapsed);

    const saved = localStorage.getItem(TIMER_STORAGE_KEY);
    let parsed: any = {};
    if (saved) {
      try { parsed = JSON.parse(saved); } catch (e) {}
    }

    const updatedTimerData = {
      ...parsed,
      isRunning: true,
      startTimestamp: newStartTimestamp,
      description: description || parsed.description || '',
      projectId: selectedProjectId || parsed.projectId || '',
      taskId: selectedTaskId || parsed.taskId || '',
      billable: isBillable,
    };
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(updatedTimerData));

    if (!isRunning) setIsRunning(true);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const currentElapsed = Math.max(0, Math.floor((Date.now() - newStartTimestamp) / 1000));
      setElapsedSeconds(currentElapsed);
    }, 1000);

    setIsEditingStartTime(false);
    setSuccessToast(`Start time adjusted to ${customStartTime} (${formatDurationText(Math.floor(newElapsed / 60), newElapsed % 60)} elapsed)`);
    setTimeout(() => setSuccessToast(null), 3000);
  };

  // Close start time editing popover when clicking outside
  useEffect(() => {
    if (!isEditingStartTime) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (startTimeEditRef.current && !startTimeEditRef.current.contains(e.target as Node)) {
        setIsEditingStartTime(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isEditingStartTime]);

  // LOG TIME IN MANUAL MODE
  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedProjectId && !selectedOperationTopicId) {
      showAlert('Please select a project or operations topic before logging time.', { type: 'warning' });
      return;
    }

    let hoursToSave = Number(manualHours) || 0;
    let minutesToSave = Number(manualMinutes) || 0;
    let startTimeStr = '';
    let endTimeStr = '';

    if (manualUseTimeRange && manualStartTime && manualEndTime) {
      const [startH, startM] = manualStartTime.split(':').map(Number);
      const [endH, endM] = manualEndTime.split(':').map(Number);
      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;
      const diffMins = Math.max(1, endTotal >= startTotal ? endTotal - startTotal : 24 * 60 - startTotal + endTotal);
      hoursToSave = Math.floor(diffMins / 60);
      minutesToSave = diffMins % 60;

      const dummyStart = new Date();
      dummyStart.setHours(startH, startM, 0, 0);
      const dummyEnd = new Date();
      dummyEnd.setHours(endH, endM, 0, 0);
      startTimeStr = formatClockTime(dummyStart);
      endTimeStr = formatClockTime(dummyEnd);
    }

    try {
      const targetDate = manualDate ? new Date(manualDate).toISOString() : new Date().toISOString();
      const newEntry = await apiFetch<TimeEntry>('/time', {
        method: 'POST',
        body: JSON.stringify({
          project: selectedProjectId || undefined,
          operationTopic: selectedOperationTopicId || undefined,
          task: selectedTaskId || undefined,
          description: description.trim() || (selectedOperationTopicId ? 'Operations activity' : 'Manual time record'),
          date: targetDate,
          startTime: startTimeStr || undefined,
          endTime: endTimeStr || undefined,
          hours: hoursToSave,
          minutes: minutesToSave,
          billable: selectedOperationTopicId ? false : isBillable,
          tag: selectedOperationTopicId ? 'Operations' : 'Development',
        }),
      });

      setEntries([newEntry, ...entries]);
      setDescription('');
      setSelectedTaskId('');
      setSuccessToast(`Logged ${formatDurationText(hoursToSave, minutesToSave)} manually!`);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err: any) {
      showAlert(err.message || 'Failed to save manual time entry', { type: 'error' });
    }
  };

  // DELETE TIME ENTRY
  const handleDeleteEntry = (entryId: string) => {
    showConfirm(
      'Are you sure you want to delete this time entry? This cannot be undone.',
      async () => {
        setEntries((prev) => prev.filter((e) => e._id !== entryId));

        try {
          await apiFetch(`/time/${entryId}`, { method: 'DELETE' });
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

  // EDIT TIME ENTRY STATE & HANDLERS
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [editProject, setEditProject] = useState('');
  const [editOperationTopic, setEditOperationTopic] = useState('');
  const [editTask, setEditTask] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editHours, setEditHours] = useState(0);
  const [editMinutes, setEditMinutes] = useState(0);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editBillable, setEditBillable] = useState(true);

  const openEditEntry = (entry: TimeEntry) => {
    setEditingEntry(entry);
    setEditProject(entry.project?._id || '');
    setEditOperationTopic(entry.operationTopic?._id || '');
    setEditTask(entry.task?._id || '');
    setEditDescription(entry.description || '');
    setEditDate(entry.date ? new Date(entry.date).toISOString().split('T')[0] : '');
    setEditHours(entry.hours || 0);
    setEditMinutes(entry.minutes || 0);
    setEditStartTime(entry.startTime || '');
    setEditEndTime(entry.endTime || '');
    setEditBillable(entry.billable !== false);
  };

  const handleUpdateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;

    try {
      const isOp = Boolean(editOperationTopic);
      const updated = await apiFetch<TimeEntry>(`/time/${editingEntry._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          project: isOp ? null : editProject || undefined,
          operationTopic: editOperationTopic || null,
          task: isOp ? null : editTask || undefined,
          description: editDescription.trim(),
          date: editDate ? new Date(editDate).toISOString() : undefined,
          hours: Number(editHours) || 0,
          minutes: Number(editMinutes) || 0,
          startTime: editStartTime || undefined,
          endTime: editEndTime || undefined,
          billable: isOp ? false : editBillable,
        }),
      });

      setEntries((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
      setEditingEntry(null);
      showAlert('Time entry updated successfully', { type: 'success' });
    } catch (err: any) {
      showAlert(err.message || 'Failed to update time entry', { type: 'error' });
    }
  };

  // Strictly isolate current user's personal entries for the Personal Tracker
  const myEntries = useMemo(() => {
    const currentUserId = user?.id;
    if (!currentUserId) return entries;
    return entries.filter((entry) => {
      const entryUserId =
        typeof entry.user === 'object' && entry.user !== null
          ? (entry.user as any)._id || (entry.user as any).id
          : entry.user;
      return !entryUserId || entryUserId.toString() === currentUserId.toString();
    });
  }, [entries, user?.id]);

  // Filter Tasks by Selected Project
  const projectTasks = tasks.filter((t) => {
    if (!selectedProjectId) return false;
    const projId = typeof t.project === 'object' ? t.project?._id : t.project;
    return projId === selectedProjectId;
  });

  // Filter Entries for Current User and Filter Controls
  const filteredEntries = myEntries.filter((entry) => {
    // Project or Operation filter
    if (projectFilter !== 'ALL') {
      if (projectFilter.startsWith('op_')) {
        const opId = projectFilter.replace('op_', '');
        const entryOpId =
          typeof entry.operationTopic === 'object' ? entry.operationTopic?._id : entry.operationTopic;
        if (entryOpId !== opId) return false;
      } else {
        const pId = typeof entry.project === 'object' ? entry.project?._id : entry.project;
        if (pId !== projectFilter && entry.project?.name !== projectFilter) {
          return false;
        }
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDesc = entry.description?.toLowerCase().includes(q);
      const matchProj = entry.project?.name?.toLowerCase().includes(q);
      const matchTask = entry.task?.title?.toLowerCase().includes(q);
      const matchOp = entry.operationTopic?.title?.toLowerCase().includes(q);
      if (!matchDesc && !matchProj && !matchTask && !matchOp) return false;
    }

    // Date Range Filter
    if (dateRangeFilter === 'ALL') return true;

    const entryDate = new Date(entry.date);
    if (isNaN(entryDate.getTime())) return true;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate());
    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (dateRangeFilter === 'TODAY') return diffDays === 0;
    if (dateRangeFilter === 'YESTERDAY') return diffDays === -1;
    if (dateRangeFilter === 'THIS_WEEK') return diffDays <= 0 && diffDays >= -7;
    if (dateRangeFilter === 'THIS_MONTH') {
      return entryDate.getMonth() === now.getMonth() && entryDate.getFullYear() === now.getFullYear();
    }

    return true;
  });

  // Group Entries by Day (Clockify-style date groups)
  interface DayGroup {
    dateKey: string;
    dateLabel: string;
    totalMinutes: number;
    entries: TimeEntry[];
  }

  interface TaskSessionGroup {
    groupKey: string;
    projectId: string;
    projectName: string;
    clientName?: string;
    projectType?: string;
    isOperation?: boolean;
    operationCategory?: string;
    isBillable: boolean;
    taskId: string;
    taskTitle: string;
    description: string;
    entries: TimeEntry[];
    count: number;
    totalMinutes: number;
    totalHours: number;
    totalRemMinutes: number;
    earliestStartTime?: string;
    latestEndTime?: string;
  }

  const groupEntriesByTask = (entries: TimeEntry[], dateKey: string): TaskSessionGroup[] => {
    const map = new Map<string, TaskSessionGroup>();

    entries.forEach((entry) => {
      const isOp = Boolean(entry.operationTopic);
      const projId = isOp ? `op_${entry.operationTopic?._id}` : entry.project?._id || entry.project?.name || 'none';
      const projName = isOp ? entry.operationTopic?.title || 'Operations' : entry.project?.name || 'Project';
      const clientName = isOp ? 'Company Operations' : entry.project?.clientName;
      const taskId = entry.task?._id || '';
      const taskTitle = entry.task?.title || '';
      const desc = (entry.description || '').trim();

      const key = `${dateKey}___${projId}___${taskId}___${desc.toLowerCase()}`;
      const entryMins = (entry.hours || 0) * 60 + (entry.minutes || 0);

      if (!map.has(key)) {
        map.set(key, {
          groupKey: key,
          projectId: projId,
          projectName: projName,
          clientName,
          projectType: entry.project?.projectType,
          isOperation: isOp,
          operationCategory: entry.operationTopic?.category,
          isBillable: isOp ? false : entry.billable !== false,
          taskId,
          taskTitle,
          description: desc,
          entries: [entry],
          count: 1,
          totalMinutes: entryMins,
          totalHours: Math.floor(entryMins / 60),
          totalRemMinutes: entryMins % 60,
          earliestStartTime: entry.startTime,
          latestEndTime: entry.endTime,
        });
      } else {
        const g = map.get(key)!;
        g.entries.push(entry);
        g.count += 1;
        g.totalMinutes += entryMins;
        g.totalHours = Math.floor(g.totalMinutes / 60);
        g.totalRemMinutes = g.totalMinutes % 60;

        if (entry.startTime) {
          if (!g.earliestStartTime || entry.startTime < g.earliestStartTime) {
            g.earliestStartTime = entry.startTime;
          }
        }
        if (entry.endTime) {
          if (!g.latestEndTime || entry.endTime > g.latestEndTime) {
            g.latestEndTime = entry.endTime;
          }
        }
      }
    });

    return Array.from(map.values());
  };

  const groupedDays: DayGroup[] = React.useMemo(() => {
    const groups: { [key: string]: DayGroup } = {};

    filteredEntries.forEach((entry) => {
      const d = new Date(entry.date);
      const isValid = !isNaN(d.getTime());
      const dateKey = isValid ? d.toISOString().split('T')[0] : 'Other';

      let dateLabel = dateKey;
      if (isValid) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) dateLabel = 'Today, ' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        else if (diffDays === -1) dateLabel = 'Yesterday, ' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        else dateLabel = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      }

      const mins = (Number(entry.hours) || 0) * 60 + (Number(entry.minutes) || 0);

      if (!groups[dateKey]) {
        groups[dateKey] = {
          dateKey,
          dateLabel,
          totalMinutes: 0,
          entries: [],
        };
      }

      groups[dateKey].totalMinutes += mins;
      groups[dateKey].entries.push(entry);
    });

    return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [filteredEntries]);

  // Reset pagination to page 1 on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [projectFilter, dateRangeFilter, searchQuery]);

  const totalDays = groupedDays.length;
  const totalPages = daysPerPage === -1 ? 1 : Math.max(1, Math.ceil(totalDays / daysPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedDays = useMemo(() => {
    if (daysPerPage === -1) return groupedDays;
    const startIndex = (currentPage - 1) * daysPerPage;
    return groupedDays.slice(startIndex, startIndex + daysPerPage);
  }, [groupedDays, currentPage, daysPerPage]);

  // Group Paginated Days into Weeks for clear week boundaries
  interface WeekGroup {
    weekKey: string;
    relativeLabel: string;
    dateRangeLabel: string;
    totalMinutes: number;
    days: DayGroup[];
  }

  const getWeekRange = (dateKey: string) => {
    const d = new Date(dateKey + 'T00:00:00');
    if (isNaN(d.getTime())) {
      return {
        weekKey: 'other',
        relativeLabel: 'Other Period',
        dateRangeLabel: 'Unscheduled',
      };
    }

    const day = d.getDay();
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const now = new Date();
    const nowDay = now.getDay();
    const nowDiffToMonday = (nowDay === 0 ? -6 : 1) - nowDay;
    const currentMonday = new Date(now);
    currentMonday.setDate(now.getDate() + nowDiffToMonday);
    currentMonday.setHours(0, 0, 0, 0);

    const diffWeeks = Math.round((currentMonday.getTime() - monday.getTime()) / (7 * 24 * 60 * 60 * 1000));

    let relativeLabel = '';
    if (diffWeeks === 0) relativeLabel = 'This Week';
    else if (diffWeeks === 1) relativeLabel = 'Last Week';
    else if (diffWeeks === 2) relativeLabel = '2 Weeks Ago';
    else if (diffWeeks > 2) relativeLabel = `${diffWeeks} Weeks Ago`;
    else relativeLabel = 'Upcoming Week';

    const mMonth = monday.toLocaleDateString(undefined, { month: 'short' });
    const mDay = monday.getDate();
    const sMonth = sunday.toLocaleDateString(undefined, { month: 'short' });
    const sDay = sunday.getDate();
    const year = sunday.getFullYear();

    const dateRangeLabel =
      mMonth === sMonth
        ? `${mMonth} ${mDay} – ${sDay}, ${year}`
        : `${mMonth} ${mDay} – ${sMonth} ${sDay}, ${year}`;

    return {
      weekKey: monday.toISOString().split('T')[0],
      relativeLabel,
      dateRangeLabel,
    };
  };

  const paginatedWeeks: WeekGroup[] = useMemo(() => {
    const weekMap = new Map<string, WeekGroup>();

    paginatedDays.forEach((dayGroup) => {
      const { weekKey, relativeLabel, dateRangeLabel } = getWeekRange(dayGroup.dateKey);

      if (!weekMap.has(weekKey)) {
        weekMap.set(weekKey, {
          weekKey,
          relativeLabel,
          dateRangeLabel,
          totalMinutes: 0,
          days: [],
        });
      }

      const w = weekMap.get(weekKey)!;
      w.totalMinutes += dayGroup.totalMinutes;
      w.days.push(dayGroup);
    });

    return Array.from(weekMap.values());
  }, [paginatedDays]);

  // Overall Metrics - strictly personal
  const todayEntries = myEntries.filter((e) => {
    const d = new Date(e.date);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    return d.toDateString() === now.toDateString();
  });
  const totalMinutesToday = todayEntries.reduce((sum, e) => sum + (e.hours * 60 + e.minutes), 0);
  const hoursToday = Math.floor(totalMinutesToday / 60);
  const minutesToday = totalMinutesToday % 60;
  const targetDailyHours = 8;
  const targetDailyMinutes = targetDailyHours * 60; // 480 mins
  const dailyPercent = Math.min(100, Math.round((totalMinutesToday / targetDailyMinutes) * 100));

  // Weekly hours logged by current user (default 48h = 6 days x 8h)
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0);

  const thisWeekEntries = myEntries.filter((e) => {
    const d = new Date(e.date);
    return !isNaN(d.getTime()) && d >= startOfWeek;
  });
  const totalMinutesThisWeek = thisWeekEntries.reduce((sum, e) => sum + (e.hours * 60 + e.minutes), 0);
  const hoursThisWeek = Math.round((totalMinutesThisWeek / 60) * 10) / 10;
  const targetWeeklyHours = (user as any)?.weeklyCapacityHours === 40 ? 48 : ((user as any)?.weeklyCapacityHours || 48);
  const capacityPercent = Math.min(100, Math.round((hoursThisWeek / targetWeeklyHours) * 100));

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Header
        title="Time Tracker"
        subtitle="Your personal Clockify live timer and daily log. View team capacity and member timesheets in Team Timesheet."
      />

      {/* Success Floating Toast */}
      {successToast && (
        <div className="fixed top-20 right-8 z-50 p-3 rounded-2xl bg-emerald-600/95 border border-emerald-400 text-white text-xs font-semibold flex items-center gap-2 shadow-2xl animate-fade-in backdrop-blur-md">
          <Check className="w-4 h-4 stroke-[3]" />
          <span>{successToast}</span>
        </div>
      )}

      <div className="p-3 sm:p-6 max-w-7xl mx-auto w-full space-y-4 sm:space-y-6 overflow-x-hidden">
        {/* Navigation Switcher: Personal Tracker vs Team Timesheet */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1e2a3c] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewTab('TRACKER')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                viewTab === 'TRACKER'
                  ? 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-[#101724] border border-transparent'
              }`}
            >
              <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Personal Tracker</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-[#151d2a] text-slate-700 dark:text-neutral-300">
                {myEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewTab('TEAM_TIMESHEET')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                viewTab === 'TEAM_TIMESHEET'
                  ? 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-[#101724] border border-transparent'
              }`}
            >
              <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Team Timesheet</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-[#151d2a] text-slate-700 dark:text-neutral-300">
                {weeklySummaries.length}
              </span>
            </button>
          </div>

          {/* Quick Metrics Pills */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-mono">
            {/* Daily tracked metric with percentage and visual progress bar */}
            <div className="flex items-center gap-2 bg-white dark:bg-[#151d2a] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#222e42] shadow-sm">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-neutral-400">Today:</span>
                <span className="font-bold text-amber-600 dark:text-amber-300">{hoursToday}h {minutesToday}m</span>
                <span className="text-slate-400 dark:text-neutral-500 text-[11px]">/ 8h</span>
                <span className="text-amber-700 dark:text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.2 rounded text-[10px]">
                  {dailyPercent}%
                </span>
              </div>
              <div className="w-12 sm:w-16 bg-slate-200 dark:bg-[#101724] h-1.5 rounded-full overflow-hidden hidden xs:block">
                <div
                  className="bg-gradient-to-r from-amber-500 to-amber-300 h-full rounded-full transition-all duration-500"
                  style={{ width: `${dailyPercent}%` }}
                />
              </div>
            </div>

            {/* Weekly tracked metric with capacity percentage and progress bar */}
            <div className="flex items-center gap-2 bg-white dark:bg-[#151d2a] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#222e42] shadow-sm">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-neutral-400">Week:</span>
                <span className="font-bold text-teal-600 dark:text-teal-400">{hoursThisWeek}h</span>
                <span className="text-slate-400 dark:text-neutral-500 text-[11px]">/ {targetWeeklyHours}h</span>
                <span className="text-teal-700 dark:text-teal-300 font-bold bg-teal-500/10 border border-teal-500/20 px-1.5 py-0.2 rounded text-[10px]">
                  {capacityPercent}%
                </span>
              </div>
              <div className="w-12 sm:w-16 bg-slate-200 dark:bg-[#101724] h-1.5 rounded-full overflow-hidden hidden xs:block">
                <div
                  className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${capacityPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {viewTab === 'TRACKER' ? (
          <>
            {/* CLOCKIFY TOP TIME TRACKER BAR */}
            <div className="p-4 rounded-3xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] shadow-xl backdrop-blur-md space-y-3 relative z-20">
              {/* Tracker Mode Toggle & Billable Icon */}
              <div className="flex items-center justify-between text-xs pb-1">
                <div className="flex items-center gap-2">
                  <div className="p-0.5 rounded-xl bg-slate-100 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] flex items-center">
                    <button
                      type="button"
                      onClick={() => setEntryMode('TIMER')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                        entryMode === 'TIMER'
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Timer Mode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryMode('MANUAL')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                        entryMode === 'MANUAL'
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Manual Add</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Client vs Internal toggle */}
                  <button
                    type="button"
                    onClick={() => setIsBillable(!isBillable)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition border ${
                      isBillable
                        ? 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30'
                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-[#101724] dark:text-neutral-400 dark:border-[#1e2a3c]'
                    }`}
                    title={isBillable ? 'Client Work' : 'Internal Work'}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>{isBillable ? 'Client' : 'Internal'}</span>
                  </button>
                </div>
              </div>

              {/* The Main Clockify Bar Form */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 sm:gap-3">
                {/* Description Input (What are you working on?) */}
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    placeholder="What are you working on right now?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-2xl px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 outline-none focus:border-teal-500 transition shadow-inner font-medium"
                  />
                </div>

                {/* Project or Operations Selector */}
                <div className="w-full lg:w-64 xl:w-80 shrink-0">
                  <CustomSelect
                    value={selectedOperationTopicId ? `op_${selectedOperationTopicId}` : selectedProjectId || ''}
                    onChange={(val) => {
                      if (val && String(val).startsWith('op_')) {
                        const opId = String(val).replace('op_', '');
                        setSelectedOperationTopicId(opId);
                        setSelectedProjectId('');
                        setSelectedTaskId('');
                        setIsBillable(false);
                      } else if (val) {
                        setSelectedProjectId(String(val));
                        setSelectedOperationTopicId('');
                        setSelectedTaskId('');
                        const found = projects.find((p) => p._id === val);
                        if (found && found.isBillable !== undefined) {
                          setIsBillable(found.isBillable);
                        }
                      } else {
                        setSelectedProjectId('');
                        setSelectedOperationTopicId('');
                        setSelectedTaskId('');
                      }
                    }}
                    placeholder="-- Project / Operation (None) --"
                    options={[
                      { value: '', label: '-- No Project / Operations --' },
                      ...projects.map((p) => ({
                        value: p._id,
                        label: p.name,
                        sublabel: `${p.clientName || 'Internal'}${p.isBillable ? ' • $' : ''}`,
                        group: 'Software Projects',
                      })),
                      ...operationTopics.map((op) => ({
                        value: `op_${op._id}`,
                        label: op.title,
                        sublabel: op.category,
                        group: 'Company Operations',
                      })),
                    ]}
                    className="rounded-2xl py-2.5 bg-slate-50 dark:bg-[#101724] border-slate-200 dark:border-[#1e2a3c]"
                  />
                </div>

                {/* Optional Task Selector (Projects ONLY) */}
                <div className="w-full lg:w-48 xl:w-56 shrink-0">
                  <CustomSelect
                    value={selectedTaskId}
                    disabled={Boolean(selectedOperationTopicId)}
                    onChange={(val) => setSelectedTaskId(val)}
                    placeholder={selectedOperationTopicId ? '-- Operations Activity --' : '-- Task (Optional) --'}
                    options={[
                      { value: '', label: selectedOperationTopicId ? '-- Operations Activity --' : '-- Task (Optional) --' },
                      ...projectTasks.map((t) => ({
                        value: t._id,
                        label: t.title,
                      })),
                    ]}
                    className="rounded-2xl py-2.5 bg-slate-50 dark:bg-[#101724] border-slate-200 dark:border-[#1e2a3c]"
                  />
                </div>

                {/* Action Column: Digital Timer & Start/Stop OR Manual Input */}
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 lg:pt-0">
                  {entryMode === 'TIMER' ? (
                    <>
                      {/* Big Digital Stopwatch - Click to edit start time (Clockify Style) */}
                      {isEditingStartTime ? (
                        <div
                          ref={startTimeEditRef}
                          className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#101724] border border-teal-500 rounded-xl px-2.5 py-1.5 shadow-xl animate-fade-in shrink-0"
                        >
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                            <input
                              type="time"
                              value={customStartTime}
                              onChange={(e) => setCustomStartTime(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleApplyStartTime();
                                if (e.key === 'Escape') setIsEditingStartTime(false);
                              }}
                              autoFocus
                              className="w-[90px] bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] text-slate-900 dark:text-white text-xs font-mono rounded-lg px-2 py-0.5 outline-none focus:border-teal-500"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleApplyStartTime}
                            className="p-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition cursor-pointer shrink-0"
                            title="Apply new start time"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingStartTime(false)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 dark:bg-[#1e2a3c] dark:hover:bg-[#25334a] dark:text-neutral-400 dark:hover:text-white transition cursor-pointer shrink-0"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const s = activeStartTimestamp ? new Date(activeStartTimestamp) : now;
                            setCustomStartTime(formatClockTime(s));
                            setIsEditingStartTime(true);
                          }}
                          className="group/timer flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#101724] border border-transparent hover:border-slate-200 dark:hover:border-[#1e2a3c] transition cursor-pointer shrink-0"
                          title="Click on count time to edit start time (Clockify style)"
                        >
                          <span
                            className={`font-mono font-extrabold text-base tracking-wider transition ${
                              isRunning
                                ? 'text-amber-600 dark:text-amber-300 animate-pulse group-hover/timer:text-amber-700 dark:group-hover/timer:text-amber-200'
                                : 'text-slate-700 dark:text-neutral-300 group-hover/timer:text-slate-900 dark:group-hover/timer:text-white'
                            }`}
                          >
                            {formatStopwatch(elapsedSeconds)}
                          </span>
                          <Pencil className="w-3 h-3 text-slate-400 group-hover/timer:text-teal-600 dark:text-neutral-500 dark:group-hover/timer:text-teal-400 opacity-0 group-hover/timer:opacity-100 transition-opacity shrink-0" />
                        </button>
                      )}

                      {/* Start / Stop Button */}
                      {isRunning ? (
                        <button
                          type="button"
                          onClick={stopTimer}
                          className="px-4 sm:px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-lg shadow-rose-950/40 shrink-0"
                        >
                          <Square className="w-3.5 h-3.5 fill-white" />
                          <span>STOP</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={startTimer}
                          className="px-4 sm:px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-lg shadow-teal-950/40 shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>START</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleManualAdd}
                      className="w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-md shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ADD TIME</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Extra Row for Manual Mode: Date & Time range / hours */}
              {entryMode === 'MANUAL' && (
                <div className="pt-3 border-t border-slate-200 dark:border-[#1e2a3c] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs animate-fade-in">
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    {/* Date */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-slate-500 dark:text-neutral-400">Date:</span>
                      <input
                        type="date"
                        value={manualDate}
                        onChange={(e) => setManualDate(e.target.value)}
                        className="bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2.5 py-1 text-slate-900 dark:text-white text-xs outline-none focus:border-teal-500"
                      />
                    </div>

                    {/* Toggle Range */}
                    <div className="flex items-center gap-1.5 pl-0 sm:pl-2 border-l-0 sm:border-l sm:border-slate-200 dark:sm:border-[#1e2a3c] shrink-0">
                      <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-neutral-300">
                        <input
                          type="checkbox"
                          checked={manualUseTimeRange}
                          onChange={(e) => setManualUseTimeRange(e.target.checked)}
                          className="rounded bg-slate-50 dark:bg-[#101724] border-slate-300 dark:border-[#1e2a3c] text-teal-500"
                        />
                        <span>Enter Range</span>
                      </label>
                    </div>

                    {/* Range or Hours/Minutes */}
                    {manualUseTimeRange ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="time"
                          value={manualStartTime}
                          onChange={(e) => setManualStartTime(e.target.value)}
                          className="bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2 py-1 text-slate-900 dark:text-white text-xs outline-none focus:border-teal-500"
                        />
                        <span className="text-slate-400 dark:text-neutral-500">-</span>
                        <input
                          type="time"
                          value={manualEndTime}
                          onChange={(e) => setManualEndTime(e.target.value)}
                          className="bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2 py-1 text-slate-900 dark:text-white text-xs outline-none focus:border-teal-500"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="24"
                            value={manualHours}
                            onChange={(e) => setManualHours(e.target.value)}
                            className="w-12 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2 py-1 text-slate-900 dark:text-white text-xs outline-none text-center focus:border-teal-500"
                          />
                          <span className="text-slate-500 dark:text-neutral-400">h</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="59"
                            step="5"
                            value={manualMinutes}
                            onChange={(e) => setManualMinutes(e.target.value)}
                            className="w-12 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2 py-1 text-slate-900 dark:text-white text-xs outline-none text-center focus:border-teal-500"
                          />
                          <span className="text-slate-500 dark:text-neutral-400">m</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] text-slate-500 dark:text-neutral-500 pt-1 md:pt-0 shrink-0">
                    Logged under: <strong className="text-slate-700 dark:text-neutral-300">{user?.name || 'Me'}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Filter and Search Ribbon */}
            <div className="bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-2xl p-3 sm:p-3.5 space-y-3 relative z-10">
              <div className="flex items-center justify-between gap-2.5">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search time logs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 outline-none focus:border-teal-500 transition"
                  />
                </div>

                {/* Filter Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsFiltersOpen((prev) => !prev)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition shrink-0 ${
                    isFiltersOpen || projectFilter !== 'ALL' || dateRangeFilter !== 'ALL'
                      ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/40'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200 dark:bg-[#101724] dark:text-neutral-400 dark:hover:text-white dark:border-[#1e2a3c]'
                  }`}
                  title="Toggle filter controls"
                >
                  <Filter className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span className="hidden xs:inline">Filters</span>
                  {(projectFilter !== 'ALL' || dateRangeFilter !== 'ALL') && (
                    <span className="w-2 h-2 rounded-full bg-teal-500" />
                  )}
                  <ChevronDown
                    className={`w-3 h-3 transition-transform duration-200 ${
                      isFiltersOpen ? 'rotate-180 text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-neutral-500'
                    }`}
                  />
                </button>
              </div>

              {/* Collapsible Filter Body */}
              {isFiltersOpen && (
                <div className="pt-2.5 border-t border-slate-200 dark:border-[#1e2a3c] flex flex-wrap items-center justify-between gap-3 animate-fade-in">
                  <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                    {/* Project Filter */}
                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider shrink-0">
                        Project:
                      </span>
                      <div className="flex-1 sm:flex-none sm:w-56">
                        <CustomSelect
                          value={projectFilter}
                          onChange={(val) => setProjectFilter(val)}
                          options={[
                            { value: 'ALL', label: 'All Projects & Operations' },
                            ...projects.map((p) => ({
                              value: p._id,
                              label: p.name,
                              group: 'Software Projects',
                            })),
                            ...operationTopics.map((op) => ({
                              value: `op_${op._id}`,
                              label: op.title,
                              group: 'Company Operations',
                            })),
                          ]}
                          size="sm"
                        />
                      </div>
                    </div>

                    {/* Date Range Filter */}
                    <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 no-scrollbar">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider shrink-0">
                        Date:
                      </span>
                      {(['ALL', 'TODAY', 'YESTERDAY', 'THIS_WEEK', 'THIS_MONTH'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDateRangeFilter(mode)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition shrink-0 ${
                            dateRangeFilter === mode
                              ? 'bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/40'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200 dark:bg-[#101724] dark:text-neutral-400 dark:hover:text-white dark:border-[#1e2a3c]'
                          }`}
                        >
                          {mode === 'ALL'
                            ? 'All Time'
                            : mode === 'TODAY'
                            ? 'Today'
                            : mode === 'YESTERDAY'
                            ? 'Yesterday'
                            : mode === 'THIS_WEEK'
                            ? 'This Week'
                            : 'This Month'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Reset Filters button if any active */}
                  {(projectFilter !== 'ALL' || dateRangeFilter !== 'ALL' || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setProjectFilter('ALL');
                        setDateRangeFilter('ALL');
                        setSearchQuery('');
                      }}
                      className="text-[11px] text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 underline font-medium"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* CLOCKIFY GROUPED ENTRIES BY WEEK & DAY */}
            <div className="space-y-8">
              {groupedDays.length > 0 ? (
                paginatedWeeks.map((weekGroup) => {
                  const weekHours = Math.floor(weekGroup.totalMinutes / 60);
                  const weekMins = weekGroup.totalMinutes % 60;

                  return (
                    <div key={weekGroup.weekKey} className="space-y-3.5">
                      {/* Week Header Banner (Clockify-style sticky week delimiter) */}
                      <div className="sticky top-2 z-10 px-4 py-2.5 rounded-2xl bg-slate-100/95 dark:bg-[#101724]/95 backdrop-blur-md border border-slate-200/90 dark:border-[#1e2a3c] shadow-xs flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <CalendarDays className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                          <div className="flex items-center gap-2">
                            <span className="font-heading text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                              {weekGroup.relativeLabel}
                            </span>
                            <span className="text-slate-300 dark:text-neutral-600 text-xs">•</span>
                            <span className="text-xs text-slate-600 dark:text-neutral-400 font-medium font-mono">
                              {weekGroup.dateRangeLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-[11px] text-slate-500 dark:text-neutral-400">Week Total:</span>
                          <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
                            {formatDurationText(weekHours, weekMins)}
                          </span>
                        </div>
                      </div>

                      {/* Days inside this Week */}
                      <div className="space-y-4">
                        {weekGroup.days.map((dayGroup) => {
                          const dayHours = Math.floor(dayGroup.totalMinutes / 60);
                          const dayMins = dayGroup.totalMinutes % 60;

                          return (
                            <div
                              key={dayGroup.dateKey}
                              className="rounded-3xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] overflow-hidden shadow-sm"
                            >
                      {/* Day Group Header (Clockify Style) */}
                      <div className="px-5 py-3 bg-slate-50 dark:bg-[#101724] border-b border-slate-200 dark:border-[#1e2a3c] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                          <h3 className="font-heading text-xs font-bold text-slate-900 dark:text-white tracking-wide">
                            {dayGroup.dateLabel}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-500 dark:text-neutral-400">Total:</span>
                          <span className="font-mono text-sm font-bold text-teal-700 dark:text-teal-400">
                            {formatDurationText(dayHours, dayMins)}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-mono hidden sm:inline">/ 8h</span>
                          <span className="text-[10px] font-bold font-mono px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20">
                            {Math.min(100, Math.round((dayGroup.totalMinutes / 480) * 100))}%
                          </span>
                        </div>
                      </div>

                      {/* Entries List for this Day (Clockify-style task session grouping) */}
                      <div className="divide-y divide-slate-100 dark:divide-[#1e2a3c]">
                        {(() => {
                          const taskGroups = groupEntriesByTask(dayGroup.entries, dayGroup.dateKey);

                          return taskGroups.map((group) => {
                            const isMultiSession = group.count > 1;
                            const isExpanded = expandedGroupKeys.has(group.groupKey);

                            return (
                              <div key={group.groupKey} className="transition">
                                {/* Main Task Row */}
                                <div
                                  className={`p-3.5 hover:bg-slate-50 dark:hover:bg-[#101724] transition flex flex-col md:flex-row md:items-center justify-between gap-3 group ${
                                    isExpanded ? 'bg-slate-50/50 dark:bg-[#101724]/60' : ''
                                  }`}
                                >
                                  {/* Left: Session Count Badge (if multi-session) + Description & Tags */}
                                  <div className="flex-1 min-w-0 flex items-start sm:items-center gap-3">
                                    {isMultiSession && (
                                      <button
                                        type="button"
                                        onClick={() => toggleGroupExpand(group.groupKey)}
                                        className="w-7 h-7 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-700 dark:bg-sky-900/40 dark:hover:bg-sky-900/60 dark:text-sky-300 border border-sky-300/80 dark:border-sky-600/50 font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition active:scale-95 mt-0.5 sm:mt-0"
                                        title={`Worked ${group.count} times on this task today. Click to ${
                                          isExpanded ? 'collapse' : 'expand'
                                        } sessions`}
                                      >
                                        {group.count}
                                      </button>
                                    )}

                                    <div className="flex-1 min-w-0 space-y-1">
                                      <div className="flex items-center gap-2">
                                        <span
                                          onClick={() => isMultiSession && toggleGroupExpand(group.groupKey)}
                                          className={`text-xs font-semibold text-slate-900 dark:text-white truncate ${
                                            isMultiSession ? 'cursor-pointer hover:text-teal-600 dark:hover:text-teal-300' : ''
                                          }`}
                                        >
                                          {group.description || group.taskTitle || 'Task execution'}
                                        </span>
                                        {isMultiSession && (
                                          <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-normal shrink-0">
                                            ({group.count} sessions)
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                        {/* Project or Operations Tag */}
                                        <div
                                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-medium ${
                                            group.isOperation
                                              ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                                              : 'bg-slate-100 dark:bg-[#101724] border-slate-200 dark:border-[#1e2a3c] text-teal-700 dark:text-teal-300'
                                          }`}
                                        >
                                          <span
                                            className={`w-1.5 h-1.5 rounded-full ${
                                              group.isOperation ? 'bg-indigo-500' : 'bg-teal-500'
                                            }`}
                                          />
                                          <span>{group.projectName}</span>
                                          {group.clientName && (
                                            <span className="text-slate-500 dark:text-neutral-400 font-normal">
                                              • {group.clientName}
                                            </span>
                                          )}
                                        </div>

                                        {/* Task Tag if linked */}
                                        {group.taskTitle && (
                                          <span className="text-slate-600 dark:text-neutral-400 bg-slate-100 dark:bg-[#101724] px-2 py-0.5 rounded border border-slate-200 dark:border-[#1e2a3c]">
                                            Task: {group.taskTitle}
                                          </span>
                                        )}

                                        {/* Billable indicator */}
                                        {group.isBillable && (
                                          <span
                                            className="text-emerald-700 dark:text-emerald-400 font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px]"
                                            title="Billable time"
                                          >
                                            $
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Right: Time Range, Duration, Restart & Delete */}
                                  <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-4 shrink-0">
                                    {isMultiSession ? (
                                      /* Multi-session overall time range */
                                      <button
                                        type="button"
                                        onClick={() => toggleGroupExpand(group.groupKey)}
                                        className="group/time flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-[#101724] hover:bg-slate-100 dark:hover:bg-[#151d2a] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40 border-l border-l-dotted border-l-slate-300 dark:border-l-teal-500/30 transition text-left cursor-pointer"
                                        title={`Overall span for ${group.count} sessions today. Click to ${
                                          isExpanded ? 'collapse' : 'expand'
                                        }`}
                                      >
                                        <span className="font-mono text-xs text-slate-700 dark:text-neutral-300 group-hover/time:text-teal-600 dark:group-hover/time:text-teal-300 font-medium tracking-wider">
                                          {to12Hour(group.earliestStartTime) || '--:--'}&nbsp;&nbsp;-&nbsp;&nbsp;
                                          {to12Hour(group.latestEndTime) || '--:--'}
                                        </span>
                                      </button>
                                    ) : (
                                      /* Single session time range (Inline Editable) */
                                      (() => {
                                        const entry = group.entries[0];
                                        return editingTimeEntryId === entry._id ? (
                                          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#101724] border border-teal-500/50 rounded-xl px-2 py-1 shadow-md">
                                            <input
                                              type="time"
                                              value={inlineStartTime}
                                              onChange={(e) => setInlineStartTime(e.target.value)}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') saveInlineTimeRange(entry._id);
                                                if (e.key === 'Escape') setEditingTimeEntryId(null);
                                              }}
                                              className="bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] text-slate-900 dark:text-white text-xs font-mono rounded px-1.5 py-0.5 outline-none focus:border-teal-500"
                                              autoFocus
                                            />
                                            <span className="text-slate-400 dark:text-neutral-400 font-mono text-xs">-</span>
                                            <input
                                              type="time"
                                              value={inlineEndTime}
                                              onChange={(e) => setInlineEndTime(e.target.value)}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') saveInlineTimeRange(entry._id);
                                                if (e.key === 'Escape') setEditingTimeEntryId(null);
                                              }}
                                              className="bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] text-slate-900 dark:text-white text-xs font-mono rounded px-1.5 py-0.5 outline-none focus:border-teal-500"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => saveInlineTimeRange(entry._id)}
                                              className="p-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition shadow-sm cursor-pointer ml-1"
                                              title="Save start & end time"
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setEditingTimeEntryId(null)}
                                              className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 dark:bg-[#1e2a3c] dark:hover:bg-[#25334a] dark:text-neutral-400 dark:hover:text-white transition cursor-pointer"
                                              title="Cancel"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => startEditingTimeRange(entry)}
                                            className="group/time flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-[#101724] hover:bg-slate-100 dark:hover:bg-[#151d2a] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40 border-l border-l-dotted border-l-slate-300 dark:border-l-teal-500/30 transition text-left cursor-pointer"
                                            title="Click to edit start & end time"
                                          >
                                            <span className="font-mono text-xs text-slate-700 dark:text-neutral-300 group-hover/time:text-teal-600 dark:group-hover/time:text-teal-300 font-medium tracking-wider">
                                              {to12Hour(entry.startTime) || '--:--'}&nbsp;&nbsp;-&nbsp;&nbsp;
                                              {to12Hour(entry.endTime) || '--:--'}
                                            </span>
                                            <Pencil className="w-2.5 h-2.5 text-slate-400 group-hover/time:text-teal-600 dark:text-neutral-500 dark:group-hover/time:text-teal-400 opacity-0 group-hover/time:opacity-100 transition-opacity ml-0.5" />
                                          </button>
                                        );
                                      })()
                                    )}

                                    {/* Duration */}
                                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white min-w-[50px] text-right">
                                      {formatDurationText(group.totalHours, group.totalRemMinutes)}
                                    </span>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => restartPastTimer(group.entries[0])}
                                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-teal-600 hover:text-white text-teal-600 dark:bg-[#101724] dark:hover:bg-teal-600 dark:text-teal-400 transition shadow-sm cursor-pointer"
                                        title="Continue / restart this timer"
                                      >
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                      </button>

                                      {!isMultiSession ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => openEditEntry(group.entries[0])}
                                            className="p-1.5 rounded-lg hover:bg-teal-500/10 text-slate-400 hover:text-teal-600 dark:text-neutral-400 dark:hover:text-teal-400 transition cursor-pointer"
                                            title="Edit time entry"
                                          >
                                            <Pencil className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteEntry(group.entries[0]._id)}
                                            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 dark:text-neutral-400 dark:hover:text-rose-400 transition cursor-pointer"
                                            title="Delete time entry"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => toggleGroupExpand(group.groupKey)}
                                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#101724] text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                                          title={isExpanded ? 'Collapse sessions' : 'Expand sessions'}
                                        >
                                          <ChevronDown
                                            className={`w-4 h-4 transition-transform duration-200 ${
                                              isExpanded ? 'rotate-180 text-teal-600 dark:text-teal-400' : ''
                                            }`}
                                          />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Expanded Sessions List (Clockify Style Detail View) */}
                                {isMultiSession && isExpanded && (
                                  <div className="bg-slate-50/70 dark:bg-[#101724]/70 border-t border-slate-200/80 dark:border-[#1e2a3c] divide-y divide-slate-200/60 dark:divide-[#1e2a3c]/60">
                                    {group.entries.map((subEntry, subIdx) => (
                                      <div
                                        key={subEntry._id}
                                        className="pl-8 sm:pl-12 pr-3.5 py-2.5 hover:bg-slate-100/70 dark:hover:bg-[#151d2a] transition flex flex-col md:flex-row md:items-center justify-between gap-2.5 group/sub"
                                      >
                                        <div className="flex-1 min-w-0 flex items-center gap-2">
                                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-neutral-600 shrink-0" />
                                          <span className="text-[11px] text-slate-700 dark:text-neutral-300 truncate">
                                            {subEntry.description || group.description || 'Session execution'}
                                          </span>
                                          <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-mono">
                                            #{group.entries.length - subIdx}
                                          </span>
                                        </div>

                                        <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-4 shrink-0">
                                          {/* Sub-entry Inline Editable Time Range in 12-hour format */}
                                          {editingTimeEntryId === subEntry._id ? (
                                            <div className="flex items-center gap-1.5 bg-white dark:bg-[#151d2a] border border-teal-500/50 rounded-xl px-2 py-1 shadow-md">
                                              <input
                                                type="time"
                                                value={inlineStartTime}
                                                onChange={(e) => setInlineStartTime(e.target.value)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') saveInlineTimeRange(subEntry._id);
                                                  if (e.key === 'Escape') setEditingTimeEntryId(null);
                                                }}
                                                className="bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#222e42] text-slate-900 dark:text-white text-xs font-mono rounded px-1.5 py-0.5 outline-none focus:border-teal-500"
                                                autoFocus
                                              />
                                              <span className="text-slate-400 dark:text-neutral-400 font-mono text-xs">-</span>
                                              <input
                                                type="time"
                                                value={inlineEndTime}
                                                onChange={(e) => setInlineEndTime(e.target.value)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') saveInlineTimeRange(subEntry._id);
                                                  if (e.key === 'Escape') setEditingTimeEntryId(null);
                                                }}
                                                className="bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#222e42] text-slate-900 dark:text-white text-xs font-mono rounded px-1.5 py-0.5 outline-none focus:border-teal-500"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => saveInlineTimeRange(subEntry._id)}
                                                className="p-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition shadow-sm cursor-pointer ml-1"
                                                title="Save start & end time"
                                              >
                                                <Check className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setEditingTimeEntryId(null)}
                                                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 dark:bg-[#1e2a3c] dark:hover:bg-[#25334a] dark:text-neutral-400 dark:hover:text-white transition cursor-pointer"
                                                title="Cancel"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => startEditingTimeRange(subEntry)}
                                              className="group/subtime flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white dark:bg-[#151d2a] hover:bg-slate-50 dark:hover:bg-[#1a2332] border border-slate-200 dark:border-[#1e2a3c] hover:border-teal-500/40 transition text-left cursor-pointer"
                                              title="Click to edit session start & end time"
                                            >
                                              <span className="font-mono text-[11px] text-slate-700 dark:text-neutral-300 group-hover/subtime:text-teal-600 dark:group-hover/subtime:text-teal-300 font-medium tracking-wider">
                                                {to12Hour(subEntry.startTime) || '--:--'}&nbsp;&nbsp;-&nbsp;&nbsp;
                                                {to12Hour(subEntry.endTime) || '--:--'}
                                              </span>
                                              <Pencil className="w-2.5 h-2.5 text-slate-400 group-hover/subtime:text-teal-600 dark:text-neutral-500 dark:group-hover/subtime:text-teal-400 opacity-0 group-hover/subtime:opacity-100 transition-opacity ml-0.5" />
                                            </button>
                                          )}

                                          {/* Sub-entry Duration */}
                                          <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-neutral-200 min-w-[45px] text-right">
                                            {formatDurationText(subEntry.hours, subEntry.minutes)}
                                          </span>

                                          {/* Sub-entry Actions */}
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => restartPastTimer(subEntry)}
                                              className="p-1 rounded-md bg-white hover:bg-teal-600 hover:text-white text-teal-600 border border-slate-200 dark:border-[#1e2a3c] dark:bg-[#151d2a] dark:hover:bg-teal-600 dark:text-teal-400 transition shadow-xs cursor-pointer"
                                              title="Continue this timer"
                                            >
                                              <Play className="w-3 h-3 fill-current" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => openEditEntry(subEntry)}
                                              className="p-1 rounded-md hover:bg-teal-500/10 text-slate-400 hover:text-teal-600 dark:text-neutral-400 dark:hover:text-teal-400 transition cursor-pointer"
                                              title="Edit time entry"
                                            >
                                              <Pencil className="w-3 h-3" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteEntry(subEntry._id)}
                                              className="p-1 rounded-md hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 dark:text-neutral-400 dark:hover:text-rose-400 transition cursor-pointer"
                                              title="Delete time entry"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          });
                        })()}
                      </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            ) : (
                <div className="p-12 text-center bg-white dark:bg-[#151d2a] rounded-3xl border border-dashed border-slate-200 dark:border-[#222e42] space-y-3">
                  <Clock className="w-10 h-10 text-slate-400 dark:text-neutral-500 mx-auto" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">No time entries recorded</h4>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 max-w-sm mx-auto">
                      Start the live timer above or use manual mode to log hours spent on client projects.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startTimer}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Start Timer Now</span>
                  </button>
                </div>
              )}
            </div>

            {/* Pagination Controls Bar */}
            {groupedDays.length > 0 && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
                {/* Count indicator */}
                <div className="text-xs text-slate-500 dark:text-neutral-400 text-center sm:text-left">
                  Showing days <span className="font-semibold text-slate-900 dark:text-white font-mono">{daysPerPage === -1 ? 1 : Math.min((currentPage - 1) * daysPerPage + 1, totalDays)}</span> to{' '}
                  <span className="font-semibold text-slate-900 dark:text-white font-mono">{daysPerPage === -1 ? totalDays : Math.min(currentPage * daysPerPage, totalDays)}</span> of{' '}
                  <span className="font-semibold text-teal-600 dark:text-teal-400 font-mono">{totalDays}</span> days{' '}
                  <span className="text-slate-400 dark:text-neutral-500 font-mono">({filteredEntries.length} logged entries)</span>
                </div>

                {/* Page Navigation & Page Size */}
                <div className="flex items-center gap-3 flex-wrap justify-center">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
                    <span>Days per page:</span>
                    <div className="w-24">
                      <CustomSelect
                        value={daysPerPage}
                        onChange={(val) => {
                          setDaysPerPage(Number(val));
                          setCurrentPage(1);
                        }}
                        options={[
                          { value: 3, label: '3 days' },
                          { value: 5, label: '5 days' },
                          { value: 10, label: '10 days' },
                          { value: 20, label: '20 days' },
                          { value: -1, label: 'All' },
                        ]}
                        size="sm"
                      />
                    </div>
                  </div>

                  {daysPerPage !== -1 && totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1e2a3c] bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#151d2a] disabled:opacity-30 disabled:cursor-not-allowed text-xs text-slate-700 dark:text-white transition flex items-center gap-1"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Prev</span>
                      </button>

                      <div className="px-2.5 py-1 text-xs font-mono text-slate-600 dark:text-neutral-300">
                        Page <strong className="text-teal-600 dark:text-teal-400 font-bold">{currentPage}</strong> of <strong>{totalPages}</strong>
                      </div>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1e2a3c] bg-slate-100 hover:bg-slate-200 dark:bg-[#101724] dark:hover:bg-[#151d2a] disabled:opacity-30 disabled:cursor-not-allowed text-xs text-slate-700 dark:text-white transition flex items-center gap-1"
                      >
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          /* TEAM WEEKLY TIMESHEET & REPORTS TAB */
          <div className="space-y-6">
            <div className="p-5 rounded-3xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    Weekly Team Timesheets & Capacity Burn
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Live timesheet rollup for selected week. Click any member card to view day-by-day tracked details.
                  </p>
                </div>

                {/* Week Navigation Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center bg-slate-100 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl p-1 text-xs shadow-sm">
                    <button
                      type="button"
                      onClick={() => setWeekOffset((prev) => prev - 1)}
                      className="p-1.5 hover:bg-slate-200 dark:hover:bg-[#1e2a3c] text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white rounded-lg transition"
                      title="Previous week"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-3 font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                      {weekRange.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeekOffset((prev) => prev + 1)}
                      className="p-1.5 hover:bg-slate-200 dark:hover:bg-[#1e2a3c] text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white rounded-lg transition"
                      title="Next week"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {weekOffset !== 0 && (
                    <button
                      type="button"
                      onClick={() => setWeekOffset(0)}
                      className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 hover:underline px-2 py-1 transition"
                    >
                      Current Week
                    </button>
                  )}

                  <div className="text-xs text-slate-500 dark:text-neutral-400 font-mono hidden md:block border-l border-slate-200 dark:border-[#1e2a3c] pl-3">
                    Target: <strong className="text-teal-600 dark:text-teal-400">48h / member</strong> <span className="text-slate-400 dark:text-neutral-500 text-[11px]">(6 days × 8h)</span>
                  </div>
                </div>
              </div>

              {/* Team Members Timesheet Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {weeklySummaries.map((summary) => {
                  const target = summary.user.capacity === 40 ? 48 : (summary.user.capacity || 48);
                  const pct = Math.min(100, Math.round((summary.totalHours / target) * 100));

                  return (
                    <div
                      key={summary.user.id}
                      onClick={() => setSelectedMemberForDetails(summary)}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-3 shadow-sm hover:border-teal-500/50 hover:bg-slate-100 dark:hover:bg-[#151d2a] transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                            {summary.user.name.charAt(0)}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition">
                              {summary.user.name}
                            </div>
                            <div className="text-[11px] text-teal-600 dark:text-teal-400">{summary.user.title || 'Team Member'}</div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-heading text-sm font-bold text-slate-900 dark:text-white font-mono">
                            {summary.totalHours}h
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-neutral-500 block">/ {target}h</span>
                        </div>
                      </div>

                      {/* Capacity Burn Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-500 dark:text-neutral-400">
                          <span>Capacity Burn</span>
                          <span className="font-mono text-teal-700 dark:text-teal-300 font-bold">{pct}%</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-[#151d2a] h-2 rounded-full overflow-hidden border border-slate-200 dark:border-[#222e42]">
                          <div
                            className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Project Breakdown Pills */}
                      {summary.projectBreakdown && summary.projectBreakdown.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 dark:border-[#1e2a3c] space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block">
                            Project Distribution:
                          </span>
                          <div className="space-y-1">
                            {summary.projectBreakdown.map((pb, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between text-[11px] text-slate-700 dark:text-neutral-300"
                              >
                                <span className="truncate max-w-[150px]">{pb.projectName}</span>
                                <span className="font-mono text-slate-500 dark:text-neutral-400">{pb.hours}h</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Interactive Trigger Banner */}
                      <div className="pt-2.5 border-t border-slate-200 dark:border-[#1e2a3c] flex items-center justify-between text-xs text-teal-600 dark:text-teal-400 group-hover:text-teal-700 dark:group-hover:text-teal-300 font-medium">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5" />
                          View Day-by-Day Logs
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-neutral-500 group-hover:text-teal-600 dark:group-hover:text-teal-400 group-hover:translate-x-0.5 transition font-mono">
                          {(summary.entries || []).length} log{(summary.entries || []).length === 1 ? '' : 's'} →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* DETAILED DAILY TIMESHEET MODAL */}
      <Modal
        isOpen={!!selectedMemberForDetails}
        onClose={() => {
          setSelectedMemberForDetails(null);
          setSelectedDayFilter('ALL');
        }}
        title={selectedMemberForDetails ? `${selectedMemberForDetails.user.name}'s Weekly Timesheet` : 'Member Timesheet'}
        maxWidth="max-w-3xl"
      >
        {selectedMemberForDetails && (
          <div className="space-y-5">
            {/* Member Profile & Metrics Header */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-md shadow-teal-950/30">
                    {selectedMemberForDetails.user.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-heading text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                      {selectedMemberForDetails.user.name}
                    </h4>
                    <p className="text-xs text-teal-600 dark:text-teal-400 font-medium">
                      {selectedMemberForDetails.user.title || 'Team Member'}
                      {selectedMemberForDetails.user.email && (
                        <span className="text-slate-400 dark:text-neutral-500 ml-1.5 font-normal">
                          • {selectedMemberForDetails.user.email}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-white dark:bg-[#151d2a] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#222e42] self-start sm:self-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block">Total Logged</span>
                    <span className="font-heading text-lg font-bold text-slate-900 dark:text-white font-mono">
                      {selectedMemberForDetails.totalHours}h
                    </span>
                  </div>
                  <div className="border-l border-slate-200 dark:border-[#1e2a3c] pl-3">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block">Capacity</span>
                    <span className="text-xs font-mono text-teal-600 dark:text-teal-300">
                      {(() => {
                        const target = selectedMemberForDetails.user.capacity === 40 ? 48 : (selectedMemberForDetails.user.capacity || 48);
                        const pct = Math.min(100, Math.round((selectedMemberForDetails.totalHours / target) * 100));
                        return `${pct}% of ${target}h`;
                      })()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sub-metrics: Client vs Internal & Week Range */}
              <div className="pt-2 border-t border-slate-200 dark:border-[#1e2a3c] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="text-slate-600 dark:text-neutral-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Client: <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{selectedMemberStats.billableHours}h</strong>
                  </span>
                  <span className="text-slate-600 dark:text-neutral-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-neutral-500" />
                    Internal: <strong className="text-slate-700 dark:text-neutral-300 font-mono">{selectedMemberStats.nonBillableHours}h</strong>
                  </span>
                  <span className="text-slate-400 dark:text-neutral-500">
                    • {selectedMemberStats.totalEntries} time log{selectedMemberStats.totalEntries === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-neutral-400 font-mono">
                  Week of <span className="text-slate-800 dark:text-neutral-200">{weekRange.label}</span>
                </div>
              </div>

              {/* Project breakdown pills */}
              {selectedMemberForDetails.projectBreakdown && selectedMemberForDetails.projectBreakdown.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-slate-500 dark:text-neutral-500 uppercase font-semibold mr-1">Projects:</span>
                  {selectedMemberForDetails.projectBreakdown.map((pb, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#151d2a] text-slate-700 dark:text-neutral-300 text-[11px] border border-slate-200 dark:border-[#222e42]"
                    >
                      <FolderKanban className="w-2.5 h-2.5 text-teal-600 dark:text-teal-400" />
                      <span>{pb.projectName}</span>
                      <strong className="text-teal-600 dark:text-teal-300 font-mono text-[10px]">{pb.hours}h</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Day Filter Pills */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span>Daily Breakdown (Monday – Sunday):</span>
                {selectedDayFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedDayFilter('ALL')}
                    className="text-[11px] text-teal-600 dark:text-teal-400 hover:underline font-medium"
                  >
                    Show all days
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedDayFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                    selectedDayFilter === 'ALL'
                      ? 'bg-teal-600 text-white shadow-md shadow-teal-900/30'
                      : 'bg-slate-100 dark:bg-[#101724] text-slate-700 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-[#1e2a3c]'
                  }`}
                >
                  All Days ({selectedMemberForDetails.totalHours}h)
                </button>
                {memberDailyBreakdown.map((day) => (
                  <button
                    key={day.dayName}
                    type="button"
                    onClick={() => setSelectedDayFilter(day.dayName)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                      selectedDayFilter === day.dayName
                        ? 'bg-teal-600 text-white shadow-md shadow-teal-900/30'
                        : day.totalMinutes > 0
                        ? 'bg-slate-100 dark:bg-[#101724] text-slate-800 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-[#1e2a3c]'
                        : 'bg-slate-50 dark:bg-[#101724]/60 text-slate-400 dark:text-neutral-500 hover:text-slate-600 dark:hover:text-neutral-400 border border-slate-200 dark:border-[#1e2a3c]/60'
                    }`}
                  >
                    <span>{day.dayName.slice(0, 3)}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        selectedDayFilter === day.dayName
                          ? 'bg-black/30 text-white'
                          : day.totalMinutes > 0
                          ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20'
                          : 'bg-slate-200 dark:bg-[#151d2a] text-slate-500 dark:text-neutral-500'
                      }`}
                    >
                      {day.formattedDuration}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Day-by-Day List */}
            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
              {memberDailyBreakdown
                .filter((day) => selectedDayFilter === 'ALL' || selectedDayFilter === day.dayName)
                .map((day) => {
                  return (
                    <div
                      key={day.dayName}
                      className="rounded-2xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] overflow-hidden"
                    >
                      {/* Day Header */}
                      <div className="py-2.5 px-4 bg-slate-100 dark:bg-[#151d2a] border-b border-slate-200 dark:border-[#1e2a3c] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-xs font-bold text-slate-900 dark:text-white">
                            {day.dayName}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-neutral-400 font-mono">
                            {day.dateFormatted}
                          </span>
                          {day.isToday && (
                            <span className="px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-500/20 text-[9px] uppercase font-bold tracking-wider">
                              Today
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-mono font-bold px-2 py-0.5 rounded-lg ${
                              day.totalMinutes > 0
                                ? 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-500/20'
                                : 'text-slate-400 dark:text-neutral-500'
                            }`}
                          >
                            {day.totalMinutes > 0 ? `${day.formattedDuration} logged` : '0h / No logs'}
                          </span>
                        </div>
                      </div>

                      {/* Day Entries List */}
                      <div className="p-3 space-y-2">
                        {day.entries.length === 0 ? (
                          <div className="py-3 text-center text-xs text-slate-400 dark:text-neutral-500 italic">
                            No time entries logged on {day.dayName}.
                          </div>
                        ) : (
                          day.entries.map((entry) => (
                            <div
                              key={entry._id}
                              className="p-3 rounded-xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] hover:border-teal-500/40 transition space-y-2"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-start gap-2.5">
                                  <div className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 flex items-center justify-center shrink-0 mt-0.5">
                                    <Clock className="w-3.5 h-3.5" />
                                  </div>
                                  <div>
                                    <span className="font-medium text-slate-900 dark:text-white text-xs block leading-snug">
                                      {entry.description || (entry.task as any)?.title || 'Work log'}
                                    </span>
                                    {(entry.task as any)?.title && entry.description && (
                                      <span className="text-[11px] text-slate-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                                        <CheckCircle2 className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                                        Task: {(entry.task as any).title}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                                  {entry.startTime && entry.endTime && (
                                    <span className="text-[11px] font-mono text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-[#101724] px-2 py-0.5 rounded border border-slate-200 dark:border-[#1e2a3c]">
                                      {to12Hour(entry.startTime)} – {to12Hour(entry.endTime)}
                                    </span>
                                  )}
                                  <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300 bg-teal-500/10 px-2.5 py-0.5 rounded-lg border border-teal-500/20">
                                    {formatDurationText(entry.hours, entry.minutes)}
                                  </span>
                                </div>
                              </div>

                              {/* Badges: Project, Client, Tag, Billable */}
                              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-[#1e2a3c] text-[11px]">
                                <span className="inline-flex items-center gap-1 text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-[#101724] px-2 py-0.5 rounded border border-slate-200 dark:border-[#1e2a3c]">
                                  <FolderKanban className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                                  {(entry.project as any)?.name || 'Project'}
                                </span>

                                {(entry.project as any)?.clientName && (
                                  <span className="text-slate-500 dark:text-neutral-400 text-[11px]">
                                    Client: {(entry.project as any).clientName}
                                  </span>
                                )}

                                {entry.tag && (
                                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#101724] px-2 py-0.5 rounded border border-slate-200 dark:border-[#1e2a3c]">
                                    <Tag className="w-2.5 h-2.5 text-slate-400 dark:text-neutral-500" />
                                    {entry.tag}
                                  </span>
                                )}

                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium text-[10px] ${
                                    entry.billable
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                      : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-[#101724] dark:text-neutral-400 dark:border-[#1e2a3c]'
                                  }`}
                                >
                                  <DollarSign className="w-2.5 h-2.5" />
                                  {entry.billable ? 'Client' : 'Internal'}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </Modal>

      {/* EDIT TIME ENTRY MODAL */}
      <Modal
        isOpen={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title="Edit Time Entry"
      >
        {editingEntry && (
          <form onSubmit={handleUpdateEntry} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Project or Operation *
              </label>
              <CustomSelect
                value={editOperationTopic ? `op_${editOperationTopic}` : editProject || ''}
                onChange={(val) => {
                  if (val && String(val).startsWith('op_')) {
                    setEditOperationTopic(String(val).replace('op_', ''));
                    setEditProject('');
                    setEditTask('');
                    setEditBillable(false);
                  } else if (val) {
                    setEditProject(String(val));
                    setEditOperationTopic('');
                    setEditTask('');
                  } else {
                    setEditProject('');
                    setEditOperationTopic('');
                    setEditTask('');
                  }
                }}
                placeholder="Select Project or Operation"
                options={[
                  ...projects.map((p) => ({
                    value: p._id,
                    label: p.name,
                    sublabel: p.clientName,
                    group: 'Software Projects',
                  })),
                  ...operationTopics.map((op) => ({
                    value: `op_${op._id}`,
                    label: op.title,
                    sublabel: op.category,
                    group: 'Company Operations',
                  })),
                ]}
              />
            </div>

            {!editOperationTopic &&
              tasks.filter((t) => (t.project as any)?._id === editProject || (t.project as any) === editProject).length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                    Associated Task (Optional)
                  </label>
                  <CustomSelect
                    value={editTask}
                    onChange={(val) => setEditTask(val)}
                    placeholder="No task linked"
                    options={[
                      { value: '', label: 'No task linked' },
                      ...tasks
                        .filter((t) => (t.project as any)?._id === editProject || (t.project as any) === editProject)
                        .map((t) => ({
                          value: t._id,
                          label: t.title,
                        })),
                    ]}
                  />
                </div>
              )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Description / Work Done *
              </label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                  className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                  Hours
                </label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={editHours}
                  onChange={(e) => setEditHours(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                  Minutes
                </label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={editMinutes}
                  onChange={(e) => setEditMinutes(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={editBillable}
                  onChange={(e) => setEditBillable(e.target.checked)}
                  className="rounded border-slate-300 dark:border-[#222e42] text-teal-600 focus:ring-0 focus:ring-offset-0 bg-slate-50 dark:bg-[#101724]"
                />
                <span>Billable to client</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#1e2a3c]">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs shadow-md shadow-teal-900/30"
              >
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
