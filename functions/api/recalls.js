const FDA_ENDPOINT = 'https://api.fda.gov/food/enforcement.json';
const USDA_ENDPOINT = 'https://www.fsis.usda.gov/fsis/api/recall/v/1?format=json';
const FDA_RECALLS_PAGE = 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts';
const FDA_IRES_PAGE = 'https://www.accessdata.fda.gov/scripts/ires/index.cfm#/';
const USDA_RECALLS_PAGE = 'https://www.fsis.usda.gov/recalls';
const LIVE_START_DATE = '20240101';

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status >= 500 ? 'no-store' : 'public, max-age=900',
      'Content-Type': 'application/json; charset=utf-8',
    },
  });

const clean = value => String(value ?? '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/^\[+|\]+$/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const slug = value => clean(value)
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 120);

const stableId = (prefix, ...parts) =>
  `${prefix}-${slug(parts.filter(Boolean).join('-')) || crypto.randomUUID()}`;

function flatten(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return clean(value);
  if (Array.isArray(value)) return clean(value.map(flatten).filter(Boolean).join(', '));

  if (typeof value === 'object') {
    for (const key of ['value', 'title', 'name', 'url', 'uri', 'href', 'rendered']) {
      if (value[key]) return flatten(value[key]);
    }

    return clean(Object.values(value).map(flatten).filter(Boolean).join(' '));
  }

  return clean(value);
}

function read(record, candidates) {
  for (const key of candidates) {
    if (record?.[key] !== undefined && record?.[key] !== null) {
      const value = flatten(record[key]);
      if (value) return value;
    }
  }

  const normalizedCandidates = candidates.map(key => key.toLowerCase().replace(/[^a-z0-9]+/g, ''));

  for (const [key, value] of Object.entries(record || {})) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!normalizedCandidates.includes(normalizedKey)) continue;

    const flattened = flatten(value);
    if (flattened) return flattened;
  }

  return '';
}

function findByKeyword(record, includes, excludes = []) {
  const keys = Object.keys(record || {});

  for (const key of keys) {
    const normalizedKey = key.toLowerCase();
    if (!includes.every(token => normalizedKey.includes(token))) continue;
    if (excludes.some(token => normalizedKey.includes(token))) continue;

    const value = flatten(record[key]);
    if (value) return value;
  }

  return '';
}

