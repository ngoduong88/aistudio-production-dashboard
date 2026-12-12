export interface ModelSheetMapping {
  model: string;
  fullName: string;
  project: 'P26' | 'P27';
  stage: 'MP' | 'EVT' | 'DVT' | 'Pilot' | 'Sustaining';
  sheetName: string;
  dailyYieldCell: string;
  cosmeticCell?: string;
  functionCell?: string;
  cumYieldCell?: string;
  inputCell?: string;
  plusCell?: string;
  minusCell?: string;
  wipCell?: string;
  targetYield: number;
  color: string;
}

export interface LiveModelYieldData extends ModelSheetMapping {
  dailyYield: number | null;
  cosmeticYield: number | null;
  functionYield: number | null;
  yieldCUM: number | null;
  inputQty: number | null;
  plusUnits: number | null;
  minusUnits: number | null;
  wipUnits: number | null;
  rawCells: Record<string, string>;
  status: 'Optimal' | 'Warning' | 'Alert' | 'Locked';
  errorMessage?: string;
}

export interface SpreadsheetLinkConfig {
  p26SpreadsheetUrl: string;
  p27SpreadsheetUrl: string;
  mappings: ModelSheetMapping[];
}

export const DEFAULT_MODEL_MAPPINGS: ModelSheetMapping[] = [
  {
    model: '4CS4',
    fullName: '4CS4 (P26 MP)',
    project: 'P26',
    stage: 'MP',
    sheetName: '4CS4',
    dailyYieldCell: 'BW69',
    cosmeticCell: 'BW67',
    functionCell: 'BW68',
    cumYieldCell: 'BX69',
    targetYield: 98.5,
    color: '#3b82f6',
  },
  {
    model: 'CGY4',
    fullName: 'CGY4 (P26 MP)',
    project: 'P26',
    stage: 'MP',
    sheetName: 'CGY4',
    dailyYieldCell: 'BW71',
    cosmeticCell: 'BW69',
    functionCell: 'BW70',
    cumYieldCell: 'BX71',
    targetYield: 98.5,
    color: '#f59e0b',
  },
  {
    model: 'PKK4',
    fullName: 'PKK4 (P26 MP)',
    project: 'P26',
    stage: 'MP',
    sheetName: 'PKK4',
    dailyYieldCell: 'BW71',
    cosmeticCell: 'BW69',
    functionCell: 'BW70',
    cumYieldCell: 'BX71',
    targetYield: 98.5,
    color: '#a855f7',
  },
  {
    model: 'WGO5',
    fullName: 'WGO5 (P27 EVT)',
    project: 'P27',
    stage: 'EVT',
    sheetName: 'PPT',
    dailyYieldCell: 'V55',
    cumYieldCell: 'L66',
    targetYield: 97.0,
    color: '#10b981',
  },
  {
    model: 'ASK5',
    fullName: 'ASK5 (P27 EVT)',
    project: 'P27',
    stage: 'EVT',
    sheetName: 'PPT',
    dailyYieldCell: 'V60',
    cumYieldCell: 'L70',
    targetYield: 97.0,
    color: '#ec4899',
  },
  {
    model: 'KSH5',
    fullName: 'KSH5 (P27 EVT)',
    project: 'P27',
    stage: 'EVT',
    sheetName: 'PPT',
    dailyYieldCell: 'V65',
    cumYieldCell: 'L75',
    targetYield: 97.0,
    color: '#06b6d4',
  },
];

const CONFIG_STORAGE_KEY = 'fih_gsheet_yield_config_v1';

