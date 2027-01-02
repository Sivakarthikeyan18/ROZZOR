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
  PaymentMethod,
  PortalRole,
  ReportPeriod,
  StaffPermission,
  UserProfile,
} from './src/shared/types.ts';
import {
  isOrderCancellableByCustomer,
  isOrderReturnEligible,
} from './src/shared/types.ts';
import {
  buildBusinessReport,
  createAddress,
  createAnnouncement,
  createCoupon,
  createProductReview,
  createReturnRequest,
  createSupportTicket,
  deleteAddress,
  deleteAnnouncement,
  deleteCoupon,
  deleteReview,
  getNotificationPreferences,
  listAddresses,
  listAnnouncements,
  listCoupons,
  listInventoryMovements,
  listNotificationsForUser,
  listPayments,
  listProductReviews,
  listRecentlyViewed,
  listReturnRequests,
  listSupportTickets,
  markAllNotificationsRead,
  markNotificationRead,
  pushAdminNotification,
  recordCouponRedemption,
  recordRecentlyViewed,
  saveNotificationPreferences,
  updateAddress,
  updateAnnouncement,
  updateCoupon,
  updatePaymentByOrderId,
  updateReturnRequest,
  updateReviewStatus,
  updateSupportTicket,
  validateCouponForOrder,
} from './server/commerceStore.ts';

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
  'order_placed',
  'confirmed',
  'preparing',
  'processing',
  'packed',
  'ready_for_dispatch',
  'shipped',
  'out_for_delivery',
  'completed',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
]);
const restockStatusEnum = z.enum(['requested', 'approved', 'received', 'declined']);
const productStatusEnum = z.enum(['active', 'draft', 'archived']);
const tickerIconEnum = z.enum(['tag', 'layers', 'compass', 'arrow-right', 'percent']);

interface AuthedRequest extends Request {
  user?: StoredUser;
}

