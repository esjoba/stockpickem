/**
 * Runs a live draft on this device: computer managers pick after a short
 * pause, and when the manager's own clock runs out (or autopick is on) the
 * pick is made from their queue, then their rankings. In a league played
 * online every manager's app does this, and the server keeps the first pick
 * made; another manager whose clock runs out gets a pick from their queue a
 * moment after their own app would have made it.
 */
import { useEffect, useRef } from 'react';

import { motion } from '@/design';
import type { MarketData } from '@/data/market/types';
import type { League } from '@/game/league';
import { autoPick, type DraftState } from '@/game/season';
import { actions, type SeasonSave } from '@/state/store';

/** How long past another manager's deadline this app waits before picking for them, so their own app goes first. */
const OTHER_GRACE_MS = 3000;

export interface DraftClock {
  onClock: string | undefined;
  userOnClock: boolean;
  /** When the manager's pick is due, while they are on the clock. */
  deadline: number | undefined;
}

export function useDraftRunner(league: League, draft: DraftState, save: SeasonSave, market: MarketData): DraftClock {
  const mountedAt = useRef(Date.now());
  const live = draft.status === 'live';
  const overall = draft.picks.length + 1;
  const onClock = live ? draft.sequence[overall - 1] : undefined;
  const team = league.teams.find((t) => t.id === onClock);
  const userOnClock = !!team?.isUser;
  const turnStart = Math.max(save.lastPickAt ?? 0, mountedAt.current);
  const deadline = userOnClock ? turnStart + league.settings.pickSeconds * 1000 : undefined;

  // The screen re-renders every second for the countdown; keep the timer
  // steady by reading the latest inputs from a ref instead of restarting it.
  const latest = useRef({ league, draft, save, market });
  latest.current = { league, draft, save, market };

  const other = team && !team.isUser && team.human ? save.others?.[team.id] : undefined;
  const otherDeadline = team?.human && !team.isUser ? (save.lastPickAt ?? Date.now()) + league.settings.pickSeconds * 1000 + OTHER_GRACE_MS : undefined;

  useEffect(() => {
    if (!live || !onClock) return;
    const isUser = league.teams.find((t) => t.id === onClock)?.isUser ?? false;
    const wait = isUser
      ? save.autopick
        ? motion.botPickMs / 2
        : Math.max(0, (deadline ?? 0) - Date.now())
      : otherDeadline !== undefined
        ? Math.max(0, otherDeadline - Date.now())
        : motion.botPickMs;
    const id = setTimeout(() => {
      const { league: l, draft: d, save: s, market: m } = latest.current;
      const queue = isUser ? s.queue : (s.others?.[onClock]?.queue ?? []);
      const pick = autoPick(l, d.season, m, d.picks, onClock, queue);
      if (pick) actions.addPick(l.id, d.season, pick, Date.now());
    }, wait);
    return () => clearTimeout(id);
  }, [live, onClock, overall, save.autopick, deadline, otherDeadline, other, league]);

  return { onClock, userOnClock, deadline };
}
