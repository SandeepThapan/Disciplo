export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTH_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DATABASE_ERROR'
  | 'UNKNOWN_ERROR';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    code: ErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export type Result<T, E = AppError> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export function ok<T>(data: T): Result<T, never> {
  return { ok: true, data };
}

export function err<E = AppError>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function mapSupabaseError(error: {
  message: string;
  code?: string;
  status?: number;
}): AppError {
  if (error.code === '23505') {
    return new AppError('CONFLICT', 'This value is already in use.');
  }
  if (error.code === 'PGRST116') {
    return new AppError('NOT_FOUND', 'Requested record was not found.');
  }
  if (error.code === 'PGRST205' || error.code === '42P01') {
    return new AppError(
      'DATABASE_ERROR',
      'This feature needs a database update. Run the newest file in supabase/migrations.'
    );
  }
  if (error.status === 429) {
    return new AppError(
      'AUTH_ERROR',
      'Too many attempts. Please wait a few minutes and try again.'
    );
  }
  if (error.status === 400 || error.status === 401 || error.status === 422) {
    return new AppError('AUTH_ERROR', error.message);
  }
  return new AppError('DATABASE_ERROR', error.message || 'Unexpected database error.');
}

export function zodToValidationError(
  error: {
    flatten: () => { fieldErrors: Record<string, string[] | undefined> };
  },
  fallbackMessage = 'Please check your input.'
): AppError {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(flattened)) {
    if (v && v.length > 0) fieldErrors[k] = v;
  }
  const firstMessage = Object.values(fieldErrors)[0]?.[0] ?? fallbackMessage;
  return new AppError('VALIDATION_ERROR', firstMessage, fieldErrors);
}
