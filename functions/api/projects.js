const QUERIES = [
  '"food processing plant" (construction OR expansion OR groundbreaking OR opening) United States',
  '"food manufacturing" ("new facility" OR expansion OR opening) United States',
  '"meat processing plant" (construction OR expansion OR opening) United States',
  '"poultry processing plant" (construction OR expansion OR opening) United States',
  '"dairy processing plant" (construction OR expansion OR opening) United States',
  '"beverage facility" (construction OR expansion OR opening) United States',
  '"frozen food" plant (construction OR expansion OR opening) United States',
  'site:foodengineeringmag.com food plant expansion',
  'site:foodprocessing.com plant expansion food processing',
  'site:businessfacilities.com food manufacturing facility expansion',
  'site:areadevelopment.com food processing facility expansion',
];

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status >= 500 ? 'no-store' : 'public, max-age=1800',
      'Content-Type': 'application/json; charset=utf-8',
    },
  });

const decode = (value = '') => String(value)
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>');

const xmlText = (block, tag) =>
  decode((block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')) || [])[1] || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const host = value => {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const stableId = value =>
  `CONST-${String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100)}`;

function projectStage(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (/groundbreak|breaks ground|under construction|construction begins/.test(text)) return 'Under Construction';
  if (/open(?:s|ed|ing)|operational|production begins/.test(text)) return 'Opening / Operational';
  if (/expand|expansion|adding (a )?line|capital investment/.test(text)) return 'Expansion';
  if (/announce|plan|propos|approved|selects site|investment/.test(text)) return 'Announced / Planned';
  return 'Project Intelligence';
}

function projectScore(item) {
  const text = `${item.title} ${item.description}`.toLowerCase();
  let score = 45;

  if (/under construction|groundbreak|breaks ground/.test(text)) score += 20;
  if (/open(?:s|ed|ing)|production begins/.test(text)) score += 15;
  if (/\$\s?\d+\s?(million|billion)|\d+\s?(million|billion)\s+dollar/.test(text)) score += 10;
  if (/meat|poultry|ready-to-eat|dairy|seafood|frozen|beverage|bakery|produce/.test(text)) score += 8;

  const age = (Date.now() - new Date(item.date).getTime()) / 864e5;
  if (Number.isFinite(age)) score += Math.max(0, 14 - Math.floor(age / 30));

  return Math.min(100, score);
}

function priority(score) {
  if (score >= 85) return 'Critical';
  if (score >= 70) return 'High';
  if (score >= 50) return 'Medium';
  return 'Low';
}

function parseRSS(xml, query) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map(match => {
      const block = match[1];
      const title = xmlText(block, 'title');
      const link = xmlText(block, 'link');
      const description = xmlText(block, 'description');
      const published = xmlText(block, 'pubDate');
      const date = published ? new Date(published).toISOString() : '';
      const item = {
        id: stableId(link || title),
        title,
        description,
        project_date: date,
        date,
        stage: projectStage(title, description),
        source_name: host(link) || 'Public source',
        source: host(link) || 'Public source',
        source_url: link,
        link,
        query,
      };

      item.score = projectScore(item);
      item.priority = priority(item.score);
      return item;
    })
    .filter(item => item.title && item.source_url);
}

async function fetchLiveProjects(limit) {
  const settled = await Promise.allSettled(
    QUERIES.map(async query => {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Santera-Construction-Intelligence/1.0' },
      });

      if (!response.ok) throw new Error(`${query}: RSS ${response.status}`);
      return parseRSS(await response.text(), query);
    })
  );

  const errors = [];
  const dedupe = new Map();

  for (const result of settled) {
    if (result.status !== 'fulfilled') {
      errors.push(String(result.reason));
      continue;
    }

    for (const item of result.value) {
      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 100);
      if (!dedupe.has(key)) dedupe.set(key, item);
    }
  }

  return {
    errors,
    results: [...dedupe.values()]
      .sort((a, b) => String(b.project_date).localeCompare(String(a.project_date)) || (b.score - a.score))
      .slice(0, limit),
  };
}

async function fetchDatabaseProjects(env, limit) {
  if (!env.DB) return { results: [], unavailable: 'D1 binding DB is not available.' };

  const { results } = await env.DB.prepare(`
    SELECT * FROM construction_projects
    ORDER BY project_date DESC, score DESC
    LIMIT ?
  `).bind(limit).all();

  return { results: results || [] };
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit') || 250)));
  const liveOnly = url.searchParams.get('live') === '1';

  try {
    if (!liveOnly) {
      const database = await fetchDatabaseProjects(env, limit);
      if (database.results.length) {
        return json({
          mode: 'database',
          source_mode: 'Cloudflare D1',
          results: database.results,
        });
      }
    }

    const live = await fetchLiveProjects(limit);
    return json({
      mode: liveOnly ? 'live' : 'live-fallback',
      source_mode: 'Public news RSS aggregation',
      coverage_note: 'Construction and expansion leads come from public announcements and must be verified at the linked source before outreach.',
      errors: live.errors,
      results: live.results,
    }, live.results.length || live.errors.length < QUERIES.length ? 200 : 502);
  } catch (error) {
    return json({
      error: 'Construction source query failed',
      detail: String(error),
      results: [],
    }, 500);
  }
}
