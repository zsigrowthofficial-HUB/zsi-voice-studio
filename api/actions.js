// ZSI Voice Studio — standalone server API (Vercel serverless function).
//
// One POST endpoint: { action, args, token } -> { result } | { error }.
// All secrets live in Vercel environment variables (see .env.example):
// the Cartesia API key never reaches the browser, and Cartesia calls
// require a signed-in session so anonymous visitors cannot spend the
// owner's quota. Accounts + history run on Supabase (Auth + Postgres
// with own-row RLS). Google sign-in uses the in-page GIS account picker
// and exchanges the ID token with Supabase server-side — no redirects.

import { createHmac, timingSafeEqual } from "node:crypto";

export const config = { maxDuration: 60 };

const OWNER_EMAIL = (process.env.OWNER_EMAIL || "zsigrowthofficial@gmail.com").toLowerCase();
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const CARTESIA_API_KEY = process.env.CARTESIA_API_KEY || "";
const SESSION_SECRET = process.env.SESSION_SECRET || "";
const SITE_URL = (process.env.SITE_URL || "").replace(/\/$/, "");

// --- Temp / disposable mail block -------------------------------------------
// Nobody may sign up or log in with a temporary email address. Enforced
// server-side on every entry path. Privacy alias services people keep
// long-term (SimpleLogin, AnonAddy, DuckDuckGo, Hide My Email) are NOT
// blocked.
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  // Guerrilla Mail family
  "grr.la", "sharklasers.com", "spam4.me", "pokemail.net",
  // Mail.tm / Temp Mail Plus / DropMail rotating domains
  "mail.tm", "mail.gw", "dropmail.me", "dropmail.to",
  "fexpost.com", "fexbox.org", "fextemp.com", "merepost.com", "chitthi.in",
  "any.pink", "rover.info", "mailbox.in.ua",
  // Mailinator alternate domains
  "superrito.com", "tradermail.info", "suremail.info", "veryrealemail.com",
  "thisisnotmyrealemail.com", "bobmail.info", "spamherelots.com",
  "chammy.info", "binkmail.com", "safersignup.de",
  // Yopmail alternate domains
  "cool.fr.nf", "jetable.fr.nf", "nospam.ze.tc", "nomail.xl.cx",
  "mega.zik.dj", "speed.1s.fr", "courriel.fr.nf", "moncourrier.fr.nf",
  "monemail.fr.nf", "monmail.fr.nf",
  // Well-known disposable inboxes
  "maildrop.cc", "maildrop.xyz", "mytemp.email", "generator.email",
  "emailnator.com", "gmailnator.com", "anonbox.net", "anonymbox.com",
  "bccto.me", "bugmenot.com", "discard.email", "emltmp.com", "emlhub.com",
  "emlpro.com", "emltemp.com", "getairmail.com", "gishpuppy.com",
  "harakirimail.com", "hidemail.de", "ieatspam.eu", "ieatspam.info",
  "inboxclean.com", "inboxclean.org", "inboxed.com", "instantemailaddress.com",
  "ipoo.org", "kasmail.com", "kurzepost.de", "lackmail.net", "lackmail.ru",
  "lastmail.co", "loadby.us", "lolfreak.net", "lookugly.com", "losemymail.com",
  "lr78.com", "luckymail.org", "m21.cc", "magamail.com", "mail.wtf",
  "mail333.com", "mail4trash.com", "mail72.com", "mail7.io", "mail7.net",
  "mailair.com", "mailas.com", "mailback.com", "mailbidon.com",
  "mailblocks.com", "mailbucket.org", "mailcat.biz", "mailcentric.com",
  "mailchute.com", "mailde.de", "mailde.info", "mailde.net", "maildu.de",
  "maildx.com", "maileater.com", "maileimer.de", "mailfall.com",
  "mailfish.de", "mailforspam.com", "mailfreeonline.com", "mailfs.com",
  "mailgen.biz", "mailguard.me", "mailhazard.com", "mailhazard.us",
  "mailin8r.com", "mailin8r.net", "mailincubator.com", "mailismagic.com",
  "mailkap.com", "mailline.net", "mailmight.com", "mailmoat.com",
  "mailmoth.com", "mailnator.com", "mailna.me", "mailna.in", "mailna.co",
  "mailnull.com", "mailocracy.com", "mailok.biz", "mailole.com",
  "mailoop.com", "mailorg.org", "mailox.fun", "mailpick.biz",
  "mailpoof.com", "mailproxsy.com", "mailquack.com", "mailrock.biz",
  "mailrock.info", "mailrock.net", "mailrock.org", "mailrock.pro",
  "mailrock.top", "mailrock.us", "mailrock.xyz", "mailsac.com",
  "mailshell.com", "mailslapping.com", "mailslite.com", "mailswamp.com",
  "mailt.net", "mailtash.com", "mailtome.de", "mailtome.info",
  "mailtothis.com", "mailtrash.net", "mailtv.net", "mailtv.org",
  "mailvictim.com", "mailwait.com", "mailzilla.com",
  "mailexpire.com", "mailinater.com", "mailsiphon.com", "mintemail.com",
  "nurfuerspam.de", "objectmail.com", "oneoffemail.com",
  "pookmail.com", "recursor.net", "selfdestructingmail.com",
  "sendspamhere.com", "soodonims.com", "spamavert.com", "spamcon.org",
  "spamex.com", "spamhole.com", "spaml.com", "spaml.de", "spammotel.com",
  "spamspot.com", "teleworm.us", "thankyou2010.com", "throwam.com",
  "tilien.com", "trashymail.com", "trashymail.net", "twinmail.de",
  "uggsrock.com", "vomoto.com", "wuzupmail.net", "xoxy.net", "yep.it",
  "zehnminutenmail.de", "zippymail.info", "zoemail.com", "zoemail.net",
  "zoemail.org", "0-mail.com", "0815.ru", "0815.su", "0clickemail.com",
  "0wnd.net", "0wnd.org", "2prong.com", "6ip.us", "9ox.net", "ahem.email",
  "akapost.com", "altmails.com", "amail.club", "antichef.com",
  "antichef.net", "antispam.de", "antispammail.de", "asdfmail.net",
  "asoee.com", "badoop.com", "beddly.com", "beefmilk.com", "bestmail.ws",
  "blahmail.com", "boun.cr", "bouncr.com", "boxformail.in", "boximail.com",
  "brtmail.com", "btcmail.pw", "byom.de", "centermail.com", "centermail.net",
  "centermail.org", "chickenkiller.com", "chogmail.com", "classicmail.co.za",
  "clearwatermail.info", "clrmail.com", "cmail.com", "cmail.net",
  "cmail.org", "jetable.org", "jetable.com", "jetable.net",
]);

