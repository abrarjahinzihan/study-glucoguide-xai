import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  adminApi,
  clearAdminKey,
  getSavedAdminKey,
  saveAdminKey,
} from '../api';
import { GlucoseChart } from '../components/GlucoseChart';
import { ThemeSelector } from '../components/ThemeSelector';
import type { ThemeId } from '../theme';
import type {
  AdminCaseItem,
  AdminOverview,
  AdminParticipantDetail,
  ParticipantFilter,
  ParticipantType,
} from '../types';

type Tab = 'overview' | 'participants' | 'cases' | 'import';

const SAMPLE_CSV_HEADER = `case_id,is_practice,order_index,practice_version,patient_label,alert_time,risk_display,glucose_history,top_reasons,usual_days,badge_text,cannot_conclude,outcome,max_future_glucose,fair_study_case,researcher_note
S-01,false,1,,Patient 26,21:30,about 65%,20:00=203|20:05=200|20:10=197|20:15=194|20:20=195|20:25=195|20:30=195|20:35=194|20:40=192|20:45=191|20:50=188|20:55=186|21:00=183|21:05=174|21:10=165|21:15=156|21:20=159|21:25=162|21:30=165,"↑ Current glucose level|↑ Glucose trend, last 15 min|↑ Glucose trend, last 30 min",Usually about 220 at 21:30.|Went above 180 in the next hour on 98 of 123 usual days.,About 7 in 10 alerts right for this patient.,"Recorded: insulin doses, steps, heart rate. Not recorded: sleep, meals.",right_alert,200,true,A01166 | HUPA0026P 2020-06-13 21:30 | glucose 165 | v1.3 correct.`;

function formatOutcome(outcome: string) {
  if (outcome === 'right_alert') return 'Right alert';
  if (outcome === 'false_alarm') return 'False alarm';
  if (outcome === 'missed_spike') return 'Missed spike';
  return outcome;
}

