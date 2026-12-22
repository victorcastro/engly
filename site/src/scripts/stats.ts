const NPM_API = 'https://api.npmjs.org/downloads/point';
const GITHUB_API = 'https://api.github.com/repos';
const FIRST_RELEASE = '2026-09-26';
const MAX_DAYS_PER_QUERY = 500;
const DAY_MS = 86_400_000;
const TIMEOUT_MS = 8000;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

function periods(now: number) {
  const ranges: string[] = [];
  for (let start = Date.parse(FIRST_RELEASE); start <= now; start += MAX_DAYS_PER_QUERY * DAY_MS) {
    const end = Math.min(start + (MAX_DAYS_PER_QUERY - 1) * DAY_MS, now);
    ranges.push(`${isoDay(start)}:${isoDay(end)}`);
  }
  return ranges;
}

async function fetchCount(url: string, field: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  const count = ((await response.json()) as Record<string, unknown>)[field];
  if (typeof count !== 'number') throw new Error(`${url} has no ${field}`);
  return count;
}

async function downloads(name: string) {
  const totals = await Promise.all(
    periods(Date.now()).map((period) => fetchCount(`${NPM_API}/${period}/${name}`, 'downloads')),
  );
  return totals.reduce((sum, value) => sum + value, 0);
}

const stars = (repo: string) => fetchCount(`${GITHUB_API}/${repo}`, 'stargazers_count');

async function showStat(selector: string, load: (id: string) => Promise<number>) {
  const element = document.querySelector<HTMLElement>(selector);
  const count = element?.querySelector('[data-count]');
  const id = element?.dataset.id;
  if (!element || !count || !id) return;
  try {
    const total = await load(id);
    if (total === 0) return;
    count.textContent = total.toLocaleString('en-US');
    element.hidden = false;
  } catch {}
}

showStat('[data-stat="stars"]', stars);
showStat('[data-stat="downloads"]', downloads);