const DISPOSABLE_EMAIL_PATTERNS = [
  "tempmail", "temp-mail", "tempemail", "temp-email", "temporarymail",
  "temporary-mail", "temporaryemail", "temporary-email", "tempinbox",
  "temp-inbox", "tmpmail", "tmp-mail", "mailtemp", "mail-temp",
  "disposablemail", "disposable-mail", "disposableemail", "disposable-email",
  "disposableinbox", "disposable-inbox", "throwaway", "trashmail",
  "trash-mail", "trashymail", "guerrillamail", "mailinator", "yopmail",
  "minutemail", "minute-mail", "10minemail", "fakemail", "fakeinbox",
  "fake-mail", "fake-email", "emailfake", "email-fake", "burnermail",
  "burner-mail", "getnada", "mohmal", "emailondeck", "mailnesia",
  "spamgourmet", "inboxkitten", "mytempmail", "anonbox", "anonymbox",
  "spambox", "spamfree", "jetable", "mintemail", "pookmail", "mailcatch",
  "kasmail", "mailexpire", "oneoffemail", "sharklasers", "emailnator",
  "gmailnator", "fexpost", "fexbox", "fextemp", "merepost", "discardmail",
  "harakirimail", "instantmail", "junkmail", "killmail", "mailsac",
  "mailnator", "mailhazard", "mailforspam", "mailtrash", "zoemail",
  "zehnminutenmail", "bccto", "bugmenot", "emltemp", "temp-mailer",
];

const TEMP_MAIL_MESSAGE =
  "Temporary email is not allowed. Use a real email, like Gmail.";

function isDisposableEmail(email) {
  const domain = String(email || "").trim().toLowerCase().split("@").pop() ?? "";
  if (!domain || !domain.includes(".")) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return DISPOSABLE_EMAIL_PATTERNS.some((pattern) => domain.includes(pattern));
}

function assertNotDisposableEmail(email) {
  if (isDisposableEmail(email)) throw new Error(TEMP_MAIL_MESSAGE);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function requireSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Accounts are not configured yet. Please try again later.");
  }
}

// --- Supabase Auth ------------------------------------------------------------

