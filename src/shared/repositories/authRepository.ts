import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { AppError, err, mapSupabaseError, ok, type Result } from '../utils/result';
import {
  forgotPasswordSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type NewPasswordInput,
  type SignInInput,
  type SignUpInput,
} from '../validation/auth';

export interface AuthSessionPayload {
  user: User | null;
  session: Session | null;
}

function zodToValidationError(error: {
  flatten: () => { fieldErrors: Record<string, string[] | undefined> };
}): AppError {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(flattened)) {
    if (value && value.length > 0) {
      fieldErrors[key] = value;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ?? 'Please check your input.';
  return new AppError('VALIDATION_ERROR', firstMessage, fieldErrors);
}

export function createAuthRepository(supabase: SupabaseClient<Database>) {
  return {
    async signIn(input: SignInInput): Promise<Result<AuthSessionPayload>> {
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        return err(mapSupabaseError(error));
      }

      return ok({ user: data.user, session: data.session });
    },

    async signUp(
      input: SignUpInput,
      emailRedirectTo?: string
    ): Promise<Result<AuthSessionPayload>> {
      const parsed = signUpSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo,
          data: {
            full_name: parsed.data.fullName,
            timezone: parsed.data.timezone,
          },
        },
      });

      if (error) {
        return err(mapSupabaseError(error));
      }

      return ok({ user: data.user, session: data.session });
    },

    async resetPassword(
      input: ForgotPasswordInput,
      redirectTo?: string
    ): Promise<Result<void>> {
      const parsed = forgotPasswordSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        redirectTo ? { redirectTo } : undefined
      );

      if (error) {
        return err(mapSupabaseError(error));
      }

      return ok(undefined);
    },

    /** Needs a session: a normal sign-in or one opened by a reset link. */
    async updatePassword(input: NewPasswordInput): Promise<Result<void>> {
      const parsed = newPasswordSchema.safeParse(input);
      if (!parsed.success) {
        return err(zodToValidationError(parsed.error));
      }

      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });
      if (error) {
        return err(mapSupabaseError(error));
      }

      // Whoever knew the old password should not stay signed in elsewhere.
      await supabase.auth.signOut({ scope: 'others' });
      return ok(undefined);
    },

    async signOut(): Promise<Result<void>> {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return err(mapSupabaseError(error));
      }
      return ok(undefined);
    },
  };
}
