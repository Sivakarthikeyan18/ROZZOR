import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  hashPassword,
  safeEqualString,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/auth.ts';
import {
  OAUTH_PROVIDER_CONFIGS,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  decodeJwtPayloadUnsafe,
  deleteOAuthSession,
  getOAuthSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveOAuthSession,
  type OAuthProviderId,
} from './server/oauthHelpers.ts';
import { getRepository, RepoError, type StoredUser } from './server/repository.ts';
import { getSupabaseReadiness } from './server/supabaseAdmin.ts';
import { IMAGES } from './server/seedData.ts';
import {
  AI_MAX_ATTACHMENTS_PER_MESSAGE,
  AI_MAX_FILE_SIZE_BYTES,
  AI_SUPPORTED_EXTENSIONS,
  AiUploadError,
  appendConversationMessage,
  checkRateLimit,
  deleteOwnedAttachment,
  getOrCreateConversation,
  getOwnedAttachments,
  getOwnedConversation,
  getTodayUsage,
  listOwnedConversations,
  recordUsage,
  storeAttachmentForOwner,
} from './server/aiStore.ts';
import {
  GeminiApiError,
  getGeminiModel,
  isGeminiConfigured,
  runStreamingChat,
  runStructuredExtraction,
} from './server/geminiService.ts';
import type { AiPortalScope } from './src/shared/aiTypes.ts';
import type {
  AuthProvider,
  CategorySlug,
  CeoCustomerSummary,
  EmailNotificationRecord,
  OrderStatus,
  PortalRole,
  StaffPermission,
  UserProfile,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const categoryEnum = z.enum([
  'mens-clothing-fabrics',
  'cotton-fabrics',
  'readymade-garments',
  'dress-materials',
]);
const roleEnum = z.enum(['customer', 'staff', 'manager', 'ceo']);
const permEnum = z.enum(['online_ops', 'billing', 'restocking']);
const orderStatusEnum = z.enum([
  'pending_confirmation',
  'preparing',
  'ready_for_dispatch',
  'completed',
  'cancelled',
]);
const restockStatusEnum = z.enum(['requested', 'approved', 'received', 'declined']);
const productStatusEnum = z.enum(['active', 'draft', 'archived']);
const tickerIconEnum = z.enum(['tag', 'layers', 'compass', 'arrow-right', 'percent']);

interface AuthedRequest extends Request {
  user?: StoredUser;
}

const verificationOtpMap = new Map<string, { code: string; expiresAt: number }>();
const verifiedEmails = new Set<string>();
const accountProviderMeta = new Map<string, { authProvider: AuthProvider; emailVerified: boolean }>();
const emailNotifications: EmailNotificationRecord[] = [];

function recordEmailNotification(input: Omit<EmailNotificationRecord, 'id' | 'createdAt'>): EmailNotificationRecord {
  const entry: EmailNotificationRecord = {
    id: `mail-${crypto.randomUUID()}`,
    ...input,
    createdAt: new Date().toISOString(),
  };
  emailNotifications.unshift(entry);
  if (emailNotifications.length > 200) {
    emailNotifications.length = 200;
  }
  const webhookUrl = process.env.ROZZOR_ORDER_EMAIL_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
  }
  return entry;
}

function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...profile } = user;
  const meta = accountProviderMeta.get(profile.email.toLowerCase());
  return {
    ...profile,
    emailVerified: meta ? meta.emailVerified : Boolean(profile.emailVerified),
    authProvider: meta ? meta.authProvider : profile.authProvider ?? 'email',
  };
}

function extractSafeUrl(raw: string | undefined, fallback: string): string {
  const value = (raw ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('/')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return fallback;
  }
  return fallback;
}

function isPreviewAuthAllowed(): boolean {
  const readiness = getSupabaseReadiness();
  const disabled = process.env.ROZZOR_DISABLE_DEMO_AUTH?.trim().toLowerCase() === 'true';
  return !disabled && readiness.mode === 'dev_preview_memory';
}

function asyncHandler(fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    fn(req, res, next).catch((err) => {
      if (err instanceof RepoError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('ROZZOR API error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'An internal server error occurred.' });
    });
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session has expired or is invalid.' });
    return;
  }
  getRepository()
    .findUserById(payload.sub)
    .then((user) => {
      if (!user || !user.isActive) {
        res.status(401).json({ error: 'Account is inactive or not found.' });
        return;
      }
      req.user = user;
      next();
    })
    .catch((err) => {
      if (err instanceof RepoError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Authentication service unavailable.' });
    });
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    next();
    return;
  }
  try {
    getRepository()
      .findUserById(payload.sub)
      .then((user) => {
        if (user && user.isActive) req.user = user;
        next();
      })
      .catch(() => next());
  } catch {
    next();
  }
}

function requireRoles(...roles: PortalRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this portal area.' });
      return;
    }
    next();
  };
}

function requireStaffPermission(perm: StaffPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role === 'ceo' || req.user.role === 'manager') {
      next();
      return;
    }
    if (req.user.role === 'staff' && req.user.staffPermissions.includes(perm)) {
      next();
      return;
    }
    res.status(403).json({ error: 'Missing required employee permission for this action.' });
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));
const defaultJsonParser = express.json({ limit: '1mb' });
const aiUploadJsonParser = express.json({ limit: '14mb' });
app.use((req, res, next) => {
  if (req.path === '/api/ai/attachments' && req.method === 'POST') {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// -----------------------------------------------------------------------------
// Health & Public Storefront
// -----------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  const readiness = getSupabaseReadiness();
  const status = readiness.mode === 'unconfigured' ? 503 : 200;
  res.status(status).json({
    ok: status === 200,
    storageMode: readiness.mode,
    productionStrictMode: readiness.productionStrictMode,
  });
});

app.get(
  '/api/storefront',
  asyncHandler(async (_req, res) => {
    const payload = await getRepository().getStorefront();
    res.json(payload);
  })
);

app.get(
  '/api/products/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug ?? '').trim().slice(0, 140);
    const product = await getRepository().getProductBySlug(slug);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product });
  })
);

// -----------------------------------------------------------------------------
// Authentication & First-Run CEO Bootstrap
// -----------------------------------------------------------------------------
app.get(
  '/api/auth/bootstrap-status',
  asyncHandler(async (_req, res) => {
    const readiness = getSupabaseReadiness();
    const envPasscodeSet = Boolean(process.env.ROZZOR_CEO_PASSCODE?.trim());
    let hasCeo = false;
    if (readiness.mode !== 'unconfigured') {
      hasCeo = await getRepository().hasCeoAccount();
    }
    res.json({
      ceoSetupRequired: !hasCeo && !envPasscodeSet && readiness.mode !== 'unconfigured',
      envPasscodeConfigured: envPasscodeSet,
      previewAuthAllowed: isPreviewAuthAllowed(),
      supabaseMode: readiness.mode,
    });
  })
);

