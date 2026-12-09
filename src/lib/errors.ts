/**
 * Typed application errors.
 *
 * Defines the error codes surfaced to clients and the single error class the API route
 * throws. Each error carries the HTTP status to return, so route handlers never map codes
 * by hand.
 */

/** Machine-readable error codes understood by the client UI. */
export type ErrorCode =
  | 'INVALID_URL'
  | 'REPO_NOT_FOUND'
  | 'PRIVATE_REPO'
  | 'RATE_LIMITED'
  | 'GITHUB_RATE_LIMIT'
  | 'INTERNAL';

/**
 * Application error carrying a stable code and the HTTP status to respond with.
 *
 * `status` is a real HTTP status (e.g. 400, 404, 503), not a domain code, so the API route
 * can forward it directly.
 */
export class PreFlightError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;

  /**
   * @param code Machine-readable error code.
   * @param message Human-readable message safe to show to users.
   * @param status HTTP status code to return.
   */
  constructor(code: ErrorCode, message: string, status: number) {
    super(message);
    this.name = 'PreFlightError';
    this.code = code;
    this.status = status;
  }
}
