import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ProductionRecord,
  ProductionKPIs,
  DashboardTemplate
} from '../types';
import {
  Calendar,
  Download,
  Info,
  Search,
  LayoutDashboard,
  Box,
  Layers,
  Cpu,
  FileSpreadsheet,
  FileText,
  BarChart3,
  Table as TableIcon,
  MessageSquare,
  Bell,
  User,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  Activity,
  Sliders,
  Sparkles,
  Zap,
  Clock,
  Radio,
  Share2,
  Upload,
  LogOut,
  FolderKanban,
  CheckSquare,
  Image,
  LifeBuoy,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  AlertTriangle,
  ClipboardList
} from 'lucide-react';

import { CelestialWidgetsPage } from './celestial/CelestialWidgetsPage';
import { CelestialLinesPage } from './celestial/CelestialLinesPage';
import { CelestialChartsPage } from './celestial/CelestialChartsPage';
import { CelestialCalendarPage } from './celestial/CelestialCalendarPage';
import { CelestialKanbanPage } from './celestial/CelestialKanbanPage';
import { CelestialGalleryPage } from './celestial/CelestialGalleryPage';
import { CelestialTicketsPage } from './celestial/CelestialTicketsPage';
import { CelestialEmployeePage } from './celestial/CelestialEmployeePage';
import { CelestialDocumentationPage } from './celestial/CelestialDocumentationPage';
import { CelestialTablesPage } from './celestial/CelestialTablesPage';
import { CelestialSmartFactoryDashboard, SyncStatus } from './celestial/CelestialSmartFactoryDashboard';
import { CelestialAdminPage } from './celestial/CelestialAdminPage';
import { LiveSummarySidebarPanel } from './celestial/LiveSummarySidebarPanel';
import { useWebhookSummaries } from '../services/webhookSummaryService';
import {
  LiveModelYieldData,
  ModelSheetMapping,
  SheetsApiError,
  SpreadsheetLinkConfig,
  SpreadsheetMetadata,
  extractSpreadsheetId,
  loadSpreadsheetConfig,
  parseSheetInteger,
  parseSheetPercent,
  saveSpreadsheetConfig,
  syncModelsFromWorkbook,
} from '../services/googleSheetsService';

import type { User as FirebaseUser } from 'firebase/auth';

const ADMIN_EMAIL = 'duongnv2@fih-foxconn.com';

function buildLockedModels(mappings: ModelSheetMapping[], errorMessage?: string): LiveModelYieldData[] {
  return mappings.map((m) => ({
    ...m,
    dailyYield: null,
    cosmeticYield: null,
    functionYield: null,
    yieldCUM: null,
    inputQty: null,
    plusUnits: null,
    minusUnits: null,
    wipUnits: null,
    rawCells: {},
    status: 'Locked',
    errorMessage,
  }));
}

export type CelestialPage =
  | 'dashboard'
  | 'widgets'
  | 'smt_lines'
  | 'charts'
  | 'tables'
  | 'calendar'
  | 'kanban'
  | 'gallery'
  | 'tickets'
  | 'employee'
  | 'docs'
  | 'admin';

interface CelestialProductionDashboardProps {
  records: ProductionRecord[];
  kpis: ProductionKPIs;
  onOpenChat: () => void;
  onOpenUpload: () => void;
  onOpenShare: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  authenticatedUser: string | null;
  onSignOut: () => void;
  onChangeTemplate: (t: DashboardTemplate) => void;
  onUpdateRecords?: (records: ProductionRecord[]) => void;
  googleUser?: FirebaseUser | null;
  googleAccessToken?: string | null;
  onGoogleSignIn?: (
    forceAccountSelect?: boolean
  ) => Promise<{ user: FirebaseUser; accessToken: string } | null>;
}