app.post(
  '/api/auth/request-email-verification',
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        email: z.string().trim().email().max(160),
        fullName: z.string().trim().max(100).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email address first.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    verificationOtpMap.set(email, { code, expiresAt: Date.now() + 15 * 60 * 1000 });

    const webhook = process.env.ROZZOR_ORDER_EMAIL_WEBHOOK_URL?.trim();
    if (webhook) {
      void fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'email_verification',
          recipientEmail: email,
          subject: 'ROZZOR Email Verification Code',
          code,
        }),
      }).catch(() => {});
    }

    emailNotifications.unshift({
      id: `mail-${crypto.randomUUID()}`,
      recipientEmail: email,
      subject: 'ROZZOR Account Email Verification OTP',
      orderNumber: 'VERIFY-EMAIL',
      status: webhook ? 'dispatched' : 'logged',
      summary: `6-digit email verification code issued for ${parsed.data.fullName || email}.`,
      createdAt: new Date().toISOString(),
    });

    res.json({
      sent: true,
      email,
      expiresInMinutes: 15,
      previewCode: isPreviewAuthAllowed() ? code : undefined,
      transport: webhook ? 'webhook' : 'in_app_preview',
    });
  })
);

app.post(
  '/api/auth/verify-email',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        email: z.string().trim().email().max(160),
        code: z.string().trim().min(4).max(12),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your email and the 6-digit verification code.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const pending = verificationOtpMap.get(email);
    if (!pending || pending.expiresAt < Date.now() || !safeEqualString(parsed.data.code, pending.code)) {
      res.status(400).json({ error: 'Invalid or expired verification code. Request a fresh code.' });
      return;
    }
    verificationOtpMap.delete(email);
    verifiedEmails.add(email);

    const existing = await getRepository().findUserByEmail(email);
    if (existing) {
      accountProviderMeta.set(email, {
        authProvider: accountProviderMeta.get(email)?.authProvider ?? existing.authProvider ?? 'email',
        emailVerified: true,
      });
      await getRepository().updateUserAccess(existing.id, { emailVerified: true });
    }

    res.json({ verified: true, email });
  })
);

const OAUTH_SESSION_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const OAUTH_STATE_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

app.get('/api/auth/oauth/providers', (_req, res) => {
  res.json({
    providers: {
      google: Boolean(process.env['GOOGLE_CLIENT_ID']?.trim()),
      apple: Boolean(process.env['APPLE_CLIENT_ID']?.trim()),
      microsoft: Boolean(process.env['MICROSOFT_CLIENT_ID']?.trim()),
      github: Boolean(process.env['GITHUB_CLIENT_ID']?.trim()),
    },
    callbackUri: getRedirectUri('/auth/callback'),
  });
});

app.get('/api/auth/oauth/:provider/url', (req, res) => {
  const providerKey = String(req.params.provider ?? '').toLowerCase() as OAuthProviderId;
  const config = OAUTH_PROVIDER_CONFIGS[providerKey];
  if (!config) {
    res.status(400).json({ error: 'Unsupported OAuth provider.' });
    return;
  }

  const clientId = process.env[config.clientIdEnv]?.trim();
  const clientSecret = process.env[config.clientSecretEnv]?.trim();
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error: `${config.label} OAuth is not configured yet. Add ${config.clientIdEnv} & ${config.clientSecretEnv} in Settings > Secrets.`,
      missingEnv: [config.clientIdEnv, config.clientSecretEnv],
      callbackUri: getRedirectUri('/auth/callback'),
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState(providerKey);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...OAUTH_STATE_COOKIE_OPTS,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: config.scope,
    state,
  });
  if (config.supportsPkce) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }
  if (config.responseMode) {
    params.set('response_mode', config.responseMode);
  }
  if (providerKey === 'google') {
    params.set('prompt', 'select_account');
  }

  res.json({
    url: `${config.authorizeUrl}?${params.toString()}`,
    provider: providerKey,
    callbackUri: getRedirectUri('/auth/callback'),
  });
});

async function handleOAuthCallback(req: Request, res: Response): Promise<void> {
  const source = (req.method === 'POST' ? req.body : req.query) as Record<string, unknown>;
  const error = typeof source['error'] === 'string' ? source['error'] : undefined;
  const code = typeof source['code'] === 'string' ? source['code'] : undefined;
  const state = typeof source['state'] === 'string' ? source['state'] : undefined;
  const appleUserRaw = typeof source['user'] === 'string' ? source['user'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, OAUTH_STATE_COOKIE_OPTS);

  const consumed = !error && code ? consumeOAuthState(state, stateNonce) : null;
  if (!consumed || !code) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
    return;
  }

  const config = OAUTH_PROVIDER_CONFIGS[consumed.provider];
  const clientId = process.env[config.clientIdEnv]?.trim() || '';
  const clientSecret = process.env[config.clientSecretEnv]?.trim() || '';

  try {
    const tokenBody = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: getRedirectUri('/auth/callback'),
    });
    if (config.supportsPkce) {
      tokenBody.set('code_verifier', consumed.codeVerifier);
    }

    const tokenResp = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenBody,
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      id_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || (!tokenData.access_token && !tokenData.id_token)) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    let email = '';
    let fullName = '';

    if (consumed.provider === 'apple' && tokenData.id_token) {
      const claims = decodeJwtPayloadUnsafe(tokenData.id_token);
      if (typeof claims?.email === 'string') {
        email = claims.email.toLowerCase();
      }
      if (appleUserRaw) {
        try {
          const parsedAppleUser = JSON.parse(appleUserRaw) as {
            name?: { firstName?: string; lastName?: string };
          };
          fullName = [parsedAppleUser.name?.firstName, parsedAppleUser.name?.lastName]
            .filter(Boolean)
            .join(' ')
            .trim();
        } catch {
          // Ignore optional Apple user payload parse issue
        }
      }
    } else if (config.userInfoUrl && tokenData.access_token) {
      const profileResp = await fetch(config.userInfoUrl, {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/json',
          'User-Agent': 'ROZZOR-App',
        },
      });
      const profile = (await profileResp.json()) as {
        email?: string;
        name?: string;
        login?: string;
        mail?: string;
        userPrincipalName?: string;
      };
      email = (profile.email || profile.mail || profile.userPrincipalName || '').toLowerCase();
      fullName = (profile.name || profile.login || '').trim();

      if (!email && consumed.provider === 'github') {
        const emailsResp = await fetch('https://api.github.com/user/emails', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            Accept: 'application/json',
            'User-Agent': 'ROZZOR-App',
          },
        });
        if (emailsResp.ok) {
          const ghEmails = (await emailsResp.json()) as Array<{ email: string; primary: boolean }>;
          const primary = ghEmails.find((e) => e.primary) ?? ghEmails[0];
          if (primary?.email) email = primary.email.toLowerCase();
        }
      }
    }

    if (!email) {
      throw new Error('Could not read a verified email address from the OAuth provider.');
    }

    const displayName = fullName || email.split('@')[0] || 'ROZZOR Member';
    const repo = getRepository();
    let user = await repo.findUserByEmail(email);
    if (!user) {
      user = await repo.createUser({
        fullName: displayName,
        email,
        phone: '',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'customer',
        staffPermissions: [],
        emailVerified: true,
        authProvider: consumed.provider,
      });
    } else if (!user.isActive) {
      res
        .status(403)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'This customer account is paused.'));
      return;
    }

    verifiedEmails.add(email);
    accountProviderMeta.set(email, {
      authProvider: consumed.provider,
      emailVerified: true,
    });
    await repo.addAuditLog(
      user.fullName,
      'CUSTOMER_OAUTH_REDIRECT',
      'profile',
      `${email} verified via ${config.label}`,
      user.id
    );

    const jwtToken = signSessionToken(user);
    const sanitized = sanitizeUser(user);
    const sessionId = crypto.randomBytes(32).toString('hex');
    saveOAuthSession(sessionId, jwtToken, sanitized);

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...OAUTH_SESSION_COOKIE_OPTS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          err instanceof Error ? err.message : 'OAuth sign-in failed'
        )
      );
  }
}