function findUrl(record, fallback) {
  const exact = read(record, [
    'source_url',
    'url',
    'link',
    'field_recall_url',
    'field_url',
    'path',
  ]);

  const haystack = `${exact} ${JSON.stringify(record || {})} ${flatten(record)}`;
  const match = haystack.match(/https:\/\/(?:www\.)?fsis\.usda\.gov\/[^\s"'<>)]*/i) ||
    haystack.match(/https:\/\/(?:www\.)?fda\.gov\/[^\s"'<>)]*/i);

  return match?.[0] || exact || fallback;
}

function compactDate(value) {
  const text = clean(value);
  if (!text) return '';

  const compactMatch = text.match(/\b(20\d{2})[-/]?(\d{2})[-/]?(\d{2})\b/);
  if (compactMatch) return `${compactMatch[1]}${compactMatch[2]}${compactMatch[3]}`;

  const slashMatch = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
  if (slashMatch) {
    return `${slashMatch[3]}${slashMatch[1].padStart(2, '0')}${slashMatch[2].padStart(2, '0')}`;
  }

  const parsed = new Date(text.replace(/\s+-\s+Current$/i, ''));
  if (!Number.isNaN(parsed.getTime())) {
    return [
      parsed.getUTCFullYear(),
      String(parsed.getUTCMonth() + 1).padStart(2, '0'),
      String(parsed.getUTCDate()).padStart(2, '0'),
    ].join('');
  }

  return '';
}

function sortableDate(value) {
  const date = compactDate(value);
  return date ? Number(date) : 0;
}

function scoreRecall(record) {
  const text = `${record.classification} ${record.product} ${record.reason}`.toLowerCase();
  let score = 45;

  if (/class i\b|high\s*-\s*class i|public health alert/.test(text)) score += 28;
  if (/class ii\b|low\s*-\s*class ii/.test(text)) score += 14;
  if (/listeria|salmonella|e\.?\s*coli|cyclospora|botulinum|pathogen/.test(text)) score += 22;
  if (/foreign material|metal|glass|plastic|wood|contamination/.test(text)) score += 12;
  if (/undeclared|allergen|misbrand|unreported allergen/.test(text)) score += 9;

  return Math.min(100, score);
}

function priorityFromScore(score) {
  if (score >= 85) return 'Critical';
  if (score >= 70) return 'High';
  if (score >= 50) return 'Medium';
  return 'Low';
}

function normalizeFDA(row) {
  const firm = clean(row.recalling_firm) || 'Unknown FDA firm';
  const date = compactDate(row.report_date || row.recall_initiation_date);
  const item = {
    id: stableId('FDA', row.recall_number, row.event_id, firm, date),
    source: 'FDA',
    recall_number: clean(row.recall_number),
    event_id: clean(row.event_id),
    firm_name: firm,
    city: clean(row.city),
    state: clean(row.state),
    report_date: date,
    classification: clean(row.classification) || 'Unclassified',
    product: clean(row.product_description) || 'Food product',
    reason: clean(row.reason_for_recall),
    source_url: FDA_IRES_PAGE,
    official_source: 'openFDA Food Enforcement API',
    status: clean(row.status),
    raw_json: row,
  };

  item.score = scoreRecall(item);
  item.priority = priorityFromScore(item.score);
  return item;
}

function normalizeUSDA(row) {
  const recallNumber = read(row, [
    'recall_number',
    'field_recall_number',
    'field_recall_no',
    'field_recall_id',
    'field_recall_code',
  ]) || findByKeyword(row, ['recall', 'number']);

  const title = read(row, [
    'title',
    'field_title',
    'recall_title',
    'field_recall_title',
    'name',
  ]) || findByKeyword(row, ['title']);

  const firm = read(row, [
    'company',
    'firm',
    'establishment',
    'field_company',
    'field_establishment',
    'field_firm',
    'field_organization_name',
  ]) || findByKeyword(row, ['company']) || findByKeyword(row, ['establishment']);

  const date = compactDate(read(row, [
    'date',
    'published_date',
    'field_recall_date',
    'field_date',
    'field_release_date',
    'created',
  ]) || findByKeyword(row, ['date']));

  const classification = read(row, [
    'classification',
    'field_recall_classification',
    'field_risk_level',
    'field_health_risk',
  ]) || findByKeyword(row, ['class']);

  const reason = read(row, [
    'reason',
    'description',
    'field_recall_reason',
    'field_summary',
    'field_hazard',
    'field_problem',
  ]) || findByKeyword(row, ['reason']) || findByKeyword(row, ['hazard']);

  const product = read(row, [
    'product',
    'products',
    'field_product',
    'field_product_items',
    'field_products',
    'impacted_products',
  ]) || title || 'Meat, poultry, or egg product';

  const state = read(row, [
    'state',
    'states',
    'field_states',
    'field_state',
    'distribution',
    'field_distribution',
  ]);

  const item = {
    id: stableId('USDA', recallNumber, title, date),
    source: 'USDA',
    recall_number: recallNumber,
    event_id: recallNumber,
    firm_name: firm || title || 'USDA FSIS recall',
    city: '',
    state,
    report_date: date,
    classification: classification || 'FSIS Recall or Public Health Alert',
    product,
    reason,
    source_url: findUrl(row, USDA_RECALLS_PAGE),
    official_source: 'USDA FSIS Recall API',
    status: read(row, ['status', 'field_status']) || findByKeyword(row, ['status']),
    raw_json: row,
  };

  item.score = scoreRecall(item);
  item.priority = priorityFromScore(item.score);
  return item;
}

async function fetchFDA(limit) {
  const url = `${FDA_ENDPOINT}?search=report_date:[${LIVE_START_DATE}+TO+99991231]&sort=report_date:desc&limit=${Math.min(1000, Math.max(1, limit))}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Santera-Official-Recall-Intelligence/1.0' },
  });

  if (!response.ok) throw new Error(`FDA openFDA returned ${response.status}`);
  const data = await response.json();
  return (data.results || []).map(normalizeFDA);
}

async function fetchUSDA(limit) {
  const response = await fetch(USDA_ENDPOINT, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Santera-Official-Recall-Intelligence/1.0',
    },
  });

  if (!response.ok) throw new Error(`USDA FSIS API returned ${response.status}`);
  const data = await response.json();
  const rows = Array.isArray(data)
    ? data
    : data.results || data.data || data.items || data.recalls || [];

  return rows
    .map(normalizeUSDA)
    .filter(item => item.report_date || item.recall_number || item.product)
    .sort((a, b) => sortableDate(b.report_date) - sortableDate(a.report_date))
    .slice(0, limit);
}

async function fetchOfficialRecalls(limit) {
  const [fdaResult, usdaResult] = await Promise.allSettled([
    fetchFDA(Math.ceil(limit / 2)),
    fetchUSDA(Math.ceil(limit / 2)),
  ]);

  const errors = [];
  const records = [];

  if (fdaResult.status === 'fulfilled') records.push(...fdaResult.value);
  else errors.push(String(fdaResult.reason));

  if (usdaResult.status === 'fulfilled') records.push(...usdaResult.value);
  else errors.push(String(usdaResult.reason));

  const dedupe = new Map();
  records.forEach(record => {
    const key = `${record.source}-${record.recall_number || record.event_id || record.firm_name}-${record.product}`.toLowerCase();
    if (!dedupe.has(key)) dedupe.set(key, record);
  });

  return {
    errors,
    results: [...dedupe.values()]
      .sort((a, b) =>
        sortableDate(b.report_date) - sortableDate(a.report_date) ||
        Number(b.score || 0) - Number(a.score || 0)
      )
      .slice(0, limit),
  };
}

async function fetchDatabaseRecalls(env, limit) {
  if (!env.DB) return { results: [], unavailable: 'D1 binding DB is not available.' };

  const { results } = await env.DB.prepare(`
    SELECT r.*, f.name AS facility_name, f.address AS facility_address,
      f.phone AS facility_phone, f.website AS facility_website
    FROM recall_events r
    LEFT JOIN facilities f ON f.id = r.facility_id
    ORDER BY r.report_date DESC, r.score DESC
    LIMIT ?
  `).bind(limit).all();

  return {
    results: (results || []).map(row => ({
      ...row,
      firm_name: clean(row.firm_name),
      facility_name: clean(row.facility_name),
      city: clean(row.city),
      state: clean(row.state),
      classification: clean(row.classification),
      product: clean(row.product),
      reason: clean(row.reason),
      source_url: clean(row.source_url),
    })),
  };
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit') || 250)));
  const liveOnly = url.searchParams.get('live') === '1';

  try {
    if (!liveOnly) {
      const database = await fetchDatabaseRecalls(env, limit);
      if (database.results.length) {
        return json({
          mode: 'database',
          source_mode: 'Cloudflare D1',
          official_sources: [FDA_RECALLS_PAGE, USDA_RECALLS_PAGE],
          results: database.results,
        });
      }
    }

    const official = await fetchOfficialRecalls(limit);
    return json({
      mode: liveOnly ? 'live' : 'live-fallback',
      source_mode: 'Official FDA/openFDA and USDA FSIS feeds',
      official_sources: [FDA_RECALLS_PAGE, USDA_RECALLS_PAGE, FDA_ENDPOINT, USDA_ENDPOINT],
      errors: official.errors,
      results: official.results,
    }, official.results.length || official.errors.length < 2 ? 200 : 502);
  } catch (error) {
    return json({
      error: 'Recall source query failed',
      detail: String(error),
      official_sources: [FDA_RECALLS_PAGE, USDA_RECALLS_PAGE, FDA_ENDPOINT, USDA_ENDPOINT],
      results: [],
    }, 500);
  }
}
