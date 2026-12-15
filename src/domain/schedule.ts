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
