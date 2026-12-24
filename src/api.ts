// Typed-ish RPC client for the standalone build. Every call POSTs
// { action, args, token } to the Vercel serverless function in
// api/actions.js, which holds all secrets (Cartesia key) server-side.
// The session token is attached automatically so the server can refuse
// anonymous use of the owner's Cartesia quota.

type Args = Record<string, unknown>;

async function call<T>(action: string, args: Args = {}): Promise<T> {
  let token = "";
  try {
    token = window.localStorage.getItem("zsi_session_token") ?? "";
  } catch {
    /* storage unavailable */
  }
  let res: Response;
  try {
    res = await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, args, token }),
    });
  } catch {
    throw new Error("There is a connection problem. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };
  if (!res.ok || data.error) {
    throw new Error(data.error || `Something went wrong (error ${res.status}). Please try again.`);
  }
  return data.result as T;
}

export interface AuthUser {
  name: string;
  email: string;
  picture: string;
  owner: boolean;
  provider?: string;
}
export interface AuthSession {
  token: string;
  user: AuthUser;
}
export interface AccountVoice {
  id: string;
  name: string;
  tagline?: string;
  language: string;
  gender: string;
  description: string;
  tags?: string[];
  previewUrl: string | null;
}

export const api = {
  getAuthConfig: (_args: Args = {}) =>
    call<{
      googleClientId: string;
      supabaseUrl: string;
      supabaseAnonKey: string;
      cartesiaConfigured: boolean;
    }>("getAuthConfig"),
  saveGoogleClientId: (args: { clientId: string; token?: string }) =>
    call<{ ok: boolean }>("saveGoogleClientId", args),
  signUp: (args: { name: string; email: string; password: string }) =>
    call<{
      ok: boolean;
      needsConfirmation: boolean;
      alreadyRegistered: boolean;
      token: string;
      user: AuthUser | null;
    }>("signUp", args),
  resendConfirmation: (args: { email: string }) => call<{ ok: boolean }>("resendConfirmation", args),
  logIn: (args: { email: string; password: string }) => call<AuthSession>("logIn", args),
  requestPasswordReset: (args: { email: string }) => call<{ ok: boolean }>("requestPasswordReset", args),
  resetPassword: (args: { token: string; password: string }) => call<AuthSession>("resetPassword", args),
  googleLogIn: (args: { credential: string; clientId?: string }) => call<AuthSession>("googleLogIn", args),
  me: (args: { token: string }) => call<{ user: AuthUser | null }>("me", args),
  logOut: (args: { token: string }) => call<{ ok: boolean }>("logOut", args),
  updateProfileName: (args: { token: string; name: string }) =>
    call<{ user: AuthUser }>("updateProfileName", args),
  changeEmail: (args: { token: string; email: string }) =>
    call<{ ok: boolean; message: string }>("changeEmail", args),
  changePassword: (args: { token: string; currentPassword?: string; newPassword: string }) =>
    call<{ ok: boolean; message: string }>("changePassword", args),
  listHistory: (_args: Args = {}) =>
    call<{
      generations: { id: number; text: string; emotion: string; voiceName: string; language: string; engine: string; createdAt: string }[];
      transcripts: { id: number; text: string; language: string; engine: string; createdAt: string }[];
    }>("listHistory"),
  saveGeneration: (args: { text: string; emotion: string; voiceName: string; language: string; engine: string }) =>
    call<{ id: number }>("saveGeneration", args),
  saveTranscript: (args: { text: string; language: string; engine: string }) =>
    call<{ id: number }>("saveTranscript", args),
  deleteHistoryItem: (args: { kind: "generation" | "transcript"; id: number }) =>
    call<{ ok: boolean }>("deleteHistoryItem", args),
  cartesiaVoices: (args: { apiKey: string }) => call<{ voices: AccountVoice[] }>("cartesiaVoices", args),
  cartesiaTts: (args: {
    apiKey: string;
    transcript: string;
    voiceId: string;
    language: string;
    emotion: string;
    speed: number;
    volume: number;
    sampleRate: number;
    pronunciationDictId?: string;
    normalization?: string;
  }) => call<{ audioBase64: string; contentType: string }>("cartesiaTts", args),
  cartesiaStt: (args: { apiKey: string; fileBase64: string; mimeType: string; fileName: string; language: string }) =>
    call<{ text: string; words: { word: string; start: number; end: number }[] }>("cartesiaStt", args),
  supabaseTest: (args: { projectUrl: string; anonKey: string; token?: string }) =>
    call<{ generationsTable: boolean; transcriptsTable: boolean }>("supabaseTest", args),
  supabaseInsert: (args: Args) => call<{ ok: boolean }>("supabaseInsert", args),
  supabaseHistory: (args: { projectUrl: string; anonKey: string; accessToken?: string }) =>
    call<{
      generations: { id: string; text: string; emotion: string; voiceName: string; language: string; engine: string; createdAt: string }[];
      transcripts: { id: string; text: string; language: string; engine: string; createdAt: string }[];
    }>("supabaseHistory", args),
  supabaseDelete: (args: Args) => call<{ ok: boolean }>("supabaseDelete", args),
};
