import { sovereign } from '@/api/sovereignClient';

// Sovereign build: sign-in runs on Supabase Auth. App-level MFA factor
// management from the old platform is phase two; password, magic-link and
// provider sign-in go straight through the sovereign client.
export async function loginWithMfa(email, password) {
  return sovereign.auth.loginViaEmailPassword(email, password);
}
export async function continueMfa() {
  throw new Error('MFA challenge handling has not been migrated yet (phase two). Sign in with password or magic link.');
}
export async function loginWithSocial(provider, returnTo) {
  return sovereign.auth.loginWithProvider(provider, returnTo);
}
export function loginWithGoogle(returnTo) { return loginWithSocial('google', returnTo); }
