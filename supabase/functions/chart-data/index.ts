/**
 * chart-data — Edge Function for chart data serving.
 *
 * Generic data serving endpoint for chart engine. Currently returns mock data
 * for the 5 proof chart schemas. Will be wired to real data sources later.
 *
 * Actions: get (by dataSourceId).
 *
 * Follows auth/index.ts inline pattern: CORS, JWT verification, structured logging.
 *
 * Rule 3: Production-ready (error handling, structured logging).
 * Rule 9: Custom JWT auth (tenant_id from claims).
 * Rule 10: Tenant isolation (tenant_id from JWT).
 */

import { verify } from 'npm:jsonwebtoken';

// ─── Types ───────────────────────────────────────────────────────────────────

interface JwtClaims {
  user_id: string;
  tenant_id: string;
  role: string;
  portal: string;
}

// ─── CORS ────────────────────────────────────────────────────────────────────

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

function corsResponse(): Response {
  return new Response(null, { status: 204, headers: corsHeaders });
}

// ─── Response Helpers ────────────────────────────────────────────────────────

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ─── Structured Logging ──────────────────────────────────────────────────────

function log(level: string, message: string, data?: unknown) {
  console.log(JSON.stringify({
    level,
    service: 'chart-data',
    message,
    data,
    at: new Date().toISOString(),
  }));
}

// ─── JWT Verification ────────────────────────────────────────────────────────

function verifyJwt(req: Request): JwtClaims {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw { status: 401, message: 'Missing Authorization header' };
  }
  const token = authHeader.slice(7);
  try {
    const claims = verify(token, Deno.env.get('JWT_SECRET')!, {
      algorithms: ['HS256'],
      issuer: 'certus-lao-platform',
    }) as JwtClaims;
    if (!claims.tenant_id || !claims.user_id) {
      throw { status: 401, message: 'JWT missing required claims' };
    }
    return claims;
  } catch (err: unknown) {
    if ((err as { status?: number }).status === 401) throw err;
    throw { status: 401, message: 'Invalid or expired JWT token' };
  }
}

// ─── Mock Data Sources ───────────────────────────────────────────────────────

function getBarProofData(): Record<string, unknown> {
  return {
    dataSourceId: 'bar-proof',
    schema: 'bar',
    labels: ['Q1 2025', 'Q2 2025', 'Q3 2025', 'Q4 2025', 'Q1 2026', 'Q2 2026', 'Q3 2026', 'Q4 2026'],
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        values: [4200000, 4800000, 5100000, 5600000, 6100000, 6400000, 6900000, 7300000],
        unit: 'GBP',
      },
      {
        key: 'costs',
        label: 'Operating Costs',
        values: [3100000, 3400000, 3600000, 3800000, 4000000, 4100000, 4300000, 4500000],
        unit: 'GBP',
      },
    ],
    metadata: {
      source: 'mock',
      generatedAt: new Date().toISOString(),
      description: '8 quarters of revenue vs operating costs',
    },
  };
}

function getCandlestickProofData(): Record<string, unknown> {
  // Generate 100 days of OHLC price data starting from 2025-10-01
  const startDate = new Date('2025-10-01');
  let prevClose = 142.50;
  const candles = [];

  for (let i = 0; i < 100; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);

    // Skip weekends
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    const volatility = 0.02;
    const drift = 0.001;
    const change = prevClose * (drift + volatility * (Math.sin(i * 0.3) + (i % 7 - 3) * 0.1));
    const open = prevClose + (change * 0.3);
    const close = prevClose + change;
    const high = Math.max(open, close) + Math.abs(change * 0.5);
    const low = Math.min(open, close) - Math.abs(change * 0.4);
    const volume = Math.floor(2000000 + 1000000 * Math.abs(Math.sin(i * 0.5)));

    candles.push({
      date: date.toISOString().slice(0, 10),
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    });

    prevClose = close;
  }

  return {
    dataSourceId: 'candlestick-proof',
    schema: 'candlestick',
    symbol: 'CERTUS.L',
    currency: 'GBP',
    candles,
    metadata: {
      source: 'mock',
      generatedAt: new Date().toISOString(),
      description: '100 days of OHLC price data for CERTUS.L',
    },
  };
}

function getHeatmapProofData(): Record<string, unknown> {
  const jurisdictions = ['UK', 'DE', 'AU', 'CA', 'HK', 'EU', 'US', 'SG'];
  const riskCategories = ['Credit', 'Operational', 'Legal', 'Compliance', 'Market', 'Liquidity'];

  const cells: Array<{ x: string; y: string; value: number }> = [];
  const seedValues: number[][] = [
    [0.82, 0.45, 0.91, 0.67, 0.33, 0.58],
    [0.71, 0.62, 0.48, 0.85, 0.41, 0.73],
    [0.55, 0.38, 0.77, 0.29, 0.66, 0.44],
    [0.63, 0.51, 0.34, 0.72, 0.58, 0.39],
    [0.88, 0.74, 0.65, 0.53, 0.79, 0.61],
    [0.47, 0.83, 0.56, 0.41, 0.69, 0.52],
    [0.76, 0.59, 0.42, 0.88, 0.37, 0.68],
    [0.69, 0.46, 0.73, 0.55, 0.81, 0.43],
  ];

  for (let i = 0; i < jurisdictions.length; i++) {
    for (let j = 0; j < riskCategories.length; j++) {
      cells.push({
        x: jurisdictions[i],
        y: riskCategories[j],
        value: seedValues[i][j],
      });
    }
  }

  return {
    dataSourceId: 'heatmap-proof',
    schema: 'heatmap',
    xLabels: jurisdictions,
    yLabels: riskCategories,
    cells,
    valueRange: { min: 0, max: 1 },
    metadata: {
      source: 'mock',
      generatedAt: new Date().toISOString(),
      description: '8x6 jurisdiction/risk category matrix',
    },
  };
}

