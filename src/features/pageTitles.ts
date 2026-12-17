/** Browser tab titles by path, so tabs and history read "Sign in | Ticker League". */
const TITLES: Array<[RegExp, string]> = [
  [/^\/$/, 'Team'],
  [/^\/match/, 'Match'],
  [/^\/leagues/, 'League'],
  [/^\/leaderboard/, 'Ranking'],
  [/^\/new-team/, 'Create a new team'],
  [/^\/stocks/, 'Stocks'],
  [/^\/settings/, 'Settings'],
  [/^\/signin/, 'Sign in'],
  [/^\/signup/, 'Sign up'],
  [/^\/check-email/, 'Check your email'],
  [/^\/forgot-password/, 'Forgot password'],
  [/^\/reset-password/, 'New password'],
  [/^\/auth\/callback/, 'Signing in'],
  [/^\/invite\//, 'Your invite'],
  [/^\/onboarding/, 'Make your team'],
  [/^\/replay/, 'Last week, replayed'],
  [/^\/swap/, 'Swap a stock'],
  [/^\/trade/, 'Trade'],
  [/^\/team\//, 'Team scores'],
  [/^\/send-invite/, 'Invite a friend'],
  [/^\/league\/[^/]+\/draft/, 'Draft'],
  [/^\/league\/[^/]+\/scoring/, 'Scoring'],
  [/^\/league\//, 'League'],
];

export function documentTitle(pathname: string): string {
  if (pathname.startsWith('/stock/')) return `${decodeURIComponent(pathname.slice(7))} | Ticker League`;
  if (pathname.startsWith('/stock-panel/')) return `${decodeURIComponent(pathname.slice(13))} | Ticker League`;
  const page = TITLES.find(([re]) => re.test(pathname))?.[1];
  return page ? `${page} | Ticker League` : "Ticker League";
}