interface OtpRecord {
  hashedCode: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const emailOtpRecords = new Map<string, OtpRecord>();
const verifiedEmails = new Set<string>();
const accountProviderMeta = new Map<string, { authProvider: AuthProvider; emailVerified: boolean }>();
const emailNotifications: EmailNotificationRecord[] = [];

function hashOtpCode(code: string): string {
  const secret = process.env.ROZZOR_OTP_SECRET?.trim() || 'rozzor-secure-otp-secret-2027';
  return crypto.createHmac('sha256', secret).update(code, 'utf8').digest('hex');
}

async function sendEmailViaResend(
  to: string,
  subject: string,
  htmlContent: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const rawFrom = process.env.ROZZOR_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
  const fromEmail = rawFrom.includes('<')
    ? rawFrom
    : rawFrom.includes('@')
      ? `ROZZOR.com <${rawFrom}>`
      : 'ROZZOR.com <onboarding@resend.dev>';
  if (!apiKey) return { ok: false, error: 'RESEND_API_KEY is not configured.' };
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject,
        html: htmlContent,
      }),
    });
    const bodyText = await resp.text();
    if (!resp.ok) {
      let msg = `Resend HTTP ${resp.status}`;
      try {
        const parsed = JSON.parse(bodyText) as { message?: string; name?: string };
        if (parsed.message) msg = parsed.message;
      } catch {
        // keep generic HTTP status message
      }
      console.error('Resend API rejected email:', msg);
      return { ok: false, error: msg };
    }
    try {
      const parsed = JSON.parse(bodyText) as { id?: string };
      return { ok: true, id: parsed.id };
    } catch {
      return { ok: true };
    }
  } catch (err) {
    console.error('Resend email error:', err instanceof Error ? err.message : 'network error');
    return { ok: false, error: 'Could not reach Resend email service.' };
  }
}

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
const productUploadJsonParser = express.json({ limit: '5mb' });
const productUploadsDir = path.resolve(__dirname, 'public', 'uploads');
fs.mkdirSync(productUploadsDir, { recursive: true });
app.use('/uploads', express.static(productUploadsDir));
app.use((req, res, next) => {
  if (
    (req.path === '/api/ai/attachments' || req.path === '/api/ceo/uploads') &&
    req.method === 'POST'
  ) {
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
    const now = Date.now();
    const existing = emailOtpRecords.get(email);
    if (existing && now - existing.lastSentAt < 60 * 1000) {
      const waitSecs = Math.ceil((60 * 1000 - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSecs}s before requesting a new verification code.` });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const hashedCode = hashOtpCode(code);
    emailOtpRecords.set(email, {
      hashedCode,
      expiresAt: now + 10 * 60 * 1000,
      lastSentAt: now,
      attempts: 0,
    });

    const emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #000000; color: #ffffff; padding: 36px; border-radius: 12px; max-width: 480px; margin: auto;">
        <h2 style="color: #ffffff; font-size: 22px; margin-top: 0; letter-spacing: 0.02em;">ROZZOR Verification</h2>
        <p style="color: #b4b9c2; font-size: 15px; line-height: 1.5;">Your 6-digit verification code for ROZZOR menswear account registration is:</p>
        <div style="font-size: 34px; font-weight: bold; letter-spacing: 8px; color: #ffffff; background: #1a1a1c; padding: 18px 28px; border-radius: 8px; text-align: center; margin: 24px 0; border: 1px solid #333336;">
          ${code}
        </div>
        <p style="color: #88888d; font-size: 13px; margin-top: 16px;">This secure code expires in 10 minutes. Do not share this code with anyone.</p>
      </div>
    `;

    const resendResult = await sendEmailViaResend(email, 'ROZZOR Email Verification Code', emailHtml);
    const webhook = process.env.ROZZOR_ORDER_EMAIL_WEBHOOK_URL?.trim();
    if (!resendResult.ok && webhook) {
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
      status: resendResult.ok ? 'dispatched' : 'logged',
      summary: `6-digit email verification code issued for ${parsed.data.fullName || email}.`,
      createdAt: new Date().toISOString(),
    });

    if (process.env.RESEND_API_KEY?.trim() && !resendResult.ok && !webhook) {
      res.status(500).json({
        error: resendResult.error || 'Could not deliver verification email via Resend.',
      });
      return;
    }

    res.json({
      sent: true,
      email,
      expiresInMinutes: 10,
      transport: resendResult.ok ? 'resend_api' : webhook ? 'webhook' : 'in_app_preview',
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
    const record = emailOtpRecords.get(email);
    const now = Date.now();
    if (!record || record.expiresAt < now) {
      res.status(400).json({ error: 'Verification code expired or not found. Please request a new code.' });
      return;
    }
    if (record.attempts >= 5) {
      emailOtpRecords.delete(email);
      res.status(429).json({ error: 'Maximum incorrect verification attempts exceeded. Please request a new code.' });
      return;
    }

    const incomingHash = hashOtpCode(parsed.data.code);
    const expectedBuf = Buffer.from(record.hashedCode, 'utf8');
    const actualBuf = Buffer.from(incomingHash, 'utf8');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      record.attempts += 1;
      const remaining = 5 - record.attempts;
      res.status(400).json({ error: `Invalid verification code. ${remaining} attempts remaining.` });
      return;
    }

    emailOtpRecords.delete(email);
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
    const emailIsVerified = verifiedEmails.has(email);
    if (!emailIsVerified) {
      res.status(400).json({ error: 'Please verify your email address with the 6-digit verification code before registration.' });
      return;
    }

    const user = await getRepository().createUser({
      fullName: parsed.data.fullName,
      email,
      phone: parsed.data.phone ?? '',
      passwordHash: hashPassword(parsed.data.password),
      role: 'customer',
      staffPermissions: [],
      emailVerified: true,
      authProvider: 'email',
    });
    accountProviderMeta.set(email, {
      authProvider: 'email',
      emailVerified: true,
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
    if (user.authProvider === 'email' && !user.emailVerified && !verifiedEmails.has(email)) {
      res.status(401).json({ error: 'Please verify your email address before signing in.' });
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

app.post(
  '/api/wishlist/sync',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({ productIds: z.array(z.string().min(1).max(100)).max(200) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid wishlist product IDs.' });
      return;
    }
    const productIds = await getRepository().syncWishlist(req.user!.id, parsed.data.productIds);
    res.json({ productIds });
  })
);

app.delete(
  '/api/wishlist/:productId',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const productId = String(req.params.productId || '').trim();
    if (!productId || productId.length > 100) {
      res.status(400).json({ error: 'Valid productId is required.' });
      return;
    }
    const productIds = await getRepository().removeWishlistItem(req.user!.id, productId);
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
        paymentMethod: z.enum(['gpay', 'cod']).optional().default('cod'),
        couponCode: z.string().trim().max(40).optional(),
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
      res.status(400).json({ error: 'Complete name, email, phone, address, payment method, and valid cart items.' });
      return;
    }

    const headerKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : '';
    const idempotencyKey = (parsed.data.idempotencyKey || headerKey || crypto.randomUUID()).slice(0, 120);

    const repo = getRepository();
    const settings = await repo.getSettings();
    const paymentMethod: PaymentMethod = parsed.data.paymentMethod;
    if (paymentMethod === 'gpay' && !settings.gpayMerchantPhone?.trim() && !settings.gpayUpiId?.trim()) {
      res.status(400).json({
        error: 'Google Pay is not configured yet by the store administrator. Please choose Cash on Delivery or contact support.',
      });
      return;
    }

    // Validate coupon strictly on the server against authoritative product prices
    let appliedCouponCode: string | null = null;
    let appliedCouponId: string | null = null;
    let appliedCouponDiscount = 0;
    if (parsed.data.couponCode && parsed.data.couponCode.trim()) {
      const storefront = await repo.getStorefront();
      let estAfterProductDisc = 0;
      for (const raw of parsed.data.items) {
        const prod = storefront.products.find((p) => p.id === raw.productId);
        if (!prod) continue;
        const variant = prod.variants.find((v) => v.id === raw.variantId) ?? prod.variants[0];
        const unit = variant ? variant.priceInr : prod.basePriceInr;
        const eff = prod.discountPriceInr && prod.discountPriceInr < prod.basePriceInr && prod.basePriceInr > 0
          ? Math.round(unit * (prod.discountPriceInr / prod.basePriceInr))
          : unit;
        estAfterProductDisc += eff * raw.quantity;
      }
      const check = await validateCouponForOrder({
        code: parsed.data.couponCode,
        subtotalAfterProductDiscount: estAfterProductDisc,
        customerEmail: parsed.data.customerEmail,
      });
      if (!check.valid || !check.coupon) {
        res.status(400).json({ error: check.reason || 'Invalid coupon code.' });
        return;
      }
      appliedCouponCode = check.coupon.code;
      appliedCouponId = check.coupon.id;
      appliedCouponDiscount = check.discountInr;
    }

    const { order, duplicate } = await repo.createOrder({
      idempotencyKey,
      customerId: req.user?.id ?? null,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      customerPhone: parsed.data.customerPhone,
      shippingAddress: parsed.data.shippingAddress,
      notes: parsed.data.notes ?? '',
      paymentMethod,
      couponCode: appliedCouponCode,
      couponDiscountInr: appliedCouponDiscount,
      items: parsed.data.items,
    });

    let emailNotification: EmailNotificationRecord | null = null;
    if (!duplicate) {
      if (appliedCouponId && appliedCouponCode && appliedCouponDiscount > 0) {
        await recordCouponRedemption({
          couponId: appliedCouponId,
          couponCode: appliedCouponCode,
          orderId: order.id,
          customerId: req.user?.id ?? null,
          customerEmail: order.customerEmail,
          discountInr: appliedCouponDiscount,
        });
      }

      const itemsText = order.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ');
      const paymentLabel = paymentMethod === 'gpay' ? 'Google Pay (Awaiting Verification)' : 'Cash on Delivery (COD)';
      const orderHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #000000; color: #ffffff; padding: 32px; border-radius: 12px; max-width: 520px; margin: auto;">
          <h2 style="margin-top: 0; color: #ffffff;">ROZZOR Order Placed</h2>
          <p style="color: #b4b9c2; font-size: 14px;">Hi ${order.customerName}, thank you for shopping with ROZZOR.</p>
          <div style="background: #141416; border: 1px solid #2b2b2e; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <p style="margin: 0 0 8px; font-size: 13px; color: #9ca3af;">Order Number: <strong style="color: #ffffff;">${order.orderNumber}</strong></p>
            <p style="margin: 0 0 8px; font-size: 13px; color: #9ca3af;">Payment: <span style="color: #e5e7eb;">${paymentLabel}</span></p>
            <p style="margin: 0 0 8px; font-size: 13px; color: #9ca3af;">Items: <span style="color: #e5e7eb;">${itemsText}</span></p>
            <p style="margin: 0; font-size: 15px; color: #ffffff;"><strong>Total: ₹${order.totalInr}</strong></p>
          </div>
          <p style="color: #88888d; font-size: 12px;">Track your order anytime from your ROZZOR Orders page.</p>
        </div>
      `;
      const resendOrder = await sendEmailViaResend(
        order.customerEmail,
        `ROZZOR Order Placed — ${order.orderNumber}`,
        orderHtml
      );
      const webhookConfigured = Boolean(process.env.ROZZOR_ORDER_EMAIL_WEBHOOK_URL?.trim());
      emailNotification = recordEmailNotification({
        recipientEmail: order.customerEmail,
        subject: `ROZZOR Order Placed — ${order.orderNumber}`,
        orderNumber: order.orderNumber,
        status: resendOrder.ok || webhookConfigured ? 'dispatched' : 'queued',
        summary: `Order ${order.orderNumber} (₹${order.totalInr}, ${paymentLabel}) placed for ${itemsText}.`,
      });

      await pushAdminNotification({
        targetRole: 'all_admin',
        category: paymentMethod === 'gpay' ? 'payment' : 'order',
        title: paymentMethod === 'gpay' ? `New GPay Order ${order.orderNumber}` : `New COD Order ${order.orderNumber}`,
        message: `${order.customerName} placed an order worth ₹${order.totalInr.toLocaleString('en-IN')} (${paymentLabel}).`,
        linkTarget: '/manager',
      });

      // Notify configured CEO/Manager email addresses (no sensitive secrets included)
      const adminEmails = [settings.ceoNotificationEmail, settings.managerNotificationEmail]
        .map((e) => (e ?? '').trim())
        .filter((e) => e.includes('@'));
      for (const adminEmail of Array.from(new Set(adminEmails))) {
        void sendEmailViaResend(
          adminEmail,
          `[ROZZOR Alert] New ${paymentMethod.toUpperCase()} Order ${order.orderNumber}`,
          `<div style="font-family:sans-serif;padding:20px;background:#0a0a0a;color:#fff;"><h3>New Order: ${order.orderNumber}</h3><p>Customer: ${order.customerName}</p><p>Amount: ₹${order.totalInr}</p><p>Method: ${paymentLabel}</p></div>`
        );
      }

      // Check for low-stock alerts after order
      const allProducts = await repo.listAllProducts();
      for (const item of order.items) {
        const prod = allProducts.find((p) => p.id === item.productId);
        if (prod && prod.stockQuantity <= prod.lowStockThreshold) {
          await pushAdminNotification({
            targetRole: 'all_admin',
            category: 'inventory',
            title: prod.stockQuantity === 0 ? `Out of Stock: ${prod.name}` : `Low Stock: ${prod.name}`,
            message: `${prod.sku} now has ${prod.stockQuantity} unit(s) remaining (threshold ${prod.lowStockThreshold}).`,
            linkTarget: '/manager',
          });
        }
      }

      await repo.addAuditLog(
        order.customerName,
        'PLACE_ORDER',
        'order',
        `${order.orderNumber} (${paymentLabel}, ₹${order.totalInr})`,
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
        trackingCarrier: z.string().trim().max(120).optional(),
        trackingNumber: z.string().trim().max(120).optional(),
        trackingUrl: z.string().trim().max(400).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }
    const safeTrackingUrl =
      parsed.data.trackingUrl !== undefined
        ? parsed.data.trackingUrl === ''
          ? ''
          : extractSafeUrl(parsed.data.trackingUrl, '')
        : undefined;
    if (parsed.data.trackingUrl && !safeTrackingUrl) {
      res.status(400).json({ error: 'Tracking URL must start with https:// or http://.' });
      return;
    }
    const repo = getRepository();
    const order = await repo.updateOrder(String(req.params.id), {
      status: parsed.data.status as OrderStatus | undefined,
      fulfillmentNote: parsed.data.fulfillmentNote,
      trackingCarrier: parsed.data.trackingCarrier,
      trackingNumber: parsed.data.trackingNumber,
      trackingUrl: safeTrackingUrl,
      timelineEntry: parsed.data.status
        ? {
            status: parsed.data.status as OrderStatus,
            note: parsed.data.fulfillmentNote || `Status updated to ${parsed.data.status.replace(/_/g, ' ')}.`,
            actor: req.user!.fullName,
            timestamp: new Date().toISOString(),
          }
        : undefined,
    });
    const detailParts = [order.orderNumber, `status=${order.status}`];
    if (order.trackingNumber) detailParts.push(`tracking=${order.trackingNumber}`);
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_ORDER',
      'order',
      detailParts.join(' · '),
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

    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalOrdersValue = activeOrders.reduce((acc, o) => acc + o.totalInr, 0);
    const pendingOrders = orders.filter((o) =>
      [
        'pending_confirmation',
        'order_placed',
        'confirmed',
        'preparing',
        'processing',
        'packed',
        'ready_for_dispatch',
        'shipped',
        'out_for_delivery',
      ].includes(o.status)
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'completed' || o.status === 'delivered').length;
    const cancelledOrders = orders.filter((o) => o.status === 'cancelled').length;
    const totalRegisteredCustomers = users.filter((u) => u.role === 'customer').length;
    const lowStockCount = products.filter(
      (p) => p.status === 'active' && p.stockQuantity <= p.lowStockThreshold
    ).length;

    const salesByDayMap = new Map<string, { date: string; revenueInr: number; orderCount: number }>();
    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      const dayKey = new Date(order.createdAt).toISOString().slice(0, 10);
      const existing = salesByDayMap.get(dayKey) ?? { date: dayKey, revenueInr: 0, orderCount: 0 };
      existing.revenueInr += order.totalInr;
      existing.orderCount += 1;
      salesByDayMap.set(dayKey, existing);
    }
    const salesSeries = Array.from(salesByDayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const orderStatusBuckets: Array<{ key: OrderStatus; match: OrderStatus[] }> = [
      { key: 'order_placed', match: ['pending_confirmation', 'order_placed'] },
      { key: 'confirmed', match: ['confirmed'] },
      { key: 'processing', match: ['preparing', 'processing'] },
      { key: 'packed', match: ['packed', 'ready_for_dispatch'] },
      { key: 'shipped', match: ['shipped'] },
      { key: 'out_for_delivery', match: ['out_for_delivery'] },
      { key: 'delivered', match: ['completed', 'delivered'] },
      { key: 'cancelled', match: ['cancelled'] },
      { key: 'return_requested', match: ['return_requested', 'returned'] },
    ];
    const orderStatusBreakdown = orderStatusBuckets.map(({ key, match }) => {
      const matched = orders.filter((o) => match.includes(o.status));
      return {
        status: key,
        count: matched.length,
        valueInr: matched.reduce((s, o) => s + o.totalInr, 0),
      };
    });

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
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.status === 'active').length,
        totalOrders: orders.length,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalRegisteredCustomers,
        totalSalesRevenueInr: totalOrdersValue,
        placeholderOrderValueInr: totalOrdersValue,
        lowStockItems: lowStockCount,
        physicalShops: shops.length,
        teamMembers: users.length,
        activeBanners: banners.filter((b) => b.isActive).length,
        approvedPromotions: promotions.filter((p) => p.isApproved && p.isActive).length,
      },
      salesSeries,
      orderStatusBreakdown,
      categoryBreakdown,
      auditLogs,
      readiness: getSupabaseReadiness(),
    });
  })
);

const productVariantSchema = z.object({
  id: z.string().max(120).optional(),
  label: z.string().trim().min(1).max(120),
  size: z.string().trim().min(1).max(40),
  colorName: z.string().trim().min(1).max(40),
  colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/).default('#111111'),
  fabricDetail: z.string().trim().max(120).default(''),
  priceInr: z.number().min(0).max(1000000),
  stockQuantity: z.number().int().min(0).max(100000),
  skuSuffix: z.string().trim().max(30).default('STD'),
});

app.post(
  '/api/ceo/uploads',
  productUploadJsonParser,
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        filename: z.string().trim().min(1).max(140),
        dataBase64: z.string().min(16).max(4_000_000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid PNG, JPEG, or WebP image (max 2.5 MB).' });
      return;
    }
    const rawBase64 = parsed.data.dataBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 2.6 * 1024 * 1024) {
      res.status(400).json({ error: 'Image file must be under 2.5 MB.' });
      return;
    }
    // Validate magic bytes strictly (PNG, JPEG, WEBP)
    let ext = '';
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      ext = '.png';
    } else if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      ext = '.jpg';
    } else if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      ext = '.webp';
    } else {
      res.status(400).json({ error: 'Only PNG, JPEG, and WebP image files are allowed.' });
      return;
    }

    const safeName = `rozzor-${crypto.randomUUID()}${ext}`;
    const resolvedPath = path.resolve(productUploadsDir, safeName);
    if (!resolvedPath.startsWith(productUploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(resolvedPath, buffer);
    await getRepository().addAuditLog(
      req.user!.fullName,
      'UPLOAD_IMAGE',
      'product_image',
      `Uploaded ${safeName} (${Math.round(buffer.length / 1024)} KB)`,
      req.user!.id
    );
    res.status(201).json({ url: `/uploads/${safeName}` });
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
        description: z.string().trim().max(1500).optional(),
        basePriceInr: z.number().min(0).max(1000000),
        discountPriceInr: z.number().min(0).max(1000000).nullable().optional(),
        stockQuantity: z.number().int().min(0).max(100000),
        lowStockThreshold: z.number().int().min(0).max(10000).optional(),
        unitLabel: z.string().trim().max(60).optional(),
        status: productStatusEnum.optional(),
        imageUrl: z.string().trim().max(400).optional(),
        images: z.array(z.string().trim().max(400)).max(10).optional(),
        variants: z.array(productVariantSchema).max(40).optional(),
        isFeatured: z.boolean().optional(),
        isNewArrival: z.boolean().optional(),
        isPopular: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide valid name, SKU, confirmed category, price, and stock.' });
      return;
    }
    const safeImages = (parsed.data.images ?? [])
      .map((u) => extractSafeUrl(u, ''))
      .filter(Boolean);
    const repo = getRepository();
    const product = await repo.createProduct({
      name: parsed.data.name,
      sku: parsed.data.sku.toUpperCase(),
      categorySlug: parsed.data.categorySlug,
      subcategory: parsed.data.subcategory,
      description: parsed.data.description || 'Tailored ROZZOR menswear piece.',
      basePriceInr: parsed.data.basePriceInr,
      discountPriceInr:
        parsed.data.discountPriceInr !== undefined && parsed.data.discountPriceInr !== null
          ? parsed.data.discountPriceInr < parsed.data.basePriceInr
            ? parsed.data.discountPriceInr
            : null
          : null,
      stockQuantity: parsed.data.stockQuantity,
      lowStockThreshold: parsed.data.lowStockThreshold ?? 10,
      status: parsed.data.status ?? 'active',
      unitLabel: parsed.data.unitLabel || 'Per piece',
      imageUrl: parsed.data.imageUrl ? extractSafeUrl(parsed.data.imageUrl, IMAGES.cottonFabrics) : undefined,
      images: safeImages.length > 0 ? safeImages : undefined,
      variants: parsed.data.variants?.map((v) => ({
        ...v,
        id: v.id || `var-${crypto.randomUUID()}`,
      })),
      isFeatured: Boolean(parsed.data.isFeatured),
      isNewArrival: Boolean(parsed.data.isNewArrival ?? true),
      isPopular: Boolean(parsed.data.isPopular),
    });
    await repo.addAuditLog(req.user!.fullName, 'CREATE_PRODUCT', 'product', `Added ${product.name} (${product.sku})`, req.user!.id);
    res.status(201).json({ product });
  })
);

app.patch(
  '/api/ceo/products/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(140).optional(),
        sku: z.string().trim().min(2).max(40).optional(),
        categorySlug: categoryEnum.optional(),
        subcategory: z.string().trim().min(1).max(80).optional(),
        description: z.string().trim().max(1500).optional(),
        unitLabel: z.string().trim().max(60).optional(),
        basePriceInr: z.number().min(0).max(1000000).optional(),
        discountPriceInr: z.number().min(0).max(1000000).nullable().optional(),
        stockQuantity: z.number().int().min(0).max(100000).optional(),
        lowStockThreshold: z.number().int().min(0).max(10000).optional(),
        isFeatured: z.boolean().optional(),
        isNewArrival: z.boolean().optional(),
        isPopular: z.boolean().optional(),
        status: productStatusEnum.optional(),
        images: z.array(z.string().trim().max(400)).max(10).optional(),
        variants: z.array(productVariantSchema).max(40).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }
    const patch: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.sku !== undefined) patch.sku = parsed.data.sku.toUpperCase();
    if (parsed.data.images !== undefined) {
      patch.images = parsed.data.images.map((u) => extractSafeUrl(u, '')).filter(Boolean);
    }
    if (parsed.data.variants !== undefined) {
      patch.variants = parsed.data.variants.map((v) => ({
        ...v,
        id: v.id || `var-${crypto.randomUUID()}`,
      }));
    }
    const repo = getRepository();
    const product = await repo.updateProduct(String(req.params.id), patch);
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_PRODUCT',
      'product',
      `Updated ${product.name} (${product.sku})`,
      req.user!.id
    );
    res.json({ product });
  })
);

app.delete(
  '/api/ceo/products/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const repo = getRepository();
    const id = String(req.params.id);
    const existing = (await repo.listAllProducts()).find((p) => p.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    await repo.deleteProduct(id);
    await repo.addAuditLog(
      req.user!.fullName,
      'DELETE_PRODUCT',
      'product',
      `Deleted ${existing.name} (${existing.sku})`,
      req.user!.id
    );
    res.json({ ok: true, id });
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
        gpayMerchantPhone: z.string().trim().max(24).optional(),
        gpayMerchantName: z.string().trim().max(80).optional(),
        gpayUpiId: z.string().trim().max(120).optional(),
        shippingFeeInr: z.number().min(0).max(5000).optional(),
        freeShippingAboveInr: z.number().min(0).max(100000).optional(),
        estimatedDeliveryNote: z.string().trim().max(160).optional(),
        ceoNotificationEmail: z.string().trim().max(160).optional(),
        managerNotificationEmail: z.string().trim().max(160).optional(),
        reservationExpiryMinutes: z.number().int().min(10).max(180).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }
    const settings = await getRepository().updateSettings(parsed.data);
    await getRepository().addAuditLog(
      req.user!.fullName,
      'UPDATE_SETTINGS',
      'settings',
      'Updated store, payment, shipping, or notification settings.',
      req.user!.id
    );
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

// -----------------------------------------------------------------------------
// Master E-Commerce APIs: Search Suggestions, Coupons, Reviews, Addresses,
// Recently Viewed, Payments (GPay/COD), Inventory Movements, Returns, Tickets,
// Notifications, Announcements, and Business Reports
// -----------------------------------------------------------------------------

app.get(
  '/api/search/suggestions',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (!q) {
      res.json({ products: [], categories: [] });
      return;
    }
    const storefront = await getRepository().getStorefront();
    const matchedProducts = storefront.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        categorySlug: p.categorySlug,
        subcategory: p.subcategory,
        basePriceInr: p.basePriceInr,
        discountPriceInr: p.discountPriceInr ?? null,
        image: p.images[0] ?? '',
      }));
    const matchedCategories = storefront.categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q)
    );
    res.json({ products: matchedProducts, categories: matchedCategories });
  })
);

app.post(
  '/api/coupons/validate',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const ipKey = `coupon:${req.user?.id ?? req.ip ?? 'anon'}`;
    if (!checkRateLimit(ipKey, 20)) {
      res.status(429).json({ error: 'Too many coupon checks. Please wait a minute.' });
      return;
    }
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(40),
        subtotalInr: z.number().min(0).max(5_000_000),
        email: z.string().trim().email().max(160).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid coupon code.' });
      return;
    }
    const result = await validateCouponForOrder({
      code: parsed.data.code,
      subtotalAfterProductDiscount: parsed.data.subtotalInr,
      customerEmail: req.user?.email ?? parsed.data.email,
    });
    if (!result.valid || !result.coupon) {
      res.status(400).json({ valid: false, error: result.reason || 'Coupon is not valid.' });
      return;
    }
    res.json({
      valid: true,
      code: result.coupon.code,
      description: result.coupon.description,
      discountInr: result.discountInr,
    });
  })
);

// Product Reviews
app.get(
  '/api/products/:slug/reviews',
  asyncHandler(async (req, res) => {
    const repo = getRepository();
    const prod = await repo.getProductBySlug(String(req.params.slug ?? ''));
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const reviews = await listProductReviews(prod.id, false);
    const averageRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : 0;
    res.json({ reviews, averageRating, count: reviews.length });
  })
);

app.post(
  '/api/products/:id/reviews',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    if (!checkRateLimit(`review:${req.user!.id}`, 10)) {
      res.status(429).json({ error: 'Please wait before submitting another review.' });
      return;
    }
    const parsed = z
      .object({
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().max(100).optional().default(''),
        comment: z.string().trim().min(5).max(1000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Choose a 1–5 star rating and write a short review (at least 5 characters).' });
      return;
    }
    const repo = getRepository();
    const productId = String(req.params.id);
    const product = (await repo.listAllProducts()).find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const myOrders = await repo.listCustomerOrders(req.user!.id, req.user!.email);
    const isVerifiedPurchase = myOrders.some(
      (o) =>
        o.status !== 'cancelled' &&
        o.items.some((i) => i.productId === productId)
    );
    const review = await createProductReview({
      productId,
      userId: req.user!.id,
      authorName: req.user!.fullName,
      authorEmail: req.user!.email,
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
      isVerifiedPurchase,
    });
    await pushAdminNotification({
      targetRole: 'all_admin',
      category: 'review',
      title: `New ${review.rating}★ Review on ${product.name}`,
      message: `${req.user!.fullName}${isVerifiedPurchase ? ' (Verified Purchase)' : ''}: ${review.comment.slice(0, 100)}`,
      linkTarget: '/manager',
    });
    res.status(201).json({ review });
  })
);

// Customer Saved Addresses
app.get(
  '/api/account/addresses',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ addresses: await listAddresses(req.user!.id) });
  })
);

app.post(
  '/api/account/addresses',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        label: z.string().trim().min(1).max(40).default('Home'),
        recipientName: z.string().trim().min(2).max(100),
        phone: z.string().trim().min(6).max(24),
        addressLine: z.string().trim().min(5).max(240),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        pincode: z.string().trim().min(4).max(12),
        isDefault: z.boolean().optional().default(false),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required delivery address fields.' });
      return;
    }
    const address = await createAddress(req.user!.id, parsed.data);
    res.status(201).json({ address });
  })
);

app.patch(
  '/api/account/addresses/:id',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        label: z.string().trim().min(1).max(40).optional(),
        recipientName: z.string().trim().min(2).max(100).optional(),
        phone: z.string().trim().min(6).max(24).optional(),
        addressLine: z.string().trim().min(5).max(240).optional(),
        city: z.string().trim().min(2).max(80).optional(),
        state: z.string().trim().min(2).max(80).optional(),
        pincode: z.string().trim().min(4).max(12).optional(),
        isDefault: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid address update.' });
      return;
    }
    const address = await updateAddress(req.user!.id, String(req.params.id), parsed.data);
    if (!address) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    res.json({ address });
  })
);

app.delete(
  '/api/account/addresses/:id',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const ok = await deleteAddress(req.user!.id, String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    res.json({ ok: true });
  })
);

// Recently Viewed Products
app.get(
  '/api/account/recently-viewed',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ productIds: await listRecentlyViewed(req.user!.id) });
  })
);

app.post(
  '/api/account/recently-viewed',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z.object({ productId: z.string().min(1).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid productId.' });
      return;
    }
    res.json({ productIds: await recordRecentlyViewed(req.user!.id, parsed.data.productId) });
  })
);

// Customer GPay Payment Claim (sets verification_required — NEVER marks paid!)
app.post(
  '/api/orders/:id/payment-claim',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        reference: z.string().trim().min(4).max(80),
        customerEmail: z.string().trim().email().max(160).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your Google Pay / UPI transaction reference number (4+ characters).' });
      return;
    }
    const repo = getRepository();
    const allOrders = await repo.listAllOrders();
    const order = allOrders.find((o) => o.id === String(req.params.id));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    // Enforce ownership for signed-in users or matching email for guest checkout
    const isOwner =
      (req.user && (order.customerId === req.user.id || order.customerEmail === req.user.email.toLowerCase())) ||
      (parsed.data.customerEmail && order.customerEmail === parsed.data.customerEmail.toLowerCase());
    if (!isOwner) {
      res.status(403).json({ error: 'You do not have permission to update this order.' });
      return;
    }
    if (order.paymentMethod !== 'gpay') {
      res.status(400).json({ error: 'Payment reference submission applies only to Google Pay orders.' });
      return;
    }
    if (order.paymentStatus === 'paid') {
      res.json({ order });
      return;
    }
    const updated = await repo.updateOrder(order.id, {
      paymentStatus: 'verification_required',
      paymentReference: parsed.data.reference,
      timelineEntry: {
        status: order.status,
        note: `Customer submitted Google Pay reference "${parsed.data.reference}". Awaiting manual verification.`,
        actor: order.customerName,
        timestamp: new Date().toISOString(),
      },
    });
    await updatePaymentByOrderId(order.id, {
      status: 'verification_required',
      customerReference: parsed.data.reference,
    });
    await pushAdminNotification({
      targetRole: 'all_admin',
      category: 'payment',
      title: `Payment Verification Needed: ${order.orderNumber}`,
      message: `${order.customerName} submitted Google Pay ref "${parsed.data.reference}" for ₹${order.totalInr}.`,
      linkTarget: '/manager',
    });
    res.json({ order: updated });
  })
);

// Customer Retry Failed/Cancelled GPay Payment
app.post(
  '/api/orders/:id/payment-retry',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const repo = getRepository();
    const myOrders = await repo.listCustomerOrders(req.user!.id, req.user!.email);
    const order = myOrders.find((o) => o.id === String(req.params.id));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.paymentMethod !== 'gpay' || order.paymentStatus === 'paid') {
      res.status(400).json({ error: 'This order cannot retry Google Pay payment.' });
      return;
    }
    const settings = await repo.getSettings();
    const expiryMinutes = Math.max(10, settings.reservationExpiryMinutes ?? 30);
    const updated = await repo.updateOrder(order.id, {
      paymentStatus: 'pending',
      reservationExpiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString(),
      timelineEntry: {
        status: order.status,
        note: 'Customer restarted Google Pay payment attempt.',
        actor: req.user!.fullName,
        timestamp: new Date().toISOString(),
      },
    });
    await updatePaymentByOrderId(order.id, { status: 'pending' });
    res.json({ order: updated });
  })
);

// Customer Cancel Order (before dispatch only; restores stock cleanly)
app.post(
  '/api/orders/:id/cancel',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z.object({ reason: z.string().trim().max(240).optional() }).safeParse(req.body);
    const reason = parsed.success && parsed.data.reason ? parsed.data.reason : 'Cancelled by customer.';
    const repo = getRepository();
    const myOrders = await repo.listCustomerOrders(req.user!.id, req.user!.email);
    const order = myOrders.find((o) => o.id === String(req.params.id));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isOrderCancellableByCustomer(order.status)) {
      res.status(400).json({ error: 'This order has already been dispatched and cannot be cancelled directly.' });
      return;
    }
    await repo.restockOrderItems(order.id, req.user!.fullName, `Customer cancelled ${order.orderNumber}: ${reason}`, 'cancel_restock', req.user!.id);
    const updated = await repo.updateOrder(order.id, {
      status: 'cancelled',
      paymentStatus: order.paymentStatus === 'paid' ? 'refunded' : 'cancelled',
      cancelledReason: reason,
      cancelledAt: new Date().toISOString(),
      timelineEntry: {
        status: 'cancelled',
        note: `Order cancelled by customer. ${reason}`,
        actor: req.user!.fullName,
        timestamp: new Date().toISOString(),
      },
    });
    await updatePaymentByOrderId(order.id, {
      status: order.paymentStatus === 'paid' ? 'refunded' : 'cancelled',
    });
    await pushAdminNotification({
      targetRole: 'all_admin',
      category: 'order',
      title: `Order Cancelled: ${order.orderNumber}`,
      message: `${req.user!.fullName} cancelled order ${order.orderNumber}. Stock restored.`,
      linkTarget: '/manager',
    });
    res.json({ order: updated });
  })
);

// Customer Return Request (post-delivery only)
app.post(
  '/api/orders/:id/return',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z.object({ reason: z.string().trim().min(5).max(400) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please explain the reason for your return request (at least 5 characters).' });
      return;
    }
    const repo = getRepository();
    const myOrders = await repo.listCustomerOrders(req.user!.id, req.user!.email);
    const order = myOrders.find((o) => o.id === String(req.params.id));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isOrderReturnEligible(order.status)) {
      res.status(400).json({ error: 'Return requests are only eligible for delivered orders.' });
      return;
    }
    const returnRequest = await createReturnRequest({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerId: req.user!.id,
      customerName: req.user!.fullName,
      customerEmail: req.user!.email,
      reason: parsed.data.reason,
      refundAmountInr: order.totalInr,
      refundMethod: order.paymentMethod === 'gpay' ? 'gpay' : 'cod',
    });
    await repo.updateOrder(order.id, {
      status: 'return_requested',
      timelineEntry: {
        status: 'return_requested',
        note: `Return requested: ${parsed.data.reason}`,
        actor: req.user!.fullName,
        timestamp: new Date().toISOString(),
      },
    });
    await pushAdminNotification({
      targetRole: 'all_admin',
      category: 'order',
      title: `Return Requested: ${order.orderNumber}`,
      message: `${req.user!.fullName} requested a return (₹${order.totalInr}): ${parsed.data.reason.slice(0, 80)}`,
      linkTarget: '/manager',
    });
    res.status(201).json({ returnRequest });
  })
);

// Customer Support Tickets
app.get(
  '/api/support/tickets',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const tickets = await listSupportTickets({ userId: req.user!.id, email: req.user!.email });
    res.json({ tickets });
  })
);

app.post(
  '/api/support/tickets',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    if (!checkRateLimit(`ticket:${req.user!.id}`, 10)) {
      res.status(429).json({ error: 'Please wait before opening another support ticket.' });
      return;
    }
    const parsed = z
      .object({
        category: z.enum(['order', 'payment', 'delivery', 'return', 'product', 'general']),
        orderNumber: z.string().trim().max(40).optional(),
        subject: z.string().trim().min(3).max(120),
        message: z.string().trim().min(8).max(1500),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a category, subject, and detailed message.' });
      return;
    }
    const ticket = await createSupportTicket({
      userId: req.user!.id,
      customerName: req.user!.fullName,
      customerEmail: req.user!.email,
      orderNumber: parsed.data.orderNumber,
      category: parsed.data.category,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    await pushAdminNotification({
      targetRole: 'all_admin',
      category: 'support',
      title: `New Support Ticket ${ticket.ticketNumber}`,
      message: `${req.user!.fullName} [${ticket.category}]: ${ticket.subject}`,
      linkTarget: '/manager',
    });
    res.status(201).json({ ticket });
  })
);

// -----------------------------------------------------------------------------
// Operations (Manager & CEO RBAC): Payments, Inventory Movements, Returns,
// Support Tickets, Review Moderation, Notifications, Reports
// -----------------------------------------------------------------------------
app.get(
  '/api/ops/payments',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ payments: await listPayments() });
  })
);

app.post(
  '/api/ops/payments/:orderId/verify',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        action: z.enum(['approve', 'reject', 'refund']),
        note: z.string().trim().max(240).optional().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select approve, reject, or refund.' });
      return;
    }
    const repo = getRepository();
    const orderId = String(req.params.orderId);
    const allOrders = await repo.listAllOrders();
    const order = allOrders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    let updated = order;
    if (parsed.data.action === 'approve') {
      updated = await repo.confirmOrderReservation(orderId, req.user!.fullName, req.user!.id);
      updated = await repo.updateOrder(orderId, {
        status: updated.status === 'order_placed' || updated.status === 'pending_confirmation' ? 'confirmed' : updated.status,
        paymentStatus: 'paid',
        paymentVerifiedBy: req.user!.fullName,
        paymentVerifiedAt: new Date().toISOString(),
        timelineEntry: {
          status: 'confirmed',
          note: `Payment verified manually by ${req.user!.fullName}. ${parsed.data.note}`.trim(),
          actor: req.user!.fullName,
          timestamp: new Date().toISOString(),
        },
      });
      await updatePaymentByOrderId(orderId, {
        status: 'paid',
        verificationNote: parsed.data.note || 'Manually verified against merchant Google Pay account.',
        verifiedByName: req.user!.fullName,
        verifiedAt: new Date().toISOString(),
      });
    } else if (parsed.data.action === 'reject') {
      await repo.releaseOrderReservation(orderId, req.user!.fullName, `Payment rejected: ${parsed.data.note || 'Not received'}`, req.user!.id);
      updated = await repo.updateOrder(orderId, {
        paymentStatus: 'failed',
        timelineEntry: {
          status: order.status,
          note: `Payment marked failed by ${req.user!.fullName}. ${parsed.data.note}`.trim(),
          actor: req.user!.fullName,
          timestamp: new Date().toISOString(),
        },
      });
      await updatePaymentByOrderId(orderId, {
        status: 'failed',
        verificationNote: parsed.data.note || 'Payment not confirmed.',
        verifiedByName: req.user!.fullName,
        verifiedAt: new Date().toISOString(),
      });
    } else {
      updated = await repo.updateOrder(orderId, {
        paymentStatus: 'refunded',
        timelineEntry: {
          status: order.status,
          note: `Refund recorded by ${req.user!.fullName}. ${parsed.data.note}`.trim(),
          actor: req.user!.fullName,
          timestamp: new Date().toISOString(),
        },
      });
      await updatePaymentByOrderId(orderId, {
        status: 'refunded',
        verificationNote: parsed.data.note || 'Refund issued.',
        verifiedByName: req.user!.fullName,
        verifiedAt: new Date().toISOString(),
      });
    }
    await repo.addAuditLog(
      req.user!.fullName,
      `PAYMENT_${parsed.data.action.toUpperCase()}`,
      'payment',
      `${order.orderNumber} (${parsed.data.action}) ${parsed.data.note}`,
      req.user!.id
    );
    await pushAdminNotification({
      targetRole: 'ceo',
      category: 'payment',
      title: `Payment ${parsed.data.action.toUpperCase()}: ${order.orderNumber}`,
      message: `${req.user!.fullName} marked ${order.orderNumber} (₹${order.totalInr}) as ${parsed.data.action}.`,
      linkTarget: '/ceo',
    });
    res.json({ order: updated });
  })
);

app.post(
  '/api/ops/inventory/adjust',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        productId: z.string().min(1).max(100),
        variantId: z.string().min(1).max(100),
        delta: z.number().int().min(-5000).max(5000).refine((n) => n !== 0, 'Delta cannot be zero'),
        reason: z.string().trim().min(3).max(200),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select variant, non-zero quantity adjustment, and reason.' });
      return;
    }
    const repo = getRepository();
    const product = await repo.adjustVariantStock({
      ...parsed.data,
      actorName: req.user!.fullName,
      actorId: req.user!.id,
    });
    await repo.addAuditLog(
      req.user!.fullName,
      'ADJUST_VARIANT_STOCK',
      'inventory',
      `${product.sku} delta ${parsed.data.delta > 0 ? '+' : ''}${parsed.data.delta}: ${parsed.data.reason}`,
      req.user!.id
    );
    await pushAdminNotification({
      targetRole: 'ceo',
      category: 'inventory',
      title: `Stock Adjusted: ${product.name}`,
      message: `${req.user!.fullName} adjusted ${product.sku} by ${parsed.data.delta > 0 ? '+' : ''}${parsed.data.delta} (${parsed.data.reason}).`,
      linkTarget: '/ceo',
    });
    res.json({ product });
  })
);

app.get(
  '/api/ops/inventory/movements',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ movements: await listInventoryMovements(150) });
  })
);

app.get(
  '/api/ops/returns',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ returns: await listReturnRequests() });
  })
);

app.patch(
  '/api/ops/returns/:id',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        status: z.enum(['requested', 'approved', 'rejected', 'received', 'refunded']),
        restockApproved: z.boolean().optional(),
        refundReference: z.string().trim().max(100).optional(),
        adminNote: z.string().trim().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid return update.' });
      return;
    }
    const updated = await updateReturnRequest(String(req.params.id), {
      ...parsed.data,
      reviewedByName: req.user!.fullName,
    });
    if (!updated) {
      res.status(404).json({ error: 'Return request not found.' });
      return;
    }
    const repo = getRepository();
    if (parsed.data.restockApproved && (parsed.data.status === 'received' || parsed.data.status === 'refunded')) {
      await repo.restockOrderItems(
        updated.orderId,
        req.user!.fullName,
        `Return approved & restocked for ${updated.orderNumber}`,
        'return_restock',
        req.user!.id
      );
    }
    if (parsed.data.status === 'refunded') {
      await repo.updateOrder(updated.orderId, {
        status: 'returned',
        paymentStatus: 'refunded',
        timelineEntry: {
          status: 'returned',
          note: `Return refunded${parsed.data.refundReference ? ` (Ref: ${parsed.data.refundReference})` : ''}.`,
          actor: req.user!.fullName,
          timestamp: new Date().toISOString(),
        },
      });
      await updatePaymentByOrderId(updated.orderId, {
        status: 'refunded',
        verificationNote: parsed.data.refundReference ? `Refund ref: ${parsed.data.refundReference}` : 'Return refunded.',
      });
    }
    await repo.addAuditLog(
      req.user!.fullName,
      'UPDATE_RETURN',
      'return',
      `${updated.orderNumber} → ${updated.status}`,
      req.user!.id
    );
    res.json({ returnRequest: updated });
  })
);

app.get(
  '/api/ops/tickets',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ tickets: await listSupportTickets() });
  })
);

app.patch(
  '/api/ops/tickets/:id',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
        replyMessage: z.string().trim().max(1200).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid ticket update.' });
      return;
    }
    const ticket = await updateSupportTicket(String(req.params.id), {
      status: parsed.data.status,
      reply: parsed.data.replyMessage
        ? {
            senderRole: req.user!.role,
            senderName: req.user!.fullName,
            message: parsed.data.replyMessage,
          }
        : undefined,
    });
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    res.json({ ticket });
  })
);

app.get(
  '/api/ops/reviews',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ reviews: await listProductReviews(undefined, true) });
  })
);

app.patch(
  '/api/ops/reviews/:id',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z.object({ status: z.enum(['pending', 'approved', 'hidden']) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    const review = await updateReviewStatus(String(req.params.id), parsed.data.status);
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ review });
  })
);

app.delete(
  '/api/ops/reviews/:id',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req, res) => {
    const ok = await deleteReview(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ ok: true });
  })
);

// Notifications & Preferences
app.get(
  '/api/ops/notifications',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const notifications = await listNotificationsForUser(req.user!.id, req.user!.role);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  })
);

app.patch(
  '/api/ops/notifications/:id/read',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    await markNotificationRead(String(req.params.id), req.user!.id);
    res.json({ ok: true });
  })
);

app.post(
  '/api/ops/notifications/read-all',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    await markAllNotificationsRead(req.user!.id, req.user!.role);
    res.json({ ok: true });
  })
);

app.get(
  '/api/ops/notifications/preferences',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ preferences: await getNotificationPreferences(req.user!.id, req.user!.role) });
  })
);

app.patch(
  '/api/ops/notifications/preferences',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        inAppOrders: z.boolean().optional(),
        inAppPayments: z.boolean().optional(),
        inAppInventory: z.boolean().optional(),
        inAppCustomers: z.boolean().optional(),
        inAppSupport: z.boolean().optional(),
        inAppReviews: z.boolean().optional(),
        emailAlerts: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid preferences.' });
      return;
    }
    const preferences = await saveNotificationPreferences(req.user!.id, req.user!.role, parsed.data);
    res.json({ preferences });
  })
);

// Automated Real Business Reports (Daily / Weekly / Monthly)
app.get(
  '/api/ops/reports/:period',
  requireAuth,
  requireRoles('manager', 'ceo'),
  asyncHandler(async (req, res) => {
    const raw = String(req.params.period ?? 'daily');
    const period: ReportPeriod = raw === 'weekly' || raw === 'monthly' ? raw : 'daily';
    const repo = getRepository();
    const [orders, products, users, returns, tickets] = await Promise.all([
      repo.listAllOrders(),
      repo.listAllProducts(),
      repo.listUsers(),
      listReturnRequests(),
      listSupportTickets(),
    ]);
    const report = buildBusinessReport({ period, orders, products, users, returns, tickets });
    res.json({ report });
  })
);

app.post(
  '/api/ops/reports/:period/email',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const raw = String(req.params.period ?? 'daily');
    const period: ReportPeriod = raw === 'weekly' || raw === 'monthly' ? raw : 'daily';
    const repo = getRepository();
    const [orders, products, users, returns, tickets, settings] = await Promise.all([
      repo.listAllOrders(),
      repo.listAllProducts(),
      repo.listUsers(),
      listReturnRequests(),
      listSupportTickets(),
      repo.getSettings(),
    ]);
    const report = buildBusinessReport({ period, orders, products, users, returns, tickets });
    const targetEmail = (settings.ceoNotificationEmail || req.user!.email).trim();
    const result = await sendEmailViaResend(
      targetEmail,
      `ROZZOR ${period.toUpperCase()} Business Report`,
      `<div style="font-family:sans-serif;background:#0a0a0a;color:#fff;padding:24px;"><h2>ROZZOR ${period.toUpperCase()} Report</h2><p>Orders: ${report.totalOrders} | Revenue: ₹${report.revenueInr}</p><p>COD: ${report.codOrders} (₹${report.codValueInr}) | GPay Paid: ₹${report.gpayPaidInr}</p><p>Pending GPay Verification: ${report.gpayPendingVerification} | Open Tickets: ${report.openTickets}</p><p>Low Stock SKUs: ${report.lowStockProducts} | Cancelled: ${report.cancelledOrders}</p></div>`
    );
    await pushAdminNotification({
      targetRole: 'ceo',
      category: 'report',
      title: `${period.toUpperCase()} Report Dispatched`,
      message: `Report sent to ${targetEmail} (${result.ok ? 'delivered' : 'logged'}).`,
      linkTarget: '/ceo',
    });
    res.json({ ok: true, sentTo: targetEmail, delivered: result.ok, report });
  })
);

// CEO-Only Coupons Management
app.get(
  '/api/ceo/coupons',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ coupons: await listCoupons() });
  })
);

app.post(
  '/api/ceo/coupons',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(32),
        description: z.string().trim().max(240).default(''),
        discountType: z.enum(['percentage', 'fixed']),
        discountValue: z.number().positive().max(100000),
        minOrderInr: z.number().min(0).max(500000).default(0),
        maxDiscountInr: z.number().positive().max(100000).nullable().optional().default(null),
        usageLimit: z.number().int().positive().max(100000).nullable().optional().default(null),
        perCustomerLimit: z.number().int().min(1).max(100).default(1),
        startsAt: z.string().nullable().optional().default(null),
        endsAt: z.string().nullable().optional().default(null),
        isActive: z.boolean().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide valid coupon code, discount type, and value.' });
      return;
    }
    try {
      const coupon = await createCoupon(parsed.data);
      await getRepository().addAuditLog(req.user!.fullName, 'CREATE_COUPON', 'coupon', `Created ${coupon.code}`, req.user!.id);
      res.status(201).json({ coupon });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Coupon already exists.' });
    }
  })
);

app.patch(
  '/api/ceo/coupons/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        description: z.string().trim().max(240).optional(),
        discountType: z.enum(['percentage', 'fixed']).optional(),
        discountValue: z.number().positive().max(100000).optional(),
        minOrderInr: z.number().min(0).max(500000).optional(),
        maxDiscountInr: z.number().positive().max(100000).nullable().optional(),
        usageLimit: z.number().int().positive().max(100000).nullable().optional(),
        perCustomerLimit: z.number().int().min(1).max(100).optional(),
        startsAt: z.string().nullable().optional(),
        endsAt: z.string().nullable().optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon update.' });
      return;
    }
    const coupon = await updateCoupon(String(req.params.id), parsed.data);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    await getRepository().addAuditLog(req.user!.fullName, 'UPDATE_COUPON', 'coupon', `Updated ${coupon.code}`, req.user!.id);
    res.json({ coupon });
  })
);

app.delete(
  '/api/ceo/coupons/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const ok = await deleteCoupon(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    await getRepository().addAuditLog(req.user!.fullName, 'DELETE_COUPON', 'coupon', `Deleted coupon ${req.params.id}`, req.user!.id);
    res.json({ ok: true });
  })
);

// CEO-Only Store Announcements
app.get(
  '/api/ceo/announcements',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (_req, res) => {
    res.json({ announcements: await listAnnouncements(false) });
  })
);

app.post(
  '/api/ceo/announcements',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        message: z.string().trim().min(4).max(200),
        linkLabel: z.string().trim().max(40).optional(),
        linkTarget: z.string().trim().max(200).optional(),
        isActive: z.boolean().default(true),
        startsAt: z.string().nullable().optional().default(null),
        endsAt: z.string().nullable().optional().default(null),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide an announcement message (4+ characters).' });
      return;
    }
    const announcement = await createAnnouncement({
      ...parsed.data,
      linkTarget: parsed.data.linkTarget ? extractSafeUrl(parsed.data.linkTarget, '/catalog') : undefined,
    });
    await getRepository().addAuditLog(req.user!.fullName, 'CREATE_ANNOUNCEMENT', 'announcement', announcement.message, req.user!.id);
    res.status(201).json({ announcement });
  })
);

app.patch(
  '/api/ceo/announcements/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        message: z.string().trim().min(4).max(200).optional(),
        linkLabel: z.string().trim().max(40).optional(),
        linkTarget: z.string().trim().max(200).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid announcement update.' });
      return;
    }
    const announcement = await updateAnnouncement(String(req.params.id), {
      ...parsed.data,
      linkTarget: parsed.data.linkTarget ? extractSafeUrl(parsed.data.linkTarget, '/catalog') : undefined,
    });
    if (!announcement) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    res.json({ announcement });
  })
);

app.delete(
  '/api/ceo/announcements/:id',
  requireAuth,
  requireRoles('ceo'),
  asyncHandler(async (req, res) => {
    await deleteAnnouncement(String(req.params.id));
    res.json({ ok: true });
  })
);

// Sweep expired Google Pay stock reservations every 5 minutes
setInterval(() => {
  void getRepository()
    .expireStaleReservations()
    .catch(() => {});
}, 5 * 60 * 1000);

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