function getNetworkProofData(): Record<string, unknown> {
  const nodes = [
    { id: 'n1', label: 'Certus HQ', type: 'holding', weight: 100 },
    { id: 'n2', label: 'Target Alpha Ltd', type: 'target', weight: 65 },
    { id: 'n3', label: 'Target Beta GmbH', type: 'target', weight: 48 },
    { id: 'n4', label: 'Director A', type: 'person', weight: 30 },
    { id: 'n5', label: 'Director B', type: 'person', weight: 25 },
    { id: 'n6', label: 'Subsidiary X', type: 'subsidiary', weight: 40 },
    { id: 'n7', label: 'Subsidiary Y', type: 'subsidiary', weight: 35 },
    { id: 'n8', label: 'Creditor Bank', type: 'creditor', weight: 55 },
    { id: 'n9', label: 'Legal Counsel', type: 'advisor', weight: 20 },
    { id: 'n10', label: 'Portfolio Co', type: 'portfolio', weight: 45 },
  ];

  const links = [
    { source: 'n1', target: 'n2', type: 'acquisition', weight: 0.9 },
    { source: 'n1', target: 'n3', type: 'acquisition', weight: 0.7 },
    { source: 'n2', target: 'n4', type: 'director', weight: 0.8 },
    { source: 'n2', target: 'n5', type: 'director', weight: 0.6 },
    { source: 'n3', target: 'n5', type: 'director', weight: 0.5 },
    { source: 'n2', target: 'n6', type: 'subsidiary', weight: 0.85 },
    { source: 'n3', target: 'n7', type: 'subsidiary', weight: 0.75 },
    { source: 'n2', target: 'n8', type: 'debt', weight: 0.95 },
    { source: 'n3', target: 'n8', type: 'debt', weight: 0.65 },
    { source: 'n1', target: 'n9', type: 'advisory', weight: 0.4 },
    { source: 'n1', target: 'n10', type: 'portfolio', weight: 0.8 },
    { source: 'n6', target: 'n10', type: 'transfer', weight: 0.6 },
  ];

  return {
    dataSourceId: 'network-proof',
    schema: 'network',
    nodes,
    links,
    metadata: {
      source: 'mock',
      generatedAt: new Date().toISOString(),
      description: '10 nodes + 12 links representing acquisition network',
    },
  };
}

function getSurfaceProofData(): Record<string, unknown> {
  // 20x20 volatility surface grid
  const strikes = Array.from({ length: 20 }, (_, i) => 80 + i * 2); // 80 to 118
  const tenors = Array.from({ length: 20 }, (_, i) => {
    const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 18, 21, 24, 30, 36, 48, 60];
    return months[i];
  });

  const grid: number[][] = [];
  for (let i = 0; i < 20; i++) {
    const row: number[] = [];
    for (let j = 0; j < 20; j++) {
      // Volatility smile: higher at extremes, lower ATM, increases with tenor
      const moneyness = (strikes[j] - 100) / 100;
      const tenorEffect = Math.sqrt(tenors[i] / 12) * 0.02;
      const smile = 0.20 + 0.15 * moneyness * moneyness + tenorEffect;
      const noise = Math.sin(i * 0.7 + j * 0.5) * 0.01;
      row.push(Number((smile + noise).toFixed(4)));
    }
    grid.push(row);
  }

  return {
    dataSourceId: 'surface-proof',
    schema: 'surface',
    xAxis: { label: 'Strike', values: strikes },
    yAxis: { label: 'Tenor (months)', values: tenors },
    zAxis: { label: 'Implied Volatility' },
    grid,
    metadata: {
      source: 'mock',
      generatedAt: new Date().toISOString(),
      description: '20x20 implied volatility surface',
    },
  };
}

// ─── Data Source Registry ────────────────────────────────────────────────────

const DATA_SOURCES: Record<string, () => Record<string, unknown>> = {
  'bar-proof': getBarProofData,
  'candlestick-proof': getCandlestickProofData,
  'heatmap-proof': getHeatmapProofData,
  'network-proof': getNetworkProofData,
  'surface-proof': getSurfaceProofData,
};

// ─── Action Handlers ─────────────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function handle_get(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { dataSourceId } = body;

  if (!dataSourceId) return errorResponse('Missing dataSourceId');

  const generator = DATA_SOURCES[dataSourceId];
  if (!generator) {
    return errorResponse(`Unknown dataSourceId: ${dataSourceId}. Available: ${Object.keys(DATA_SOURCES).join(', ')}`, 404);
  }

  const data = generator();

  log('info', 'get_ok', {
    dataSourceId,
    tenant_id: claims.tenant_id,
    schema: data.schema,
  });

  return jsonResponse({ data });
}

// ─── Main Handler ────────────────────────────────────────────────────────────

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

  try {
    const body = await req.json().catch(() => ({}));
    const action = (body as Record<string, unknown>).action as string;
    if (!action) return errorResponse('Missing action');

    switch (action) {
      case 'get': return await handle_get(req, body);
      default:    return errorResponse(`Unknown action: ${action}`);
    }
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    const status = e.status || 500;
    const message = e.message || 'Internal server error';
    if (status >= 500) log('error', 'unhandled_error', { message, status });
    return errorResponse(message, status);
  }
});
