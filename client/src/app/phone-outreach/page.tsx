'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Phone,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MapPin,
  Tag,
  StickyNote,
  Trash2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  List,
  User as UserIcon,
  X,
  Pencil,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Header } from '@/components/Header';

const STATUS_OPTIONS = [
  'Pending',
  'Answered',
  'No Answer',
  'Callback',
  'Interested',
  'Not Interested',
  'Converted',
] as const;

type OutreachStatus = (typeof STATUS_OPTIONS)[number];

const STATUS_STYLES: Record<OutreachStatus, string> = {
  Pending: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
  Answered: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'No Answer': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Callback: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
  Interested: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Not Interested': 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  Converted: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
};

interface PhoneOutreachItem {
  _id: string;
  businessName: string;
  phoneNumbers: string[];
  location?: string;
  niche?: string;
  note?: string;
  status: OutreachStatus;
  registeredBy?: { _id: string; name: string; email?: string };
  lastUpdatedBy?: { _id: string; name: string };
  calledAt?: string;
  createdAt: string;
}

interface WeeklyReportData {
  weekStart: string;
  weekEnd: string;
  days: string[];
  teammates: Array<{
    user: { _id: string; name: string; email?: string };
    totals: Record<string, number>;
    daily: Record<string, Record<string, number>>;
  }>;
}

const normalizePhone = (raw: string) => raw.replace(/\D/g, '');

