'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/Header';
import { Modal } from '@/components/Modal';
import { CustomSelect } from '@/components/CustomSelect';
import { useAlert } from '@/context/AlertContext';
import { OperationTopic, OperationCategory, OperationCadence } from '@/types';
import { apiFetch } from '@/lib/api';
import {
  Briefcase,
  Play,
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  Clock,
  Search,
  Filter,
  Users,
  Calendar,
  Compass,
  Layers,
  Sparkles,
  Link as LinkIcon,
  Archive,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';

const CATEGORY_CONFIG: Record<
  OperationCategory,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
    badgeBg: string;
    description: string;
  }
> = {
  MEETING: {
    label: 'Meetings & Syncs',
    icon: Users,
    accentColor: 'text-indigo-600 dark:text-indigo-400',
    badgeBg: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
    description: 'Weekly team kickoffs, standups, client meetings, and 1-on-1s.',
  },
  RESEARCH: {
    label: 'Research & Exploration',
    icon: Sparkles,
    accentColor: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
    description: 'Market research, industry studies, pricing exploration, and tech discovery.',
  },
  OUTREACH: {
    label: 'Client Outreach & Sales',
    icon: Compass,
    accentColor: 'text-teal-600 dark:text-teal-400',
    badgeBg: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20',
    description: 'Client discovery calls, proposals, outreach messages, and partnership discussions.',
  },
  HIRING: {
    label: 'Talent & Hiring',
    icon: Briefcase,
    accentColor: 'text-purple-600 dark:text-purple-400',
    badgeBg: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20',
    description: 'Reviewing job applications, screening resumes, and conducting interviews.',
  },
  OPERATIONS: {
    label: 'General Operations & Admin',
    icon: Layers,
    accentColor: 'text-blue-600 dark:text-blue-400',
    badgeBg: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
    description: 'Internal tool setup, cloud & server management, accounting, and admin work.',
  },
  OTHER: {
    label: 'Other Company Activities',
    icon: Briefcase,
    accentColor: 'text-slate-600 dark:text-slate-400',
    badgeBg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
    description: 'Miscellaneous internal company initiatives.',
  },
};

