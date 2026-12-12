import { useState, useEffect, useCallback, useRef, useMemo } from 'react';

export type WebhookSummaryType = 'line_down' | 'mil';

export interface WebhookSummarySection {
  heading: string;
  bullets: string[];
}

export interface WebhookSummaryEntry {
  id: string;
  type: WebhookSummaryType;
  sourceName: string;
  title: string;
  subtitle: string;
  bodyLines: string[];
  sections: WebhookSummarySection[];
  pendingCount: number | null;
  resumedCount: number | null;
  ongoingIssueCount: number | null;
  status: 'critical' | 'warning' | 'resolved' | 'info';
  receivedAt: string;
  rawFormat: 'google_chat_cards_v2' | 'google_chat_cards' | 'google_chat_text' | 'json';
}

export type WsConnectionStatus = 'connecting' | 'live' | 'reconnecting';

export function useWebhookSummaries() {
  const [summaries, setSummaries] = useState<WebhookSummaryEntry[]>([]);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [lastArrivedId, setLastArrivedId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const highlightTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);

  const triggerArrivalHighlight = useCallback((id: string) => {
    setLastArrivedId(id);
    setUnreadCount((c) => c + 1);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setLastArrivedId(null);
    }, 6000);
  }, []);

  const refreshSummaries = useCallback(async () => {
    try {
      const resp = await fetch('/api/webhook/summaries', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.ok && Array.isArray(data.summaries)) {
        setSummaries(data.summaries);
      }
    } catch {
      // Ignore transient network errors; WS reconnect will resync
    }
  }, []);

  useEffect(() => {
    let unmounted = false;
    let ws: WebSocket | null = null;

    void refreshSummaries();

    const connect = () => {
      if (unmounted || typeof window === 'undefined') return;
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProto}//${window.location.host}/ws/summaries`;

      setWsStatus(reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting');

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (unmounted) return;
        reconnectAttemptRef.current = 0;
        setWsStatus('live');
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
        try {
          const msg = JSON.parse(event.data);
          if (msg?.event === 'summary:init' && Array.isArray(msg.summaries)) {
            setSummaries(msg.summaries);
          } else if (msg?.event === 'summary:received' && msg.summary) {
            const incoming: WebhookSummaryEntry = msg.summary;
            setSummaries((prev) => {
              const filtered = prev.filter((item) => item.id !== incoming.id);
              return [incoming, ...filtered].slice(0, 50);
            });
            triggerArrivalHighlight(incoming.id);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsStatus('reconnecting');
        scheduleReconnect();
      };

      ws.onerror = () => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
      };
    };

    const scheduleReconnect = () => {
      if (unmounted) return;
      const attempt = reconnectAttemptRef.current;
      const delay = Math.min(10000, 1000 * Math.pow(2, attempt));
      reconnectAttemptRef.current = attempt + 1;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      reconnectTimerRef.current = window.setTimeout(() => {
        void refreshSummaries();
        connect();
      }, delay);
    };

    connect();

    return () => {
      unmounted = true;
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [refreshSummaries, triggerArrivalHighlight]);

  const latestLineDown = useMemo(
    () => summaries.find((s) => s.type === 'line_down') || null,
    [summaries]
  );

  const latestMil = useMemo(
    () => summaries.find((s) => s.type === 'mil') || null,
    [summaries]
  );

  const latestSummary = useMemo(() => summaries[0] || null, [summaries]);

  const markRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const triggerTestWebhook = useCallback(async (kind: WebhookSummaryType) => {
    const resp = await fetch('/api/webhook/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    });
    if (!resp.ok) {
      throw new Error(`Test webhook failed (${resp.status})`);
    }
    return resp.json();
  }, []);

  const clearSummaries = useCallback(async () => {
    const resp = await fetch('/api/webhook/summaries', { method: 'DELETE' });
    if (resp.ok) {
      setSummaries([]);
      setUnreadCount(0);
    }
  }, []);

  return {
    summaries,
    latestLineDown,
    latestMil,
    latestSummary,
    wsStatus,
    lastArrivedId,
    unreadCount,
    markRead,
    refreshSummaries,
    triggerTestWebhook,
    clearSummaries,
  };
}