export const CelestialProductionDashboard: React.FC<CelestialProductionDashboardProps> = ({
  records,
  kpis,
  onOpenChat,
  onOpenUpload,
  onOpenShare,
  onExportExcel,
  onExportCsv,
  onSignOut,
  onChangeTemplate,
  onUpdateRecords,
  googleUser = null,
  googleAccessToken = null,
  onGoogleSignIn,
}) => {
  const [currentPage, setCurrentPage] = useState<CelestialPage>('dashboard');
  const [activeNavTab, setActiveNavTab] = useState<'calendar' | 'statistic' | 'employee' | 'help' | 'admin'>('statistic');
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [ecomRange, setEcomRange] = useState<'day' | 'week' | 'month'>('month');
  const [salesRange, setSalesRange] = useState<'month' | 'shift'>('month');
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [selectedDateRange, setSelectedDateRange] = useState('Last 7 days');
  const [selectedLineDetail, setSelectedLineDetail] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('fih_sidebar_open');
    return saved === null ? true : saved === 'true';
  });
  const [isDashMenuExpanded, setIsDashMenuExpanded] = useState(true);

  const {
    summaries: webhookSummaries,
    latestLineDown,
    latestMil,
    latestSummary,
    wsStatus,
    lastArrivedId,
    unreadCount,
    markRead,
    triggerTestWebhook,
    clearSummaries,
  } = useWebhookSummaries();

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('fih_sidebar_open', String(next));
      }
      if (next) {
        markRead();
      }
      return next;
    });
  }, [markRead]);

  useEffect(() => {
    if (isSidebarOpen && unreadCount > 0) {
      markRead();
    }
  }, [isSidebarOpen, unreadCount, markRead]);

  // Derive identity & Admin access strictly from the live Google Sign-In account
  const signedInGoogleEmail = googleUser?.email?.trim().toLowerCase() || '';
  const isAdminUser = signedInGoogleEmail === ADMIN_EMAIL;
  const displayUserName = googleUser?.displayName || googleUser?.email || 'Not Signed In';
  const displayUserEmail = googleUser?.email || 'Sign in with Google';
  const userInitials = useMemo(() => {
    const src = (googleUser?.displayName || googleUser?.email || 'G').trim();
    const parts = src.split(/[\s@._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return src.slice(0, 2).toUpperCase();
  }, [googleUser]);

  // If user switches to a non-admin Google account while viewing Admin, redirect cleanly
  useEffect(() => {
    if (currentPage === 'admin' && !isAdminUser) {
      setCurrentPage('dashboard');
      setActiveNavTab('statistic');
    }
  }, [currentPage, isAdminUser]);

  // Shared Google Sheets config & live sync state
  const [sheetConfig, setSheetConfig] = useState<SpreadsheetLinkConfig>(() => loadSpreadsheetConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    googleAccessToken ? 'needs_sheet_links' : 'needs_google_auth'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncLatencyMs, setSyncLatencyMs] = useState<number | null>(null);
  const [workbookMeta, setWorkbookMeta] = useState<{
    p26?: SpreadsheetMetadata;
    p27?: SpreadsheetMetadata;
  }>({});
  const [liveModels, setLiveModels] = useState<LiveModelYieldData[]>(() =>
    buildLockedModels(loadSpreadsheetConfig().mappings)
  );

  const p26Id = useMemo(
    () => extractSpreadsheetId(sheetConfig.p26SpreadsheetUrl),
    [sheetConfig.p26SpreadsheetUrl]
  );
  const p27Id = useMemo(
    () => extractSpreadsheetId(sheetConfig.p27SpreadsheetUrl),
    [sheetConfig.p27SpreadsheetUrl]
  );

  const performLiveSync = useCallback(async () => {
    if (!googleAccessToken) {
      setLiveModels(buildLockedModels(sheetConfig.mappings, 'Google Sign-In required'));
      setWorkbookMeta({});
      setSyncStatus('needs_google_auth');
      setSyncError(null);
      return;
    }

    if (!p26Id && !p27Id) {
      setLiveModels(buildLockedModels(sheetConfig.mappings, 'Spreadsheet URL not configured'));
      setWorkbookMeta({});
      setSyncStatus('needs_sheet_links');
      setSyncError(null);
      return;
    }

    setSyncStatus('syncing');
    setSyncError(null);

    const nextModels: LiveModelYieldData[] = buildLockedModels(sheetConfig.mappings);
    const nextMeta: { p26?: SpreadsheetMetadata; p27?: SpreadsheetMetadata } = {};
    let anySuccess = false;
    let accessDeniedError: string | null = null;
    let unauthorizedError: string | null = null;
    let otherError: string | null = null;

    let maxLatencyMs = 0;

    const syncProject = async (project: 'P26' | 'P27', spreadsheetId: string | null) => {
      const projectMappings = sheetConfig.mappings.filter((m) => m.project === project);
      if (!spreadsheetId) {
        projectMappings.forEach((m) => {
          const idx = nextModels.findIndex((item) => item.model === m.model);
          if (idx >= 0) {
            nextModels[idx] = {
              ...nextModels[idx],
              status: 'Locked',
              errorMessage: `${project} Google Sheet link not set`,
            };
          }
        });
        return;
      }

      try {
        const result = await syncModelsFromWorkbook(spreadsheetId, projectMappings, googleAccessToken);
        maxLatencyMs = Math.max(maxLatencyMs, result.syncLatencyMs);
        if (project === 'P26') {
          nextMeta.p26 = {
            spreadsheetId: result.spreadsheetId,
            title: result.spreadsheetTitle,
            sheetTitles: result.availableTabs,
          };
        } else {
          nextMeta.p27 = {
            spreadsheetId: result.spreadsheetId,
            title: result.spreadsheetTitle,
            sheetTitles: result.availableTabs,
          };
        }

        anySuccess = true;

        for (const m of projectMappings) {
          const getRaw = (cellRef?: string) => {
            if (!cellRef || !cellRef.trim()) return '';
            return result.cellValues[`${m.model}:${cellRef.trim().toUpperCase()}`] || '';
          };

          const rawDaily = getRaw(m.dailyYieldCell);
          const rawCos = getRaw(m.cosmeticCell);
          const rawFunc = getRaw(m.functionCell);
          const rawCum = getRaw(m.cumYieldCell);
          const rawInput = getRaw(m.inputCell);
          const rawPlus = getRaw(m.plusCell);
          const rawMinus = getRaw(m.minusCell);
          const rawWip = getRaw(m.wipCell);

          const dailyYield = parseSheetPercent(rawDaily);
          const cosmeticYield = parseSheetPercent(rawCos);
          const functionYield = parseSheetPercent(rawFunc);
          const yieldCUM = parseSheetPercent(rawCum);
          const inputQty = parseSheetInteger(rawInput);
          const plusUnits = parseSheetInteger(rawPlus);
          const minusUnits = parseSheetInteger(rawMinus);
          const wipUnits = parseSheetInteger(rawWip);

          let status: LiveModelYieldData['status'] = 'Optimal';
          if (dailyYield === null) {
            status = 'Warning';
          } else if (dailyYield < m.targetYield - 1.0) {
            status = 'Alert';
          } else if (dailyYield < m.targetYield) {
            status = 'Warning';
          }

          const rawCells: Record<string, string> = {};
          if (m.dailyYieldCell) rawCells[m.dailyYieldCell.toUpperCase()] = rawDaily;
          if (m.cosmeticCell) rawCells[m.cosmeticCell.toUpperCase()] = rawCos;
          if (m.functionCell) rawCells[m.functionCell.toUpperCase()] = rawFunc;
          if (m.cumYieldCell) rawCells[m.cumYieldCell.toUpperCase()] = rawCum;
          if (m.inputCell) rawCells[m.inputCell.toUpperCase()] = rawInput;
          if (m.plusCell) rawCells[m.plusCell.toUpperCase()] = rawPlus;
          if (m.minusCell) rawCells[m.minusCell.toUpperCase()] = rawMinus;
          if (m.wipCell) rawCells[m.wipCell.toUpperCase()] = rawWip;

          const idx = nextModels.findIndex((item) => item.model === m.model);
          if (idx >= 0) {
            nextModels[idx] = {
              ...m,
              dailyYield,
              cosmeticYield,
              functionYield,
              yieldCUM,
              inputQty,
              plusUnits,
              minusUnits,
              wipUnits,
              rawCells,
              status,
            };
          }
        }
      } catch (err: any) {
        const msg = err?.message || `Failed to sync ${project} workbook.`;
        if (err instanceof SheetsApiError) {
          if (err.code === 'UNAUTHORIZED') {
            unauthorizedError = msg;
          } else if (err.code === 'FORBIDDEN') {
            accessDeniedError = msg;
          } else {
            otherError = msg;
          }
        } else {
          otherError = msg;
        }

        projectMappings.forEach((m) => {
          const idx = nextModels.findIndex((item) => item.model === m.model);
          if (idx >= 0) {
            nextModels[idx] = {
              ...nextModels[idx],
              status: 'Locked',
              errorMessage: msg,
            };
          }
        });
      }
    };

    await Promise.all([syncProject('P26', p26Id), syncProject('P27', p27Id)]);

    setWorkbookMeta(nextMeta);
    setLiveModels(nextModels);

    if (unauthorizedError) {
      setSyncStatus('needs_google_auth');
      setSyncError(unauthorizedError);
      return;
    }

    if (accessDeniedError && !anySuccess) {
      setSyncStatus('access_denied');
      setSyncError(accessDeniedError);
      return;
    }

    if (otherError && !anySuccess) {
      setSyncStatus('error');
      setSyncError(otherError);
      return;
    }

    if (accessDeniedError || otherError) {
      setSyncError(accessDeniedError || otherError);
    }

    if (anySuccess) {
      setSyncStatus('synced');
      setSyncLatencyMs(maxLatencyMs);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }
  }, [googleAccessToken, p26Id, p27Id, sheetConfig.mappings]);

  useEffect(() => {
    void performLiveSync();
  }, [performLiveSync]);

  const handleSaveSheetConfig = (nextConfig: SpreadsheetLinkConfig) => {
    saveSpreadsheetConfig(nextConfig);
    setSheetConfig(nextConfig);
  };

  // Compute live data mapped to template sections
  const linesSummary = useMemo(() => {
    const map = new Map<string, {
      lineId: string;
      lineName: string;
      station: string;
      totalTarget: number;
      totalActual: number;
      totalPassed: number;
      totalDefects: number;
      yieldRate: number;
      downtimeMin: number;
      status: string;
      shift: string;
    }>();

    records.forEach((r) => {
      const existing = map.get(r.lineId) || {
        lineId: r.lineId,
        lineName: r.lineName,
        station: r.station,
        totalTarget: 0,
        totalActual: 0,
        totalPassed: 0,
        totalDefects: 0,
        yieldRate: 0,
        downtimeMin: 0,
        status: r.status,
        shift: r.shift,
      };

      existing.totalTarget += r.targetUnits;
      existing.totalActual += r.actualUnits;
      existing.totalPassed += r.passedUnits;
      existing.totalDefects += r.defectUnits;
      existing.downtimeMin += r.downtimeMinutes;
      existing.yieldRate = existing.totalActual > 0
        ? Number(((existing.totalPassed / existing.totalActual) * 100).toFixed(1))
        : 100;
      map.set(r.lineId, existing);
    });

    return Array.from(map.values());
  }, [records]);

  // Filtered lines based on sidebar search
  const filteredLines = useMemo(() => {
    if (!sidebarSearch.trim()) return linesSummary;
    const q = sidebarSearch.toLowerCase();
    return linesSummary.filter(l =>
      l.lineId.toLowerCase().includes(q) ||
      l.lineName.toLowerCase().includes(q) ||
      l.station.toLowerCase().includes(q)
    );
  }, [linesSummary, sidebarSearch]);

  const scoreYield = Math.round(kpis.fleetYieldRate || 75);

  return (
    <div className="min-h-screen bg-[#13151b] text-slate-200 font-sans selection:bg-[#e11d48] selection:text-white flex flex-col antialiased">
      {/* 1. TOP NAVIGATION BAR */}
      <header className="h-16 bg-[#181a22] border-b border-[#242735] px-4 sm:px-6 flex items-center justify-between z-30 sticky top-0 shadow-md">
        {/* Left: Sidebar Show/Hide Toggle + Brand */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleSidebar}
            className="relative p-2 rounded-lg bg-[#20232e] hover:bg-[#2a2e3d] border border-[#2e3242] text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={isSidebarOpen ? 'Hide Left Panel' : 'Show Left Panel & Summaries'}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
            {!isSidebarOpen && unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center animate-bounce">
                {unreadCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#e11d48] to-[#f43f5e] flex items-center justify-center text-white shadow-md shadow-[#e11d48]/30">
              <Sparkles className="w-4 h-4 fill-white" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
              <span>FIH</span>
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 font-normal">Fushan</span>
            </span>
          </div>

          {/* Center Nav tabs with vibrant magenta highlight */}
          <nav className="hidden lg:flex items-center gap-8 pl-8 text-xs font-semibold text-slate-400">
            <button
              type="button"
              onClick={() => { setActiveNavTab('calendar'); setCurrentPage('calendar'); }}
              className={`hover:text-white transition-colors cursor-pointer pb-5 pt-5 relative ${
                activeNavTab === 'calendar' ? 'text-white' : ''
              }`}
            >
              Calendar
              {activeNavTab === 'calendar' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#e11d48]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => { setActiveNavTab('statistic'); setCurrentPage('dashboard'); }}
              className={`hover:text-white transition-colors cursor-pointer pb-5 pt-5 relative ${
                activeNavTab === 'statistic' ? 'text-white font-bold' : ''
              }`}
            >
              Statistic
              {activeNavTab === 'statistic' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#e11d48]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => { setActiveNavTab('employee'); setCurrentPage('employee'); }}
              className={`hover:text-white transition-colors cursor-pointer pb-5 pt-5 relative ${
                activeNavTab === 'employee' ? 'text-white' : ''
              }`}
            >
              Employee
              {activeNavTab === 'employee' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#e11d48]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => { setActiveNavTab('help'); setCurrentPage('docs'); }}
              className={`hover:text-white transition-colors cursor-pointer pb-5 pt-5 relative ${
                activeNavTab === 'help' ? 'text-white' : ''
              }`}
            >
              Help
              {activeNavTab === 'help' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#e11d48]" />
              )}
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => { setActiveNavTab('admin'); setCurrentPage('admin'); }}
                className={`hover:text-white transition-colors cursor-pointer pb-5 pt-5 relative flex items-center gap-1.5 ${
                  activeNavTab === 'admin' ? 'text-white font-bold' : ''
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-rose-400" />
                <span>Admin</span>
                {activeNavTab === 'admin' && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#e11d48]" />
                )}
              </button>
            )}
          </nav>
        </div>

        {/* Right Utility Icons & Profile */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Chat Icon with Green Badge */}
          <button
            type="button"
            onClick={onOpenChat}
            className="relative p-2 text-slate-400 hover:text-white hover:bg-[#20232e] rounded-lg transition-colors cursor-pointer"
            title="Ask Copilot AI"
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-[9px] font-bold text-slate-950 flex items-center justify-center">
              2
            </span>
          </button>

          {/* Google Sheets OAuth Quick Status / Switcher */}
          {onGoogleSignIn && (
            <button
              type="button"
              onClick={() => void onGoogleSignIn(Boolean(googleAccessToken))}
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                googleAccessToken
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
              }`}
              title={
                googleAccessToken
                  ? `Connected to Google Sheets as ${googleUser?.email || 'Google Account'} (Click to switch account)`
                  : `Authorize Google Sheets API as ${googleUser?.email || 'Google Account'}`
              }
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="max-w-[140px] truncate">
                {googleAccessToken ? googleUser?.email || 'Sheets Connected' : 'Connect Google Sheets'}
              </span>
            </button>
          )}

          {/* Bell Icon with Red Badge */}
          <button
            type="button"
            onClick={() => setCurrentPage('tickets')}
            className="relative p-2 text-slate-400 hover:text-white hover:bg-[#20232e] rounded-lg transition-colors cursor-pointer"
            title="Line Alarms & Trouble Tickets"
          >
            <Bell className="w-4 h-4 text-rose-400" />
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#e11d48] text-[9px] font-bold text-white flex items-center justify-center">
              2
            </span>
          </button>

          {/* Template Switcher Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTemplateMenu(!showTemplateMenu)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#20232e] hover:bg-[#282c3a] border border-[#2e3242] rounded-lg text-slate-300 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-blue-400" />
              <span>Templates</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showTemplateMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-[#1a1d26] border border-[#2e3242] rounded-xl shadow-2xl py-1 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => { onChangeTemplate('celestial_dark'); setShowTemplateMenu(false); }}
                  className="w-full text-left px-3 py-2 text-white bg-blue-600/20 font-semibold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Dark (Current)</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onChangeTemplate('simple_charts'); setShowTemplateMenu(false); }}
                  className="w-full text-left px-3 py-2 text-slate-300 hover:bg-[#242735] flex items-center gap-2"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Simple Minimal Charts</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onChangeTemplate('shop_floor'); setShowTemplateMenu(false); }}
                  className="w-full text-left px-3 py-2 text-slate-300 hover:bg-[#242735] flex items-center gap-2"
                >
                  <Radio className="w-3.5 h-3.5 text-slate-400" />
                  <span>Shop Floor Big Screen</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onChangeTemplate('full_table'); setShowTemplateMenu(false); }}
                  className="w-full text-left px-3 py-2 text-slate-300 hover:bg-[#242735] flex items-center gap-2"
                >
                  <TableIcon className="w-3.5 h-3.5 text-slate-400" />
                  <span>Full MES Telemetry Grid</span>
                </button>
              </div>
            )}
          </div>

          {/* Share Button */}
          <button
            type="button"
            onClick={onOpenShare}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#20232e] hover:bg-[#282c3a] border border-[#2e3242] rounded-lg text-slate-300 transition-colors cursor-pointer"
            title="Share Dashboard"
          >
            <Share2 className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden md:inline">Share</span>
          </button>

          {/* User Profile Pill (Strictly from Signed-In Google Account) */}
          <div className="flex items-center gap-2 pl-2 border-l border-[#242735]">
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={displayUserName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full border border-slate-600 object-cover"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-xs font-bold text-white uppercase">
                {userInitials}
              </div>
            )}
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-semibold text-white leading-tight max-w-[180px] truncate">
                {displayUserEmail}
              </span>
              <span className="text-[10px] text-slate-400">
                {isAdminUser ? 'Admin · Sheets Owner' : 'Google Account Viewer'}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. BODY LAYOUT: COLLAPSIBLE LEFT SIDEBAR + MAIN CONTENT */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile backdrop when sidebar is open */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-20 md:hidden"
            onClick={toggleSidebar}
          />
        )}

        {/* COLLAPSIBLE LEFT SIDEBAR (Navigation + Live Apps Script Summaries) */}
        {isSidebarOpen && (
          <aside className="fixed md:static inset-y-16 left-0 z-20 w-80 bg-[#181a22] border-r border-[#242735] flex flex-col shrink-0 overflow-y-auto shadow-2xl md:shadow-none">
            {/* User Status Card (Strictly from Signed-In Google Account) */}
            <div className="p-3.5 border-b border-[#242735]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    {googleUser?.photoURL ? (
                      <img
                        src={googleUser.photoURL}
                        alt={displayUserName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full border-2 border-[#242735] object-cover shadow-inner"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-slate-600 to-slate-800 border-2 border-[#242735] flex items-center justify-center text-xs font-bold text-white shadow-inner">
                        {userInitials}
                      </div>
                    )}
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[#181a22]" />
                  </div>
                  <div className="overflow-hidden">
                    <h4 className="text-xs font-bold text-white truncate" title={displayUserEmail}>
                      {displayUserEmail}
                    </h4>
                    <p className="text-[10px] text-slate-400 truncate">
                      {googleUser?.displayName || (isAdminUser ? 'Admin Account' : 'Signed in via Google')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#242735]"
                  title="Close Sidebar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search Box */}
              <div className="mt-2.5 relative">
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Type to search..."
                  className="w-full bg-[#13151b] border border-[#242735] rounded-md px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 pr-7"
                />
                <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-2 pointer-events-none" />
              </div>
            </div>

            {/* Menu + Live Summary Feed */}
            <div className="p-3 space-y-4 text-xs text-slate-400">
              {/* Collapsible Compact Dash Menu */}
              <div>
                <button
                  type="button"
                  onClick={() => setIsDashMenuExpanded((v) => !v)}
                  className="w-full flex items-center justify-between px-1 mb-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 hover:text-white cursor-pointer"
                >
                  <span>Dash menu</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      isDashMenuExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isDashMenuExpanded && (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setCurrentPage('dashboard')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'dashboard'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <LayoutDashboard className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'dashboard' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Dashboard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('widgets')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'widgets'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <Cpu className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'widgets' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Widgets</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('smt_lines')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'smt_lines'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <Box className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'smt_lines' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">SMT Lines</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('charts')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'charts'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <BarChart3 className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'charts' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Charts & OEE</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('tables')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'tables'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileSpreadsheet className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'tables' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Sheet Grid</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('calendar')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'calendar'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <Calendar className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'calendar' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Calendar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('kanban')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'kanban'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <FolderKanban className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'kanban' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Kanban</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentPage('tickets')}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'tickets'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <CheckSquare className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'tickets' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Tickets</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenChat}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold hover:bg-[#1f222e] hover:text-white transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-purple-400" />
                      <span className="truncate text-[11px]">AI Copilot</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setActiveNavTab('help'); setCurrentPage('docs'); }}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        currentPage === 'docs'
                          ? 'bg-[#242838] text-white shadow-xs'
                          : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileText className={`w-3.5 h-3.5 shrink-0 ${currentPage === 'docs' ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate text-[11px]">Docs</span>
                    </button>

                    {isAdminUser && (
                      <button
                        type="button"
                        onClick={() => { setActiveNavTab('admin'); setCurrentPage('admin'); }}
                        className={`col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                          currentPage === 'admin'
                            ? 'bg-[#242838] text-white shadow-xs'
                            : 'hover:bg-[#1f222e] text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Sliders className="w-3.5 h-3.5 text-rose-400" />
                          <span className="text-[11px]">Admin · Sheets & Webhook</span>
                        </div>
                        <span className="px-1.5 py-0.5 text-[8px] font-bold rounded-sm bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase">
                          Admin
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* LIVE APPS SCRIPT SUMMARY FRAME (Line Down + MIL) */}
              <LiveSummarySidebarPanel
                summaries={webhookSummaries}
                latestLineDown={latestLineDown}
                latestMil={latestMil}
                wsStatus={wsStatus}
                lastArrivedId={lastArrivedId}
                isAdminUser={isAdminUser}
                onOpenAdminWebhook={() => {
                  setActiveNavTab('admin');
                  setCurrentPage('admin');
                }}
                onAskCopilot={onOpenChat}
              />

              {/* Category Section at bottom */}
              <div className="pt-2 border-t border-[#242735]">
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 px-1 mb-2">
                  Category
                </p>
                <div className="space-y-1.5 px-1 text-[11px]">
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className="w-2 h-2 rounded-xs bg-[#e11d48]" />
                    <span>#SMT_SurfaceMount</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className="w-2 h-2 rounded-xs bg-[#10b981]" />
                    <span>#DIP_Assembly</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className="w-2 h-2 rounded-xs bg-[#3b82f6]" />
                    <span>#Quality_Audit</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* MAIN DASHBOARD CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Child Pages Router */}
          {currentPage === 'widgets' && (
            <CelestialWidgetsPage
              records={records}
              kpis={kpis}
              onAskCopilot={(q) => onOpenChat()}
            />
          )}

          {currentPage === 'smt_lines' && (
            <CelestialLinesPage
              records={records}
              kpis={kpis}
              onAskCopilot={(q) => onOpenChat()}
            />
          )}

          {currentPage === 'charts' && (
            <CelestialChartsPage
              records={records}
              kpis={kpis}
              onAskCopilot={(q) => onOpenChat()}
              onExportCsv={onExportCsv}
            />
          )}

          {currentPage === 'tables' && (
            <CelestialTablesPage
              records={records}
              onUpdateRecords={onUpdateRecords || (() => {})}
              onExportExcel={onExportExcel}
              onExportCsv={onExportCsv}
              onOpenFileUpload={onOpenUpload}
            />
          )}

          {currentPage === 'calendar' && <CelestialCalendarPage />}

          {currentPage === 'kanban' && <CelestialKanbanPage />}

          {currentPage === 'gallery' && (
            <CelestialGalleryPage onAskCopilot={(q) => onOpenChat()} />
          )}

          {currentPage === 'tickets' && <CelestialTicketsPage />}

          {currentPage === 'employee' && <CelestialEmployeePage />}

          {currentPage === 'docs' && <CelestialDocumentationPage />}

          {currentPage === 'admin' && isAdminUser && (
            <CelestialAdminPage
              googleUser={googleUser}
              googleAccessToken={googleAccessToken}
              onGoogleSignIn={onGoogleSignIn}
              sheetConfig={sheetConfig}
              onSaveConfig={handleSaveSheetConfig}
              onSyncNow={performLiveSync}
              syncing={syncStatus === 'syncing'}
              syncError={syncError}
              lastSyncedAt={lastSyncedAt}
              syncLatencyMs={syncLatencyMs}
              workbookMeta={workbookMeta}
              wsStatus={wsStatus}
              webhookSummaryCount={webhookSummaries.length}
              onTriggerTestWebhook={triggerTestWebhook}
              onClearWebhooks={clearSummaries}
            />
          )}

          {/* Primary Main Dashboard View */}
          {currentPage === 'dashboard' && (
            <CelestialSmartFactoryDashboard
              records={records}
              kpis={kpis}
              onOpenChat={onOpenChat}
              selectedDateRange={selectedDateRange}
              googleUser={googleUser}
              googleAccessToken={googleAccessToken}
              onGoogleSignIn={onGoogleSignIn}
              liveModels={liveModels}
              syncStatus={syncStatus}
              syncError={syncError}
              workbookMeta={workbookMeta}
              lastSyncedAt={lastSyncedAt}
              syncLatencyMs={syncLatencyMs}
              hasLinkedSheets={Boolean(p26Id || p27Id)}
              onSyncNow={performLiveSync}
              isAdminUser={isAdminUser}
              onOpenAdminTab={() => {
                setActiveNavTab('admin');
                setCurrentPage('admin');
              }}
            />
          )}

          {/* ========================================================================= */}
          {/* FOOTER (Matching template bottom text) */}
          {/* ========================================================================= */}
          <footer className="pt-6 pb-2 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-[#242735]">
            <p>
              Copyright © 2026 <strong className="text-rose-500 font-semibold">FIH Foxconn Smart Operations</strong>. All rights reserved.
            </p>
            <p className="flex items-center gap-1">
              <span>Hand-crafted & made with</span>
              <span className="text-rose-500">♥</span>
              <span>for Smart Factory</span>
            </p>
          </footer>
        </main>
      </div>

      {/* Live Incoming Webhook Push Notification Banner */}
      {lastArrivedId && latestSummary && latestSummary.id === lastArrivedId && (
        <div className="fixed bottom-6 left-6 z-40 max-w-sm bg-[#1a1d28] border border-rose-500/60 shadow-2xl shadow-rose-500/20 rounded-xl p-3 flex items-start gap-3 animate-bounce">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0">
            {latestSummary.type === 'line_down' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            ) : (
              <ClipboardList className="w-4 h-4 text-indigo-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase text-rose-300 tracking-wider">
                Live Webhook Received
              </span>
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="text-[10px] font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer"
                >
                  Open Panel
                </button>
              )}
            </div>
            <p className="text-xs font-semibold text-white truncate">{latestSummary.title}</p>
            {latestSummary.bodyLines[0] && (
              <p className="text-[11px] text-slate-400 truncate">{latestSummary.bodyLines[0]}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
