// Pulls real numbers from the GitHub GraphQL API into data.json.
// On any failure it exits 1 without touching data.json, so the old SVGs stay as they are.
import { readFileSync, writeFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.error('GITHUB_TOKEN is not set'); process.exit(1); }

const query = `query($login:String!){user(login:$login){
  contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions restrictedContributionsCount
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}
  repositories(ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false,first:100){totalCount nodes{
    name description url stargazerCount primaryLanguage{name color}
    languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}}}`;

try {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme-builder' },
    body: JSON.stringify({ query, variables: { login: cfg.user } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors || !json.data?.user) throw new Error(`GraphQL failed: ${res.status} ${JSON.stringify(json.errors ?? json.message ?? '')}`);
  const u = json.data.user, cc = u.contributionsCollection, repos = u.repositories.nodes;

  const langs = new Map();
  for (const r of repos) for (const e of r.languages.edges) {
    const l = langs.get(e.node.name) ?? { name: e.node.name, color: e.node.color, bytes: 0 };
    l.bytes += e.size; langs.set(e.node.name, l);
  }
  const cards = cfg.cards.map((name) => {
    const r = repos.find((x) => x.name === name);
    if (!r) throw new Error(`card repo "${name}" is not a public repo of ${cfg.user}`);
    return { name: r.name, description: r.description, url: r.url, stars: r.stargazerCount, language: r.primaryLanguage };
  });

  const data = {
    stats: {
      // private-repo activity arrives as one lumped count (needs "Include private contributions" on the profile)
      commits: cc.totalCommitContributions + cc.restrictedContributionsCount, prs: cc.totalPullRequestContributions, issues: cc.totalIssueContributions,
      stars: repos.reduce((s, r) => s + r.stargazerCount, 0), repos: u.repositories.totalCount,
    },
    languages: [...langs.values()].sort((a, b) => b.bytes - a.bytes),
    totalContributions: cc.contributionCalendar.totalContributions,
    calendar: cc.contributionCalendar.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: d.contributionLevel }))),
    cards,
  };
  writeFileSync(new URL('../data.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
  console.log('data.json updated', data.stats);
} catch (e) {
  console.error(String(e.message ?? e), '\nKeeping existing data.json and SVGs.');
  process.exit(1);
}