async function supabaseAuthFetch(path, init = {}) {
  requireSupabase();
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(30_000),
  });
}

const NETWORK_ERROR_MESSAGE =
  "There is a connection problem. Check your connection and try again.";

async function supabaseAuthCall(path, init = {}) {
  try {
    return await supabaseAuthFetch(path, init);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Accounts are not")) throw err;
    throw new Error(NETWORK_ERROR_MESSAGE);
  }
}

// Every known Supabase Auth failure gets a specific message a customer
// can act on — never a generic "something went wrong".
function supabaseAuthError(status, data, context = "login") {
  const code = String(data.error_code ?? data.code ?? "");
  const raw = String(data.msg ?? data.message ?? data.error_description ?? data.error ?? "");
  const lower = raw.toLowerCase();
  const waitSeconds = lower.match(/after (\d+) seconds?/)?.[1];
  if (code === "user_already_exists" || lower.includes("already registered") || lower.includes("already exists"))
    return "An account already exists for this email. Log in instead of signing up — forgot your password? Tap 'Forgot password?'";
  if (code === "email_not_confirmed" || lower.includes("email not confirmed"))
    return "Your account is created — just confirm your email. Click the confirmation link in your inbox (check Spam too), then log in here.";
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    status === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("for security purposes")
  )
    return waitSeconds
      ? `A confirmation email was just sent. Wait ${waitSeconds} seconds, check your inbox (Spam too), then click the link and log in.`
      : "Too many attempts. Wait a few minutes and try again — if you already signed up, check your inbox for the confirmation link.";
  if (code === "weak_password" || lower.includes("weak") || lower.includes("password should") || lower.includes("password is"))
    return "That password is too weak. Create a strong password with at least 6 characters — mix letters and numbers, like your name plus a number only you would remember.";
  if (code === "email_address_not_authorized" || lower.includes("not authorized"))
    return "A confirmation email could not be sent to this address. Use another real email (like Gmail), or log in with Continue with Google.";
  if (lower.includes("error sending") || lower.includes("sending confirmation") || lower.includes("sending email"))
    return "Your account is created, but the confirmation email could not be sent. Wait a few minutes and tap 'Resend confirmation email', or log in with Continue with Google.";
  if (
    code === "email_address_invalid" ||
    code === "validation_failed" ||
    lower.includes("invalid email") ||
    lower.includes("unable to validate email") ||
    (lower.includes("email address") && lower.includes("invalid"))
  )
    return "That email does not look valid. Enter a valid email, like you@gmail.com — check the spelling and try again.";
  if (code === "invalid_credentials" || lower.includes("invalid login credentials"))
    return "Email or password is incorrect. Check both and log in again — forgot your password? Tap 'Forgot password?'";
  if (code === "signup_disabled" || code === "email_provider_disabled" || lower.includes("signups not allowed") || lower.includes("signup is disabled"))
    return "Sign-up is currently closed. Try again later, or log in with Continue with Google.";
  if (code === "same_password" || lower.includes("same as") || lower.includes("different from the old"))
    return "Choose a new password that is different from your old one.";
  if (lower.includes("expired") || lower.includes("invalid token") || lower.includes("jwt") || code === "session_expired")
    return "That link has expired. Request a new link and click it right away.";
  if (code === "captcha_failed" || lower.includes("captcha"))
    return "The security check did not pass. Reopen the page and try again.";
  if (context === "signup")
    return `Your account could not be created (error ${status}). Check your email and password and try again — if you have already signed up, log in instead.`;
  if (context === "reset")
    return `Your password was not changed (error ${status}). Request a new reset link and try again.`;
  return `Login failed (error ${status}). Check your email and password and try again.`;
}

function publicSupabaseUser(user) {
  const email = normalizeEmail(user?.email ?? "");
  const meta = user?.user_metadata ?? {};
  const provider = String(user?.app_metadata?.provider ?? "");
  const providers = Array.isArray(user?.app_metadata?.providers)
    ? user.app_metadata.providers.map(String)
    : [];
  return {
    name: String(meta.name ?? meta.full_name ?? email.split("@")[0] ?? email),
    email,
    picture: String(meta.picture ?? meta.avatar_url ?? ""),
    // Owner only for the owner's Google-verified account — an
    // email/password signup with the owner's address never unlocks it.
    owner: email === OWNER_EMAIL && (provider === "google" || providers.includes("google")),
    provider: providers.length > 0 ? providers.join(",") : provider,
  };
}