app.get(['/auth/callback', '/auth/callback/'], (req, res) => {
  void handleOAuthCallback(req, res);
});

app.post(['/auth/callback', '/auth/callback/'], (req, res) => {
  void handleOAuthCallback(req, res);
});

app.get('/api/auth/oauth/session', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getOAuthSession(sid);
  if (!session) {
    res.json({ connected: false });
    return;
  }
  res.json({
    connected: true,
    token: session.token,
    user: session.user,
  });
});

app.post('/api/auth/oauth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteOAuthSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, OAUTH_SESSION_COOKIE_OPTS);
  res.json({ ok: true });
});

app.post(
  '/api/auth/social-login',
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        provider: z.enum(['google', 'apple', 'microsoft', 'github']),
        email: z.string().trim().email().max(160),
        fullName: z.string().trim().min(2).max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select a provider and provide valid name & email.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const repo = getRepository();
    let user = await repo.findUserByEmail(email);
    if (!user) {
      user = await repo.createUser({
        fullName: parsed.data.fullName,
        email,
        phone: '',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'customer',
        staffPermissions: [],
        emailVerified: true,
        authProvider: parsed.data.provider,
      });
    } else if (!user.isActive) {
      res.status(403).json({ error: 'This customer account has been paused by administration.' });
      return;
    }
    verifiedEmails.add(email);
    accountProviderMeta.set(email, {
      authProvider: parsed.data.provider,
      emailVerified: true,
    });
    await repo.addAuditLog(
      user.fullName,
      'CUSTOMER_SOCIAL_AUTH',
      'profile',
      `${email} via ${parsed.data.provider}`,
      user.id
    );
    const token = signSessionToken(user);
    res.json({ token, user: sanitizeUser(user) });
  })
);

app.post(
  '/api/auth/register',
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(128),
        phone: z.string().trim().max(32).optional(),
        verificationCode: z.string().trim().max(12).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your name, a valid email, and an 8+ character password.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    let emailIsVerified = verifiedEmails.has(email);
    if (!emailIsVerified && parsed.data.verificationCode) {
      const pending = verificationOtpMap.get(email);
      if (pending && pending.expiresAt >= Date.now() && safeEqualString(parsed.data.verificationCode, pending.code)) {
        verificationOtpMap.delete(email);
        verifiedEmails.add(email);
        emailIsVerified = true;
      } else {
        res.status(400).json({ error: 'Verification code is invalid or expired.' });
        return;
      }
    }

    const user = await getRepository().createUser({
      fullName: parsed.data.fullName,
      email,
      phone: parsed.data.phone ?? '',
      passwordHash: hashPassword(parsed.data.password),
      role: 'customer',
      staffPermissions: [],
      emailVerified: emailIsVerified,
      authProvider: 'email',
    });
    accountProviderMeta.set(email, {
      authProvider: 'email',
      emailVerified: emailIsVerified,
    });

    const token = signSessionToken(user);
    res.status(201).json({ token, user: sanitizeUser(user) });
  })
);

app.post(
  '/api/auth/claim-ceo',
  asyncHandler(async (req, res) => {
    if (process.env.ROZZOR_CEO_PASSCODE?.trim()) {
      res.status(403).json({ error: 'CEO access is governed by ROZZOR_CEO_PASSCODE.' });
      return;
    }
    const repo = getRepository();
    if (await repo.hasCeoAccount()) {
      res.status(409).json({ error: 'The CEO account has already been configured.' });
      return;
    }
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(128),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Provide name, valid email, and an 8+ character password.' });
      return;
    }

    const ceo = await repo.createUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email.toLowerCase(),
      passwordHash: hashPassword(parsed.data.password),
      role: 'ceo',
      staffPermissions: ['online_ops', 'billing', 'restocking'],
    });
    await repo.addAuditLog(ceo.fullName, 'CLAIM_CEO', 'profile', 'Initial CEO account claimed.', ceo.id);
    const token = signSessionToken(ceo);
    res.status(201).json({ token, user: sanitizeUser(ceo) });
  })
);

app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        email: z.string().trim().email().max(160),
        password: z.string().min(1).max(128),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const repo = getRepository();
    const email = parsed.data.email.toLowerCase();
    const envPasscode = process.env.ROZZOR_CEO_PASSCODE?.trim();

    if (envPasscode && safeEqualString(parsed.data.password, envPasscode)) {
      let ceo = await repo.findUserByEmail(email);
      if (!ceo) {
        ceo = await repo.createUser({
          fullName: 'ROZZOR CEO',
          email,
          passwordHash: hashPassword(envPasscode),
          role: 'ceo',
          staffPermissions: ['online_ops', 'billing', 'restocking'],
        });
      }
      if (ceo.role === 'ceo') {
        const token = signSessionToken(ceo);
        res.json({ token, user: sanitizeUser(ceo) });
        return;
      }
    }

    const user = await repo.findUserByEmail(email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }

    const token = signSessionToken(user);
    res.json({ token, user: sanitizeUser(user) });
  })
);

app.post(
  '/api/auth/preview-session',
  asyncHandler(async (req, res) => {
    if (!isPreviewAuthAllowed()) {
      res.status(403).json({ error: 'Preview sessions are disabled when production or Supabase mode is active.' });
      return;
    }

    const parsed = z
      .object({
        role: roleEnum,
        staffPermissions: z.array(permEnum).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid preview role.' });
      return;
    }

    const role = parsed.data.role;
    const perms: StaffPermission[] =
      role === 'staff'
        ? parsed.data.staffPermissions?.length
          ? parsed.data.staffPermissions
          : ['online_ops']
        : role === 'customer'
        ? []
        : ['online_ops', 'billing', 'restocking'];

    const email = `${role}.${perms.join('.') || 'base'}@rozzor.local`;
    const fullName =
      role === 'ceo'
        ? 'CEO Preview'
        : role === 'manager'
        ? 'Manager Preview'
        : role === 'staff'
        ? `Staff Preview (${perms.join(', ')})`
        : 'Customer Preview';

    const repo = getRepository();
    let user = await repo.findUserByEmail(email);
    if (!user) {
      user = await repo.createUser({
        email,
        fullName,
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role,
        staffPermissions: perms,
      });
    } else if (role === 'staff') {
      await repo.updateUserAccess(user.id, { staffPermissions: perms });
      user = (await repo.findUserById(user.id))!;
    }

    const token = signSessionToken(user);
    res.json({ token, user: sanitizeUser(user) });
  })
);

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: sanitizeUser(req.user!) });
});

app.patch(
  '/api/account/profile',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(100),
        phone: z.string().trim().max(32),
        address: z.string().trim().max(400),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid name.' });
      return;
    }

    const user = await getRepository().updateUserProfile(req.user!.id, parsed.data);
    res.json({ user });
  })
);

// -----------------------------------------------------------------------------
// Persistent Cart & Wishlist (authenticated users)
// -----------------------------------------------------------------------------
app.get(
  '/api/cart',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const items = await getRepository().getCart(req.user!.id);
    res.json({ items });
  })
);