export function extractSpreadsheetId(urlOrId: string): string | null {
  const trimmed = (urlOrId || '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/i);
  if (match) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function loadSpreadsheetConfig(): SpreadsheetLinkConfig {
  let base: SpreadsheetLinkConfig = {
    p26SpreadsheetUrl: '',
    p27SpreadsheetUrl: '',
    mappings: DEFAULT_MODEL_MAPPINGS,
  };

  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        base = {
          p26SpreadsheetUrl: parsed.p26SpreadsheetUrl || '',
          p27SpreadsheetUrl: parsed.p27SpreadsheetUrl || '',
          mappings: Array.isArray(parsed.mappings) && parsed.mappings.length > 0
            ? parsed.mappings
            : DEFAULT_MODEL_MAPPINGS,
        };
      }

      // Allow URL query parameters (?p26=...&p27=...) to populate workbook links cleanly
      const params = new URLSearchParams(window.location.search);
      const p26Param = params.get('p26');
      const p27Param = params.get('p27');
      if (p26Param) base.p26SpreadsheetUrl = p26Param;
      if (p27Param) base.p27SpreadsheetUrl = p27Param;
    } catch {
      // Ignore invalid local config
    }
  }

  return base;
}

export function saveSpreadsheetConfig(config: SpreadsheetLinkConfig) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  }
}

export function parseSheetPercent(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (cleaned.endsWith('%')) {
    const num = parseFloat(cleaned.slice(0, -1));
    return Number.isFinite(num) ? Number(num.toFixed(2)) : null;
  }
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num)) return null;
  // If spreadsheet returns decimal ratio like 0.9869
  if (num > 0 && num <= 1.05) {
    return Number((num * 100).toFixed(2));
  }
  return Number(num.toFixed(2));
}

export function parseSheetInteger(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.round(num) : null;
}

export class SheetsApiError extends Error {
  status: number;
  code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'BAD_REQUEST' | 'UNKNOWN';

  constructor(
    message: string,
    status: number,
    code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'BAD_REQUEST' | 'UNKNOWN'
  ) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
}

