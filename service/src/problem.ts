import type { Problem } from '../../src/account/protocol';

const statuses: Record<Problem, number> = {
  invalid: 400,
  unknown: 401,
  agreement: 403,
  missing: 404,
  taken: 409,
  full: 413,
  busy: 429,
  failed: 500,
};

/** Ends a request with a reason that the app understands. */
export class ServiceProblem extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem);
    this.problem = problem;
  }

  get status(): number {
    return statuses[this.problem];
  }
}
