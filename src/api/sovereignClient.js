// Sovereign data layer for Back That App Up.
// Same surface the app already calls (entities / auth / functions /
// integrations / connectors / analytics), backed by Brad's own Supabase
// project (omega-team-room, ref nrvxfjnpfiuutuuepjxj), tables prefixed
// backthatapp_. RLS is authenticated-only; anon has no grants.
// Imported rows are all-text with the original record id in legacy_id;
// User rows are keyed by email. No old-platform dependency remains.
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const TABLE_MAP = {
  Moment: 'backthatapp_moments',
  DriveUsage: 'backthatapp_drive_usages',
  User: 'backthatapp_users',
};
const COLUMNS = {
  Moment: ['legacy_id', 'description', 'name', 'timestamp', 'trigger_type',
    'duration_ms', 'peak_db', 'location_label', 'tags', 'audio_uri',
    'transcript', 'status', 'drive_uploaded', 'created_date', 'updated_date',
    'created_by_id', 'is_sample'],
  DriveUsage: ['legacy_id', 'user_id', 'total_bytes', 'created_date',
    'updated_date', 'created_by_id', 'is_sample'],
  User: ['email', 'full_name', 'role', 'status', 'created_date',
    'updated_date', 'plan'],
};
const TYPES = {
  Moment: { timestamp: 'number', duration_ms: 'number', peak_db: 'number',
    tags: 'array', drive_uploaded: 'boolean', is_sample: 'boolean' },
  DriveUsage: { total_bytes: 'number', is_sample: 'boolean' },
  User: {},
};
const USER_TABLE = 'backthatapp_users';
const BUCKET = 'backthatapp-vault';
const idColumn = (entity) => (entity === 'User' ? 'email' : 'legacy_id');

function normalize(entity, row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  if (!out.id && out.legacy_id) out.id = out.legacy_id;
  if (entity === 'User' && !out.id) out.id = out.email;
  if (!out.plan && entity === 'User') out.plan = 'free';
  const t = TYPES[entity] || {};
  for (const [k, type] of Object.entries(t)) {
    const v = out[k];
    if (typeof v !== 'string') continue;
    if (type === 'boolean' && (v === 'true' || v === 'false')) out[k] = v === 'true';
    else if (type === 'number' && v !== '' && !Number.isNaN(Number(v))) out[k] = Number(v);
    else if (type === 'array' && v.startsWith('[')) {
      try { out[k] = JSON.parse(v); } catch { out[k] = []; }
    }
  }
  return out;
}
const normalizeAll = (entity, rows) => {
  const list = (rows || []).map((r) => normalize(entity, r));
  list.items = list; // this app reads filter() results as { items }
  return list;
};

function cleanPayload(entity, data) {
  const allowed = new Set(COLUMNS[entity] || []);
  const out = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (!allowed.has(k) || k === 'legacy_id' || v === undefined) continue;
    out[k] = v !== null && typeof v !== 'string'
      ? (typeof v === 'object' ? JSON.stringify(v) : String(v))
      : v;
  }
  return out;
}

function parseOptions(sort, limit) {
  if (sort && typeof sort === 'object') return { sort: sort.sort, limit: sort.limit };
  return { sort, limit };
}
const applySort = (query, sort) => {
  const s = sort || '-created_date';
  const desc = String(s).startsWith('-');
  const col = String(s).replace(/^-/, '');
  return query.order(col === 'id' ? 'created_date' : col, { ascending: !desc });
};

async function currentAuthUser() {
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
}

async function ensureProfile(authUser) {
  const { data: existing } = await supabase.from(USER_TABLE).select('*')
    .eq('email', authUser.email).maybeSingle();
  if (existing) return { ...normalize('User', existing), id: authUser.id };
  const profile = {
    email: authUser.email,
    full_name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
    role: 'user', status: 'active', plan: 'free',
    created_date: new Date().toISOString(), updated_date: new Date().toISOString(),
  };
  const { data: created, error } = await supabase.from(USER_TABLE)
    .insert(profile).select().single();
  if (error) throw error;
  return { ...normalize('User', created), id: authUser.id };
}