// In-memory metadata cache per spreadsheetId to avoid redundant metadata round-trips on Sync Now
const metadataCache = new Map<string, { meta: SpreadsheetMetadata; fetchedAt: number }>();
const METADATA_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function clearSpreadsheetMetadataCache(spreadsheetId?: string) {
  if (spreadsheetId) {
    metadataCache.delete(spreadsheetId);
  } else {
    metadataCache.clear();
  }
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string,
  forceRefresh = false
): Promise<SpreadsheetMetadata> {
  if (!forceRefresh) {
    const cached = metadataCache.get(spreadsheetId);
    if (cached && Date.now() - cached.fetchedAt < METADATA_TTL_MS) {
      return cached.meta;
    }
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties.title`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    metadataCache.delete(spreadsheetId);
    throw new SheetsApiError(
      'Google session expired. Please authorize Google Sheets again.',
      401,
      'UNAUTHORIZED'
    );
  }
  if (res.status === 403) {
    metadataCache.delete(spreadsheetId);
    throw new SheetsApiError(
      'Access Denied (403): Your Google account does not have permission to view this spreadsheet.',
      403,
      'FORBIDDEN'
    );
  }
  if (res.status === 404) {
    metadataCache.delete(spreadsheetId);
    throw new SheetsApiError(
      'Spreadsheet not found (404). Please verify the Google Sheets URL.',
      404,
      'NOT_FOUND'
    );
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new SheetsApiError(
      errBody?.error?.message || `Google Sheets API error (${res.status})`,
      res.status,
      'UNKNOWN'
    );
  }

  const data = await res.json();
  const sheetTitles = (data.sheets || [])
    .map((s: any) => s?.properties?.title)
    .filter((t: any): t is string => typeof t === 'string');

  const meta: SpreadsheetMetadata = {
    spreadsheetId,
    title: data?.properties?.title || 'Google Spreadsheet',
    sheetTitles,
  };
  metadataCache.set(spreadsheetId, { meta, fetchedAt: Date.now() });
  return meta;
}

function resolveTabName(requestedTab: string, availableTabs: string[]): string {
  if (availableTabs.includes(requestedTab)) return requestedTab;
  const lowerReq = requestedTab.toLowerCase();
  const ciExact = availableTabs.find((t) => t.toLowerCase() === lowerReq);
  if (ciExact) return ciExact;
  const partial = availableTabs.find((t) => t.toLowerCase().includes(lowerReq));
  if (partial) return partial;
  return availableTabs[0] || requestedTab;
}

function formatA1Range(sheetName: string, cellRef: string): string {
  const escaped = sheetName.replace(/'/g, "''");
  return `'${escaped}'!${cellRef.trim().toUpperCase()}`;
}

export interface WorkbookSyncResult {
  spreadsheetId: string;
  spreadsheetTitle: string;
  availableTabs: string[];
  cellValues: Record<string, string>; // key: "<model>:<cellRef>"
  syncLatencyMs: number;
}

export async function syncModelsFromWorkbook(
  spreadsheetId: string,
  models: ModelSheetMapping[],
  accessToken: string,
  forceRefreshMetadata = false
): Promise<WorkbookSyncResult> {
  const startTime = performance.now();
  const metadata = await fetchSpreadsheetMetadata(spreadsheetId, accessToken, forceRefreshMetadata);

  const uniqueRanges = new Map<string, string>(); // a1Range -> a1Range
  const keyToRange: Array<{ key: string; a1Range: string }> = [];

  for (const m of models) {
    const resolvedTab = resolveTabName(m.sheetName, metadata.sheetTitles);
    const cells = [
      m.dailyYieldCell,
      m.cosmeticCell,
      m.functionCell,
      m.cumYieldCell,
      m.inputCell,
      m.plusCell,
      m.minusCell,
      m.wipCell,
    ].filter((c): c is string => Boolean(c && c.trim()));

    for (const cellRef of cells) {
      const cleanCell = cellRef.trim().toUpperCase();
      const a1Range = formatA1Range(resolvedTab, cleanCell);
      uniqueRanges.set(a1Range, a1Range);
      keyToRange.push({
        key: `${m.model}:${cleanCell}`,
        a1Range,
      });
    }
  }

  const distinctRanges = Array.from(uniqueRanges.keys());
  if (distinctRanges.length === 0) {
    return {
      spreadsheetId,
      spreadsheetTitle: metadata.title,
      availableTabs: metadata.sheetTitles,
      cellValues: {},
      syncLatencyMs: Math.round(performance.now() - startTime),
    };
  }

  const params = new URLSearchParams();
  distinctRanges.forEach((r) => params.append('ranges', r));
  params.set('valueRenderOption', 'FORMATTED_VALUE');

  const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchGet?${params.toString()}`;

  const res = await fetch(batchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    metadataCache.delete(spreadsheetId);
    throw new SheetsApiError(
      'Google session expired. Please authorize Google Sheets again.',
      401,
      'UNAUTHORIZED'
    );
  }
  if (res.status === 403) {
    metadataCache.delete(spreadsheetId);
    throw new SheetsApiError(
      'Access Denied (403): Your Google account does not have permission to read this spreadsheet.',
      403,
      'FORBIDDEN'
    );
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new SheetsApiError(
      errBody?.error?.message || `Failed to read cell ranges (${res.status})`,
      res.status,
      'BAD_REQUEST'
    );
  }

  const batchData = await res.json();
  const valueRanges: any[] = batchData.valueRanges || [];
  const rangeValues = new Map<string, string>();

  distinctRanges.forEach((a1Range, idx) => {
    const vr = valueRanges[idx];
    const val = vr?.values?.[0]?.[0];
    rangeValues.set(a1Range, val !== undefined && val !== null ? String(val) : '');
  });

  const cellValues: Record<string, string> = {};
  keyToRange.forEach(({ key, a1Range }) => {
    cellValues[key] = rangeValues.get(a1Range) ?? '';
  });

  return {
    spreadsheetId,
    spreadsheetTitle: metadata.title,
    availableTabs: metadata.sheetTitles,
    cellValues,
    syncLatencyMs: Math.round(performance.now() - startTime),
  };
}
