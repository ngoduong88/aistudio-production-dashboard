import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Radio,
  Sparkles,
  Sliders,
  X,
  History,
} from 'lucide-react';
import {
  WebhookSummaryEntry,
  WsConnectionStatus,
} from '../../services/webhookSummaryService';

interface LiveSummarySidebarPanelProps {
  summaries: WebhookSummaryEntry[];
  latestLineDown: WebhookSummaryEntry | null;
  latestMil: WebhookSummaryEntry | null;
  wsStatus: WsConnectionStatus;
  lastArrivedId: string | null;
  isAdminUser: boolean;
  onOpenAdminWebhook?: () => void;
  onAskCopilot?: () => void;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const LiveSummarySidebarPanel: React.FC<LiveSummarySidebarPanelProps> = ({
  summaries,
  latestLineDown,
  latestMil,
  wsStatus,
  lastArrivedId,
  isAdminUser,
  onOpenAdminWebhook,
  onAskCopilot,
}) => {
  const [expandedType, setExpandedType] = useState<'line_down' | 'mil' | 'both'>('both');
  const [modalEntry, setModalEntry] = useState<WebhookSummaryEntry | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const renderSummaryCard = (
    kind: 'line_down' | 'mil',
    entry: WebhookSummaryEntry | null
  ) => {
    const isLineDown = kind === 'line_down';
    const isJustArrived = Boolean(entry && entry.id === lastArrivedId);
    const isExpanded = expandedType === 'both' || expandedType === kind;

    const accentBorder = !entry
      ? 'border-[#242735]'
      : isJustArrived
        ? 'border-rose-400 ring-2 ring-rose-500/40 shadow-lg shadow-rose-500/20'
        : isLineDown
          ? entry.status === 'critical'
            ? 'border-rose-500/40'
            : entry.status === 'resolved'
              ? 'border-emerald-500/40'
              : 'border-amber-500/40'
          : 'border-indigo-500/40';

    const statusBadge = (() => {
      if (!entry) {
        return (
          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px] font-mono">
            Waiting
          </span>
        );
      }
      if (isLineDown) {
        if (entry.pendingCount !== null && entry.pendingCount > 0) {
          return (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[9px] font-bold">
              {entry.pendingCount} Pending
            </span>
          );
        }
        if (entry.pendingCount === 0) {
          return (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold">
              All Resumed
            </span>
          );
        }
        return (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold">
            Updated
          </span>
        );
      }
      if (entry.ongoingIssueCount !== null) {
        return (
          <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[9px] font-bold">
            {entry.ongoingIssueCount} Issues
          </span>
        );
      }
      return (
        <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[9px] font-bold">
          Updated
        </span>
      );
    })();

    const previewLines = entry ? entry.bodyLines.slice(0, 4) : [];

    return (
      <div
        className={`rounded-xl bg-[#13151b] border ${accentBorder} transition-all duration-300 overflow-hidden`}
      >
        {/* Card Header */}
        <div
          onClick={() =>
            setExpandedType((prev) =>
              prev === kind ? 'both' : prev === 'both' ? (isLineDown ? 'mil' : 'line_down') : 'both'
            )
          }
          className="px-2.5 py-2 flex items-center justify-between gap-2 bg-[#1a1d28] cursor-pointer hover:bg-[#202433] transition-colors"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isLineDown ? (
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 ${
                  entry?.status === 'resolved' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              />
            ) : (
              <ClipboardList className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            )}
            <span className="text-[11px] font-bold text-white truncate">
              {isLineDown ? 'Line Down Summary' : 'MIL Summary'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isJustArrived && (
              <span className="px-1 py-0.5 rounded bg-rose-500 text-white text-[8px] font-extrabold uppercase animate-pulse">
                NEW
              </span>
            )}
            {statusBadge}
            {isExpanded ? (
              <ChevronUp className="w-3 h-3 text-slate-500" />
            ) : (
              <ChevronDown className="w-3 h-3 text-slate-500" />
            )}
          </div>
        </div>

        {/* Card Body */}
        {isExpanded && (
          <div className="p-2.5 space-y-2 text-[11px]">
            {!entry ? (
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Listening on webhook for {isLineDown ? 'Line Down' : 'MIL'} report from Apps Script.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                  <span className="truncate font-medium text-slate-300" title={entry.sourceName}>
                    {entry.sourceName}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-slate-500 shrink-0">
                    <Clock className="w-2.5 h-2.5" />
                    {formatRelativeTime(entry.receivedAt)}
                  </span>
                </div>

                {entry.subtitle && (
                  <p className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                    {entry.subtitle}
                  </p>
                )}

                <div className="space-y-1 border-t border-slate-800/80 pt-1.5">
                  {previewLines.map((line, i) => (
                    <p
                      key={i}
                      className="text-[10.5px] text-slate-200 leading-snug line-clamp-2 break-words"
                    >
                      {line}
                    </p>
                  ))}
                  {entry.bodyLines.length > 4 && (
                    <p className="text-[10px] text-slate-500 font-mono">
                      +{entry.bodyLines.length - 4} more lines...
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setModalEntry(entry)}
                    className="text-[10px] font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-2.5 h-2.5" />
                    <span>View full report</span>
                  </button>
                  {onAskCopilot && (
                    <button
                      type="button"
                      onClick={onAskCopilot}
                      className="text-[10px] font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>Ask AI</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pt-3 border-t border-[#242735] space-y-2.5">
      {/* Section Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          <Radio
            className={`w-3.5 h-3.5 ${
              wsStatus === 'live'
                ? 'text-emerald-400 animate-pulse'
                : 'text-amber-400'
            }`}
          />
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-300">
            Chat Group Summaries
          </span>
        </div>
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
            wsStatus === 'live'
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
          }`}
          title="WebSocket real-time webhook status"
        >
          {wsStatus === 'live' ? 'LIVE WS' : 'SYNCING'}
        </span>
      </div>

      {/* 2 Dedicated Summary Cards */}
      <div className="space-y-2">
        {renderSummaryCard('line_down', latestLineDown)}
        {renderSummaryCard('mil', latestMil)}
      </div>

      {/* Webhook History Toggle & Admin Shortcut */}
      <div className="flex items-center justify-between px-1 pt-0.5">
        {summaries.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3 h-3" />
            <span>{showHistory ? 'Hide history' : `History (${summaries.length})`}</span>
          </button>
        ) : (
          <span className="text-[10px] text-slate-500">No webhook pushes yet</span>
        )}

        {isAdminUser && onOpenAdminWebhook && (
          <button
            type="button"
            onClick={onOpenAdminWebhook}
            className="text-[10px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
          >
            <Sliders className="w-2.5 h-2.5" />
            <span>Webhook</span>
          </button>
        )}
      </div>

      {showHistory && summaries.length > 0 && (
        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {summaries.slice(0, 10).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setModalEntry(item)}
              className="w-full text-left px-2 py-1.5 rounded-lg bg-[#13151b] hover:bg-[#1f2330] border border-[#242735] flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <span
                  className={`text-[9px] font-bold uppercase mr-1.5 ${
                    item.type === 'line_down' ? 'text-rose-400' : 'text-indigo-400'
                  }`}
                >
                  {item.type === 'line_down' ? 'DOWN' : 'MIL'}
                </span>
                <span className="text-[10px] text-slate-300 truncate block">{item.title}</span>
              </div>
              <span className="text-[9px] font-mono text-slate-500 shrink-0">
                {formatRelativeTime(item.receivedAt)}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Full Report Modal (Safe JSX text rendering, zero raw HTML) */}
      {modalEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalEntry(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] bg-[#181a24] border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-3 bg-[#1c1f2c]">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      modalEntry.type === 'line_down'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    }`}
                  >
                    {modalEntry.type === 'line_down' ? 'Line Down Summary' : 'MIL Summary'}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {modalEntry.sourceName} · {new Date(modalEntry.receivedAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">
                  {modalEntry.title}
                </h3>
                {modalEntry.subtitle && (
                  <p className="text-xs text-slate-400">{modalEntry.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalEntry(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {modalEntry.sections.length > 0 ? (
                modalEntry.sections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#12141c] border border-slate-800 space-y-2"
                  >
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      {sec.heading.toUpperCase().includes('PENDING') ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      ) : sec.heading.toUpperCase().includes('RESUMED') ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                      )}
                      <span>{sec.heading}</span>
                    </h4>
                    <ul className="space-y-1.5 text-slate-300">
                      {sec.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="leading-relaxed flex items-start gap-2">
                          <span className="text-slate-500 mt-0.5">•</span>
                          <span className="break-words">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              ) : (
                <div className="p-3.5 rounded-xl bg-[#12141c] border border-slate-800 space-y-1.5">
                  {modalEntry.bodyLines.map((line, i) => (
                    <p key={i} className="text-slate-200 leading-relaxed">
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