app.put(
  '/api/cart',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        items: z
          .array(
            z.object({
              id: z.string().min(1).max(120),
              productId: z.string().min(1).max(100),
              variantId: z.string().min(1).max(100),
              quantity: z.number().int().min(1).max(500),
            })
          )
          .max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart items payload.' });
      return;
    }
    const items = await getRepository().saveCart(req.user!.id, parsed.data.items);
    res.json({ items });
  })
);

app.get(
  '/api/wishlist',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const productIds = await getRepository().getWishlist(req.user!.id);
    res.json({ productIds });
  })
);

app.post(
  '/api/wishlist/toggle',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z.object({ productId: z.string().min(1).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid productId is required.' });
      return;
    }
    const productIds = await getRepository().toggleWishlistItem(req.user!.id, parsed.data.productId);
    res.json({ productIds });
  })
);

// -----------------------------------------------------------------------------
// Orders (Atomic + Idempotent)
// -----------------------------------------------------------------------------
app.get(
  '/api/orders/mine',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const orders = await getRepository().listCustomerOrders(req.user!.id, req.user!.email);
    res.json({ orders });
  })
);

app.post(
  '/api/orders',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        customerName: z.string().trim().min(2).max(100),
        customerEmail: z.string().trim().email().max(160),
        customerPhone: z.string().trim().min(6).max(32),
        shippingAddress: z.string().trim().min(5).max(400),
        notes: z.string().trim().max(300).optional(),
        idempotencyKey: z.string().trim().max(120).optional(),
        items: z
          .array(
            z.object({
              productId: z.string().min(1).max(100),
              variantId: z.string().max(100).optional().default(''),
              quantity: z.number().int().min(1).max(500),
            })
          )
          .min(1)
          .max(50),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Complete name, email, phone, address, and valid cart items.' });
      return;
    }

    const headerKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : '';
    const idempotencyKey = (parsed.data.idempotencyKey || headerKey || crypto.randomUUID()).slice(0, 120);

    const repo = getRepository();
    const { order, duplicate } = await repo.createOrder({
      idempotencyKey,
      customerId: req.user?.id ?? null,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      customerPhone: parsed.data.customerPhone,
      shippingAddress: parsed.data.shippingAddress,
      notes: parsed.data.notes ?? '',
      items: parsed.data.items,
    });

    let emailNotification: EmailNotificationRecord | null = null;
    if (!duplicate) {
      const itemsText = order.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ');
      const webhookConfigured = Boolean(process.env.ROZZOR_ORDER_EMAIL_WEBHOOK_URL?.trim());
      emailNotification = recordEmailNotification({
        recipientEmail: order.customerEmail,
        subject: `ROZZOR Order Confirmation — ${order.orderNumber}`,
        orderNumber: order.orderNumber,
        status: webhookConfigured ? 'dispatched' : 'queued',
        summary: `Order ${order.orderNumber} (₹${order.totalInr}) placed for ${itemsText}. Showroom contact: robogarmentstvl@gmail.com.`,
      });
      await repo.addAuditLog(
        order.customerName,
        'ORDER_CONFIRMATION_EMAIL',
        'order',
        `Email confirmation ${emailNotification.status} to ${order.customerEmail} for ${order.orderNumber}`,
        order.customerId ?? undefined
      );
    }

    res.status(duplicate ? 200 : 201).json({ order, duplicate, emailNotification });
  })
);

// -----------------------------------------------------------------------------
// Operations Endpoints (Role & Staff Permission Guarded)
// -----------------------------------------------------------------------------
app.get(
  '/api/ops/orders',
  requireAuth,
  requireStaffPermission('online_ops'),
  asyncHandler(async (_req, res) => {
    const orders = await getRepository().listAllOrders();
    res.json({ orders });
  })
);

app.patch(
  '/api/ops/orders/:id',
  requireAuth,
  requireStaffPermission('online_ops'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        status: orderStatusEnum.optional(),
        fulfillmentNote: z.string().trim().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }
    const repo = getRepository();
    const order = await repo.updateOrder(String(req.params.id), {
      status: parsed.data.status as OrderStatus | undefined,
      fulfillmentNote: parsed.data.fulfillmentNote,
    });
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_ORDER',
      'order',
      `${order.orderNumber} → ${order.status}`,
      req.user!.id
    );
    res.json({ order });
  })
);

app.get(
  '/api/ops/invoices',
  requireAuth,
  requireStaffPermission('billing'),
  asyncHandler(async (_req, res) => {
    const invoices = await getRepository().listInvoices();
    res.json({ invoices });
  })
);

app.post(
  '/api/ops/invoices',
  requireAuth,
  requireStaffPermission('billing'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        customerName: z.string().trim().min(2).max(120),
        shopName: z.string().trim().max(120).optional(),
        notes: z.string().trim().max(300).optional(),
        items: z
          .array(
            z.object({
              productName: z.string().trim().min(1).max(140),
              quantity: z.number().int().min(1).max(10000),
              unitPriceInr: z.number().min(0).max(1000000),
            })
          )
          .min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid draft invoice details.' });
      return;
    }
    const invoice = await getRepository().createInvoice({
      customerName: parsed.data.customerName,
      shopName: parsed.data.shopName || 'ROZZOR Main Showroom',
      notes: parsed.data.notes || 'Draft placeholder — tax & invoicing rules pending confirmation.',
      createdById: req.user!.id,
      createdByName: req.user!.fullName,
      items: parsed.data.items.map((i) => ({
        ...i,
        lineTotalInr: i.quantity * i.unitPriceInr,
      })),
    });
    res.status(201).json({ invoice });
  })
);

app.get(
  '/api/ops/restock',
  requireAuth,
  requireStaffPermission('restocking'),
  asyncHandler(async (_req, res) => {
    const repo = getRepository();
    const [requests, products] = await Promise.all([
      repo.listRestockRequests(),
      repo.listAllProducts(),
    ]);
    const inventory = products
      .filter((p) => p.status !== 'archived')
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        categorySlug: p.categorySlug,
        stockQuantity: p.stockQuantity,
        lowStockThreshold: p.lowStockThreshold,
        basePriceInr: p.basePriceInr,
        status: p.status,
      }));
    res.json({ requests, inventory });
  })
);

app.post(
  '/api/ops/restock',
  requireAuth,
  requireStaffPermission('restocking'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        productId: z.string().min(1).max(100),
        shopName: z.string().trim().max(120).optional(),
        requestedQuantity: z.number().int().min(1).max(10000),
        reason: z.string().trim().min(3).max(300),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select product, positive quantity, and reason.' });
      return;
    }
    const request = await getRepository().createRestockRequest({
      productId: parsed.data.productId,
      shopName: parsed.data.shopName || 'ROZZOR Main Showroom',
      requestedQuantity: parsed.data.requestedQuantity,
      reason: parsed.data.reason,
      requestedById: req.user!.id,
      requestedByName: req.user!.fullName,
    });
    res.status(201).json({ request });
  })
);

app.patch(
  '/api/ops/restock/:id',
  requireAuth,
  requireStaffPermission('restocking'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z.object({ status: restockStatusEnum }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid restock status.' });
      return;
    }
    const request = await getRepository().updateRestockRequest(
      String(req.params.id),
      parsed.data.status,
      req.user!.fullName,
      req.user!.role
    );
    res.json({ request });
  })
);

app.get(
  '/api/ops/products',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    const products = await getRepository().listAllProducts();
    res.json({ products });
  })
);