export default function OperationsPage() {
  const router = useRouter();
  const { showAlert, showConfirm } = useAlert();

  const [topics, setTopics] = useState<OperationTopic[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | OperationCategory>('ALL');
  const [cadenceFilter, setCadenceFilter] = useState<'ALL' | OperationCadence>('ALL');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<OperationTopic | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<OperationCategory>('MEETING');
  const [formCadence, setFormCadence] = useState<OperationCadence>('ONGOING');
  const [formDescription, setFormDescription] = useState('');
  const [formLinks, setFormLinks] = useState<{ title: string; url: string }[]>([]);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadTopics = async () => {
    try {
      setLoading(true);
      const data = await apiFetch<OperationTopic[]>('/operations');
      if (data) setTopics(data);
    } catch (err: any) {
      console.error('Failed to load operation topics:', err);
      showAlert(err.message || 'Failed to load operations data', { type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopics();
  }, []);

  const openCreateModal = () => {
    setEditingTopic(null);
    setFormTitle('');
    setFormCategory('MEETING');
    setFormCadence('ONGOING');
    setFormDescription('');
    setFormLinks([]);
    setNewLinkTitle('');
    setNewLinkUrl('');
    setIsModalOpen(true);
  };

  const openEditModal = (topic: OperationTopic) => {
    setEditingTopic(topic);
    setFormTitle(topic.title);
    setFormCategory(topic.category);
    setFormCadence(topic.cadence);
    setFormDescription(topic.description || '');
    setFormLinks(topic.links || []);
    setNewLinkTitle('');
    setNewLinkUrl('');
    setIsModalOpen(true);
  };

  const handleAddLink = () => {
    if (!newLinkTitle.trim() || !newLinkUrl.trim()) return;
    let url = newLinkUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    setFormLinks([...formLinks, { title: newLinkTitle.trim(), url }]);
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  const handleRemoveLink = (index: number) => {
    setFormLinks(formLinks.filter((_, idx) => idx !== index));
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    try {
      setIsSaving(true);
      const payload = {
        title: formTitle.trim(),
        category: formCategory,
        cadence: formCadence,
        description: formDescription.trim(),
        links: formLinks,
      };

      if (editingTopic) {
        const updated = await apiFetch<OperationTopic>(`/operations/${editingTopic._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setTopics((prev) => prev.map((t) => (t._id === updated._id ? { ...t, ...updated } : t)));
        showAlert('Topic updated successfully', { type: 'success' });
      } else {
        const created = await apiFetch<OperationTopic>('/operations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setTopics((prev) => [created, ...prev]);
        showAlert('New activity topic created', { type: 'success' });
      }

      setIsModalOpen(false);
      await loadTopics();
    } catch (err: any) {
      showAlert(err.message || 'Failed to save topic', { type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTopic = (topic: OperationTopic) => {
    showConfirm(
      `Delete "${topic.title}"? Any logged time entries for this topic will remain preserved.`,
      async () => {
        try {
          await apiFetch(`/operations/${topic._id}`, { method: 'DELETE' });
          setTopics((prev) => prev.filter((t) => t._id !== topic._id));
          showAlert('Topic deleted', { type: 'success' });
        } catch (err: any) {
          showAlert(err.message || 'Failed to delete topic', { type: 'error' });
        }
      },
      {
        title: 'Delete Activity Topic',
        confirmText: 'Delete',
        isDestructive: true,
      }
    );
  };

  const handleStartTimer = (topic: OperationTopic) => {
    // Redirect to Time Tracking with this topic pre-selected
    router.push(`/time?topicId=${topic._id}&action=start`);
  };

  // Metrics
  const totalWeekMinutes = topics.reduce((acc, t) => acc + (t.weekMinutesLogged || 0), 0);
  const totalAllTimeMinutes = topics.reduce((acc, t) => acc + (t.totalMinutesLogged || 0), 0);
  const activeTopicsCount = topics.filter((t) => t.cadence !== 'ARCHIVED').length;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    topics.forEach((t) => {
      map[t.category] = (map[t.category] || 0) + (t.weekMinutesLogged || 0);
    });
    let topCat: OperationCategory = 'MEETING';
    let maxMins = -1;
    Object.entries(map).forEach(([cat, mins]) => {
      if (mins > maxMins) {
        maxMins = mins;
        topCat = cat as OperationCategory;
      }
    });
    return { topCat, topCatMins: Math.max(0, maxMins) };
  }, [topics]);

  // Filtered Topics
  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      if (selectedCategory !== 'ALL' && t.category !== selectedCategory) return false;
      if (cadenceFilter !== 'ALL' && t.cadence !== cadenceFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = t.description?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }
      return true;
    });
  }, [topics, selectedCategory, cadenceFilter, searchQuery]);

  // Group filtered topics by category
  const groupedByCategory = useMemo(() => {
    const groups: { [key in OperationCategory]?: OperationTopic[] } = {};
    filteredTopics.forEach((t) => {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category]!.push(t);
    });
    return groups;
  }, [filteredTopics]);

  const formatHours = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0 && m === 0) return '0m';
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Header
        title="Operations & Activities"
        subtitle="Ongoing company initiatives, meetings, outreach, and research tracking"
        actionButton={{
          label: 'New Activity Topic',
          onClick: openCreateModal,
        }}
      />

      <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* KPI Quick Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] shadow-xs">
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium">Logged This Week</span>
            <div className="font-heading text-2xl font-bold text-teal-600 dark:text-teal-400 mt-1 font-mono">
              {formatHours(totalWeekMinutes)}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1">Across all operations</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] shadow-xs">
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium">All-Time Tracked</span>
            <div className="font-heading text-2xl font-bold text-slate-900 dark:text-white mt-1 font-mono">
              {formatHours(totalAllTimeMinutes)}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1">Internal non-billable overhead</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] shadow-xs">
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium">Active Topics</span>
            <div className="font-heading text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {activeTopicsCount}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1">Ongoing & active initiatives</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] shadow-xs">
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium">Top Category (This Week)</span>
            <div className="font-heading text-lg font-bold text-amber-600 dark:text-amber-400 mt-1 truncate">
              {CATEGORY_CONFIG[categoryBreakdown.topCat]?.label || 'Meetings'}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1 font-mono">
              {formatHours(categoryBreakdown.topCatMins)} logged
            </p>
          </div>
        </div>

        {/* Filter Bar & Search */}
        <div className="bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search activity topics, meetings, research..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 outline-none focus:border-teal-500 transition"
              />
            </div>

            {/* Cadence Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 uppercase tracking-wider mr-1 hidden sm:inline">
                Status:
              </span>
              {(['ALL', 'ONGOING', 'ACTIVE', 'ARCHIVED'] as const).map((cadence) => (
                <button
                  key={cadence}
                  type="button"
                  onClick={() => setCadenceFilter(cadence)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                    cadenceFilter === cadence
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#101724] dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {cadence === 'ALL'
                    ? 'All'
                    : cadence === 'ONGOING'
                    ? 'Ongoing'
                    : cadence === 'ACTIVE'
                    ? 'Active'
                    : 'Archived'}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-100 dark:border-[#1e2a3c]">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition shrink-0 ${
                selectedCategory === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-black font-semibold'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Categories ({topics.length})
            </button>
            {(Object.keys(CATEGORY_CONFIG) as OperationCategory[]).map((cat) => {
              const conf = CATEGORY_CONFIG[cat];
              const count = topics.filter((t) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
                    selectedCategory === cat
                      ? `${conf.badgeBg} font-semibold border`
                      : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <conf.icon className="w-3 h-3" />
                  <span>
                    {conf.label.split('&')[0].trim()} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Categories & Activity Cards */}
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400 dark:text-neutral-500">
            Loading company operations & activities...
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-[#151d2a] rounded-3xl border border-dashed border-slate-200 dark:border-[#1e2a3c] space-y-3">
            <Briefcase className="w-9 h-9 text-slate-400 dark:text-neutral-500 mx-auto" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">No activity topics found</h4>
              <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-sm mx-auto">
                Create topics for recurring meetings, client approaches, market research, or internal administrative work.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Activity Topic</span>
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {(Object.keys(CATEGORY_CONFIG) as OperationCategory[]).map((categoryKey) => {
              const categoryTopics = groupedByCategory[categoryKey] || [];
              if (categoryTopics.length === 0) return null;

              const config = CATEGORY_CONFIG[categoryKey];
              const CategoryIcon = config.icon;
              const catTotalMins = categoryTopics.reduce((acc, t) => acc + (t.weekMinutesLogged || 0), 0);

              return (
                <div key={categoryKey} className="space-y-3.5">
                  {/* Category Header */}
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-[#1e2a3c]">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${config.badgeBg}`}>
                        <CategoryIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          {config.label}
                          <span className="text-[11px] font-normal text-slate-400 dark:text-neutral-500">
                            ({categoryTopics.length})
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">{config.description}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500 block">
                        This Week
                      </span>
                      <span className="text-xs font-bold text-teal-600 dark:text-teal-400 font-mono">
                        {formatHours(catTotalMins)}
                      </span>
                    </div>
                  </div>

                  {/* Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryTopics.map((topic) => (
                      <div
                        key={topic._id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#151d2a] border border-slate-200 dark:border-[#222e42] hover:border-teal-500/40 transition shadow-xs flex flex-col justify-between space-y-4 group"
                      >
                        <div className="space-y-2.5">
                          {/* Cadence badge & Actions */}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                                topic.cadence === 'ONGOING'
                                  ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                  : topic.cadence === 'ACTIVE'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                  : 'bg-slate-200/60 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400 border-slate-300 dark:border-neutral-700'
                              }`}
                            >
                              {topic.cadence}
                            </span>

                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition">
                              <button
                                type="button"
                                onClick={() => openEditModal(topic)}
                                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1e2a3c] text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                                title="Edit topic"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTopic(topic)}
                                className="p-1 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                                title="Delete topic"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Title */}
                          <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300 transition line-clamp-2">
                            {topic.title}
                          </h4>

                          {/* Description */}
                          {topic.description ? (
                            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed line-clamp-3">
                              {topic.description}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-400 dark:text-neutral-500 italic">
                              No notes or description provided.
                            </p>
                          )}

                          {/* Attached Links (Docs, Drive, Notion) */}
                          {topic.links && topic.links.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-1.5">
                              {topic.links.map((link, lIdx) => (
                                <a
                                  key={lIdx}
                                  href={link.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-[#101724] hover:bg-teal-500/10 text-[10px] text-teal-600 dark:text-teal-400 border border-slate-200 dark:border-[#1e2a3c] transition truncate max-w-[200px]"
                                >
                                  <LinkIcon className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{link.title}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 ml-0.5" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Footer: Logged Hours & 1-Click Track Button */}
                        <div className="pt-3 border-t border-slate-100 dark:border-[#1e2a3c] flex items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-neutral-500 block">
                              Total Time Logged
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-800 dark:text-neutral-100 font-mono">
                                {formatHours(topic.totalMinutesLogged || 0)}
                              </span>
                              {(topic.weekMinutesLogged || 0) > 0 && (
                                <span className="text-[10px] text-teal-600 dark:text-teal-400 font-mono font-medium">
                                  (+{formatHours(topic.weekMinutesLogged!)} this week)
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleStartTimer(topic)}
                            className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm active:scale-95 cursor-pointer"
                            title="Start tracking time for this activity"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Track Time</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT TOPIC MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTopic ? 'Edit Activity Topic' : 'Create New Activity Topic'}
      >
        <form onSubmit={handleSaveTopic} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1">
              Topic Title *
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Weekly Team Sync, Market Research: Furniture, or Client Approaches"
              className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">Category</label>
              <CustomSelect
                value={formCategory}
                onChange={(val) => setFormCategory(val as OperationCategory)}
                options={[
                  { value: 'MEETING', label: '🤝 Meetings & Syncs' },
                  { value: 'RESEARCH', label: '🔍 Research & Exploration' },
                  { value: 'OUTREACH', label: '📈 Client Outreach & Sales' },
                  { value: 'HIRING', label: '👥 Talent & Hiring' },
                  { value: 'OPERATIONS', label: '⚙️ General Operations & Admin' },
                  { value: 'OTHER', label: '📁 Other Activities' },
                ]}
                size="md"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">Cadence / Status</label>
              <CustomSelect
                value={formCadence}
                onChange={(val) => setFormCadence(val as OperationCadence)}
                options={[
                  { value: 'ONGOING', label: '🔄 Ongoing (Permanent company bucket)' },
                  { value: 'ACTIVE', label: '⚡ Active (Current focus / this period)' },
                  { value: 'ARCHIVED', label: '📦 Archived' },
                ]}
                size="md"
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
              Description & Context <span className="text-slate-400 dark:text-neutral-500 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Brief agenda, objectives, research scope, or context for team members logging time..."
              className="w-full bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Attached Document & Reference Links */}
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-[#1e2a3c]">
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300">
              Reference Links <span className="text-slate-400 dark:text-neutral-500 font-normal">(Google Docs, Notion, Drive)</span>
            </label>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Link Title (e.g. Research Notes Deck)"
                value={newLinkTitle}
                onChange={(e) => setNewLinkTitle(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-500"
              />
              <input
                type="text"
                placeholder="https://docs.google.com/..."
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-500"
              />
              <button
                type="button"
                onClick={handleAddLink}
                disabled={!newLinkTitle.trim() || !newLinkUrl.trim()}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-[#1e2a3c] hover:bg-teal-600 hover:text-white text-slate-700 dark:text-neutral-300 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                Add
              </button>
            </div>

            {formLinks.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {formLinks.map((link, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-[#101724] border border-slate-200 dark:border-[#1e2a3c] text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <LinkIcon className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="font-medium text-slate-800 dark:text-neutral-200 truncate">{link.title}</span>
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 truncate font-mono">
                        ({link.url})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      className="p-1 hover:text-rose-500 text-slate-400 dark:text-neutral-500 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-[#1e2a3c]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !formTitle.trim()}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold transition shadow-sm"
            >
              {isSaving ? 'Saving...' : editingTopic ? 'Update Topic' : 'Create Topic'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
