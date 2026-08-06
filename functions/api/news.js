const QUERIES = [
  '"food safety" OR "foodborne illness" United States',
  '"food recall" OR "public health alert" food',
  '"food manufacturing" OR "food processing" plant',
  '"sanitation" "food processing"',
  '"environmental monitoring" "food safety"',
  '"FDA" food safety OR recall',
  '"USDA FSIS" recall OR "public health alert"',
  'site:foodsafetynews.com food safety',
  'site:foodengineeringmag.com food safety OR food plant',
  'site:foodprocessing.com food safety OR food manufacturing',
];

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status >= 500 ? 'no-store' : 'public, max-age=900',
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
  `NEWS-${String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100)}`;

function classifyNews(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (/recall|public health alert|withdrawal/.test(text)) return 'Recall';
  if (/outbreak|illness|salmonella|listeria|e\.?\s?coli|norovirus/.test(text)) return 'Outbreak';
  if (/sanitation|ssop|cleaning|environmental monitoring|atp|apc/.test(text)) return 'Sanitation';
  if (/plant|facility|manufactur|processing|production|expansion|construction/.test(text)) return 'Manufacturing';
  if (/fda|usda|fsis|cdc|regulation|inspection|enforcement|fsma/.test(text)) return 'Regulatory';
  return 'Food Industry';
}

function newsImportance(item) {
  const text = `${item.title} ${item.description}`.toLowerCase();
  let score = 40;

  if (/recall|outbreak|public health alert|illness/.test(text)) score += 25;
  if (/listeria|salmonella|e\.?\s?coli|undeclared allergen|foreign material/.test(text)) score += 16;
  if (/fda|usda|fsis|cdc/.test(text)) score += 10;
  if (/sanitation|environmental monitoring|inspection|enforcement/.test(text)) score += 8;

  const ageHours = (Date.now() - new Date(item.date).getTime()) / 36e5;
  if (Number.isFinite(ageHours)) score += Math.max(0, 12 - Math.floor(ageHours / 4));

  return Math.min(100, score);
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
        date,
        source: host(link) || 'Public news source',
        url: link,
        query,
      };

      item.category = classifyNews(title, description);
      item.score = newsImportance(item);
      return item;
    })
    .filter(item => item.title && item.url && item.date);
}

async function fetchLiveNews({ limit, windowHours }) {
  const since = Date.now() - windowHours * 36e5;
  const settled = await Promise.allSettled(
    QUERIES.map(async query => {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Santera-Food-News-Intelligence/1.0' },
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
      const itemTime = new Date(item.date).getTime();
      if (!Number.isFinite(itemTime) || itemTime < since) continue;

      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 120);
      if (!dedupe.has(key)) dedupe.set(key, item);
    }
  }

  return {
    errors,
    results: [...dedupe.values()]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.score - a.score)
      .slice(0, limit),
  };
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const limit = Math.min(250, Math.max(1, Number(url.searchParams.get('limit') || 80)));
  const windowHours = Math.min(168, Math.max(1, Number(url.searchParams.get('hours') || 24)));

  try {
    const live = await fetchLiveNews({ limit, windowHours });
    return json({
      mode: 'live',
      source_mode: 'Public news RSS aggregation',
      window_hours: windowHours,
      coverage_note: 'Food news is pulled from public RSS search results and must be opened at the linked source for full context.',
      errors: live.errors,
      results: live.results,
    }, live.results.length || live.errors.length < QUERIES.length ? 200 : 502);
  } catch (error) {
    return json({
      error: 'Food news query failed',
      detail: String(error),
      results: [],
    }, 500);
  }
}
