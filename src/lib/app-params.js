// Sovereign build: no platform app id or access token. Auth is Supabase
// (see src/api/sovereignClient.js); these params only keep legacy call
// sites that read appParams working with inert values.
export const appParams = { appId: 'back-that-app-up', token: null, functionsVersion: null, appBaseUrl: '' };