// --- Local signed session (Google fallback) -----------------------------------
// Used only if the Supabase ID-token exchange ever fails: the verified
// Google identity is carried in an HMAC-signed token (SESSION_SECRET).

function signLocalSession(user) {
  if (!SESSION_SECRET) return "";
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 30 * 24 * 60 * 60 * 1000 }),
  ).toString("base64url");
  const sig = createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `local.${payload}.${sig}`;
}

function readLocalSession(token) {
  if (!SESSION_SECRET || !token.startsWith("local.")) return null;
  const [, payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!user.email || user.exp < Date.now() || isDisposableEmail(user.email)) return null;
    return {
      name: String(user.name ?? user.email),
      email: normalizeEmail(user.email),
      picture: String(user.picture ?? ""),
      owner: user.owner === true && normalizeEmail(user.email) === OWNER_EMAIL,
      provider: "google",
    };
  } catch {
    return null;
  }
}

// Resolve a session token to its user, or null. Supabase tokens are
// verified against Supabase; local tokens against the HMAC signature.
async function userForToken(token) {
  if (!token) return null;
  if (token.startsWith("local.")) return readLocalSession(token);
  if (!token.includes(".")) return null;
  try {
    const res = await supabaseAuthFetch("/auth/v1/user", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (isDisposableEmail(user.email ?? "")) return null;
    return { ...publicSupabaseUser(user), id: String(user.id ?? "") };
  } catch {
    return null;
  }
}

async function requireUser(token) {
  const user = await userForToken(token);
  if (!user) throw new Error("Please log in first.");
  return user;
}

// --- Cartesia proxy -------------------------------------------------------------
// The key comes from the server environment. An owner-pasted key from
// Settings (per-request) still works and wins; it is never stored.

function resolveCartesiaKey(args) {
  const supplied = String(args.apiKey || "").trim();
  const key = supplied && supplied !== "server-managed" ? supplied : CARTESIA_API_KEY;
  if (!key) throw new Error("Voice generation is not available right now — the voice service is not configured yet. Please try again later.");
  return key;
}

async function cartesiaFetch(url, apiKey, init = {}) {
  try {
    return await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
        "Cartesia-Version": "2026-08-14",
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new Error(
      `The request did not reach the Cartesia server (${err instanceof Error ? err.message : "network error"}). Check your connection and try again.`,
    );
  }
}

async function cartesiaError(label, res) {
  const detail = (await res.text().catch(() => "")).slice(0, 200);
  const lower = detail.toLowerCase();
  // Exact causes in plain English — missing configuration and exhausted
  // credits must never surface as a silent failure or a raw API dump.
  if (res.status === 402 || /credit|quota|insufficient|billing|payment/.test(lower)) {
    return `${label} failed: the voice service has run out of credits. Please try again later.`;
  }
  if (res.status === 401 || res.status === 403) {
    return `${label} failed: the voice service is not configured correctly. Please try again later.`;
  }
  if (res.status === 429) {
    return `${label} failed: the voice service is busy right now (rate limit). Wait a moment and try again.`;
  }
  return `${label} failed (${res.status}). ${detail}`;
}

// --- Supabase history (own-row RLS via the customer's session) -----------------

function supabaseBase(projectUrl) {
  let parsed;
  try {
    parsed = new URL(String(projectUrl || "").trim());
  } catch {
    throw new Error("That Supabase Project URL is not valid. Example: https://abcdefgh.supabase.co");
  }
  if (parsed.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/i.test(parsed.hostname)) {
    throw new Error("Only a Supabase project URL works — paste it in the form https://<project>.supabase.co.");
  }
  return `https://${parsed.hostname}`;
}

async function supabaseFetch(url, anonKey, init = {}) {
  const { accessToken, ...rest } = init;
  try {
    return await fetch(url, {
      ...rest,
      headers: {
        apikey: anonKey,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(rest.headers ?? {}),
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new Error(
      `The request did not reach Supabase (${err instanceof Error ? err.message : "network error"}).`,
    );
  }
}

async function supabaseError(res) {
  const detail = (await res.text().catch(() => "")).slice(0, 200);
  if (res.status === 401 || res.status === 403) {
    return `Supabase did not accept the key (${res.status}). ${detail}`;
  }
  if (res.status === 404) {
    return `Supabase table not found (${res.status}). Run supabase/schema.sql once in the Supabase SQL Editor. ${detail}`;
  }
  return `Supabase request failed (${res.status}). ${detail}`;
}

// --- Input helpers ---------------------------------------------------------------

function str(v, max) {
  return String(v ?? "").trim().slice(0, max);
}
function num(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

// --- Actions ---------------------------------------------------------------------

const actions = {
  async getAuthConfig() {
    return {
      googleClientId: GOOGLE_CLIENT_ID,
      supabaseUrl: SUPABASE_URL,
      supabaseAnonKey: SUPABASE_ANON_KEY,
      cartesiaConfigured: Boolean(CARTESIA_API_KEY),
    };
  },

  // Google Client ID is managed via the GOOGLE_CLIENT_ID env var on the
  // hosted build; Settings saves are acknowledged but not persisted.
  // Owner-session gated like every other owner control: a customer or
  // anonymous caller can never change (or probe) site configuration.
  async saveGoogleClientId(args, ctx) {
    const user = await userForToken(ctx.token || str(args.token, 4000));
    if (!user?.owner) return { ok: false };
    return { ok: false };
  },

  async signUp(args) {
    const name = str(args.name, 80);
    const email = normalizeEmail(args.email);
    const password = String(args.password || "");
    if (name.length < 2) throw new Error("Enter your name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("That email does not look valid. Enter a valid email, like you@gmail.com.");
    if (password.length < 6) throw new Error("Create a strong password with at least 6 characters.");
    assertNotDisposableEmail(email);
    if (email === OWNER_EMAIL) {
      throw new Error(
        "This is the owner's email — sign-up is not available for it. Tap 'Continue with Google' above to log in with this Google account.",
      );
    }
    const redirect = SITE_URL ? `?redirect_to=${encodeURIComponent(SITE_URL)}` : "";
    const res = await supabaseAuthCall(`/auth/v1/signup${redirect}`, {
      method: "POST",
      body: JSON.stringify({ email, password, data: { name, full_name: name } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data, "signup"));
    // Already-registered emails return a user with NO identities.
    const identities = Array.isArray(data.identities) ? data.identities : null;
    if (identities !== null && identities.length === 0) {
      return { ok: true, needsConfirmation: false, alreadyRegistered: true, token: "", user: null };
    }
    if (typeof data.access_token === "string" && data.access_token) {
      return {
        ok: true,
        needsConfirmation: false,
        alreadyRegistered: false,
        token: data.access_token,
        user: publicSupabaseUser(data.user ?? data),
      };
    }
    return { ok: true, needsConfirmation: true, alreadyRegistered: false, token: "", user: null };
  },

  async resendConfirmation(args) {
    const email = normalizeEmail(args.email);
    assertNotDisposableEmail(email);
    const res = await supabaseAuthCall("/auth/v1/resend", {
      method: "POST",
      body: JSON.stringify({ type: "signup", email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data, "signup"));
    return { ok: true };
  },

  async logIn(args) {
    assertNotDisposableEmail(args.email);
    const res = await supabaseAuthCall("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email: normalizeEmail(args.email), password: String(args.password || "") }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.access_token !== "string") {
      throw new Error(supabaseAuthError(res.status, data));
    }
    return { token: data.access_token, user: publicSupabaseUser(data.user ?? {}) };
  },

  async requestPasswordReset(args) {
    const email = normalizeEmail(args.email);
    assertNotDisposableEmail(email);
    // Always report success: account existence is never revealed.
    const redirect = SITE_URL ? `?redirect_to=${encodeURIComponent(SITE_URL)}` : "";
    await supabaseAuthFetch(`/auth/v1/recover${redirect}`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }).catch(() => null);
    return { ok: true };
  },

  async resetPassword(args) {
    const token = str(args.token, 4000);
    const password = String(args.password || "");
    if (password.length < 6) throw new Error("Create a strong password with at least 6 characters.");
    const userRes = await supabaseAuthCall("/auth/v1/user", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) throw new Error("That reset link has expired. Request a new link.");
    const user = await userRes.json();
    assertNotDisposableEmail(user.email ?? "");
    const res = await supabaseAuthCall("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data, "reset"));
    return { token, user: publicSupabaseUser(user) };
  },

  async googleLogIn(args) {
    const credential = str(args.credential, 4000);
    const clientId = GOOGLE_CLIENT_ID || str(args.clientId, 300);
    if (!clientId) throw new Error("Google login is not available yet. Please log in with email.");
    let info;
    try {
      const res = await fetch("https://oauth2.googleapis.com/tokeninfo", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ id_token: credential }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error("verify failed");
      info = await res.json();
    } catch {
      throw new Error("Google login could not be verified. Please try again.");
    }
    const email = typeof info.email === "string" ? normalizeEmail(info.email) : "";
    const sub = typeof info.sub === "string" ? info.sub : "";
    const verified = info.email_verified === true || info.email_verified === "true";
    if (info.aud !== clientId || !email || !sub || !verified) {
      throw new Error("Google login could not be verified. Please try again.");
    }
    assertNotDisposableEmail(email);
    // Exchange the Google ID token with Supabase Auth so the customer
    // gets a real Supabase session (own-row history RLS included).
    try {
      const exchange = await supabaseAuthFetch("/auth/v1/token?grant_type=id_token", {
        method: "POST",
        body: JSON.stringify({ provider: "google", id_token: credential }),
      });
      if (exchange.ok) {
        const data = await exchange.json().catch(() => ({}));
        if (
          typeof data.access_token === "string" &&
          data.access_token &&
          normalizeEmail(data.user?.email ?? "") === email
        ) {
          return { token: data.access_token, user: publicSupabaseUser(data.user ?? {}) };
        }
      }
    } catch {
      /* fall through to the local signed session */
    }
    const user = {
      name: typeof info.name === "string" && info.name ? info.name : email.split("@")[0] ?? email,
      email,
      picture: typeof info.picture === "string" ? info.picture : "",
      owner: email === OWNER_EMAIL,
    };
    const token = signLocalSession(user);
    if (!token) throw new Error("Google login could not be completed. Please log in with email.");
    return { token, user };
  },

  async me(args) {
    const meUser = await userForToken(str(args.token, 4000));
    if (meUser) delete meUser.id;
    return { user: meUser };
  },

  async logOut(args) {
    const token = str(args.token, 4000);
    if (token && token.includes(".") && !token.startsWith("local.")) {
      await supabaseAuthFetch("/auth/v1/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    return { ok: true };
  },

  // Profile (separate page): change name / email (confirmation link) /
  // password via real Supabase Auth flows. Owner Google account identity
  // is protected; nobody can move onto the owner's email.
  async updateProfileName(args) {
    const token = str(args.token, 4000);
    const name = str(args.name, 80);
    if (name.length < 2) throw new Error("Enter your name (at least 2 characters).");
    if (!token || token.startsWith("local.")) {
      throw new Error("Please log in again, then change your name from Profile.");
    }
    await requireUser(token);
    const res = await supabaseAuthCall("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: { name, full_name: name } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data));
    return { user: publicSupabaseUser(data) };
  },

  async changeEmail(args) {
    const token = str(args.token, 4000);
    const email = normalizeEmail(str(args.email, 200));
    assertNotDisposableEmail(email);
    if (!token || token.startsWith("local.")) {
      throw new Error("Please log in again, then change your email from Profile.");
    }
    const current = await requireUser(token);
    if (current.email === OWNER_EMAIL) {
      throw new Error("The owner account email cannot be changed here — owner controls are tied to this Google account.");
    }
    if (email === OWNER_EMAIL) {
      throw new Error("That email belongs to the owner account and cannot be used here.");
    }
    if (email === current.email) {
      throw new Error("That is already your email. Enter a different email to change it.");
    }
    const res = await supabaseAuthCall("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data));
    return {
      ok: true,
      message: `Confirmation link sent to ${email}. Click it to finish changing your email — until then, ${current.email} stays your login email.`,
    };
  },

  async changePassword(args) {
    const token = str(args.token, 4000);
    const currentPassword = String(args.currentPassword ?? "");
    const newPassword = String(args.newPassword ?? "");
    if (newPassword.length < 6) {
      throw new Error("Create a strong password with at least 6 characters — mix letters and numbers.");
    }
    if (!token || token.startsWith("local.")) {
      throw new Error("Please log in again, then change your password from Profile.");
    }
    const current = await requireUser(token);
    if (current.email === OWNER_EMAIL) {
      throw new Error("The owner account signs in with Google only — no password can be set for it.");
    }
    const hasPassword = String(current.provider ?? "").includes("email");
    if (hasPassword) {
      if (!currentPassword) {
        throw new Error("Enter your current password first, then your new password.");
      }
      const verify = await supabaseAuthCall("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email: current.email, password: currentPassword }),
      });
      if (!verify.ok) {
        throw new Error("Your current password is incorrect. Check it and try again.");
      }
    }
    const res = await supabaseAuthCall("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password: newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(supabaseAuthError(res.status, data, "reset"));
    return {
      ok: true,
      message: hasPassword
        ? "Password changed. Use the new password next time you log in."
        : "Password set. You can now also log in with your email and this password.",
    };
  },

  // History lives in Supabase (per-customer RLS). The local-history
  // actions remain as no-ops so the client contract is unchanged.
  async listHistory() {
    return { generations: [], transcripts: [] };
  },
  async saveGeneration() {
    return { id: 0 };
  },
  async saveTranscript() {
    return { id: 0 };
  },
  async deleteHistoryItem() {
    return { ok: true };
  },

  async cartesiaVoices(args, ctx) {
    await requireUser(ctx.token);
    const apiKey = resolveCartesiaKey(args);
    const voices = [];
    let cursor = "";
    for (let page = 0; page < 12; page++) {
      const url = `https://api.cartesia.ai/voices?limit=100&expand[]=preview_file_url${cursor ? `&starting_after=${encodeURIComponent(cursor)}` : ""}`;
      const res = await cartesiaFetch(url, apiKey);
      if (!res.ok) throw new Error(await cartesiaError("Voice list", res));
      const data = await res.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
      for (const v of list) {
        if (typeof v?.id !== "string" || !v.id) continue;
        const genderRaw = typeof v.gender === "string" ? v.gender : "";
        voices.push({
          id: v.id,
          name: typeof v.name === "string" ? v.name : "Unnamed voice",
          tagline: typeof v.tagline === "string" ? v.tagline : undefined,
          language: typeof v.language === "string" ? v.language : "—",
          gender: genderRaw === "masculine" ? "Male" : genderRaw === "feminine" ? "Female" : genderRaw || "—",
          description: typeof v.description === "string" ? v.description : "",
          tags: Array.isArray(v.tags) ? v.tags.filter((t) => typeof t === "string") : undefined,
          previewUrl: typeof v.preview_file_url === "string" ? v.preview_file_url : null,
        });
      }
      const hasMore = !Array.isArray(data) && data?.has_more === true;
      const lastId = voices[voices.length - 1]?.id ?? "";
      if (!hasMore || !lastId || list.length < 100) break;
      cursor = lastId;
    }
    return { voices };
  },

  async cartesiaTts(args, ctx) {
    await requireUser(ctx.token);
    const apiKey = resolveCartesiaKey(args);
    const transcript = str(args.transcript, 5000);
    if (!transcript) throw new Error("Write your script first.");
    const pronunciationDictId = str(args.pronunciationDictId, 200);
    const normalization = str(args.normalization, 40);
    const res = await cartesiaFetch("https://api.cartesia.ai/tts/bytes", apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model_id: "sonic-3.6",
        transcript,
        voice: { mode: "id", id: str(args.voiceId, 200) },
        language: str(args.language, 10) || "ur",
        generation_config: {
          emotion: str(args.emotion, 40) || "excited",
          speed: num(args.speed, 0.6, 1.5, 1),
          volume: num(args.volume, 0.5, 2, 1),
        },
        ...(pronunciationDictId ? { pronunciation_dict_id: pronunciationDictId } : {}),
        ...(normalization && normalization !== "auto" ? { normalization } : {}),
        output_format: {
          container: "wav",
          encoding: "pcm_s16le",
          sample_rate: Math.round(num(args.sampleRate, 8000, 48000, 48000)),
        },
      }),
    });
    if (!res.ok) throw new Error(await cartesiaError("Sonic 3.6 generation", res));
    const bytes = Buffer.from(await res.arrayBuffer());
    return {
      audioBase64: bytes.toString("base64"),
      contentType: res.headers.get("content-type") ?? "audio/wav",
    };
  },

  async cartesiaStt(args, ctx) {
    await requireUser(ctx.token);
    const apiKey = resolveCartesiaKey(args);
    const fileBase64 = String(args.fileBase64 || "");
    // Vercel serverless request bodies cap at ~4.5 MB.
    if (fileBase64.length > 4_000_000) {
      throw new Error("That audio file is too large for the hosted studio (about 3 MB max). Use a shorter clip, or record with the microphone instead.");
    }
    const form = new FormData();
    form.append(
      "file",
      new Blob([Buffer.from(fileBase64, "base64")], { type: str(args.mimeType, 120) || "audio/wav" }),
      str(args.fileName, 200) || "audio.wav",
    );
    form.append("model", "ink-whisper");
    form.append("language", str(args.language, 10) || "ur");
    form.append("timestamp_granularities", "word");
    const res = await cartesiaFetch("https://api.cartesia.ai/stt", apiKey, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error(await cartesiaError("Ink transcription", res));
    const data = await res.json();
    return {
      text: String(data.text ?? data.transcript ?? "").trim(),
      words: Array.isArray(data.words)
        ? data.words.filter(
            (w) => typeof w?.word === "string" && typeof w?.start === "number" && typeof w?.end === "number",
          )
        : [],
    };
  },

  async supabaseTest(args, ctx) {
    const user = await requireUser(ctx.token);
    if (!user.owner) return { generationsTable: false, transcriptsTable: false };
    const base = supabaseBase(args.projectUrl);
    const anonKey = str(args.anonKey, 500);
    const check = async (table) => {
      const res = await supabaseFetch(`${base}/rest/v1/${table}?select=id&limit=1`, anonKey);
      return res.ok;
    };
    return {
      generationsTable: await check("voice_generations"),
      transcriptsTable: await check("voice_transcripts"),
    };
  },

  async supabaseInsert(args) {
    const sessionUser = await requireUser(str(args.accessToken, 4000));
    if (!sessionUser.id) throw new Error("Please log in again.");
    requireSupabase();
    const table = args.kind === "generation" ? "voice_generations" : "voice_transcripts";
    const row =
      args.kind === "generation"
        ? {
            user_id: sessionUser.id,
            text: str(args.text, 20000),
            emotion: str(args.emotion, 40),
            voice_name: str(args.voiceName, 120),
            language: str(args.language, 40),
            engine: str(args.engine, 60),
          }
        : { user_id: sessionUser.id, text: str(args.text, 20000), language: str(args.language, 40), engine: str(args.engine, 60) };
    const res = await supabaseFetch(`${SUPABASE_URL}/rest/v1/${table}`, SUPABASE_ANON_KEY, {
      accessToken: str(args.accessToken, 4000),
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error(await supabaseError(res));
    return { ok: true };
  },

  async supabaseHistory(args) {
    const sessionUser = await requireUser(str(args.accessToken, 4000));
    if (!sessionUser.id) throw new Error("Please log in again.");
    requireSupabase();
    const read = async (table) => {
      const res = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/${table}?select=*&user_id=eq.${encodeURIComponent(sessionUser.id)}&order=created_at.desc&limit=50`,
        SUPABASE_ANON_KEY,
        { accessToken: str(args.accessToken, 4000) },
      );
      if (!res.ok) {
        if (table === "voice_transcripts") return [];
        throw new Error(await supabaseError(res));
      }
      const data = await res.json().catch(() => []);
      return Array.isArray(data) ? data : [];
    };
    const s = (v) => (typeof v === "string" ? v : "");
    const gens = await read("voice_generations");
    const trans = await read("voice_transcripts");
    return {
      generations: gens.map((g) => ({
        id: s(g.id),
        text: s(g.text),
        emotion: s(g.emotion),
        voiceName: s(g.voice_name),
        language: s(g.language),
        engine: s(g.engine),
        createdAt: s(g.created_at),
      })),
      transcripts: trans.map((t) => ({
        id: s(t.id),
        text: s(t.text),
        language: s(t.language),
        engine: s(t.engine),
        createdAt: s(t.created_at),
      })),
    };
  },

  async supabaseDelete(args) {
    const sessionUser = await requireUser(str(args.accessToken, 4000));
    if (!sessionUser.id) throw new Error("Please log in again.");
    requireSupabase();
    const table = args.kind === "generation" ? "voice_generations" : "voice_transcripts";
    const res = await supabaseFetch(
      `${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(str(args.id, 100))}&user_id=eq.${encodeURIComponent(sessionUser.id)}`,
      SUPABASE_ANON_KEY,
      { accessToken: str(args.accessToken, 4000), method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
    if (!res.ok) throw new Error(await supabaseError(res));
    return { ok: true };
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const action = body?.action;
  const args = body?.args && typeof body.args === "object" ? body.args : {};
  const token = typeof body?.token === "string" ? body.token : "";
  const fn = actions[action];
  if (!fn) {
    res.status(400).json({ error: "Unknown action." });
    return;
  }
  try {
    const result = await fn(args, { token });
    res.status(200).json({ result });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Something went wrong. Please try again.",
    });
  }
}