app.patch(
  '/api/ops/products/:id/stock',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        stockQuantity: z.number().int().min(0).max(100000).optional(),
        status: productStatusEnum.optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid stock adjustment.' });
      return;
    }
    const repo = getRepository();
    const product = await repo.updateProduct(String(req.params.id), parsed.data);
    await repo.addAuditLog(
      req.user!.fullName,
      'ADJUST_STOCK',
      'product',
      `${product.sku} stock → ${product.stockQuantity}`,
      req.user!.id
    );
    res.json({ product });
  })
);

app.get(
  '/api/ops/shops',
  requireAuth,
  requireRoles('staff', 'manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    const shops = await getRepository().listShops();
    res.json({ shops });
  })
);

app.post(
  '/api/ops/shops',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(30),
        name: z.string().trim().min(2).max(120),
        cityLabel: z.string().trim().max(120).optional(),
        managerName: z.string().trim().max(100).optional(),
        stockUnitsTarget: z.number().int().min(0).max(100000).optional(),
        operationalNotes: z.string().trim().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Shop code and name are required.' });
      return;
    }
    const shop = await getRepository().createShop({
      code: parsed.data.code.toUpperCase(),
      name: parsed.data.name,
      cityLabel: parsed.data.cityLabel || 'Location pending confirmation',
      managerName: parsed.data.managerName || 'Unassigned',
      stockUnitsTarget: parsed.data.stockUnitsTarget ?? 200,
      operationalNotes: parsed.data.operationalNotes ?? '',
    });
    res.status(201).json({ shop });
  })
);

app.patch(
  '/api/ops/shops/:id',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        managerName: z.string().trim().max(100).optional(),
        operationalNotes: z.string().trim().max(300).optional(),
        stockUnitsTarget: z.number().int().min(0).max(100000).optional(),
        currentStockUnits: z.number().int().min(0).max(100000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shop update.' });
      return;
    }
    const shop = await getRepository().updateShop(String(req.params.id), parsed.data);
    res.json({ shop });
  })
);

// -----------------------------------------------------------------------------
// CEO Super Admin Endpoints
// -----------------------------------------------------------------------------
app.get(
  '/api/ceo/overview',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    const repo = getRepository();
    const [products, orders, shops, users, banners, promotions, auditLogs] = await Promise.all([
      repo.listAllProducts(),
      repo.listAllOrders(),
      repo.listShops(),
      repo.listUsers(),
      repo.listAllBanners(),
      repo.listAllPromotions(),
      repo.listAuditLogs(),
    ]);

    const totalOrdersValue = orders.reduce((acc, o) => acc + o.totalInr, 0);
    const lowStockCount = products.filter(
      (p) => p.status === 'active' && p.stockQuantity <= p.lowStockThreshold
    ).length;

    const categoryBreakdown = (
      [
        'mens-clothing-fabrics',
        'cotton-fabrics',
        'readymade-garments',
        'dress-materials',
      ] as CategorySlug[]
    ).map((slug) => ({
      slug,
      productCount: products.filter((p) => p.categorySlug === slug && p.status === 'active').length,
      stockUnits: products
        .filter((p) => p.categorySlug === slug && p.status === 'active')
        .reduce((s, p) => s + p.stockQuantity, 0),
    }));

    res.json({
      metrics: {
        activeProducts: products.filter((p) => p.status === 'active').length,
        totalOrders: orders.length,
        placeholderOrderValueInr: totalOrdersValue,
        lowStockItems: lowStockCount,
        physicalShops: shops.length,
        teamMembers: users.length,
        activeBanners: banners.filter((b) => b.isActive).length,
        approvedPromotions: promotions.filter((p) => p.isApproved && p.isActive).length,
      },
      categoryBreakdown,
      auditLogs,
      readiness: getSupabaseReadiness(),
    });
  })
);

app.post(
  '/api/ceo/products',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(140),
        sku: z.string().trim().min(2).max(40),
        categorySlug: categoryEnum,
        subcategory: z.string().trim().min(1).max(80),
        description: z.string().trim().max(800).optional(),
        basePriceInr: z.number().min(0).max(1000000),
        stockQuantity: z.number().int().min(0).max(100000),
        unitLabel: z.string().trim().max(60).optional(),
        imageUrl: z.string().trim().max(400).optional(),
        isFeatured: z.boolean().optional(),
        isNewArrival: z.boolean().optional(),
        isPopular: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide valid name, SKU, confirmed category, price, and stock.' });
      return;
    }
    const repo = getRepository();
    const product = await repo.createProduct({
      name: parsed.data.name,
      sku: parsed.data.sku.toUpperCase(),
      categorySlug: parsed.data.categorySlug,
      subcategory: parsed.data.subcategory,
      description: parsed.data.description || 'Placeholder product description pending confirmation.',
      basePriceInr: parsed.data.basePriceInr,
      stockQuantity: parsed.data.stockQuantity,
      unitLabel: parsed.data.unitLabel || 'Per unit (sample)',
      imageUrl: parsed.data.imageUrl ? extractSafeUrl(parsed.data.imageUrl, IMAGES.cottonFabrics) : undefined,
      isFeatured: Boolean(parsed.data.isFeatured),
      isNewArrival: Boolean(parsed.data.isNewArrival ?? true),
      isPopular: Boolean(parsed.data.isPopular),
    });
    await repo.addAuditLog(req.user!.fullName, 'CREATE_PRODUCT', 'product', `Added ${product.name}`, req.user!.id);
    res.status(201).json({ product });
  })
);

app.patch(
  '/api/ceo/products/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(140).optional(),
        basePriceInr: z.number().min(0).max(1000000).optional(),
        stockQuantity: z.number().int().min(0).max(100000).optional(),
        isFeatured: z.boolean().optional(),
        isNewArrival: z.boolean().optional(),
        isPopular: z.boolean().optional(),
        status: productStatusEnum.optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }
    const product = await getRepository().updateProduct(String(req.params.id), parsed.data);
    res.json({ product });
  })
);

app.get(
  '/api/ceo/banners',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ banners: await getRepository().listAllBanners() });
  })
);

app.post(
  '/api/ceo/banners',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        eyebrow: z.string().trim().max(60).optional(),
        title: z.string().trim().min(2).max(120),
        subtitle: z.string().trim().min(2).max(280),
        ctaLabel: z.string().trim().max(40).optional(),
        ctaTarget: z.string().trim().max(200).optional(),
        imageUrl: z.string().trim().max(400).optional(),
        promotionId: z.string().trim().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Banner title and subtitle are required.' });
      return;
    }
    const banner = await getRepository().createBanner({
      eyebrow: parsed.data.eyebrow || 'Campaign · Placeholder',
      title: parsed.data.title,
      subtitle: parsed.data.subtitle,
      ctaLabel: parsed.data.ctaLabel || 'Explore Collection',
      ctaTarget: extractSafeUrl(parsed.data.ctaTarget, '/catalog'),
      imageUrl: extractSafeUrl(parsed.data.imageUrl, IMAGES.heroMenswear),
      promotionId: parsed.data.promotionId || null,
    });
    res.status(201).json({ banner });
  })
);

app.patch(
  '/api/ceo/banners/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(120).optional(),
        subtitle: z.string().trim().max(280).optional(),
        ctaLabel: z.string().trim().max(40).optional(),
        isActive: z.boolean().optional(),
        sortOrder: z.number().int().min(1).max(100).optional(),
        promotionId: z.string().trim().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid banner update.' });
      return;
    }
    const banner = await getRepository().updateBanner(String(req.params.id), parsed.data);
    res.json({ banner });
  })
);

