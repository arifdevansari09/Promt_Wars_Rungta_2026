export type ErrorCode =
  | 'INVALID_URL'
  | 'REPO_NOT_FOUND'
  | 'PRIVATE_REPO'
  | 'RATE_LIMITED'
  | 'GITHUB_RATE_LIMIT'
  | 'INTERNAL';

export class PreFlightError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;

  constructor(code: ErrorCode, message: string, status: number) {
    super(message);
    this.name = 'PreFlightError';
    this.code = code;
    this.status = status;
  }
}
