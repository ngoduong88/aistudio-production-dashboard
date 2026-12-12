import React, { useState, useEffect } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Link2,
  CheckCircle2,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Table2,
  Webhook,
  Play,
  Trash2,
  Radio,
} from 'lucide-react';
import {
  DEFAULT_MODEL_MAPPINGS,
  ModelSheetMapping,
  SpreadsheetLinkConfig,
  SpreadsheetMetadata,
  extractSpreadsheetId,
} from '../../services/googleSheetsService';
import {
  WebhookSummaryType,
  WsConnectionStatus,
} from '../../services/webhookSummaryService';
import { GoogleSignInButton } from '../GoogleSignInButton';

interface CelestialAdminPageProps {
  googleUser: FirebaseUser | null;
  googleAccessToken: string | null;
  onGoogleSignIn?: (
    forceAccountSelect?: boolean
  ) => Promise<{ user: FirebaseUser; accessToken: string } | null>;
  sheetConfig: SpreadsheetLinkConfig;
  onSaveConfig: (nextConfig: SpreadsheetLinkConfig) => void;
  onSyncNow: () => Promise<void>;
  syncing: boolean;
  syncError: string | null;
  lastSyncedAt: string | null;
  syncLatencyMs?: number | null;
  workbookMeta: {
    p26?: SpreadsheetMetadata;
    p27?: SpreadsheetMetadata;
  };
  wsStatus?: WsConnectionStatus;
  webhookSummaryCount?: number;
  onTriggerTestWebhook?: (kind: WebhookSummaryType) => Promise<any>;
  onClearWebhooks?: () => Promise<void>;
}