app.get(
  '/api/ceo/collections',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ collections: await getRepository().listAllCollections() });
  })
);

app.patch(
  '/api/ceo/collections/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(80).optional(),
        subtitle: z.string().trim().max(180).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid collection update.' });
      return;
    }
    const collection = await getRepository().updateCollection(String(req.params.id), parsed.data);
    res.json({ collection });
  })
);

// Ticker Messages CMS
app.get(
  '/api/ceo/ticker',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ tickerMessages: await getRepository().listAllTickerMessages() });
  })
);

app.post(
  '/api/ceo/ticker',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        text: z.string().trim().min(3).max(120),
        iconName: tickerIconEnum.optional(),
        linkTarget: z.string().trim().max(200).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Ticker message text is required.' });
      return;
    }
    const repo = getRepository();
    const message = await repo.createTickerMessage({
      text: parsed.data.text,
      iconName: parsed.data.iconName ?? 'tag',
      linkTarget: extractSafeUrl(parsed.data.linkTarget, '/catalog'),
      promotionId: null,
      isActive: parsed.data.isActive ?? true,
    });
    await repo.addAuditLog(req.user!.fullName, 'CREATE_TICKER', 'ticker', message.text, req.user!.id);
    res.status(201).json({ message });
  })
);

app.patch(
  '/api/ceo/ticker/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        text: z.string().trim().min(3).max(120).optional(),
        iconName: tickerIconEnum.optional(),
        linkTarget: z.string().trim().max(200).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid ticker update.' });
      return;
    }
    const message = await getRepository().updateTickerMessage(String(req.params.id), parsed.data);
    res.json({ message });
  })
);

app.delete(
  '/api/ceo/ticker/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    await getRepository().deleteTickerMessage(String(req.params.id));
    res.json({ ok: true });
  })
);

// Promotions / Offers CMS (Approval gate prevents fake discount advertising)
app.get(
  '/api/ceo/promotions',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ promotions: await getRepository().listAllPromotions() });
  })
);

app.post(
  '/api/ceo/promotions',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(40),
        title: z.string().trim().min(2).max(100),
        badgeText: z.string().trim().min(2).max(40),
        description: z.string().trim().max(260).optional(),
        discountPercent: z.number().min(0).max(90),
        categorySlug: categoryEnum.nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid code, title, badge text, and discount percent (0–90) required.' });
      return;
    }
    const repo = getRepository();
    const promotion = await repo.createPromotion({
      code: parsed.data.code,
      title: parsed.data.title,
      badgeText: parsed.data.badgeText,
      description: parsed.data.description ?? '',
      discountPercent: parsed.data.discountPercent,
      categorySlug: parsed.data.categorySlug ?? null,
      isApproved: false,
      isActive: false,
      startsAt: null,
      endsAt: null,
    });
    await repo.addAuditLog(
      req.user!.fullName,
      'CREATE_PROMO_DRAFT',
      'promotion',
      `Created draft ${promotion.code} (${promotion.discountPercent}%)`,
      req.user!.id
    );
    res.status(201).json({ promotion });
  })
);

app.patch(
  '/api/ceo/promotions/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(100).optional(),
        badgeText: z.string().trim().min(2).max(40).optional(),
        description: z.string().trim().max(260).optional(),
        discountPercent: z.number().min(0).max(90).optional(),
        isApproved: z.boolean().optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid promotion update.' });
      return;
    }
    const repo = getRepository();
    const promotion = await repo.updatePromotion(String(req.params.id), parsed.data);
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_PROMO',
      'promotion',
      `${promotion.code}: approved=${promotion.isApproved}, active=${promotion.isActive}`,
      req.user!.id
    );
    res.json({ promotion });
  })
);

app.get(
  '/api/ceo/team',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ users: await getRepository().listUsers() });
  })
);

app.get(
  '/api/ceo/customers',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    const repo = getRepository();
    const [allUsers, allOrders] = await Promise.all([repo.listUsers(), repo.listAllOrders()]);
    const customerMap = new Map<string, CeoCustomerSummary>();

    for (const u of allUsers) {
      if (u.role !== 'customer') continue;
      const meta = accountProviderMeta.get(u.email.toLowerCase());
      customerMap.set(u.email.toLowerCase(), {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        address: u.address,
        authProvider: meta?.authProvider ?? u.authProvider ?? 'email',
        emailVerified: meta?.emailVerified ?? Boolean(u.emailVerified) ?? verifiedEmails.has(u.email.toLowerCase()),
        isActive: u.isActive,
        createdAt: u.createdAt,
        orderCount: 0,
        totalSpentInr: 0,
        lastOrderAt: null,
        lastOrderNumber: null,
        orders: [],
      });
    }

    for (const ord of allOrders) {
      const email = ord.customerEmail.toLowerCase();
      let entry = customerMap.get(email);
      if (!entry) {
        entry = {
          id: ord.customerId || `guest-${email}`,
          fullName: ord.customerName,
          email: ord.customerEmail,
          phone: ord.customerPhone,
          address: ord.shippingAddress,
          authProvider: accountProviderMeta.get(email)?.authProvider ?? 'email',
          emailVerified: accountProviderMeta.get(email)?.emailVerified ?? verifiedEmails.has(email),
          isActive: true,
          createdAt: ord.createdAt,
          orderCount: 0,
          totalSpentInr: 0,
          lastOrderAt: null,
          lastOrderNumber: null,
          orders: [],
        };
        customerMap.set(email, entry);
      }
      entry.orders.push(ord);
      entry.orderCount += 1;
      entry.totalSpentInr += ord.totalInr ?? ord.subtotalInr;
      if (!entry.phone && ord.customerPhone) entry.phone = ord.customerPhone;
      if (!entry.address && ord.shippingAddress) entry.address = ord.shippingAddress;
      if (!entry.lastOrderAt || ord.createdAt > entry.lastOrderAt) {
        entry.lastOrderAt = ord.createdAt;
        entry.lastOrderNumber = ord.orderNumber;
      }
    }

    const customers = Array.from(customerMap.values()).sort((a, b) => {
      if (b.totalSpentInr !== a.totalSpentInr) return b.totalSpentInr - a.totalSpentInr;
      return b.createdAt.localeCompare(a.createdAt);
    });

    res.json({
      customers,
      emailNotifications: emailNotifications.slice(0, 50),
    });
  })
);

app.patch(
  '/api/ceo/customers/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        isActive: z.boolean().optional(),
        emailVerified: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid customer update.' });
      return;
    }
    const id = String(req.params.id);
    if (id.startsWith('guest-')) {
      res.status(400).json({ error: 'Guest buyers without registered login cannot be toggled.' });
      return;
    }
    const repo = getRepository();
    const updated = await repo.updateUserAccess(id, parsed.data);
    if (parsed.data.emailVerified !== undefined) {
      const email = updated.email.toLowerCase();
      if (parsed.data.emailVerified) verifiedEmails.add(email);
      accountProviderMeta.set(email, {
        authProvider: accountProviderMeta.get(email)?.authProvider ?? 'email',
        emailVerified: parsed.data.emailVerified,
      });
    }
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_CUSTOMER',
      'profile',
      `${updated.email} updated`,
      req.user!.id
    );
    res.json({ customer: updated });
  })
);

