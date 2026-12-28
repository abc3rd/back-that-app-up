import { sovereign } from '@/api/sovereignClient';

// Sovereign build: see authMfa.js. Sign-in options report no app-level MFA
// policy, so provider sign-in proceeds directly; factor management is
// phase two and fails loudly instead of calling the old platform.
export class MfaError extends Error {
  constructor(message, status) { super(message); this.status = status; }
  get mustSignInAgain() { return this.status === 401; }
}
const phaseTwo = () => { throw new MfaError('MFA management has not been migrated yet (phase two).', 501); };
export function mfaSession() {
  return {
    verify: phaseTwo, sendSignInCode: phaseTwo, setupAuthenticator: phaseTwo,
    confirmAuthenticator: phaseTwo, sendPhoneCode: phaseTwo, confirmPhone: phaseTwo,
    status: phaseTwo, sendProofCode: phaseTwo, removeMethod: phaseTwo,
    forgetDevices: phaseTwo,
  };
}
export function signInToManageMfa() { phaseTwo(); }
export async function resumeMfa() { return null; }
export async function loadSignInOptions() {
  return { auth_config: { mfa_policy: 'none' } };
}
export async function signInWithProvider(provider, returnTo) {
  return sovereign.auth.loginWithProvider(provider, returnTo);
}
export function finishSignIn(accessToken, returnTo) {
  void accessToken;
  window.location.href = returnTo || '/';
}