function makeEntity(entity) {
  const table = TABLE_MAP[entity];
  const idCol = idColumn(entity);
  return {
    async list(sort, limit) {
      const o = parseOptions(sort, limit);
      let q = applySort(supabase.from(table).select('*'), o.sort);
      if (o.limit) q = q.limit(o.limit);
      const { data, error } = await q;
      if (error) throw error;
      return normalizeAll(entity, data);
    },
    async filter(criteria = {}, sort, limit) {
      const o = parseOptions(sort, limit);
      // Support the $or/$regex transcript search the Moments page sends.
      const orClauses = Array.isArray(criteria?.$or) ? criteria.$or : null;
      const { $or, ...rest } = criteria || {};
      void $or;
      const filters = cleanPayload(entity, rest);
      if (rest && rest.id) filters[idCol] = rest.id;
      let q = supabase.from(table).select('*');
      for (const [k, v] of Object.entries(filters)) q = v === null ? q.is(k, null) : q.eq(k, v);
      if (orClauses?.length) {
        const parts = [];
        for (const clause of orClauses) {
          for (const [field, cond] of Object.entries(clause)) {
            if (!(COLUMNS[entity] || []).includes(field)) continue;
            const pattern = String(cond?.$regex ?? cond ?? '').replace(/[%_,()]/g, ' ');
            if (pattern) parts.push(`${field}.ilike.%${pattern}%`);
          }
        }
        if (parts.length) q = q.or(parts.join(','));
      }
      q = applySort(q, o.sort);
      if (o.limit) q = q.limit(o.limit);
      const { data, error } = await q;
      if (error) throw error;
      return normalizeAll(entity, data);
    },
    async get(id) {
      const { data, error } = await supabase.from(table).select('*')
        .eq(idCol, id).maybeSingle();
      if (error) throw error;
      if (!data) { const e = new Error('Record not found'); e.status = 404; throw e; }
      return normalize(entity, data);
    },
    async create(data) {
      const payload = cleanPayload(entity, data);
      const u = await currentAuthUser();
      if (entity !== 'User') {
        payload.legacy_id = globalThis.crypto?.randomUUID
          ? crypto.randomUUID() : String(Date.now());
        if (u) payload.created_by_id = u.id;
        payload.created_date = payload.created_date || new Date().toISOString();
        payload.updated_date = payload.updated_date || payload.created_date;
        if ('is_sample' in payload === false && COLUMNS[entity].includes('is_sample')) {
          payload.is_sample = 'false';
        }
      }
      const { data: row, error } = await supabase.from(table)
        .insert(payload).select().single();
      if (error) throw error;
      return normalize(entity, row);
    },
    async bulkCreate(items) {
      const out = [];
      for (const item of items || []) out.push(await this.create(item));
      return out;
    },
    async update(id, data) {
      const payload = cleanPayload(entity, data);
      payload.updated_date = new Date().toISOString();
      const { data: row, error } = await supabase.from(table)
        .update(payload).eq(idCol, id).select().single();
      if (error) throw error;
      return normalize(entity, row);
    },
    async bulkUpdate(items) {
      const out = [];
      for (const item of items || []) if (item?.id) out.push(await this.update(item.id, item));
      return out;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq(idCol, id);
      if (error) throw error;
      return { id, deleted: true };
    },
    async deleteMany(criteria = {}) {
      const filters = cleanPayload(entity, criteria);
      let q = supabase.from(table).delete();
      for (const [k, v] of Object.entries(filters)) q = q.eq(k, v);
      const { error } = await q;
      if (error) throw error;
      return { deleted: true };
    },
    subscribe(callback) {
      const channel = supabase
        .channel(`${table}-${Math.random().toString(36).slice(2, 9)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
          const typeMap = { INSERT: 'create', UPDATE: 'update', DELETE: 'delete' };
          const row = payload.new && Object.keys(payload.new).length ? payload.new : payload.old;
          callback({
            type: typeMap[payload.eventType] || 'update',
            id: row?.legacy_id || row?.email,
            data: normalize(entity, payload.new && Object.keys(payload.new).length ? payload.new : payload.old),
          });
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    },
  };
}

const entities = {};
for (const name of Object.keys(TABLE_MAP)) entities[name] = makeEntity(name);

const PROVIDER_MAP = { google: 'google', microsoft: 'azure', facebook: 'facebook', apple: 'apple' };

async function deleteOwnAccount() {
  const u = await currentAuthUser();
  if (!u) { const e = new Error('Not authenticated'); e.status = 401; throw e; }
  await supabase.from('backthatapp_moments').delete().eq('created_by_id', u.id);
  await supabase.from(USER_TABLE).delete().eq('email', u.email);
  await supabase.auth.signOut();
  // Removing the Supabase Auth identity itself needs a service-role
  // service (phase two); profile/moments are deleted and session ended.
  return { ok: true, deleted: true };
}

const auth = {
  async me() {
    const u = await currentAuthUser();
    if (!u) { const err = new Error('Not authenticated'); err.status = 401; throw err; }
    return ensureProfile(u);
  },
  async isAuthenticated() {
    const { data } = await supabase.auth.getSession();
    return !!data?.session;
  },
  async updateMe(data) {
    const u = await currentAuthUser();
    if (!u) { const e = new Error('Not authenticated'); e.status = 401; throw e; }
    await ensureProfile(u);
    const payload = cleanPayload('User', data);
    delete payload.role; delete payload.plan; // entitlement is server-owned
    payload.updated_date = new Date().toISOString();
    const { data: row, error } = await supabase.from(USER_TABLE)
      .update(payload).eq('email', u.email).select().single();
    if (error) throw error;
    return { ...normalize('User', row), id: u.id };
  },
  async register({ email, password, ...rest }) {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: window.location.origin + '/',
        data: { full_name: rest.full_name || rest.fullName || '' },
      },
    });
    if (error) throw error;
    return data;
  },
  async verifyOtp({ email, otpCode }) {
    const { data, error } = await supabase.auth.verifyOtp({
      email, token: otpCode, type: 'signup',
    });
    if (error) throw error;
    return { access_token: data?.session?.access_token || null, user: data?.user || null };
  },
  async resendOtp(email) {
    const { error } = await supabase.auth.resend({
      type: 'signup', email,
      options: { emailRedirectTo: window.location.origin + '/' },
    });
    if (error) throw error;
    return true;
  },
  async loginViaEmailPassword(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },
  // Magic-link sign-in (Supabase Auth email link).
  async loginWithMagicLink(email) {
    const { data, error } = await supabase.auth.signInWithOtp({
      email, options: { emailRedirectTo: window.location.origin + '/' },
    });
    if (error) throw error;
    return data;
  },
  async loginWithProvider(provider, fromUrl) {
    const mapped = PROVIDER_MAP[provider];
    if (!mapped) throw new Error(`Sign-in provider "${provider}" is not available on the sovereign stack.`);
    const redirectTo = new URL(fromUrl || '/', window.location.origin).href;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: mapped, options: { redirectTo },
    });
    if (error) throw error;
    return data;
  },
  async setToken(accessToken) {
    const { data } = await supabase.auth.getSession();
    if (data?.session) return data.session;
    if (accessToken) {
      const err = new Error('No active session to attach this token to. Sign in again.');
      err.status = 401; throw err;
    }
    return null;
  },
  async resetPasswordRequest(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password',
    });
    if (error) throw error;
    return true;
  },
  async resetPassword({ newPassword }) {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) throw new Error('This reset link has expired or already been used. Request a new one.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return true;
  },
  async deleteAccount() { return deleteOwnAccount(); },
  async logout(redirectUrl) {
    await supabase.auth.signOut();
    if (redirectUrl) window.location.href = redirectUrl;
  },
  redirectToLogin() {
    if (!window.location.pathname.startsWith('/login')) window.location.href = '/login';
  },
};

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365 * 10;
async function uploadToVault(file) {
  const u = await currentAuthUser();
  const path = `${u?.id || 'anon'}/${Date.now()}-${(file?.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file);
  if (error) throw error;
  return path;
}

async function invokeLlm({ prompt, response_json_schema } = {}) {
  const res = await fetch('/api/invoke-llm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, response_json_schema }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `AI service error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data.output ?? '';
}

const integrations = {
  Core: {
    async UploadFile({ file }) {
      const path = await uploadToVault(file);
      const { data, error } = await supabase.storage.from(BUCKET)
        .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
      if (error) throw error;
      return { file_url: data.signedUrl, file_path: path, file_uri: path };
    },
    async UploadPublicFile({ file }) { return this.UploadFile({ file }); },
    async UploadPrivateFile({ file }) {
      const path = await uploadToVault(file);
      return { file_path: path, file_uri: path };
    },
    async CreateFileSignedUrl({ file_path, file_uri, expires_in }) {
      const { data, error } = await supabase.storage.from(BUCKET)
        .createSignedUrl(file_path || file_uri, expires_in || SIGNED_URL_TTL_SECONDS);
      if (error) throw error;
      return { signed_url: data.signedUrl };
    },
    async SendEmail() {
      throw new Error('SendEmail has not been migrated yet: email runs in phase two on a sovereign service with Brad\'s own mail credentials. Nothing was sent.');
    },
    async InvokeLLM(args) {
      const output = await invokeLlm(args || {});
      if (args?.response_json_schema) {
        try { return JSON.parse(output); } catch { return output; }
      }
      return output;
    },
  },
};

const analytics = { track() {} };

const connectors = {
  async connectAppUser() {
    throw new Error('Cloud-account linking (Dropbox/Drive) has not been migrated yet: it needs Brad\'s own OAuth app in phase two. Nothing was connected.');
  },
  async disconnectAppUser() {
    throw new Error('Cloud-account linking has not been migrated yet, so there is nothing to disconnect on the sovereign stack.');
  },
};

const functions = {
  async invoke(name, args = {}) {
    if (name === 'deleteUserAccount') return { data: await deleteOwnAccount() };
    if (name === 'dropboxStatus') return { data: { connected: false } };
    if (name === 'searchMoments') {
      const query = String(args.query || '').slice(0, 500);
      const corpus = Array.isArray(args.recordings) ? args.recordings : [];
      if (!query) throw new Error('query is required');
      const prompt =
        'You are a moment-retrieval assistant for an ambient audio capture app called "Back That App Up!". ' +
        'Return the recordings that best match the query, ranked by relevance. Use date/time, time-of-day, trigger type, location, tags, and transcript to match. ' +
        `"Today" is ${new Date().toISOString()}. Resolve relative dates (yesterday, last Tuesday, this morning) against it.\n\n` +
        `Query: "${query}"\n\nRecordings:\n${JSON.stringify(corpus)}\n\n` +
        'Return JSON: { "summary": one short sentence, "matches": [ { "id": string, "reason": string } ] } most relevant first. ' +
        'Only use ids present in the list. If none match, return empty matches with a helpful summary.';
      const output = await invokeLlm({ prompt });
      let result;
      try { result = JSON.parse(String(output).replace(/^```(?:json)?\s*|\s*```$/g, '')); }
      catch { result = { summary: 'No response.', matches: [] }; }
      return { data: { result } };
    }
    if (name === 'transcribeRecording' || name === 'transcribeMoment') {
      throw new Error('Transcription has not been migrated yet: it needs a sovereign speech-to-text service with Brad\'s own API key (phase two). Your recording is saved; no audio was sent anywhere.');
    }
    if (name === 'dropboxUpload' || name === 'driveUpload') {
      throw new Error('Cloud upload has not been migrated yet: it needs Brad\'s own Dropbox/Google OAuth app in phase two. Nothing was uploaded.');
    }
    throw new Error(`Function "${name}" has not been migrated yet: it runs in phase two on a sovereign service. Nothing was sent to the old platform.`);
  },
};

export const sovereign = {
  entities, auth, functions, integrations, connectors, analytics,
  app: { async getPublicSettings() { return { id: 'back-that-app-up', public_settings: {} }; } },
};
