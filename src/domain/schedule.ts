/** Who plays whom: a repeating round robin, then a playoff bracket. */

/** Pairings for each round, by the circle method. Needs an even number of teams. */
export function roundRobin(teams: readonly string[]): Array<Array<[string, string]>> {
  if (teams.length % 2 !== 0) throw new Error('Round robin needs an even number of teams');
  const fixed = teams[0];
  let rest = teams.slice(1);
  const rounds: Array<Array<[string, string]>> = [];
  for (let r = 0; r < teams.length - 1; r++) {
    const line = [fixed, ...rest];
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < line.length / 2; i++) pairs.push([line[i], line[line.length - 1 - i]]);
    rounds.push(pairs);
    rest = [rest[rest.length - 1], ...rest.slice(0, -1)];
  }
  return rounds;
}

export function regularSeasonPairs(
  teams: readonly string[],
  week: number,
): Array<[string, string]> {
  const rounds = roundRobin(teams);
  return rounds[(week - 1) % rounds.length];
}

/**
 * Seeds (0 is the top seed) in bracket order for an elimination playoff of
 * `teams`, a power of two. Neighbours meet in the first round, and the top two
 * seeds can only meet in the final: 8 gives 1v8, 4v5, 2v7, 3v6.
 */
export function bracketSeeds(teams: number): number[] {
  let order = [0];
  while (order.length < teams) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n - 1 - s]);
  }
  return order;
}
