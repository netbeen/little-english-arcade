export interface ParentChallenge {
  a: number;
  b: number;
  c: number;
  d: number;
}

export function createParentChallenge(random: () => number = Math.random): ParentChallenge {
  return {
    a: 6 + Math.floor(random() * 7),
    b: 6 + Math.floor(random() * 7),
    c: 10 + Math.floor(random() * 30),
    d: 5 + Math.floor(random() * 15),
  };
}

export function solveParentChallenge(challenge: ParentChallenge): number {
  return challenge.a * challenge.b + challenge.c - challenge.d;
}