export const CelestialAdminPage: React.FC<CelestialAdminPageProps> = ({
  googleUser,
  googleAccessToken,
  onGoogleSignIn,
  sheetConfig,
  onSaveConfig,
  onSyncNow,
  syncing,
  syncError,
  lastSyncedAt,
  syncLatencyMs = null,
  workbookMeta,
  wsStatus = 'connecting',
  webhookSummaryCount = 0,
  onTriggerTestWebhook,
  onClearWebhooks,
}) => {
  const [draftConfig, setDraftConfig] = useState<SpreadsheetLinkConfig>(sheetConfig);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [copiedAppsScript, setCopiedAppsScript] = useState(false);
  const [testingKind, setTestingKind] = useState<WebhookSummaryType | null>(null);
  const [webhookNotice, setWebhookNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const webhookEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhook/summary`
      : 'https://<your-app-domain>/api/webhook/summary';

  const appsScriptSnippet = `function pushSummaryToDashboard(chatWebhookPayload, summaryType) {
  var DASHBOARD_WEBHOOK_URL = "${webhookEndpointUrl}";

  // Option A: Pass the exact same payload object you already send to Google Chat (cardsV2 / cards / text)
  // Option B: Pass a clean JSON object { type: "line_down" | "mil", title: "...", text: "..." }
  var body = typeof chatWebhookPayload === "string"
    ? { type: summaryType || "line_down", text: chatWebhookPayload }
    : Object.assign({ type: summaryType }, chatWebhookPayload);

  var res = UrlFetchApp.fetch(DASHBOARD_WEBHOOK_URL, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(body),
    followRedirects: false,
    muteHttpExceptions: true
  });

  var code = res.getResponseCode();
  var text = res.getContentText();
  if (code !== 200 || text.indexOf('"ok":true') === -1) {
    Logger.log("[Dashboard] Push blocked or failed (HTTP " + code + "): " + text.slice(0, 200));
  } else {
    Logger.log("[Dashboard] Real push OK: " + text);
  }
}`;

  useEffect(() => {
    setDraftConfig(sheetConfig);
  }, [sheetConfig]);

  const p26Id = extractSpreadsheetId(draftConfig.p26SpreadsheetUrl);
  const p27Id = extractSpreadsheetId(draftConfig.p27SpreadsheetUrl);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(draftConfig);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResetDefaults = () => {
    setDraftConfig((prev) => ({
      ...prev,
      mappings: DEFAULT_MODEL_MAPPINGS,
    }));
  };

  const handleCopyShareableUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.origin + window.location.pathname);
    if (p26Id) url.searchParams.set('p26', p26Id);
    if (p27Id) url.searchParams.set('p27', p27Id);
    navigator.clipboard.writeText(url.toString());
    setCopiedShareUrl(true);
    setTimeout(() => setCopiedShareUrl(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Admin Header Banner */}
      <div className="bg-[#181a24] border border-slate-700/60 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">
                Admin · Google Sheets File &amp; Cell Mapping
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold">
                Admin Only
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Signed in Google Account:{' '}
              <strong className="text-emerald-400 font-mono">{googleUser?.email || 'Unknown'}</strong>
              {lastSyncedAt && (
                <span className="ml-2 text-slate-500 font-mono">
                  · Last synced {lastSyncedAt}
                  {syncLatencyMs !== null ? ` (${syncLatencyMs} ms batchGet)` : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(p26Id || p27Id) && (
            <button
              type="button"
              onClick={handleCopyShareableUrl}
              className="px-3 py-1.5 rounded-lg bg-[#12141c] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedShareUrl ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-blue-400" />
              )}
              <span>{copiedShareUrl ? 'Copied Share URL' : 'Copy Shareable Link'}</span>
            </button>
          )}

          {googleAccessToken ? (
            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={syncing || (!p26Id && !p27Id)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          ) : (
            onGoogleSignIn && (
              <GoogleSignInButton
                onClick={() => void onGoogleSignIn(false)}
                label="Authorize Google Sheets Token"
                className="py-1.5 px-3 text-xs"
              />
            )
          )}
        </div>
      </div>

      {!googleAccessToken && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            You are signed into the app, but your in-memory Google Sheets API token needs refresh after page reload. Click <strong>Authorize Google Sheets Token</strong> to test &amp; sync your files.
          </span>
        </div>
      )}

      {syncError && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Mapping Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#181a24] border border-slate-700/60 rounded-2xl p-5 shadow-xl space-y-5 text-xs"
      >
        {/* 1. Workbook Links */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Link2 className="w-4 h-4 text-blue-400" />
            <span>1. Google Sheets Workbook Links</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 p-3.5 rounded-xl bg-[#12141c] border border-slate-800">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-200">
                  P26 Workbook URL (4CS4, CGY4, PKK4)
                </label>
                {workbookMeta.p26 ? (
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span className="truncate max-w-[170px]">{workbookMeta.p26.title}</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-slate-500">Tabs: 4CS4, CGY4, PKK4</span>
                )}
              </div>
              <input
                type="text"
                value={draftConfig.p26SpreadsheetUrl}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, p26SpreadsheetUrl: e.target.value }))
                }
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full px-3 py-2 bg-[#181a24] border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono text-[11px]"
              />
              {workbookMeta.p26 && workbookMeta.p26.sheetTitles.length > 0 && (
                <p className="text-[10px] text-slate-400 truncate">
                  Detected tabs:{' '}
                  <span className="text-slate-300 font-mono">
                    {workbookMeta.p26.sheetTitles.join(', ')}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-1.5 p-3.5 rounded-xl bg-[#12141c] border border-slate-800">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-200">
                  P27 Workbook URL (WGO5, ASK5, KSH5)
                </label>
                {workbookMeta.p27 ? (
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span className="truncate max-w-[170px]">{workbookMeta.p27.title}</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-slate-500">Tab: PPT (Optional)</span>
                )}
              </div>
              <input
                type="text"
                value={draftConfig.p27SpreadsheetUrl}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, p27SpreadsheetUrl: e.target.value }))
                }
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full px-3 py-2 bg-[#181a24] border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono text-[11px]"
              />
              {workbookMeta.p27 && workbookMeta.p27.sheetTitles.length > 0 && (
                <p className="text-[10px] text-slate-400 truncate">
                  Detected tabs:{' '}
                  <span className="text-slate-300 font-mono">
                    {workbookMeta.p27.sheetTitles.join(', ')}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 2. Cell Coordinates Mapping Table */}
        <div className="space-y-3 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Table2 className="w-4 h-4 text-purple-400" />
              <span>2. Model Tab &amp; Cell Coordinate Mapping</span>
            </h3>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#12141c]">
            <table className="w-full text-left border-collapse text-[11px] font-mono">
              <thead>
                <tr className="bg-[#1c202e] text-slate-300 border-b border-slate-800">
                  <th className="py-2 px-2.5">Model</th>
                  <th className="py-2 px-2.5">Project</th>
                  <th className="py-2 px-2.5">Tab Name</th>
                  <th className="py-2 px-2.5">Daily FPY</th>
                  <th className="py-2 px-2.5">Cosmetic</th>
                  <th className="py-2 px-2.5">Function</th>
                  <th className="py-2 px-2.5">CUM</th>
                  <th className="py-2 px-2.5">Input</th>
                  <th className="py-2 px-2.5">Pass</th>
                  <th className="py-2 px-2.5">Fail</th>
                  <th className="py-2 px-2.5">WIP</th>
                  <th className="py-2 px-2.5">Target %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {draftConfig.mappings.map((m, idx) => {
                  const updateField = (field: keyof ModelSheetMapping, value: string) => {
                    setDraftConfig((prev) => {
                      const updated = [...prev.mappings];
                      updated[idx] = {
                        ...updated[idx],
                        [field]: field === 'targetYield' ? parseFloat(value) || 0 : value,
                      };
                      return { ...prev, mappings: updated };
                    });
                  };
                  return (
                    <tr key={m.model} className="hover:bg-slate-800/30">
                      <td className="py-1.5 px-2.5 font-bold text-white">{m.model}</td>
                      <td className="py-1.5 px-2.5 text-slate-400">{m.project}</td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.sheetName}
                          onChange={(e) => updateField('sheetName', e.target.value)}
                          className="w-24 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-white"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.dailyYieldCell}
                          onChange={(e) => updateField('dailyYieldCell', e.target.value)}
                          className="w-16 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-blue-300"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.cosmeticCell || ''}
                          onChange={(e) => updateField('cosmeticCell', e.target.value)}
                          placeholder="-"
                          className="w-16 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-emerald-300"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.functionCell || ''}
                          onChange={(e) => updateField('functionCell', e.target.value)}
                          placeholder="-"
                          className="w-16 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-blue-300"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.cumYieldCell || ''}
                          onChange={(e) => updateField('cumYieldCell', e.target.value)}
                          placeholder="-"
                          className="w-16 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-slate-200"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.inputCell || ''}
                          onChange={(e) => updateField('inputCell', e.target.value)}
                          placeholder="-"
                          className="w-14 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-slate-200"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.plusCell || ''}
                          onChange={(e) => updateField('plusCell', e.target.value)}
                          placeholder="-"
                          className="w-14 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-slate-200"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.minusCell || ''}
                          onChange={(e) => updateField('minusCell', e.target.value)}
                          placeholder="-"
                          className="w-14 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-slate-200"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={m.wipCell || ''}
                          onChange={(e) => updateField('wipCell', e.target.value)}
                          placeholder="-"
                          className="w-14 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-amber-300"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.1"
                          value={m.targetYield}
                          onChange={(e) => updateField('targetYield', e.target.value)}
                          className="w-16 px-2 py-1 bg-[#181a24] border border-slate-700 rounded text-slate-200"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <span className="text-[11px] text-slate-400">
            Users opening a shared link will only load yield values if their signed-in Google account has viewer access to the spreadsheet.
          </span>
          <div className="flex items-center gap-3 shrink-0">
            {savedNotice && (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved &amp; Syncing</span>
              </span>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shadow-sm"
            >
              Save &amp; Sync Sheets
            </button>
          </div>
        </div>
      </form>

      {/* 3. Apps Script Incoming Webhook (Real-time Line Down & MIL Summary Push) */}
      <div className="bg-[#181a24] border border-slate-700/60 rounded-2xl p-5 shadow-xl space-y-4 text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Webhook className="w-4 h-4 text-rose-400" />
              <span>3. Google Apps Script Webhook (Real-Time Web Push)</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              Point your Apps Script summary job directly to this URL. Payloads in Google Chat{' '}
              <code className="text-slate-200">cardsV2</code>,{' '}
              <code className="text-slate-200">cards</code>,{' '}
              <code className="text-slate-200">text</code>, or JSON format push live to the left summary panel over WebSocket.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-1 rounded-lg border text-[10px] font-mono flex items-center gap-1.5 ${
                wsStatus === 'live'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <Radio className="w-3 h-3" />
              <span>WS {wsStatus === 'live' ? 'Connected' : 'Syncing'}</span>
            </span>
            <span className="px-2 py-1 rounded-lg bg-[#12141c] border border-slate-800 text-[10px] font-mono text-slate-300">
              {webhookSummaryCount} stored
            </span>
          </div>
        </div>

        {/* Webhook Endpoint Box */}
        <div className="p-3 rounded-xl bg-[#12141c] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
              POST Webhook Endpoint URL
            </span>
            <code className="text-[11px] font-mono text-emerald-300 break-all">
              {webhookEndpointUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(webhookEndpointUrl);
              setCopiedWebhookUrl(true);
              setTimeout(() => setCopiedWebhookUrl(false), 2000);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#1c202e] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedWebhookUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-blue-400" />
            )}
            <span>{copiedWebhookUrl ? 'Copied URL' : 'Copy Webhook URL'}</span>
          </button>
        </div>

        {/* Live Test Push Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {onTriggerTestWebhook && (
              <>
                <button
                  type="button"
                  disabled={testingKind !== null}
                  onClick={async () => {
                    setTestingKind('line_down');
                    setWebhookNotice(null);
                    try {
                      await onTriggerTestWebhook('line_down');
                      setWebhookNotice('Pushed test Line Down Summary live to left panel.');
                    } finally {
                      setTestingKind(null);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {testingKind === 'line_down' ? 'Pushing...' : 'Test Line Down Webhook'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={testingKind !== null}
                  onClick={async () => {
                    setTestingKind('mil');
                    setWebhookNotice(null);
                    try {
                      await onTriggerTestWebhook('mil');
                      setWebhookNotice('Pushed test MIL Summary live to left panel.');
                    } finally {
                      setTestingKind(null);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{testingKind === 'mil' ? 'Pushing...' : 'Test MIL Webhook'}</span>
                </button>
              </>
            )}

            {onClearWebhooks && webhookSummaryCount > 0 && (
              <button
                type="button"
                onClick={() => void onClearWebhooks()}
                className="px-3 py-1.5 rounded-lg bg-[#12141c] hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-300 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Feed</span>
              </button>
            )}
          </div>

          {webhookNotice && (
            <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{webhookNotice}</span>
            </span>
          )}
        </div>

        {/* Apps Script Copyable Snippet */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              Google Apps Script Snippet (add right after sending to Chat Webhook)
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(appsScriptSnippet);
                setCopiedAppsScript(true);
                setTimeout(() => setCopiedAppsScript(false), 2000);
              }}
              className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer font-semibold"
            >
              {copiedAppsScript ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedAppsScript ? 'Copied Script' : 'Copy Apps Script'}</span>
            </button>
          </div>
          <pre className="p-3 rounded-xl bg-[#0e1017] border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {appsScriptSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
};
