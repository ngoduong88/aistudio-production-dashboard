import React, { useState, useMemo } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { ProductionRecord, ProductionKPIs } from '../../types';
import {
  TrendingUp,
  AlertTriangle,
  BarChart3,
  Search,
  Sparkles,
  ShieldCheck,
  AlertOctagon,
  RefreshCw,
  Lock,
  Unlock,
  MessageSquare,
  Wrench,
  Grid,
  ListFilter,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { GoogleSignInButton } from '../GoogleSignInButton';
import {
  LiveModelYieldData,
  SpreadsheetMetadata,
} from '../../services/googleSheetsService';

export type SyncStatus =
  | 'needs_google_auth'
  | 'needs_sheet_links'
  | 'syncing'
  | 'synced'
  | 'access_denied'
  | 'error';

interface CelestialSmartFactoryDashboardProps {
  records: ProductionRecord[];
  kpis: ProductionKPIs;
  onOpenChat: (initialPrompt?: string) => void;
  selectedDateRange: string;
  googleUser?: FirebaseUser | null;
  googleAccessToken?: string | null;
  onGoogleSignIn?: (
    forceAccountSelect?: boolean
  ) => Promise<{ user: FirebaseUser; accessToken: string } | null>;
  liveModels: LiveModelYieldData[];
  syncStatus: SyncStatus;
  syncError: string | null;
  workbookMeta: {
    p26?: SpreadsheetMetadata;
    p27?: SpreadsheetMetadata;
  };
  lastSyncedAt: string | null;
  syncLatencyMs?: number | null;
  hasLinkedSheets: boolean;
  onSyncNow: () => Promise<void>;
  isAdminUser?: boolean;
  onOpenAdminTab?: () => void;
}

interface DefectItem {
  id: string;
  code: string;
  count: number;
  pct: number;
  category: 'Process' | 'Equipment' | 'Component' | 'Test';
  station: string;
  primaryDRI: string;
}

const TOP_DEFECTS: DefectItem[] = [
  { id: 'def-1', code: 'Prox_precal: TEST_TIMEOUT', count: 118, pct: 31.9, category: 'Equipment', station: 'FATP-DS-COMBO', primaryDRI: 'Martin' },
  { id: 'def-2', code: 'Cable Flam Flex on BG was torn', count: 84, pct: 22.7, category: 'Process', station: 'FATP-QT-1M', primaryDRI: 'Tuyen' },
  { id: 'def-3', code: 'Foreign object (FOF) on PSA/CG', count: 56, pct: 15.1, category: 'Process', station: 'FATP-AIRLK-WT', primaryDRI: 'Martin' },
  { id: 'def-4', code: 'Connector B2B Flam Flex deformation (J25002)', count: 42, pct: 11.4, category: 'Process', station: 'FATP-QT-1M', primaryDRI: 'Tuyen' },
  { id: 'def-5', code: 'RF Cal Fail / Antenna Attenuation', count: 38, pct: 10.3, category: 'Equipment', station: 'FATP-RF-CELL', primaryDRI: 'Quang' },
  { id: 'def-6', code: 'Reboot then Retest Pass (NTF)', count: 32, pct: 8.6, category: 'Test', station: 'Multiple', primaryDRI: 'Martin' },
];

interface BonepileRecord {
  dsn: string;
  model: string;
  station: string;
  defectDesc: string;
  category: 'Process' | 'Equipment' | 'Component' | 'Test';
  dri: string;
  agingHours: number;
  status: 'Pending FA' | 'Under Repair' | 'Awaiting Parts' | 'Retest Pass' | 'Quality Locked';
  isLocked: boolean;
  lockReason?: string;
}

const BONEPILE_DATA: BonepileRecord[] = [
  { dsn: '6A210DLKY003CY', model: '4CS4', station: 'FATP-DS-COMBO', defectDesc: 'Prox_precal: TEST_TIMEOUT', category: 'Equipment', dri: 'Martin', agingHours: 14, status: 'Pending FA', isLocked: false },
  { dsn: '6A230DLKY00523', model: '4CS4', station: 'FATP-QT-1M', defectDesc: 'Cable Flam Flex on BG was torn', category: 'Process', dri: 'Tuyen', agingHours: 28, status: 'Under Repair', isLocked: false },
  { dsn: '6A260DLKY000AQ', model: '4CS4', station: 'FATP-QT-1M', defectDesc: 'Cable Flam Flex on BG was torn', category: 'Process', dri: 'Tuyen', agingHours: 52, status: 'Awaiting Parts', isLocked: false },
  { dsn: '6A240DLDV001JR', model: 'PKK4', station: 'FATP-AIRLK-WT', defectDesc: 'Foreign object between CG PSA and CG at A2 pos', category: 'Process', dri: 'Martin', agingHours: 18, status: 'Retest Pass', isLocked: false },
  { dsn: '6A300DLDV0003H', model: 'PKK4', station: 'FATP-RF-CELL', defectDesc: 'FOF on ENCL was missing (Antenna)', category: 'Process', dri: 'Quang', agingHours: 86, status: 'Quality Locked', isLocked: true, lockReason: 'FAE Accessory Lock: 05C7301052411AA69C110081D' },
  { dsn: '6A260DLKY0004R', model: '4CS4', station: 'FATP-QT-1M', defectDesc: 'Connector B2B Flam Flex on J25002 was deformed', category: 'Process', dri: 'Tuyen', agingHours: 6, status: 'Under Repair', isLocked: false },
  { dsn: '6A230DLKY00478', model: '4CS4', station: 'FATP-QT-1M', defectDesc: 'Cable Flam Flex on BG was torn', category: 'Process', dri: 'Duc', agingHours: 32, status: 'Pending FA', isLocked: false },
  { dsn: '6A210DLCG0019A', model: 'CGY4', station: 'SMT-SPI-02', defectDesc: 'Solder volume insufficient on U2301 BGA', category: 'Equipment', dri: 'Quang', agingHours: 192, status: 'Quality Locked', isLocked: true, lockReason: 'Line Stencil Inspection Lock' },
  { dsn: '7A110DLWG0004A', model: 'WGO5', station: 'EVT-PRECAL-01', defectDesc: 'EVT Pre-screening Solder Bridge U1402', category: 'Process', dri: 'Martin', agingHours: 16, status: 'Under Repair', isLocked: false },
  { dsn: '7A120DLAS0002F', model: 'ASK5', station: 'EVT-RF-01', defectDesc: 'RF Chamber Attenuation offset > 2.4dB', category: 'Equipment', dri: 'Quang', agingHours: 22, status: 'Pending FA', isLocked: false },
  { dsn: '7A130DLKS0007B', model: 'KSH5', station: 'EVT-AIRLK-01', defectDesc: 'Sensor Gasket Pressure Leak 1400Pa', category: 'Process', dri: 'Duc', agingHours: 36, status: 'Awaiting Parts', isLocked: false },
];

export const CelestialSmartFactoryDashboard: React.FC<CelestialSmartFactoryDashboardProps> = ({
  onOpenChat,
  googleUser = null,
  googleAccessToken = null,
  onGoogleSignIn,
  liveModels,
  syncStatus,
  syncError,
  workbookMeta,
  lastSyncedAt,
  syncLatencyMs = null,
  hasLinkedSheets,
  onSyncNow,
  isAdminUser = false,
  onOpenAdminTab,
}) => {
  const [viewMode, setViewMode] = useState<'byModel' | 'byCategory'>('byModel');
  const [selectedModel, setSelectedModel] = useState<string>('ALL');
  const [selectedShift, setSelectedShift] = useState<'ALL' | 'Day' | 'Night'>('ALL');
  const [bonepileSearch, setBonepileSearch] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);

  const handleTriggerGoogleSignIn = async (forceAccountSelect = false) => {
    if (!onGoogleSignIn) return;
    setAuthLoading(true);
    setLocalAuthError(null);
    try {
      await onGoogleSignIn(forceAccountSelect);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setLocalAuthError('Sign-in popup was closed before completing authorization.');
      } else {
        setLocalAuthError(err?.message || 'Google sign-in failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const hasLiveAuthorizedData = useMemo(
    () => Boolean(googleAccessToken) && liveModels.some((m) => m.status !== 'Locked'),
    [googleAccessToken, liveModels]
  );

  // Aggregated fleet stats computed strictly from live unlocked models
  const totalFleetStats = useMemo(() => {
    let yieldSum = 0;
    let yieldCount = 0;
    let input = 0;
    let plus = 0;
    let minus = 0;
    let wip = 0;
    let hasInputData = false;
    let hasWipData = false;

    liveModels.forEach((m) => {
      if (m.status === 'Locked') return;
      if (m.dailyYield !== null) {
        yieldSum += m.dailyYield;
        yieldCount += 1;
      }
      if (m.inputQty !== null) {
        input += m.inputQty;
        hasInputData = true;
      }
      if (m.plusUnits !== null) plus += m.plusUnits;
      if (m.minusUnits !== null) minus += m.minusUnits;
      if (m.wipUnits !== null) {
        wip += m.wipUnits;
        hasWipData = true;
      }
    });

    const yieldAvg = yieldCount > 0 ? Number((yieldSum / yieldCount).toFixed(2)) : null;
    return {
      yieldAvg,
      unlockedCount: liveModels.filter((m) => m.status !== 'Locked').length,
      input: hasInputData ? input : null,
      plus: hasInputData ? plus : null,
      minus: hasInputData ? minus : null,
      wip: hasWipData ? wip : null,
    };
  }, [liveModels]);

  const filteredBonepile = useMemo(() => {
    return BONEPILE_DATA.filter((item) => {
      if (selectedModel !== 'ALL' && item.model !== selectedModel) return false;
      if (bonepileSearch.trim()) {
        const q = bonepileSearch.toLowerCase();
        return (
          item.dsn.toLowerCase().includes(q) ||
          item.station.toLowerCase().includes(q) ||
          item.defectDesc.toLowerCase().includes(q) ||
          item.dri.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [selectedModel, bonepileSearch]);

  const singleModelData = useMemo(
    () => liveModels.find((m) => m.model === selectedModel) || null,
    [liveModels, selectedModel]
  );

  const displayedError = localAuthError || syncError;

  return (
    <div className="space-y-4">
      {/* ========================================================================= */}
      {/* 1. COMPACT TOOLBAR + GOOGLE SHEETS STATUS                                 */}
      {/* ========================================================================= */}
      <div className="bg-[#181a24] border border-slate-700/60 rounded-xl px-3 sm:px-4 py-2.5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              hasLiveAuthorizedData
                ? 'bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400'
                : syncStatus === 'access_denied'
                ? 'bg-rose-500'
                : 'bg-amber-400'
            }`}
          />
          <h2 className="text-xs sm:text-sm font-extrabold text-white tracking-tight flex items-center gap-2">
            <span>FIH Operations Intelligence</span>
            {hasLiveAuthorizedData ? (
              <span className="font-mono text-[9.5px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                Live Google Sheets · {totalFleetStats.unlockedCount}/{liveModels.length} Models
              </span>
            ) : (
              <span className="font-mono text-[9.5px] uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                <span>Locked · No Sheet Access</span>
              </span>
            )}
          </h2>
          {lastSyncedAt && hasLiveAuthorizedData && (
            <span className="text-[10px] font-mono text-slate-400 hidden xl:inline">
              Synced {lastSyncedAt}
              {syncLatencyMs !== null ? ` (${syncLatencyMs} ms)` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* View Mode Switcher */}
          <div className="flex items-center p-0.5 bg-[#12141c] border border-slate-700/80 rounded-lg font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('byModel')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'byModel'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Grid className="w-3 h-3" />
              <span>By Model</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('byCategory')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'byCategory'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ListFilter className="w-3 h-3" />
              <span>By Category</span>
            </button>
          </div>

          {/* Model Filter Pills */}
          <div className="flex items-center gap-0.5 p-0.5 bg-[#12141c] border border-slate-700/80 rounded-lg font-semibold overflow-x-auto scrollbar-none">
            {['ALL', ...liveModels.map((m) => m.model)].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedModel(m)}
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all cursor-pointer shrink-0 ${
                  selectedModel === m
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {m === 'ALL' ? 'All Models' : m}
              </button>
            ))}
          </div>

          {/* Shift Selector */}
          <div className="hidden xl:flex items-center gap-0.5 p-0.5 bg-[#12141c] border border-slate-700/80 rounded-lg font-semibold">
            {(['ALL', 'Day', 'Night'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSelectedShift(s)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                  selectedShift === s
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s === 'ALL' ? 'All Shifts' : s}
              </button>
            ))}
          </div>

          {/* Admin Shortcut (Only visible to Admin user) */}
          {isAdminUser && onOpenAdminTab && (
            <button
              type="button"
              onClick={onOpenAdminTab}
              className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 transition-colors cursor-pointer"
            >
              <Sliders className="w-3 h-3" />
              <span>Admin Mapping</span>
            </button>
          )}

          {/* Sync Now Button */}
          {googleAccessToken && hasLinkedSheets && (
            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={syncStatus === 'syncing'}
              className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          )}

          {/* AI Insights Button */}
          <button
            type="button"
            onClick={() =>
              onOpenChat(
                'Summarize live Google Sheets yield and cell status across models 4CS4, CGY4, PKK4, WGO5, ASK5, and KSH5.'
              )
            }
            className="px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-lg text-[10.5px] font-bold flex items-center gap-1 shadow-xs transition-all cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span className="hidden sm:inline">AI Insights</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. GOOGLE OAUTH ACCESS GATE BANNER                                        */}
      {/* ========================================================================= */}
      {!googleAccessToken && (
        <div className="bg-gradient-to-r from-[#191d2b] via-[#1b2032] to-[#191d2b] border border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">
                Authorize Google Sheets Session to Load Live Data
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                Signed in as <strong className="text-white font-mono">{googleUser?.email}</strong>. Click to grant a fresh in-memory Google Sheets token (<code className="font-mono text-blue-300">spreadsheets.readonly</code>) and load live yield data.
              </p>
              {displayedError && (
                <p className="text-xs text-rose-400 font-medium pt-1">{displayedError}</p>
              )}
            </div>
          </div>
          {onGoogleSignIn && (
            <div className="shrink-0">
              <GoogleSignInButton
                onClick={() => void handleTriggerGoogleSignIn(false)}
                disabled={authLoading}
                label={authLoading ? 'Authorizing...' : 'Authorize Google Sheets'}
              />
            </div>
          )}
        </div>
      )}

      {googleAccessToken && !hasLinkedSheets && (
        <div className="bg-[#181a24] border border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white">
              No Google Sheets Workbook Linked Yet
            </h3>
            <p className="text-xs text-slate-400">
              {isAdminUser
                ? 'Open the Admin tab next to Help to link your P26 / P27 Google Sheets URLs and edit model cell coordinates.'
                : 'Waiting for Admin to configure spreadsheet links, or open a shared dashboard URL containing the workbook parameters.'}
            </p>
          </div>
          {isAdminUser && onOpenAdminTab && (
            <button
              type="button"
              onClick={onOpenAdminTab}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Open Admin File Mapping</span>
            </button>
          )}
        </div>
      )}

      {googleAccessToken && syncStatus === 'access_denied' && (
        <div className="bg-rose-950/40 border border-rose-500/50 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-rose-200">
                Access Denied (403) — Spreadsheet Locked
              </h3>
              <p className="text-xs text-rose-200/80 leading-relaxed">
                Signed-in account <strong className="text-white font-mono">{googleUser?.email || 'Current Google Account'}</strong> does not have permission to view this Google Sheet. All yield data remains locked.
              </p>
              {syncError && <p className="text-[11px] font-mono text-rose-300">{syncError}</p>}
            </div>
          </div>
          {onGoogleSignIn && (
            <button
              type="button"
              onClick={() => void handleTriggerGoogleSignIn(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              Switch Google Account
            </button>
          )}
        </div>
      )}

      {googleAccessToken && syncStatus === 'error' && syncError && (
        <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{syncError}</span>
          </div>
          <button
            type="button"
            onClick={() => void onSyncNow()}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. DYNAMIC CONTENT: MODEL CARDS (STRICTLY ACCESS-GATED)                   */}
      {/* ========================================================================= */}
      {viewMode === 'byModel' && (
        <>
          {selectedModel !== 'ALL' && singleModelData ? (
            <div className="bg-[#181a24] border-2 border-blue-500/50 rounded-2xl p-5 shadow-2xl relative space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedModel('ALL')}
                    className="p-1.5 rounded-lg bg-[#12141c] hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer border border-slate-700/60"
                    title="Return to All Models view"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <span>Model {singleModelData.fullName}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        {singleModelData.project} · {singleModelData.stage}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Mapped Source: <strong className="text-slate-300 font-mono">{singleModelData.sheetName}!{singleModelData.dailyYieldCell || 'Yield'}</strong>
                      {singleModelData.cosmeticCell && singleModelData.functionCell && (
                        <span className="ml-2 text-slate-400 font-mono text-[11px]">
                          (Cosmetic: <span className="text-emerald-400 font-bold">{singleModelData.cosmeticCell}</span>, Function: <span className="text-blue-400 font-bold">{singleModelData.functionCell}</span>)
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenChat(
                      `Analyze model ${singleModelData.model} live yield (${singleModelData.dailyYield !== null ? singleModelData.dailyYield + '%' : 'locked'}) from sheet ${singleModelData.sheetName}.`
                    )
                  }
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm w-fit"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Analyze {singleModelData.model} with AI</span>
                </button>
              </div>

              {singleModelData.status === 'Locked' ? (
                <div className="p-6 rounded-xl bg-[#12141c] border border-rose-500/30 text-center space-y-2">
                  <Lock className="w-7 h-7 text-rose-400 mx-auto" />
                  <p className="text-sm font-bold text-white">Model Data Locked</p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {singleModelData.errorMessage || 'Sign in with an authorized Google account and link the spreadsheet to load live cell values.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-[#12141c] border border-slate-700/70 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span className="font-bold text-slate-200">Daily FPY (Live Google Sheet)</span>
                        <span className="text-emerald-400 font-bold font-mono">
                          Target ≥ {singleModelData.targetYield}%
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3">
                        <div className="text-3xl font-black text-white tracking-tight">
                          {singleModelData.dailyYield !== null ? `${singleModelData.dailyYield}%` : '--%'}
                        </div>
                        {singleModelData.dailyYieldCell && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-bold">
                            {singleModelData.sheetName}!{singleModelData.dailyYieldCell}
                          </span>
                        )}
                      </div>
                    </div>

                    {singleModelData.cosmeticCell && singleModelData.functionCell && (
                      <div className="my-2.5 p-2 rounded-lg bg-[#181a24] border border-slate-700/60 grid grid-cols-2 gap-2 text-xs font-mono">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Cosmetic ({singleModelData.cosmeticCell}):</span>
                          <span className="font-bold text-emerald-400">
                            {singleModelData.cosmeticYield !== null ? `${singleModelData.cosmeticYield}%` : '--'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Function ({singleModelData.functionCell}):</span>
                          <span className="font-bold text-blue-400">
                            {singleModelData.functionYield !== null ? `${singleModelData.functionYield}%` : '--'}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="mt-2 pt-2 border-t border-slate-800 space-y-1 font-mono text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">
                          Yield CUM{singleModelData.cumYieldCell ? ` (${singleModelData.cumYieldCell})` : ''}:
                        </span>
                        <span className="font-bold text-blue-300">
                          {singleModelData.yieldCUM !== null ? `${singleModelData.yieldCUM}%` : '--'}
                        </span>
                        <span className="text-slate-600">|</span>
                        <span className="text-slate-400">Delta:</span>
                        <span
                          className={`font-bold ${
                            singleModelData.dailyYield === null
                              ? 'text-slate-400'
                              : singleModelData.dailyYield >= singleModelData.targetYield
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {singleModelData.dailyYield !== null
                            ? `${singleModelData.dailyYield >= singleModelData.targetYield ? '+' : ''}${(
                                singleModelData.dailyYield - singleModelData.targetYield
                              ).toFixed(2)}%`
                            : '--'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                        <span>
                          Input{singleModelData.inputCell ? ` (${singleModelData.inputCell})` : ''}:{' '}
                          <strong className="text-slate-200">
                            {singleModelData.inputQty !== null ? singleModelData.inputQty.toLocaleString() : '--'}
                          </strong>
                        </span>
                        <span>
                          Pass: <strong className="text-emerald-400">{singleModelData.plusUnits ?? '--'}</strong> | Fail:{' '}
                          <strong className="text-rose-400">{singleModelData.minusUnits ?? '--'}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#12141c] border border-slate-700/70 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span className="font-bold text-slate-200">
                          WIP / Bonepile {singleModelData.wipCell ? `(${singleModelData.wipCell})` : ''}
                        </span>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div className="text-3xl font-black text-amber-400 tracking-tight">
                        {singleModelData.wipUnits !== null ? singleModelData.wipUnits : '--'}{' '}
                        <span className="text-sm font-semibold text-slate-400">
                          {singleModelData.wipUnits !== null ? 'units' : '(map WIP cell to sync)'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 font-mono text-[11px]">
                      <div className="text-slate-400 font-semibold">Live Raw Cell Values Read via Google OAuth:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(singleModelData.rawCells).map(([cell, val]) => (
                          <span
                            key={cell}
                            className="px-2 py-0.5 rounded bg-[#181a24] border border-slate-700 text-slate-200"
                          >
                            {cell}: <strong className="text-emerald-400">{val || '<empty>'}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {liveModels.map((m) => {
                const isLocked = m.status === 'Locked';
                return (
                  <div
                    key={m.model}
                    onClick={() => setSelectedModel(m.model)}
                    className={`bg-[#181a24] border rounded-xl p-3.5 shadow-lg flex flex-col justify-between transition-all duration-200 cursor-pointer group ${
                      isLocked
                        ? 'border-slate-700/50 opacity-85 hover:border-rose-500/40'
                        : 'border-slate-700/60 hover:border-blue-500/70 hover:scale-[1.01]'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                        <h3 className="text-xs font-black text-white group-hover:text-blue-400 transition-colors">
                          {m.fullName}
                        </h3>
                      </div>
                      <span
                        className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded font-bold flex items-center gap-1 ${
                          isLocked
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : m.status === 'Optimal'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {isLocked ? <Lock className="w-2.5 h-2.5" /> : null}
                        <span>{isLocked ? 'Locked' : m.stage}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 my-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#12141c] border border-slate-800 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                            <span>Daily FPY</span>
                            {m.dailyYieldCell && (
                              <span className="font-mono text-[9px] text-blue-400 bg-blue-500/10 px-1 py-0.2 rounded font-bold">
                                {m.dailyYieldCell}
                              </span>
                            )}
                          </div>
                          <div className="text-xl font-black text-white tracking-tight mt-0.5">
                            {isLocked ? '--%' : m.dailyYield !== null ? `${m.dailyYield}%` : '--%'}
                          </div>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-slate-800/80 space-y-1 text-[9.5px] font-mono text-slate-400">
                          {m.cosmeticCell && m.functionCell && (
                            <div className="flex items-center justify-between text-[9px] text-slate-300 pb-1 border-b border-slate-800/60">
                              <span>
                                Cos: <strong className="text-emerald-400">{isLocked || m.cosmeticYield === null ? '--' : `${m.cosmeticYield}%`}</strong>
                              </span>
                              <span>
                                Func: <strong className="text-blue-400">{isLocked || m.functionYield === null ? '--' : `${m.functionYield}%`}</strong>
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span>
                              CUM: <strong className="text-blue-300">{isLocked || m.yieldCUM === null ? '--' : `${m.yieldCUM}%`}</strong>
                            </span>
                            <span>
                              Tgt: <strong className="text-slate-300">{m.targetYield}%</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-[#12141c] border border-slate-800 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                            <span>WIP / Volume</span>
                            {isLocked ? (
                              <Lock className="w-2.5 h-2.5 text-rose-400" />
                            ) : (
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                            )}
                          </div>
                          <div className="text-xl font-black text-amber-400 tracking-tight mt-0.5 font-mono">
                            {isLocked ? '--' : m.wipUnits !== null ? m.wipUnits : '--'}{' '}
                            <span className="text-[10px] font-normal text-slate-400">units</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-1.5 border-t border-slate-800/80 space-y-0.5 text-[9.5px] font-mono text-slate-400">
                          <div className="truncate">
                            Sheet: <strong className="text-slate-200">{m.sheetName}</strong>
                          </div>
                          <div className="truncate">
                            In: <strong className="text-slate-200">{isLocked || m.inputQty === null ? '--' : m.inputQty}</strong> | P:{' '}
                            <strong className="text-emerald-400">{isLocked || m.plusUnits === null ? '--' : m.plusUnits}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 truncate max-w-[210px]">
                        {isLocked
                          ? m.errorMessage || 'Google Sheets access required'
                          : `Live cell ${m.sheetName}!${m.dailyYieldCell}`}
                      </span>
                      <span className="text-blue-400 font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                        <span>Inspect</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW MODE 2: BY CATEGORY */}
      {viewMode === 'byCategory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#181a24] border border-slate-700/60 rounded-xl p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Live Yield &amp; CUM by Model
                </h3>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Fleet Avg: {totalFleetStats.yieldAvg !== null ? `${totalFleetStats.yieldAvg}%` : 'Locked'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {liveModels.map((m) => (
                <div key={m.model} className="p-2 rounded-lg bg-[#12141c] border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                    <span className="font-bold text-white font-mono">{m.model}</span>
                    <span className="text-[10px] text-slate-400">({m.sheetName}!{m.dailyYieldCell})</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    {m.status === 'Locked' ? (
                      <span className="text-[10px] text-rose-400 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    ) : (
                      <>
                        <span className="text-slate-300">
                          Daily: <strong className="text-white">{m.dailyYield !== null ? `${m.dailyYield}%` : '--'}</strong>
                        </span>
                        <span className="text-blue-300">
                          CUM: <strong>{m.yieldCUM !== null ? `${m.yieldCUM}%` : '--'}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#181a24] border border-slate-700/60 rounded-xl p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Top Failures &amp; Root Causes
                </h3>
              </div>
              <span className="text-[10px] font-mono text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                {hasLiveAuthorizedData ? 'Authorized View' : 'Locked'}
              </span>
            </div>

            {!hasLiveAuthorizedData ? (
              <div className="p-6 text-center text-xs text-slate-400 space-y-2 bg-[#12141c] rounded-lg border border-slate-800">
                <Lock className="w-5 h-5 text-rose-400 mx-auto" />
                <p>Failure Pareto hidden until Google Sheets OAuth permission is verified.</p>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {TOP_DEFECTS.slice(0, 5).map((d, idx) => (
                  <div key={d.id} className="p-2 rounded-lg bg-[#12141c] border border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2 truncate max-w-[240px]">
                      <span className="text-slate-400 font-mono text-[10px]">#{idx + 1}</span>
                      <span className="text-white font-medium truncate" title={d.code}>{d.code}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-slate-300 font-bold">{d.count} u</span>
                      <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300">
                        {d.category}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. ACCESS-GATED TELEMETRY SECTIONS                                        */}
      {/* ========================================================================= */}
      {!hasLiveAuthorizedData ? (
        <div className="bg-[#181a24] border border-slate-700/60 rounded-xl p-8 text-center space-y-3 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-white">
            Factory Telemetry &amp; Bonepile Inventory Locked
          </h3>
          <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
            To protect confidential production yields and defect records, this dashboard never displays hardcoded numbers when Google Sheets access is missing. Authorize your Google account and ensure it has viewer access to the linked spreadsheet.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-[#181a24] border border-slate-700/60 rounded-xl p-4 sm:p-5 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-700/60">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  <span>Live Google Sheets Daily FPY vs Target</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Directly computed from live spreadsheet cells ({workbookMeta.p26?.title || workbookMeta.p27?.title || 'Connected Sheet'}).
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-400 font-bold">
                Fleet Avg: {totalFleetStats.yieldAvg !== null ? `${totalFleetStats.yieldAvg}%` : '--'}
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              {liveModels
                .filter((m) => m.status !== 'Locked')
                .map((m) => {
                  const val = m.dailyYield ?? 0;
                  const widthPct = Math.max(0, Math.min(100, val));
                  return (
                    <div key={m.model} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-bold text-white flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                          <span>{m.model}</span>
                          <span className="text-[10px] text-slate-400">
                            ({m.sheetName}!{m.dailyYieldCell})
                          </span>
                        </span>
                        <span className="text-slate-200">
                          <strong>{m.dailyYield !== null ? `${m.dailyYield}%` : '--'}</strong>{' '}
                          <span className="text-slate-500">/ Target {m.targetYield}%</span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#12141c] overflow-hidden border border-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: val >= m.targetYield ? m.color : '#f59e0b',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="bg-[#181a24] border border-slate-700/60 rounded-xl p-4 sm:p-5 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-700/60">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Bonepile &amp; WIP Inventory
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                  {filteredBonepile.length} units listed
                </span>
              </div>

              <div className="relative w-48 sm:w-56">
                <Search className="w-3 h-3 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={bonepileSearch}
                  onChange={(e) => setBonepileSearch(e.target.value)}
                  placeholder="Search DSN, model, station..."
                  className="w-full pl-8 pr-2.5 py-1 text-xs bg-[#12141c] border border-slate-700/70 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-700/60 bg-[#12141c]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1c202e] text-slate-300 border-b border-slate-700/60 font-semibold text-[11px]">
                    <th className="py-2 px-3">DSN</th>
                    <th className="py-2 px-3">Model</th>
                    <th className="py-2 px-3">Station</th>
                    <th className="py-2 px-3">Failure Description</th>
                    <th className="py-2 px-3">DRI</th>
                    <th className="py-2 px-3">Aging</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Lock</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {filteredBonepile.map((row) => (
                    <tr key={row.dsn} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 font-mono font-bold text-blue-300">{row.dsn}</td>
                      <td className="py-2 px-3 font-semibold text-white">{row.model}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300">{row.station}</td>
                      <td className="py-2 px-3 max-w-xs truncate text-slate-200" title={row.defectDesc}>{row.defectDesc}</td>
                      <td className="py-2 px-3 font-medium text-slate-300">{row.dri}</td>
                      <td className="py-2 px-3 font-mono text-[10.5px]">
                        <span className={`px-1.5 py-0.5 rounded font-bold ${row.agingHours <= 24 ? 'text-emerald-400 bg-emerald-500/10' : row.agingHours <= 48 ? 'text-blue-400 bg-blue-500/10' : 'text-rose-400 bg-rose-500/20'}`}>
                          {row.agingHours}h
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-slate-800 text-slate-300">
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        {row.isLocked ? (
                          <span className="text-[10px] text-rose-400 font-bold flex items-center gap-1" title={row.lockReason}>
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Unlock className="w-2.5 h-2.5 text-slate-500" /> Normal
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenChat(`Check disposition history for unit DSN ${row.dsn} model ${row.model} at station ${row.station}`)}
                          className="px-2 py-0.5 bg-[#222736] hover:bg-blue-600 text-blue-300 hover:text-white rounded text-[10px] font-semibold transition-colors cursor-pointer"
                        >
                          Ask AI
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