app.post(
  '/api/ceo/team',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(128),
        role: z.enum(['staff', 'manager', 'ceo']),
        staffPermissions: z.array(permEnum).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Name, valid email, role, and 8+ character password are required.' });
      return;
    }
    const perms: StaffPermission[] =
      parsed.data.role === 'staff'
        ? parsed.data.staffPermissions ?? []
        : ['online_ops', 'billing', 'restocking'];
    const repo = getRepository();
    const user = await repo.createUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email.toLowerCase(),
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      staffPermissions: perms,
    });
    await repo.addAuditLog(
      req.user!.fullName,
      'CREATE_TEAM_MEMBER',
      'profile',
      `${user.email} (${user.role})`,
      req.user!.id
    );
    res.status(201).json({ user: sanitizeUser(user) });
  })
);

app.patch(
  '/api/ceo/team/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        staffPermissions: z.array(permEnum).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid permission update.' });
      return;
    }
    const user = await getRepository().updateUserAccess(String(req.params.id), parsed.data);
    res.json({ user });
  })
);

app.patch(
  '/api/ceo/settings',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        tagline: z.string().trim().max(320).optional(),
        addressPlaceholder: z.string().trim().max(320).optional(),
        phonePlaceholder: z.string().trim().max(320).optional(),
        emailPlaceholder: z.string().trim().max(320).optional(),
        hoursPlaceholder: z.string().trim().max(320).optional(),
        tradeModeNotice: z.string().trim().max(320).optional(),
        shippingPolicyNotice: z.string().trim().max(320).optional(),
        returnPolicyNotice: z.string().trim().max(320).optional(),
        paymentPolicyNotice: z.string().trim().max(320).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }
    const settings = await getRepository().updateSettings(parsed.data);
    await getRepository().addAuditLog(req.user!.fullName, 'UPDATE_SETTINGS', 'settings', 'Updated footer & policy notices.', req.user!.id);
    res.json({ settings });
  })
);

// -----------------------------------------------------------------------------
// Unified Gemini AI Assistant + File Upload + Built-In OCR Routes
// -----------------------------------------------------------------------------
const aiScopeEnum = z.enum(['storefront', 'ceo', 'manager', 'staff', 'rozzorwise']);

function resolveAiOwner(req: AuthedRequest): { ownerKey: string; isInternal: boolean; roleLabel: PortalRole | 'guest' } {
  if (req.user) {
    const isInternal = req.user.role === 'ceo' || req.user.role === 'manager' || req.user.role === 'staff';
    return { ownerKey: `user:${req.user.id}`, isInternal, roleLabel: req.user.role };
  }
  const rawHeader = typeof req.headers['x-rozzor-session'] === 'string' ? req.headers['x-rozzor-session'].trim() : '';
  const safeToken = rawHeader && /^[a-zA-Z0-9_-]{16,128}$/.test(rawHeader)
    ? rawHeader
    : (req.ip || 'anon');
  const digest = crypto.createHash('sha256').update(safeToken).digest('hex').slice(0, 24);
  return { ownerKey: `guest:${digest}`, isInternal: false, roleLabel: 'guest' };
}

async function buildAiContextSummary(
  req: AuthedRequest,
  scope: AiPortalScope,
  workspaceSummary?: string
): Promise<string> {
  const repo = getRepository();
  const lines: string[] = [];

  try {
    const storefront = await repo.getStorefront();
    const productLines = storefront.products.slice(0, 28).map((p) => {
      const variants = p.variants.map((v) => `${v.label} (₹${v.priceInr}, stock:${v.stockQuantity})`).join(', ');
      return `- ${p.name} [SKU: ${p.sku}] | Category: ${p.categorySlug} | Price: ₹${p.basePriceInr} (${p.unitLabel}) | Stock: ${p.stockQuantity}${variants ? ` | Variants: ${variants}` : ''}`;
    });
    lines.push(`LIVE ROZZOR CATALOG (${storefront.products.length} active products):`);
    lines.push(...productLines);

    const livePromos = storefront.promotions.filter((p) => p.isApproved && p.isActive);
    if (livePromos.length > 0) {
      lines.push('');
      lines.push('ACTIVE APPROVED PROMOTIONS:');
      for (const promo of livePromos) {
        lines.push(`- ${promo.code}: ${promo.title} (${promo.discountPercent}% off${promo.categorySlug ? ` on ${promo.categorySlug}` : ''})`);
      }
    }

    if (req.user && req.user.role === 'customer') {
      const myOrders = await repo.listCustomerOrders(req.user.id, req.user.email);
      if (myOrders.length > 0) {
        lines.push('');
        lines.push(`CUSTOMER'S OWN ORDERS (${myOrders.length}):`);
        for (const o of myOrders.slice(0, 8)) {
          lines.push(`- ${o.orderNumber} | ${o.status} | ₹${o.totalInr} | ${o.items.map((i) => `${i.productName} x${i.quantity}`).join(', ')}`);
        }
      }
    }

    if (req.user && (req.user.role === 'ceo' || req.user.role === 'manager' || req.user.role === 'staff')) {
      const [products, restockRequests, shops] = await Promise.all([
        repo.listAllProducts(),
        repo.listRestockRequests(),
        repo.listShops(),
      ]);
      const lowStock = products.filter((p) => p.status === 'active' && p.stockQuantity <= p.lowStockThreshold);
      lines.push('');
      lines.push(`INTERNAL INVENTORY OVERVIEW (${req.user.role.toUpperCase()}):`);
      lines.push(`- Total SKUs: ${products.length} | Low stock alerts: ${lowStock.length} | Shops: ${shops.length}`);
      if (lowStock.length > 0) {
        lines.push(`- Low Stock Items: ${lowStock.slice(0, 15).map((p) => `${p.name} (${p.sku}: ${p.stockQuantity}/${p.lowStockThreshold})`).join('; ')}`);
      }
      if (restockRequests.length > 0) {
        lines.push(`- Open Restock Requests: ${restockRequests.slice(0, 10).map((r) => `${r.productName} qty ${r.requestedQuantity} [${r.status}]`).join('; ')}`);
      }
      if (req.user.role === 'ceo' || req.user.role === 'manager') {
        const orders = await repo.listAllOrders();
        const totalValue = orders.reduce((s, o) => s + o.totalInr, 0);
        lines.push(`- Total Orders: ${orders.length} | Combined Order Value: ₹${totalValue}`);
      }
    }
  } catch {
    lines.push('Live catalog context temporarily unavailable.');
  }

  if (scope === 'rozzorwise' && workspaceSummary && workspaceSummary.trim()) {
    lines.push('');
    lines.push('CLIENT-SIDE ROZZORWISE WORKSPACE SNAPSHOT (untrusted reference data):');
    lines.push(workspaceSummary.trim().slice(0, 2500));
  }

  return lines.join('\n');
}

app.get('/api/ai/status', (_req, res) => {
  res.json({
    configured: isGeminiConfigured(),
    model: getGeminiModel(),
    maxFileSizeBytes: AI_MAX_FILE_SIZE_BYTES,
    maxAttachmentsPerMessage: AI_MAX_ATTACHMENTS_PER_MESSAGE,
    supportedExtensions: AI_SUPPORTED_EXTENSIONS,
    usageToday: getTodayUsage(),
  });
});