export default function PhoneOutreachPage() {
  const [activeTab, setActiveTab] = useState<'registry' | 'report'>('registry');

  // Registry state
  const [items, setItems] = useState<PhoneOutreachItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneNumbers, setPhoneNumbers] = useState<string[]>([]);
  const [location, setLocation] = useState('');
  const [niche, setNiche] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<OutreachStatus>('Pending');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [phoneCheckError, setPhoneCheckError] = useState('');
  const [nameMatches, setNameMatches] = useState<PhoneOutreachItem[]>([]);

  // Quick-add number modal/inline state
  const [addingNumberToId, setAddingNumberToId] = useState<string | null>(null);
  const [extraNumberInput, setExtraNumberInput] = useState('');
  const [extraNumberError, setExtraNumberError] = useState('');

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<PhoneOutreachItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<PhoneOutreachItem | null>(null);
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editPhoneNumbers, setEditPhoneNumbers] = useState<string[]>([]);
  const [editPhoneInput, setEditPhoneInput] = useState('');
  const [editPhoneError, setEditPhoneError] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editNiche, setEditNiche] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editStatus, setEditStatus] = useState<OutreachStatus>('Pending');
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Weekly report state
  const [weekStart, setWeekStart] = useState<string>(() => {
    const now = new Date();
    const day = now.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff));
    return monday.toISOString().slice(0, 10);
  });
  const [report, setReport] = useState<WeeklyReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const fetchOutreaches = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const data = await apiFetch<PhoneOutreachItem[]>(`/phone-outreach?${params.toString()}`);
      setItems(data);
    } catch (err) {
      console.error('Failed to fetch phone outreach:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    fetchOutreaches();
  }, [fetchOutreaches]);

  const fetchWeeklyReport = useCallback(async () => {
    try {
      setReportLoading(true);
      const data = await apiFetch<WeeklyReportData>(`/phone-outreach/weekly-report?weekStart=${weekStart}`);
      setReport(data);
    } catch (err) {
      console.error('Failed to fetch weekly report:', err);
    } finally {
      setReportLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    if (activeTab === 'report') {
      fetchWeeklyReport();
    }
  }, [activeTab, fetchWeeklyReport]);

  // Live check for duplicate business name
  useEffect(() => {
    const trimmed = businessName.trim();
    if (trimmed.length < 2) {
      setNameMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ nameMatches: PhoneOutreachItem[] }>(
          `/phone-outreach/check?name=${encodeURIComponent(trimmed)}`
        );
        setNameMatches(res.nameMatches || []);
      } catch {
        setNameMatches([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [businessName]);

  const handleAddPhoneNumber = async () => {
    setPhoneCheckError('');
    const normalized = normalizePhone(phoneInput);
    if (normalized.length < 5) {
      setPhoneCheckError('Enter a valid local phone number (at least 5 digits).');
      return;
    }
    if (phoneNumbers.includes(normalized)) {
      setPhoneCheckError('This number is already in your list.');
      return;
    }

    try {
      const res = await apiFetch<{ phoneMatch: PhoneOutreachItem | null }>(
        `/phone-outreach/check?phone=${encodeURIComponent(normalized)}`
      );
      if (res.phoneMatch) {
        const owner = res.phoneMatch.registeredBy?.name || 'a teammate';
        setPhoneCheckError(
          `Already registered under "${res.phoneMatch.businessName}" by ${owner} (Status: ${res.phoneMatch.status}).`
        );
        return;
      }
      setPhoneNumbers((prev) => [...prev, normalized]);
      setPhoneInput('');
    } catch (err: any) {
      setPhoneCheckError(err.message || 'Failed to verify phone number');
    }
  };

  const handleRemovePhoneNumber = (num: string) => {
    setPhoneNumbers((prev) => prev.filter((n) => n !== num));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    let finalNumbers = [...phoneNumbers];
    if (phoneInput.trim()) {
      const normalized = normalizePhone(phoneInput);
      if (normalized.length >= 5 && !finalNumbers.includes(normalized)) {
        finalNumbers.push(normalized);
      }
    }

    if (!businessName.trim()) {
      setFormError('Business name is required.');
      return;
    }
    if (finalNumbers.length === 0) {
      setFormError('Please add at least one phone number.');
      return;
    }

    try {
      setSubmitting(true);
      await apiFetch('/phone-outreach', {
        method: 'POST',
        body: JSON.stringify({
          businessName: businessName.trim(),
          phoneNumbers: finalNumbers,
          location: location.trim(),
          niche: niche.trim(),
          note: note.trim(),
          status,
        }),
      });

      setBusinessName('');
      setPhoneInput('');
      setPhoneNumbers([]);
      setLocation('');
      setNiche('');
      setNote('');
      setStatus('Pending');
      setNameMatches([]);
      setShowForm(false);
      fetchOutreaches();
    } catch (err: any) {
      setFormError(err.message || 'Failed to register company');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: OutreachStatus) => {
    try {
      const updated = await apiFetch<PhoneOutreachItem>(`/phone-outreach/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });
      setItems((prev) => prev.map((item) => (item._id === id ? updated : item)));
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handleAddExtraNumber = async (id: string) => {
    setExtraNumberError('');
    const normalized = normalizePhone(extraNumberInput);
    if (normalized.length < 5) {
      setExtraNumberError('Enter a valid phone number.');
      return;
    }
    try {
      const updated = await apiFetch<PhoneOutreachItem>(`/phone-outreach/${id}/add-number`, {
        method: 'PATCH',
        body: JSON.stringify({ phoneNumber: normalized }),
      });
      setItems((prev) => prev.map((item) => (item._id === id ? updated : item)));
      setAddingNumberToId(null);
      setExtraNumberInput('');
    } catch (err: any) {
      setExtraNumberError(err.message || 'Number already exists');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await apiFetch(`/phone-outreach/${deleteTarget._id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (err) {
      console.error('Failed to delete:', err);
    } finally {
      setDeleting(false);
    }
  };

  const openEditModal = (item: PhoneOutreachItem) => {
    setEditingItem(item);
    setEditBusinessName(item.businessName);
    setEditPhoneNumbers([...item.phoneNumbers]);
    setEditPhoneInput('');
    setEditPhoneError('');
    setEditLocation(item.location || '');
    setEditNiche(item.niche || '');
    setEditNote(item.note || '');
    setEditStatus(item.status);
    setEditError('');
  };

  const handleAddEditPhoneNumber = async () => {
    if (!editingItem) return;
    setEditPhoneError('');
    const normalized = normalizePhone(editPhoneInput);
    if (normalized.length < 5) {
      setEditPhoneError('Enter a valid local phone number (at least 5 digits).');
      return;
    }
    if (editPhoneNumbers.includes(normalized)) {
      setEditPhoneError('This number is already in the list.');
      return;
    }
    try {
      const res = await apiFetch<{ phoneMatch: PhoneOutreachItem | null }>(
        `/phone-outreach/check?phone=${encodeURIComponent(normalized)}&excludeId=${editingItem._id}`
      );
      if (res.phoneMatch) {
        setEditPhoneError(`Already registered under "${res.phoneMatch.businessName}".`);
        return;
      }
      setEditPhoneNumbers((prev) => [...prev, normalized]);
      setEditPhoneInput('');
    } catch (err: any) {
      setEditPhoneError(err.message || 'Failed to verify phone number');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setEditError('');

    let finalNumbers = [...editPhoneNumbers];
    if (editPhoneInput.trim()) {
      const normalized = normalizePhone(editPhoneInput);
      if (normalized.length >= 5 && !finalNumbers.includes(normalized)) {
        finalNumbers.push(normalized);
      }
    }

    if (!editBusinessName.trim()) {
      setEditError('Business name is required.');
      return;
    }
    if (finalNumbers.length === 0) {
      setEditError('At least one phone number is required.');
      return;
    }

    try {
      setEditSaving(true);
      const updated = await apiFetch<PhoneOutreachItem>(`/phone-outreach/${editingItem._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          businessName: editBusinessName.trim(),
          phoneNumbers: finalNumbers,
          location: editLocation.trim(),
          niche: editNiche.trim(),
          note: editNote.trim(),
          status: editStatus,
        }),
      });
      setItems((prev) => prev.map((item) => (item._id === editingItem._id ? updated : item)));
      setEditingItem(null);
    } catch (err: any) {
      setEditError(err.message || 'Failed to update record');
    } finally {
      setEditSaving(false);
    }
  };

  const shiftWeek = (daysOffset: number) => {
    const d = new Date(`${weekStart}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + daysOffset);
    setWeekStart(d.toISOString().slice(0, 10));
  };

  return (
    <div className="min-h-screen overflow-x-hidden">
      <Header
        title="Phone Outreach"
        subtitle="Check numbers before calling, prevent duplicates & track weekly calls"
      />
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="inline-flex w-full sm:w-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              onClick={() => setActiveTab('registry')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition ${
                activeTab === 'registry'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
              Call Registry
            </button>
            <button
              onClick={() => setActiveTab('report')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition ${
                activeTab === 'report'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Weekly Report
            </button>
          </div>

          {activeTab === 'registry' && (
            <button
              onClick={() => setShowForm((v) => !v)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Register Call
            </button>
          )}
        </div>

      {activeTab === 'registry' ? (
        <>
          {/* Registration Form */}
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Register Company Before Calling
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Business Name */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Business Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Acme Dental Clinic"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  {nameMatches.length > 0 && (
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-1">
                      <div className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Similar company name already exists — please check before calling:
                      </div>
                      {nameMatches.map((m) => (
                        <div key={m._id} className="pl-5 flex items-center justify-between gap-2">
                          <span>
                            <strong>{m.businessName}</strong> ({m.phoneNumbers.join(', ')}) —{' '}
                            <span className="italic">{m.status}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OutreachStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Multi Phone Numbers */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone Numbers (Local) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setPhoneCheckError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPhoneNumber();
                        }
                      }}
                      placeholder="Type local number and click Add..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddPhoneNumber}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </div>
                  {phoneCheckError && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      {phoneCheckError}
                    </p>
                  )}
                  {phoneNumbers.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {phoneNumbers.map((num) => (
                        <span
                          key={num}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {num}
                          <button
                            type="button"
                            onClick={() => handleRemovePhoneNumber(num)}
                            className="hover:text-rose-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Location (Optional) */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Downtown, District 3"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* Niche (Optional) */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Niche / Category <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                    placeholder="e.g. Dental, Real Estate, Restaurant"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* Note (Optional) */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Note <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Any notes from the call..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-medium"
                >
                  {submitting ? 'Saving...' : 'Save Company'}
                </button>
              </div>
            </form>
          )}

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pre-call check: search by phone number or business name..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile Cards + Desktop Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading outreach records...</div>
            ) : items.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No phone outreach records found. Click <strong>Register Call</strong> to add one.
              </div>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                  {items.map((item) => (
                    <div key={item._id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-900 dark:text-white truncate">
                            {item.businessName}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {item.niche && (
                              <span className="inline-flex items-center gap-1">
                                <Tag className="w-3 h-3" />
                                {item.niche}
                              </span>
                            )}
                            {item.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {item.location}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                            title="Edit record"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {item.phoneNumbers.map((num) => (
                          <a
                            key={num}
                            href={`tel:${num}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-mono hover:bg-teal-50 dark:hover:bg-teal-950/40"
                          >
                            <Phone className="w-3 h-3 text-teal-600" />
                            {num}
                          </a>
                        ))}
                        <button
                          onClick={() => {
                            setAddingNumberToId(addingNumberToId === item._id ? null : item._id);
                            setExtraNumberInput('');
                            setExtraNumberError('');
                          }}
                          className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 hover:text-teal-600"
                        >
                          <Plus className="w-3 h-3" />
                          Add
                        </button>
                      </div>

                      {addingNumberToId === item._id && (
                        <div className="space-y-1">
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={extraNumberInput}
                              onChange={(e) => setExtraNumberInput(e.target.value)}
                              placeholder="New local number..."
                              className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              onClick={() => handleAddExtraNumber(item._id)}
                              className="px-3 py-1.5 rounded bg-teal-600 text-white text-xs font-medium"
                            >
                              Save
                            </button>
                          </div>
                          {extraNumberError && (
                            <p className="text-xs text-rose-600">{extraNumberError}</p>
                          )}
                        </div>
                      )}

                      {item.note && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
                          <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{item.note}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <select
                          value={item.status}
                          onChange={(e) =>
                            handleStatusChange(item._id, e.target.value as OutreachStatus)
                          }
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer focus:outline-none ${
                            STATUS_STYLES[item.status] || STATUS_STYLES.Pending
                          }`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option
                              key={s}
                              value={s}
                              className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              {s}
                            </option>
                          ))}
                        </select>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <UserIcon className="w-3 h-3" />
                          <span>{item.registeredBy?.name || 'Unknown'}</span>
                          <span>•</span>
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">Business</th>
                      <th className="py-3 px-4">Phone Numbers</th>
                      <th className="py-3 px-4">Niche / Location</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Teammate</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {items.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 align-top">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.businessName}
                          </div>
                          {item.note && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-start gap-1">
                              <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{item.note}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {item.phoneNumbers.map((num) => (
                              <span
                                key={num}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-mono"
                              >
                                <Phone className="w-3 h-3 text-teal-600" />
                                {num}
                              </span>
                            ))}
                            <button
                              onClick={() => {
                                setAddingNumberToId(addingNumberToId === item._id ? null : item._id);
                                setExtraNumberInput('');
                                setExtraNumberError('');
                              }}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 hover:text-teal-600 hover:border-teal-500"
                              title="Add another phone number to this company"
                            >
                              <Plus className="w-3 h-3" />
                              Add
                            </button>
                          </div>
                          {addingNumberToId === item._id && (
                            <div className="mt-2 space-y-1">
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={extraNumberInput}
                                  onChange={(e) => setExtraNumberInput(e.target.value)}
                                  placeholder="New local number..."
                                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-36"
                                />
                                <button
                                  onClick={() => handleAddExtraNumber(item._id)}
                                  className="px-2 py-1 rounded bg-teal-600 text-white text-xs"
                                >
                                  Save
                                </button>
                              </div>
                              {extraNumberError && (
                                <p className="text-xs text-rose-600">{extraNumberError}</p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top text-xs text-slate-600 dark:text-slate-400 space-y-1">
                          {item.niche && (
                            <div className="flex items-center gap-1">
                              <Tag className="w-3.5 h-3.5 text-slate-400" />
                              {item.niche}
                            </div>
                          )}
                          {item.location && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {item.location}
                            </div>
                          )}
                          {!item.niche && !item.location && <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 px-4 align-top">
                          <select
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(item._id, e.target.value as OutreachStatus)
                            }
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer focus:outline-none ${
                              STATUS_STYLES[item.status] || STATUS_STYLES.Pending
                            }`}
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 align-top text-xs text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                            <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                            {item.registeredBy?.name || 'Unknown'}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                              title="Edit record"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </>
      ) : (
        /* Weekly Report Tab */
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <Calendar className="w-4 h-4 text-teal-600" />
              <span>
                Week: <strong>{report?.weekStart || weekStart}</strong> to{' '}
                <strong>{report?.weekEnd || '...'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => shiftWeek(-7)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => shiftWeek(7)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {reportLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading weekly report...</div>
          ) : !report || report.teammates.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              No phone calls recorded for this week.
            </div>
          ) : (
            <div className="space-y-4">
              {report.teammates.map((tm) => (
                <div
                  key={tm.user._id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm">
                        {tm.user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          {tm.user.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Total Calls This Week: <strong>{tm.totals.total}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_OPTIONS.map((s) =>
                        tm.totals[s] > 0 ? (
                          <span
                            key={s}
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_STYLES[s]}`}
                          >
                            {s}: {tm.totals[s]}
                          </span>
                        ) : null
                      )}
                    </div>
                  </div>

                  {/* Daily breakdown */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2 pr-3">Day</th>
                          <th className="py-2 px-2">Total</th>
                          {STATUS_OPTIONS.map((s) => (
                            <th key={s} className="py-2 px-2">
                              {s}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {report.days.map((day) => {
                          const dCounts = tm.daily[day] || { total: 0 };
                          return (
                            <tr key={day}>
                              <td className="py-2 pr-3 font-medium text-slate-700 dark:text-slate-300">
                                {day}
                              </td>
                              <td className="py-2 px-2 font-semibold">{dCounts.total || 0}</td>
                              {STATUS_OPTIONS.map((s) => (
                                <td key={s} className="py-2 px-2 text-slate-600 dark:text-slate-400">
                                  {dCounts[s] || 0}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Delete Phone Outreach Record
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Are you sure you want to delete <strong>{deleteTarget.businessName}</strong>? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-medium"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Edit Company Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Business Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editBusinessName}
                  onChange={(e) => setEditBusinessName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OutreachStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Phone Numbers (Local) <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editPhoneInput}
                    onChange={(e) => {
                      setEditPhoneInput(e.target.value);
                      setEditPhoneError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddEditPhoneNumber();
                      }
                    }}
                    placeholder="Add another local number..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddEditPhoneNumber}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
                {editPhoneError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{editPhoneError}</p>
                )}
                {editPhoneNumbers.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {editPhoneNumbers.map((num) => (
                      <span
                        key={num}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium"
                      >
                        {num}
                        <button
                          type="button"
                          onClick={() =>
                            setEditPhoneNumbers((prev) => prev.filter((n) => n !== num))
                          }
                          className="hover:text-rose-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Location <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Niche / Category <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={editNiche}
                  onChange={(e) => setEditNiche(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Note <span className="text-slate-400">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-medium"
              >
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
}