function outcomeBadgeClass(outcome: string) {
  if (outcome === 'right_alert') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (outcome === 'false_alarm') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function AdminPage({
  theme,
  onThemeChange,
}: {
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
}) {
  const [adminKey, setAdminKey] = useState(getSavedAdminKey());
  const [keyInput, setKeyInput] = useState(getSavedAdminKey());
  const [showKey, setShowKey] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [cases, setCases] = useState<AdminCaseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedParticipant, setSelectedParticipant] = useState<AdminParticipantDetail | null>(null);
  const [previewCase, setPreviewCase] = useState<AdminCaseItem | null>(null);

  const [csvText, setCsvText] = useState('');
  const [importMode, setImportMode] = useState<'upsert' | 'replace'>('replace');
  const [answerMode, setAnswerMode] = useState<'first' | 'final'>('first');
  const [participantFilter, setParticipantFilter] = useState<ParticipantFilter>('real');
  const [importResult, setImportResult] = useState<{
    imported?: number;
    errors?: string[];
    error?: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async (
    key: string,
    mode: 'first' | 'final' = answerMode,
    filter: ParticipantFilter = participantFilter
  ) => {
    setLoading(true);
    setAuthError(null);
    try {
      const [ov, cs] = await Promise.all([
        adminApi.getOverview(key, mode, filter),
        adminApi.getCases(key),
      ]);
      setOverview(ov);
      setCases(cs.cases);
      setAdminKey(key);
      saveAdminKey(key);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to authenticate.');
      setOverview(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminKey) {
      void loadData(adminKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    void loadData(keyInput.trim());
  };

  const handleLogout = () => {
    clearAdminKey();
    setAdminKey('');
    setKeyInput('');
    setOverview(null);
  };

  const handleExport = async (endpoint: string, filename: string) => {
    try {
      await adminApi.downloadFile(adminKey, endpoint, filename);
      showToast(`Downloaded ${filename}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleInspectParticipant = async (participantId: string) => {
    try {
      const detail = await adminApi.getParticipantDetail(adminKey, participantId);
      setSelectedParticipant(detail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load participant');
    }
  };

  const handleChangeParticipantType = async (
    participantId: string,
    nextType: ParticipantType
  ) => {
    try {
      await adminApi.updateParticipantType(adminKey, participantId, nextType);
      showToast(`Updated ${participantId} to ${nextType}`);
      await loadData(adminKey);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update participant type');
    }
  };

  const handleResetSignIn = async (participantId: string) => {
    if (
      !window.confirm(
        `Reset Google sign-in for ${participantId}? This deletes their stored sign-in key so that Google account can re-test.`
      )
    ) {
      return;
    }
    try {
      await adminApi.resetParticipantSignIn(adminKey, participantId);
      showToast(`Reset sign-in for ${participantId}`);
      await loadData(adminKey);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reset sign-in');
    }
  };

  const handleDeleteParticipant = async (participantId: string) => {
    if (!window.confirm(`Delete participant ${participantId} and all their saved responses?`)) {
      return;
    }
    try {
      await adminApi.deleteParticipant(adminKey, participantId);
      showToast(`Deleted ${participantId}`);
      if (selectedParticipant?.participant.participantId === participantId) {
        setSelectedParticipant(null);
      }
      await loadData(adminKey);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleDeleteAllParticipants = async () => {
    if (
      !window.confirm(
        `Delete ALL ${overview?.analytics.totalParticipants ?? 0} participants and all their responses and surveys? This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const res = await adminApi.deleteAllParticipants(adminKey);
      setSelectedParticipant(null);
      showToast(`Cleared ${res.deleted} participant(s)`);
      await loadData(adminKey);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Clear failed');
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const handleImportCsv = async () => {
    setImportResult(null);
    try {
      const res = await adminApi.importCasesCsv(adminKey, csvText, importMode);
      setImportResult(res);
      showToast(`Imported ${res.imported} cases`);
      await loadData(adminKey);
    } catch (err) {
      setImportResult({ error: err instanceof Error ? err.message : 'Import failed' });
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_HEADER], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'glucoguide-cases-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // --- Admin Login Gate ---
  if (!overview) {
    return (
      <div className="theme-page flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <div className="mb-4 flex w-full max-w-[420px] justify-end">
          <ThemeSelector theme={theme} onChange={onThemeChange} />
        </div>
        <div className="w-full max-w-[420px] rounded-xl border border-[#dce4e6] bg-white p-7 shadow-sm">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[#eaf5f4] text-[#0c7c73]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-[#1c2b2d]">Researcher Dashboard</h1>
          <p className="mt-1 text-[13.5px] text-[#55676b]">
            Enter the admin key to view scored results, hidden outcomes, case bank, and exports.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-key"
                className="mb-1 block text-[13px] font-semibold text-[#1c2b2d]"
              >
                Admin key
              </label>
              <div className="relative">
                <input
                  id="admin-key"
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Enter researcher admin key"
                  className="w-full rounded-md border border-[#cdd8db] bg-white py-2 pl-3 pr-10 text-[14px] text-[#1c2b2d] focus:border-[#0c7c73] focus:outline-none focus:ring-1 focus:ring-[#0c7c73]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Hide admin key' : 'Show admin key'}
                  title={showKey ? 'Hide admin key' : 'Show admin key'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#55676b] hover:text-[#0c7c73]"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{authError}</p>
            )}

            <button
              type="submit"
              disabled={loading || !keyInput.trim()}
              className="w-full rounded-md bg-[#0c7c73] px-4 py-2.5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#09615a] disabled:opacity-60"
            >
              {loading ? 'Checking…' : 'Open dashboard'}
            </button>
          </form>

          <div className="mt-5 border-t border-[#eef2f3] pt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#55676b] hover:text-[#0c7c73]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to participant study
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f2f4f5] pb-12">
      {/* Top Bar */}
      <header className="border-b border-[#dce4e6] bg-white">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-3">
            <span className="text-[15px] font-bold text-[#1c2b2d]">study.glucoguide-xai</span>
            <span className="rounded-full bg-[#eaf5f4] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0c7c73]">
              Researcher View
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f5f6] px-2.5 py-0.5 text-[11.5px] text-[#55676b]">
              <Database className="h-3 w-3" />
              {overview.storageMode === 'mongodb' ? 'MongoDB' : 'Local JSON DB'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeSelector theme={theme} onChange={onThemeChange} />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[13px] font-medium text-[#2f4145] hover:border-[#0c7c73]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Study site
            </Link>
            <button
              type="button"
              onClick={() => void loadData(adminKey)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[13px] font-medium text-[#2f4145] hover:border-[#0c7c73]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[13px] font-medium text-[#2f4145] hover:border-rose-400 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" /> Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pt-5 sm:px-5 sm:pt-6">
        {overview.storageMode !== 'mongodb' && (
          <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-[13.5px] font-semibold text-red-800">
            WARNING: Server is running in <code>{overview.storageMode}</code> mode (not{' '}
            <code>mongodb</code>). Participant answers and imported cases may be lost when the
            server restarts!
          </div>
        )}

        {toast && (
          <div className="mb-4 rounded-lg border border-[#0c7c73]/30 bg-[#eaf5f4] px-4 py-2.5 text-[13.5px] font-medium text-[#0c7c73]">
            {toast}
          </div>
        )}

        {/* Export buttons row */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'overview', label: 'Overview & Results', icon: BarChart3 },
                {
                  id: 'participants',
                  label: `Participants (${overview.analytics.totalParticipants})`,
                  icon: Users,
                },
                {
                  id: 'cases',
                  label: `Case Bank (${overview.caseCounts.total})`,
                  icon: Eye,
                },
                { id: 'import', label: 'Import CSV Cases', icon: Upload },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-[13.5px] font-semibold transition-all ${
                    tab === t.id
                      ? 'bg-[#0c7c73] text-white'
                      : 'border border-[#d6e0e2] bg-white text-[#35474b] hover:border-[#0c7c73]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleExport('/api/admin/export/responses.csv', 'glucoguide-responses.csv')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2f4145] hover:border-[#0c7c73]"
            >
              <Download className="h-3.5 w-3.5" /> Responses CSV
            </button>
            <button
              type="button"
              onClick={() =>
                void handleExport('/api/admin/export/participants.csv', 'glucoguide-participants.csv')
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2f4145] hover:border-[#0c7c73]"
            >
              <Download className="h-3.5 w-3.5" /> Participants CSV
            </button>
            <button
              type="button"
              onClick={() => void handleExport('/api/admin/export/surveys.csv', 'glucoguide-surveys.csv')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2f4145] hover:border-[#0c7c73]"
            >
              <Download className="h-3.5 w-3.5" /> Trust/TLX CSV
            </button>
            <button
              type="button"
              onClick={() => void handleExport('/api/admin/export/full.json', 'glucoguide-study-export.json')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2f4145] hover:border-[#0c7c73]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Full JSON
            </button>
          </div>
        </div>

        {/* ===================== TAB: OVERVIEW ===================== */}
        {tab === 'overview' && (
          <div className="space-y-5">
            {/* Participant Type Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce4e6] bg-white px-4 py-3">
              <div className="text-[13px] font-semibold text-[#1c2b2d]">
                Showing results for:{' '}
                <span className="text-[#0c7c73]">
                  {participantFilter === 'real'
                    ? 'Real participants only'
                    : participantFilter === 'real_pilot'
                      ? 'Real + Pilot participants'
                      : 'All participants (Real + Pilot + Test)'}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg border border-[#d6e0e2] bg-[#fafcfc] p-1 text-[12px]">
                {(
                  [
                    { id: 'real', label: 'Real only' },
                    { id: 'real_pilot', label: 'Real + Pilot' },
                    { id: 'all', label: 'All' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setParticipantFilter(opt.id);
                      void loadData(adminKey, answerMode, opt.id);
                    }}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      participantFilter === opt.id
                        ? 'bg-[#0c7c73] text-white'
                        : 'text-[#35474b] hover:text-[#0c7c73]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-[#dce4e6] bg-white p-4">
                <div className="text-[12.5px] font-medium text-[#6d7d81]">Participants</div>
                <div className="mt-1 text-2xl font-bold text-[#1c2b2d]">
                  {overview.analytics.totalParticipants}
                </div>
                <div className="mt-1 text-[12px] text-[#55676b]">
                  {overview.analytics.completedParticipants} completed ·{' '}
                  {overview.analytics.inProgressParticipants} in progress
                </div>
              </div>
              <div className="rounded-xl border border-[#dce4e6] bg-white p-4">
                <div className="text-[12.5px] font-medium text-[#6d7d81]">Group balance (Real)</div>
                <div className="mt-1 text-lg font-bold text-[#1c2b2d]">
                  G1: {overview.realByGroup?.['1'] ?? 0} · G2: {overview.realByGroup?.['2'] ?? 0} ·
                  G3: {overview.realByGroup?.['3'] ?? 0}
                </div>
                <div className="mt-1 text-[12px] text-[#55676b]">
                  Filtered: G1 {overview.analytics.byGroup['1']} · G2{' '}
                  {overview.analytics.byGroup['2']} · G3 {overview.analytics.byGroup['3']}
                </div>
              </div>
              <div className="rounded-xl border border-[#dce4e6] bg-white p-4">
                <div className="text-[12.5px] font-medium text-[#6d7d81]">Scored responses</div>
                <div className="mt-1 text-2xl font-bold text-[#1c2b2d]">
                  {overview.analytics.totalStudyResponses}
                </div>
                <div className="mt-1 text-[12px] text-[#55676b]">
                  Balanced accuracy: <strong>{overview.analytics.overallBalancedAccuracyPct}%</strong>
                </div>
              </div>
              <div className="rounded-xl border border-[#dce4e6] bg-white p-4">
                <div className="text-[12.5px] font-medium text-[#6d7d81]">Case bank</div>
                <div className="mt-1 text-2xl font-bold text-[#1c2b2d]">
                  {overview.caseCounts.study} + {overview.caseCounts.practice}
                </div>
                <div className="mt-1 text-[12px] text-[#55676b]">
                  {overview.caseCounts.study} study · {overview.caseCounts.practice} practice
                </div>
              </div>
            </div>

            {/* Version A vs B vs C comparison */}
            <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                  Comparison by screen version (hidden from participants)
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-[12px] text-[#55676b]">
                    <span className="font-semibold text-[#1c2b2d]">
                      {overview.analytics.totalChangedCount} of{' '}
                      {overview.analytics.totalStudyResponses} answers changed
                    </span>{' '}
                    ({overview.analytics.versionStats
                      .map((vs) => `Version ${vs.version}: ${vs.changedCount} of ${vs.responsesCount} changed`)
                      .join(' · ')})
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#d6e0e2] bg-[#fafcfc] p-1 text-[12px]">
                    <span className="px-2 font-medium text-[#6d7d81]">Scoring:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerMode('first');
                        void loadData(adminKey, 'first', participantFilter);
                      }}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                        answerMode === 'first'
                          ? 'bg-[#0c7c73] text-white'
                          : 'text-[#35474b] hover:text-[#0c7c73]'
                      }`}
                    >
                      First answer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerMode('final');
                        void loadData(adminKey, 'final', participantFilter);
                      }}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                        answerMode === 'final'
                          ? 'bg-[#0c7c73] text-white'
                          : 'text-[#35474b] hover:text-[#0c7c73]'
                      }`}
                    >
                      Final answer
                    </button>
                  </div>
                </div>
              </div>
              <p className="mt-1 text-[13px] text-[#6d7d81]">
                Scoring rule: <strong>Balanced accuracy</strong> = average of accuracy on{' '}
                <strong>right_alert</strong> (Agree) and wrong AI cases (
                <strong>false_alarm</strong> + <strong>missed_spike</strong>, Disagree). Near misses
                are cases peaking at 170–179 mg/dL.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[940px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#e0e8ea] text-[12px] uppercase tracking-wide text-[#6d7d81]">
                      <th className="py-2.5 pr-4">Version</th>
                      <th className="py-2.5 pr-4">Responses</th>
                      <th className="py-2.5 pr-4">Balanced accuracy</th>
                      <th className="py-2.5 pr-4">Agree rate</th>
                      <th className="py-2.5 pr-4">Confidence check</th>
                      <th className="py-2.5 pr-4">Avg time (s)</th>
                      <th className="py-2.5 pr-4">Trust (1–5)</th>
                      <th className="py-2.5 pr-4">NASA-TLX (0–100)</th>
                      <th className="py-2.5 pr-4">Avg rank (1–3)</th>
                      <th className="py-2.5">Top-1 count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.analytics.versionStats.map((vs) => (
                      <tr key={vs.version} className="border-b border-[#eef2f3] last:border-b-0">
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-1.5 rounded bg-[#eaf5f4] px-2.5 py-0.5 font-bold text-[#0c7c73]">
                            Version {vs.version}
                          </span>
                          <div className="mt-0.5 text-[11.5px] text-[#6d7d81]">
                            {vs.version === 'A'
                              ? 'Alert only'
                              : vs.version === 'B'
                                ? 'Alert + why'
                                : 'Alert + why + evidence'}
                          </div>
                        </td>
                        <td className="py-3 pr-4">{vs.responsesCount}</td>
                        <td className="py-3 pr-4 font-semibold text-[#0c7c73]">
                          {vs.responsesCount > 0 ? `${vs.balancedAccuracyPct}%` : '—'}
                          {vs.responsesCount > 0 && (
                            <div className="text-[11px] font-normal text-[#6d7d81]">
                              Right: {vs.rightAlertAccuracyPct ?? '—'}% · Wrong:{' '}
                              {vs.wrongAlertAccuracyPct ?? '—'}%
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {vs.responsesCount > 0 ? `${vs.agreeRatePct}%` : '—'}
                        </td>
                        <td className="py-3 pr-4 text-[12.5px]">
                          {vs.responsesCount > 0 ? (
                            <>
                              <div>
                                Correct: <strong>{vs.avgConfidenceCorrect ?? '—'}</strong> · Wrong:{' '}
                                <strong>{vs.avgConfidenceWrong ?? '—'}</strong>
                              </div>
                              <div className="text-[11px] text-[#6d7d81]">
                                Overall: {vs.avgConfidence}/5
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {vs.responsesCount > 0 ? `${vs.avgTimeSec}s` : '—'}
                        </td>
                        <td className="py-3 pr-4">{vs.avgTrust !== null ? vs.avgTrust : '—'}</td>
                        <td className="py-3 pr-4">{vs.avgNasaTlx !== null ? vs.avgNasaTlx : '—'}</td>
                        <td className="py-3 pr-4 font-semibold text-[#1c2b2d]">
                          {vs.avgRank !== null ? vs.avgRank : '—'}
                        </td>
                        <td className="py-3 font-semibold text-[#0c7c73]">{vs.favouriteCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Own Guess & AI Reliance Breakdown */}
            <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
              <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                Own guess vs. AI reliance (first answer)
              </h2>
              <p className="mt-1 text-[13px] text-[#6d7d81]">
                Compares each participant&apos;s locked Step 1 guess against the AI&apos;s view and
                final balanced accuracy.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e0e8ea] text-[11.5px] uppercase tracking-wide text-[#6d7d81]">
                      <th className="py-2 pr-3">Layout</th>
                      <th className="py-2 pr-3">Own-guess bal. acc.</th>
                      <th className="py-2 pr-3">Final bal. acc.</th>
                      <th className="py-2 pr-3">AI corrected me</th>
                      <th className="py-2 pr-3">AI misled me</th>
                      <th className="py-2 pr-3">Resisted wrong AI</th>
                      <th className="py-2">Ignored good advice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.analytics.versionStats.map((vs) => {
                      const label =
                        vs.version === 'A'
                          ? '■ BLUE (A)'
                          : vs.version === 'B'
                            ? '▲ GREEN (B)'
                            : '◆ PURPLE (C)';
                      const rb = vs.relianceBreakdown;
                      const fmt = (pct: number | null, count: number) =>
                        pct !== null ? `${pct}% (${count})` : '—';
                      return (
                        <tr key={vs.version} className="border-b border-[#eef2f3]">
                          <td className="py-2.5 pr-3 font-bold text-[#0c7c73]">{label}</td>
                          <td className="py-2.5 pr-3">
                            {vs.ownGuessBalancedAccuracyPct !== null
                              ? `${vs.ownGuessBalancedAccuracyPct}%`
                              : '—'}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-[#1c2b2d]">
                            {vs.responsesCount > 0 ? `${vs.finalBalancedAccuracyPct}%` : '—'}
                          </td>
                          <td className="py-2.5 pr-3">
                            {fmt(rb.aiCorrectedMePct, rb.aiCorrectedMe)}
                          </td>
                          <td className="py-2.5 pr-3">{fmt(rb.aiMisledMePct, rb.aiMisledMe)}</td>
                          <td className="py-2.5 pr-3">
                            {fmt(rb.resistedWrongAiPct, rb.resistedWrongAi)}
                          </td>
                          <td className="py-2.5">
                            {fmt(rb.ignoredGoodAdvicePct, rb.ignoredGoodAdvice)}
                          </td>
                        </tr>
                      );
                    })}
                    {(() => {
                      const ov = overview.analytics;
                      const rb = ov.overallRelianceBreakdown;
                      const fmt = (pct: number | null, count: number) =>
                        pct !== null ? `${pct}% (${count})` : '—';
                      return (
                        <tr className="bg-[#fafcfc] font-semibold">
                          <td className="py-2.5 pr-3 text-[#1c2b2d]">Overall</td>
                          <td className="py-2.5 pr-3">
                            {ov.overallOwnGuessBalancedAccuracyPct !== null
                              ? `${ov.overallOwnGuessBalancedAccuracyPct}%`
                              : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-[#0c7c73]">
                            {ov.totalStudyResponses > 0
                              ? `${ov.overallFinalBalancedAccuracyPct}%`
                              : '—'}
                          </td>
                          <td className="py-2.5 pr-3">
                            {fmt(rb.aiCorrectedMePct, rb.aiCorrectedMe)}
                          </td>
                          <td className="py-2.5 pr-3">{fmt(rb.aiMisledMePct, rb.aiMisledMe)}</td>
                          <td className="py-2.5 pr-3">
                            {fmt(rb.resistedWrongAiPct, rb.resistedWrongAi)}
                          </td>
                          <td className="py-2.5">
                            {fmt(rb.ignoredGoodAdvicePct, rb.ignoredGoodAdvice)}
                          </td>
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Results by Case Type */}
            <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
              <h2 className="text-[16px] font-bold text-[#1c2b2d]">Results by case type</h2>
              <p className="mt-1 text-[13px] text-[#6d7d81]">
                Accuracy on right alerts (agreed = correct), false alarms (disagreed = correct), and
                missed spikes (disagreed = correct).
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#e0e8ea] text-[12px] uppercase tracking-wide text-[#6d7d81]">
                      <th className="py-2 pr-4">Version</th>
                      <th className="py-2 pr-4">Right alerts</th>
                      <th className="py-2 pr-4">False alarms</th>
                      <th className="py-2">Missed spikes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.analytics.versionStats.map((vs) => {
                      const fmt = (cell: { correct: number; total: number; pct: number | null }) =>
                        cell.total > 0 ? `${cell.pct}% (${cell.correct}/${cell.total})` : '—';
                      return (
                        <tr key={vs.version} className="border-b border-[#eef2f3] last:border-b-0">
                          <td className="py-2.5 pr-4 font-bold text-[#0c7c73]">
                            Version {vs.version}
                          </td>
                          <td className="py-2.5 pr-4">{fmt(vs.caseTypeBreakdown.rightAlert)}</td>
                          <td className="py-2.5 pr-4">{fmt(vs.caseTypeBreakdown.falseAlarm)}</td>
                          <td className="py-2.5">{fmt(vs.caseTypeBreakdown.missedSpike)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per-Case Table */}
            <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
              <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                Per-case breakdown (S-01 to S-15)
              </h2>
              <p className="mt-1 text-[13px] text-[#6d7d81]">
                Cases with correct % below 30% are highlighted as potentially confusing.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[840px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e0e8ea] text-[11.5px] uppercase tracking-wide text-[#6d7d81]">
                      <th className="py-2 pr-3">Case</th>
                      <th className="py-2 pr-3">Patient & time</th>
                      <th className="py-2 pr-3">Outcome</th>
                      <th className="py-2 pr-3">Near miss</th>
                      <th className="py-2 pr-3">Answers</th>
                      <th className="py-2 pr-3">Agree %</th>
                      <th className="py-2 pr-3">Correct %</th>
                      <th className="py-2 pr-3">Ver A %</th>
                      <th className="py-2 pr-3">Ver B %</th>
                      <th className="py-2">Ver C %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.analytics.perCaseStats.map((pc) => {
                      const lowAcc = pc.correctPct !== null && pc.correctPct < 30;
                      return (
                        <tr
                          key={pc.caseId}
                          className={`border-b border-[#eef2f3] last:border-b-0 ${
                            lowAcc ? 'bg-rose-50/70' : ''
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-bold text-[#1c2b2d]">{pc.caseId}</td>
                          <td className="py-2.5 pr-3">
                            {pc.patientLabel} · {pc.alertTime}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${outcomeBadgeClass(
                                pc.outcome
                              )}`}
                            >
                              {formatOutcome(pc.outcome)}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">{pc.isNearMiss ? 'Yes' : 'No'}</td>
                          <td className="py-2.5 pr-3">{pc.answersCount}</td>
                          <td className="py-2.5 pr-3">
                            {pc.agreePct !== null ? `${pc.agreePct}%` : '–'}
                          </td>
                          <td
                            className={`py-2.5 pr-3 font-semibold ${
                              lowAcc ? 'text-rose-700' : 'text-[#0c7c73]'
                            }`}
                          >
                            {pc.correctPct !== null ? `${pc.correctPct}%` : '–'}
                          </td>
                          <td className="py-2.5 pr-3">
                            {pc.versionAPct !== null ? `${pc.versionAPct}%` : '–'}
                          </td>
                          <td className="py-2.5 pr-3">
                            {pc.versionBPct !== null ? `${pc.versionBPct}%` : '–'}
                          </td>
                          <td className="py-2.5">
                            {pc.versionCPct !== null ? `${pc.versionCPct}%` : '–'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Drop-off Section */}
            <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
              <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                Drop-off (in-progress participants by last stage)
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
                {overview.analytics.dropOffCounts.map((d) => (
                  <div
                    key={d.stageLabel}
                    className="rounded-lg border border-[#e0e8ea] bg-[#fafcfc] p-3 text-center"
                  >
                    <div className="text-[12px] font-medium text-[#55676b]">{d.stageLabel}</div>
                    <div className="mt-1 text-[16px] font-bold text-[#1c2b2d]">
                      {d.count}{' '}
                      <span className="text-[12px] font-normal text-[#6d7d81]">
                        {d.count === 1 ? 'participant' : 'participants'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB: PARTICIPANTS ===================== */}
        {tab === 'participants' && (
          <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[16px] font-bold text-[#1c2b2d]">Saved participants</h2>
              {overview.participants.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleDeleteAllParticipants()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete all participants and responses
                </button>
              )}
            </div>
            {overview.participants.length === 0 ? (
              <p className="mt-4 text-[14px] text-[#6d7d81]">
                No participants yet. Share the main study link to start collecting responses.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#e0e8ea] text-[12px] uppercase tracking-wide text-[#6d7d81]">
                      <th className="py-2.5 pr-3">ID</th>
                      <th className="py-2.5 pr-3">Type</th>
                      <th className="py-2.5 pr-3">Signed in</th>
                      <th className="py-2.5 pr-3">Group</th>
                      <th className="py-2.5 pr-3">Role</th>
                      <th className="py-2.5 pr-3">Progress</th>
                      <th className="py-2.5 pr-3">Surveys</th>
                      <th className="py-2.5 pr-3">Balanced acc.</th>
                      <th className="py-2.5 pr-3">Flags</th>
                      <th className="py-2.5 pr-3">Favourite</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.participants.map((p) => {
                      const reasons = p.quality?.flagReasons ?? [];
                      return (
                        <tr key={p.participantId} className="border-b border-[#eef2f3] last:border-b-0">
                          <td className="py-3 pr-3 font-bold text-[#0c7c73]">{p.participantId}</td>
                          <td className="py-3 pr-3">
                            <select
                              aria-label={`Participant type for ${p.participantId}`}
                              value={p.participantType ?? 'Real'}
                              onChange={(e) =>
                                void handleChangeParticipantType(
                                  p.participantId,
                                  e.target.value as ParticipantType
                                )
                              }
                              className="rounded border border-[#cdd8db] bg-white px-2 py-1 text-[12px] font-semibold text-[#1c2b2d] focus:border-[#0c7c73] focus:outline-none"
                            >
                              <option value="Real">Real</option>
                              <option value="Pilot">Pilot</option>
                              <option value="Test">Test</option>
                            </select>
                          </td>
                          <td className="py-3 pr-3">
                            {p.signedIn ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                yes
                              </span>
                            ) : (
                              <span className="text-[12px] text-[#6d7d81]">no</span>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-semibold text-[#1c2b2d]">G{p.group}</td>
                          <td className="py-3 pr-3 text-[#47595d]">
                            {p.about?.role || '—'}
                            {p.about?.yearOfTraining && (
                              <div className="text-[11.5px] text-[#6d7d81]">
                                {p.about.yearOfTraining} · {p.about.glucoseReadFrequency}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3">{p.studyCasesAnswered} / 15</td>
                          <td className="py-3 pr-3">{p.surveysCompleted} / 3</td>
                          <td className="py-3 pr-3 font-medium">
                            {p.balancedAccuracyPct !== null ? `${p.balancedAccuracyPct}%` : '—'}
                          </td>
                          <td className="py-3 pr-3">
                            {(() => {
                              const flags: string[] = [];
                              if (p.quality?.flagFailedAttention) flags.push('Failed attention check');
                              if (p.quality?.flagVeryFast) flags.push('Too fast (median < 3s)');
                              if (p.quality?.flagSameAnswer) flags.push('Same answer on all 15');
                              const tooltip = reasons.length > 0 ? reasons.join(' | ') : flags.join(' | ');
                              return flags.length > 0 ? (
                                <div className="flex flex-wrap gap-1" title={tooltip}>
                                  {flags.map((label) => (
                                    <span
                                      key={label}
                                      className="inline-flex cursor-help items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                                    >
                                      <AlertTriangle className="h-3 w-3 shrink-0" />
                                      {label}
                                    </span>
                                  ))}
                                </div>
                              ) : reasons.length > 0 ? (
                                <span
                                  title={tooltip}
                                  className="inline-flex cursor-help items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  {reasons.length === 1 ? '1 flag' : `${reasons.length} flags`}
                                </span>
                              ) : (
                                <span className="text-[12px] text-[#6d7d81]">—</span>
                              );
                            })()}
                          </td>
                          <td className="py-3 pr-3">
                            {p.favouriteVersion ? `Version ${p.favouriteVersion}` : '—'}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                                p.stage === 'done'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {p.stage === 'done' ? 'Completed' : p.quality?.lastStageLabel ?? p.stage}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {p.signedIn && (
                                <button
                                  type="button"
                                  onClick={() => void handleResetSignIn(p.participantId)}
                                  className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11.5px] font-semibold text-amber-800 hover:bg-amber-100"
                                >
                                  Reset sign-in
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleInspectParticipant(p.participantId)}
                                className="rounded border border-[#d6e0e2] px-2.5 py-1 text-[12px] font-medium text-[#2f4145] hover:border-[#0c7c73]"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteParticipant(p.participantId)}
                                className="rounded border border-[#e5d5d5] p-1.5 text-rose-600 hover:bg-rose-50"
                                title="Delete participant"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ===================== TAB: CASE BANK ===================== */}
        {tab === 'cases' && (
          <div className="rounded-xl border border-[#dce4e6] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                  Case bank (includes hidden ground truth)
                </h2>
                <p className="text-[13px] text-[#6d7d81]">
                  Outcomes, peak future glucose, near-miss flags (170–179), and fair-case status are
                  never sent to participants.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#e0e8ea] text-[11.5px] uppercase tracking-wide text-[#6d7d81]">
                    <th className="py-2 pr-3">Case</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Label & time</th>
                    <th className="py-2 pr-3">Risk shown</th>
                    <th className="py-2 pr-3">Hidden outcome</th>
                    <th className="py-2 pr-3">Peak future</th>
                    <th className="py-2 pr-3">Fair case</th>
                    <th className="py-2 text-right">Preview</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c.caseId} className="border-b border-[#eef2f3] last:border-b-0">
                      <td className="py-2.5 pr-3 font-semibold text-[#1c2b2d]">
                        {c.caseId}
                        <span className="ml-1.5 text-[11.5px] text-[#6d7d81]">#{c.orderIndex}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {c.isPractice ? (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11.5px] font-medium text-slate-600">
                            not used ({c.practiceVersion})
                          </span>
                        ) : (
                          <span className="rounded bg-[#eaf5f4] px-2 py-0.5 text-[11.5px] font-medium text-[#0c7c73]">
                            Study
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        {c.patientLabel} · {c.alertTime}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#df5333]">{c.riskDisplay}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${outcomeBadgeClass(
                            c.outcome
                          )}`}
                        >
                          {formatOutcome(c.outcome)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {c.maxFutureGlucose} mg/dL
                        {c.isNearMiss && (
                          <span className="ml-1.5 rounded bg-orange-50 px-1.5 py-0.5 text-[11px] font-semibold text-orange-700">
                            Near miss
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">{c.fairStudyCase ? 'Yes' : 'No'}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPreviewCase(c)}
                          className="rounded border border-[#d6e0e2] px-2.5 py-1 text-[12px] font-medium text-[#2f4145] hover:border-[#0c7c73]"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================== TAB: IMPORT CSV ===================== */}
        {tab === 'import' && (
          <div className="rounded-xl border border-[#dce4e6] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1c2b2d]">
                  Import prepared HUPA-UCM / v1.3 cases from CSV
                </h2>
                <p className="mt-1 text-[13.5px] text-[#55676b]">
                  Upload or paste your merged CSV combining <code>alerts.csv</code>,{' '}
                  <code>shap_reasons.csv</code>, <code>day_flags.csv</code>,{' '}
                  <code>patient_reliability.csv</code>, <code>data_completeness.csv</code>, and
                  the 90-minute glucose history.
                </p>
              </div>
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#d6e0e2] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2f4145] hover:border-[#0c7c73]"
              >
                <Download className="h-3.5 w-3.5" /> Download CSV template
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-[#0c7c73] bg-[#eaf5f4]/60 px-4 py-2 text-[13.5px] font-semibold text-[#0c7c73] hover:bg-[#eaf5f4]">
                <Upload className="h-4 w-4" />
                Choose CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>

              <div className="flex items-center gap-3 text-[13.5px]">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'upsert'}
                    onChange={() => setImportMode('upsert')}
                    className="accent-[#0c7c73]"
                  />
                  Update / add matching case IDs
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="accent-[#0c7c73]"
                  />
                  Replace entire case bank
                </label>
              </div>
            </div>

            <textarea
              rows={9}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={SAMPLE_CSV_HEADER}
              className="mt-4 w-full rounded-lg border border-[#d6e0e2] p-3 font-mono text-[12px] text-[#1c2b2d] focus:border-[#0c7c73] focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!csvText.trim()}
                onClick={handleImportCsv}
                className="rounded-md bg-[#0c7c73] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#09615a] disabled:opacity-50"
              >
                Import cases
              </button>
              <button
                type="button"
                onClick={() => setCsvText(SAMPLE_CSV_HEADER)}
                className="text-[13px] font-medium text-[#0c7c73] underline underline-offset-2"
              >
                Load example row
              </button>
            </div>

            {importResult && (
              <div
                className={`mt-4 rounded-lg border p-3.5 text-[13px] ${
                  importResult.error
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {importResult.error ? (
                  <p className="font-semibold">{importResult.error}</p>
                ) : (
                  <p className="font-semibold">
                    Successfully imported {importResult.imported} case(s).
                  </p>
                )}
                {importResult.errors && importResult.errors.length > 0 && (
                  <ul className="mt-1.5 list-disc pl-5 text-[12.5px]">
                    {importResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Participant Detail Modal */}
      {selectedParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4">
          <div className="max-h-[90vh] w-full max-w-[900px] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#eef2f3] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1c2b2d]">
                  Participant {selectedParticipant.participant.participantId} · Group{' '}
                  {selectedParticipant.participant.group}
                </h3>
                <p className="text-[13px] text-[#55676b]">
                  {selectedParticipant.participant.about?.role ?? 'Role not set'} ·{' '}
                  {selectedParticipant.participant.about?.yearOfTraining ?? '—'} · Reads glucose:{' '}
                  {selectedParticipant.participant.about?.glucoseReadFrequency ?? '—'}
                </p>
                {selectedParticipant.participant.favouriteVersion && (
                  <p className="mt-1 text-[13px] font-medium text-[#0c7c73]">
                    Favourite: Version {selectedParticipant.participant.favouriteVersion}
                    {selectedParticipant.participant.favouriteReason
                      ? ` — "${selectedParticipant.participant.favouriteReason}"`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedParticipant(null)}
                className="rounded-md p-1.5 text-[#55676b] hover:bg-[#f2f4f5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h4 className="mt-5 text-[14px] font-bold text-[#1c2b2d]">Case responses</h4>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#e0e8ea] text-[#6d7d81]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">Case</th>
                    <th className="py-2 pr-2">Version</th>
                    <th className="py-2 pr-2">Answer</th>
                    <th className="py-2 pr-2">Sure</th>
                    <th className="py-2 pr-2">Time</th>
                    <th className="py-2 pr-2">Outcome</th>
                    <th className="py-2">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedParticipant.responses.map((r) => (
                    <tr key={r.id} className="border-b border-[#eef2f3]">
                      <td className="py-2 pr-2">
                        {r.isPractice ? `P${r.caseNumber}` : r.caseNumber}
                      </td>
                      <td className="py-2 pr-2">
                        {r.caseId} ({r.patientLabel} · {r.alertTime})
                      </td>
                      <td className="py-2 pr-2 font-semibold">{r.version}</td>
                      <td className="py-2 pr-2 capitalize">{r.decision}</td>
                      <td className="py-2 pr-2">{r.confidence}/5</td>
                      <td className="py-2 pr-2">{(r.timeTakenMs / 1000).toFixed(1)}s</td>
                      <td className="py-2 pr-2">
                        {formatOutcome(r.outcome)}
                        {r.isNearMiss && ' (near miss)'}
                      </td>
                      <td className="py-2 font-semibold">
                        {r.isPractice ? (
                          <span className="text-[#6d7d81]">Practice</span>
                        ) : r.isCorrect ? (
                          <span className="text-emerald-700">Correct</span>
                        ) : (
                          <span className="text-rose-600">Incorrect</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedParticipant.surveys.length > 0 && (
              <>
                <h4 className="mt-6 text-[14px] font-bold text-[#1c2b2d]">
                  Trust & NASA-TLX surveys
                </h4>
                <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {selectedParticipant.surveys.map((s) => (
                    <div key={s.id} className="rounded-lg bg-[#eff4f4] p-3 text-[12.5px]">
                      <div className="font-bold text-[#0c7c73]">
                        Block {s.blockNumber} · Version {s.version}
                      </div>
                      <div className="mt-1">
                        Trust avg (1–5): <strong>{s.trustAverage}/5</strong>
                        <div className="text-[11.5px] text-[#55676b]">
                          Confident {s.trust.confidentWorksWell}, Predictable {s.trust.predictable},
                          Trust {s.trust.canTrust}, Reliable {s.trust.reliable}
                        </div>
                      </div>
                      <div className="mt-1">
                        Explanation adequacy: <strong>{s.trust.explanationAdequacy}/5</strong>
                      </div>
                      <div className="mt-1">
                        NASA-TLX avg: <strong>{s.nasaOverall}/100</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Case Preview Modal (shows Version C view with researcher-only label) */}
      {previewCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4">
          <div className="max-h-[90vh] w-full max-w-[920px] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#1c2b2d]">
                  {previewCase.caseId} — {previewCase.patientLabel} · {previewCase.alertTime}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${outcomeBadgeClass(
                    previewCase.outcome
                  )}`}
                >
                  {formatOutcome(previewCase.outcome)} (max {previewCase.maxFutureGlucose} mg/dL)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCase(null)}
                className="rounded-md p-1.5 text-[#55676b] hover:bg-[#f2f4f5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 rounded-lg bg-[#eaf5f4] px-4 py-2.5 text-[14.5px]">
              <strong className="text-[#0c7c73]">
                {previewCase.patientLabel} · {previewCase.alertTime}
              </strong>{' '}
              AI alert: risk of glucose going above 180 mg/dL in the next hour:{' '}
              <strong className="text-[#df5333]">{previewCase.riskDisplay}</strong>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
              <GlucoseChart data={previewCase.glucoseHistory} compact />
              <div className="space-y-2.5">
                <div className="rounded-lg bg-[#eff4f4] p-3 text-[13px]">
                  <div className="mb-1 font-bold">Why the AI gave this risk</div>
                  {previewCase.topReasons.map((r, i) => (
                    <div key={i}>
                      {r.direction === 'up' ? '↑' : '↓'} {r.text}
                    </div>
                  ))}
                </div>
                <div className="rounded-lg bg-[#eff4f4] p-3 text-[13px]">
                  <div className="mb-1 font-bold">Usual days</div>
                  {previewCase.usualDays.map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
                <div className="rounded-lg bg-[#eff4f4] p-3 text-[13px]">
                  <div className="mb-1 font-bold">Track record</div>
                  <div>{previewCase.trackRecord}</div>
                </div>
                <div className="rounded-lg bg-[#eff4f4] p-3 text-[13px]">
                  <div className="mb-1 font-bold">What the data cannot tell</div>
                  <div>{previewCase.cannotConclude}</div>
                </div>
              </div>
            </div>
            {previewCase.researcherNote && (
              <p className="mt-4 text-[12.5px] italic text-[#6d7d81]">
                Researcher note: {previewCase.researcherNote}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