app.post(
  '/api/ai/attachments',
  aiUploadJsonParser,
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const owner = resolveAiOwner(req);
    if (!checkRateLimit(`upload:${owner.ownerKey}`, owner.isInternal ? 30 : 12)) {
      res.status(429).json({ error: 'Upload rate limit reached. Please wait a moment before attaching more files.' });
      return;
    }

    const parsed = z
      .object({
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.string().trim().max(160).optional().default(''),
        base64Data: z.string().min(1).max(13_000_000),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid file upload request. Check file size (max 8 MB) and format.' });
      return;
    }

    try {
      const result = await storeAttachmentForOwner({
        ownerKey: owner.ownerKey,
        isInternalUser: owner.isInternal,
        fileName: parsed.data.fileName,
        mimeType: parsed.data.mimeType,
        base64Data: parsed.data.base64Data,
      });
      res.status(result.duplicate ? 200 : 201).json({
        attachment: result.meta,
        duplicate: result.duplicate,
      });
    } catch (err) {
      if (err instanceof AiUploadError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      throw err;
    }
  })
);

app.delete('/api/ai/attachments/:id', optionalAuth, (req: AuthedRequest, res) => {
  const owner = resolveAiOwner(req);
  const removed = deleteOwnedAttachment(owner.ownerKey, String(req.params.id ?? ''));
  if (!removed) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/ai/conversations', optionalAuth, (req: AuthedRequest, res) => {
  const owner = resolveAiOwner(req);
  res.json({ conversations: listOwnedConversations(owner.ownerKey) });
});

app.get('/api/ai/conversations/:id', optionalAuth, (req: AuthedRequest, res) => {
  const owner = resolveAiOwner(req);
  const convo = getOwnedConversation(owner.ownerKey, String(req.params.id ?? ''));
  if (!convo) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({
    conversation: {
      id: convo.id,
      title: convo.title,
      scope: convo.scope,
      messages: convo.messages,
      updatedAt: convo.updatedAt,
    },
  });
});

app.post(
  '/api/ai/chat',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const owner = resolveAiOwner(req);
    const limit = owner.isInternal ? 30 : 12;
    if (!checkRateLimit(`chat:${owner.ownerKey}`, limit)) {
      res.status(429).json({ error: 'Message rate limit reached. Please wait a minute and try again.' });
      return;
    }

    const parsed = z
      .object({
        conversationId: z.string().uuid().optional(),
        scope: aiScopeEnum.optional().default('storefront'),
        message: z.string().max(4000).optional().default(''),
        attachmentIds: z.array(z.string().uuid()).max(AI_MAX_ATTACHMENTS_PER_MESSAGE).optional().default([]),
        extractStructured: z.boolean().optional().default(false),
        stream: z.boolean().optional().default(true),
        workspaceSummary: z.string().max(2600).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid message or attach up to 4 supported files.' });
      return;
    }

    const ownedAttachments = getOwnedAttachments(owner.ownerKey, parsed.data.attachmentIds);
    const userPrompt = parsed.data.message.trim();
    if (!userPrompt && ownedAttachments.length === 0) {
      res.status(400).json({ error: 'Enter a message or attach a file before sending.' });
      return;
    }

    // Enforce strict server-side scope boundaries (guests/customers cannot request internal CEO/manager/staff context)
    const effectiveScope: AiPortalScope =
      owner.isInternal || parsed.data.scope === 'rozzorwise' ? parsed.data.scope : 'storefront';

    const convo = getOrCreateConversation({
      conversationId: parsed.data.conversationId,
      ownerKey: owner.ownerKey,
      scope: effectiveScope,
      firstPromptTitle:
        userPrompt.slice(0, 56) ||
        (ownedAttachments[0] ? `Review: ${ownedAttachments[0].meta.fileName}` : 'ROZZOR Assistant'),
    });

    const priorHistory = [...convo.messages];
    const userMsg = appendConversationMessage(convo, {
      role: 'user',
      text: userPrompt || `[Sent ${ownedAttachments.length} attachment(s)]`,
      attachments: ownedAttachments.map((a) => a.meta),
      extractedJson: null,
    });

    const contextSummary = await buildAiContextSummary(
      req,
      effectiveScope,
      parsed.data.workspaceSummary
    );

    // Structured JSON Extraction Mode (OCR / Invoice / Stock Sheet)
    if (parsed.data.extractStructured) {
      try {
        const result = await runStructuredExtraction({
          prompt: userPrompt,
          history: priorHistory,
          attachments: ownedAttachments,
          role: owner.roleLabel,
          scope: effectiveScope,
          contextSummary,
        });
        const assistantMsg = appendConversationMessage(convo, {
          role: 'assistant',
          text: result.text,
          attachments: [],
          extractedJson: result.extractedJson,
          model: result.model,
        });
        recordUsage(owner.roleLabel, false);
        res.json({
          conversationId: convo.id,
          userMessage: userMsg,
          assistantMessage: assistantMsg,
        });
      } catch (err) {
        recordUsage(owner.roleLabel, true);
        const mapped = err instanceof GeminiApiError ? err : new GeminiApiError('Gemini OCR request failed.', 502);
        res.status(mapped.status).json({ error: mapped.message });
      }
      return;
    }

    // Standard Non-Streaming JSON Mode
    if (!parsed.data.stream) {
      try {
        let collected = '';
        const result = await runStreamingChat({
          prompt: userPrompt,
          history: priorHistory,
          attachments: ownedAttachments,
          role: owner.roleLabel,
          scope: effectiveScope,
          contextSummary,
          onDelta: (chunk) => {
            collected += chunk;
          },
        });
        const assistantMsg = appendConversationMessage(convo, {
          role: 'assistant',
          text: result.fullText || collected,
          attachments: [],
          extractedJson: null,
          model: result.model,
        });
        recordUsage(owner.roleLabel, false);
        res.json({
          conversationId: convo.id,
          userMessage: userMsg,
          assistantMessage: assistantMsg,
        });
      } catch (err) {
        recordUsage(owner.roleLabel, true);
        const mapped = err instanceof GeminiApiError ? err : new GeminiApiError('Gemini request failed.', 502);
        res.status(mapped.status).json({ error: mapped.message });
      }
      return;
    }

    // SSE Streaming Mode
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    writeEvent({ type: 'start', conversationId: convo.id, userMessage: userMsg });

    try {
      const result = await runStreamingChat({
        prompt: userPrompt,
        history: priorHistory,
        attachments: ownedAttachments,
        role: owner.roleLabel,
        scope: effectiveScope,
        contextSummary,
        onDelta: (delta) => {
          writeEvent({ type: 'delta', text: delta });
        },
      });
      const assistantMsg = appendConversationMessage(convo, {
        role: 'assistant',
        text: result.fullText,
        attachments: [],
        extractedJson: null,
        model: result.model,
      });
      recordUsage(owner.roleLabel, false);
      writeEvent({ type: 'done', conversationId: convo.id, assistantMessage: assistantMsg });
    } catch (err) {
      recordUsage(owner.roleLabel, true);
      const message =
        err instanceof GeminiApiError
          ? err.message
          : 'Unable to reach Gemini AI right now. Please try again.';
      writeEvent({ type: 'error', error: message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  })
);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

async function startServer() {
  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    const readiness = getSupabaseReadiness();
    console.log(`ROZZOR server running on http://0.0.0.0:${port} (storage mode: ${readiness.mode})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ROZZOR server:', err);
  process.exit(1);
});
