import crypto from 'node:crypto';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import type {
  AiAttachmentKind,
  AiAttachmentMeta,
  AiChatMessage,
  AiConversationSummary,
  AiExtractedDocument,
  AiPortalScope,
} from '../src/shared/aiTypes.ts';

export const AI_MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB per file
export const AI_MAX_ATTACHMENTS_PER_MESSAGE = 4;
export const AI_PUBLIC_ATTACHMENT_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const AI_INTERNAL_ATTACHMENT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const AI_MAX_EXTRACTED_TEXT_CHARS = 45_000;
export const AI_SUPPORTED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.docx',
  '.xlsx',
  '.xls',
  '.csv',
  '.txt',
];

export interface StoredAttachment {
  meta: AiAttachmentMeta;
  ownerKey: string;
  base64Data?: string; // Only retained for binary images/PDFs passed directly to Gemini
  extractedText?: string; // Parsed text for DOCX, XLSX, XLS, CSV, TXT
}

export interface StoredConversation {
  id: string;
  ownerKey: string;
  scope: AiPortalScope;
  title: string;
  messages: AiChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export class AiUploadError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const attachments = new Map<string, StoredAttachment>();
const conversations = new Map<string, StoredConversation>();
const rateBuckets = new Map<string, number[]>();
const usageByDay = new Map<string, { requests: number; errors: number; byRole: Record<string, number> }>();

const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, item] of attachments.entries()) {
    if (new Date(item.meta.expiresAt).getTime() <= now) {
      attachments.delete(id);
    }
  }
  const cutoff = now - 60_000;
  for (const [key, timestamps] of rateBuckets.entries()) {
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, fresh);
  }
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'attachment';
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim().slice(0, 120);
  return cleaned || 'attachment';
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function startsWithBytes(buf: Buffer, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  return sig.every((byte, i) => buf[i] === byte);
}

function detectExecutableOrBinaryDanger(buf: Buffer): boolean {
  if (startsWithBytes(buf, [0x4d, 0x5a])) return true; // Windows MZ/PE
  if (startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46])) return true; // Linux ELF
  if (startsWithBytes(buf, [0xca, 0xfe, 0xba, 0xbe])) return true; // Mach-O
  if (startsWithBytes(buf, [0x23, 0x21])) return true; // Shell script shebang
  return false;
}

function validateAndClassifyBuffer(
  fileName: string,
  declaredMime: string,
  buffer: Buffer
): { kind: AiAttachmentKind; mimeType: string } {
  if (buffer.length === 0) {
    throw new AiUploadError('The uploaded file is empty.');
  }
  if (buffer.length > AI_MAX_FILE_SIZE_BYTES) {
    throw new AiUploadError('File exceeds the 8 MB limit per attachment.', 413);
  }
  if (detectExecutableOrBinaryDanger(buffer)) {
    throw new AiUploadError('Executable or script files are not allowed.', 415);
  }

  const ext = getExtension(fileName);
  const mime = declaredMime.toLowerCase().trim();

  // Images (magic byte verified)
  if (startsWithBytes(buffer, [0xff, 0xd8, 0xff])) {
    return { kind: 'image', mimeType: 'image/jpeg' };
  }
  if (startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { kind: 'image', mimeType: 'image/png' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { kind: 'image', mimeType: 'image/webp' };
  }

  // PDF (magic byte verified)
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { kind: 'pdf', mimeType: 'application/pdf' };
  }

  // ZIP-based Office formats: DOCX / XLSX
  const isZip = startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]);
  if (isZip && (ext === '.docx' || mime.includes('wordprocessingml.document'))) {
    return {
      kind: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  if (
    isZip &&
    (ext === '.xlsx' || mime.includes('spreadsheetml.sheet'))
  ) {
    return {
      kind: 'spreadsheet',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
  }

  // Legacy OLE2 XLS (CFBF header)
  if (
    startsWithBytes(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) &&
    (ext === '.xls' || mime.includes('ms-excel'))
  ) {
    return {
      kind: 'spreadsheet',
      mimeType: 'application/vnd.ms-excel',
    };
  }

  // Plain-text / CSV (reject files containing null bytes)
  if (ext === '.csv' || ext === '.txt' || mime === 'text/csv' || mime === 'text/plain') {
    if (buffer.includes(0x00)) {
      throw new AiUploadError('This file does not appear to be valid UTF-8 text or CSV.', 415);
    }
    return {
      kind: ext === '.csv' || mime === 'text/csv' ? 'spreadsheet' : 'text',
      mimeType: ext === '.csv' || mime === 'text/csv' ? 'text/csv' : 'text/plain',
    };
  }

  throw new AiUploadError(
    `Unsupported file format (${ext || mime || 'unknown'}). Allowed: JPG, PNG, WEBP, PDF, DOCX, XLSX, XLS, CSV, TXT.`,
    415
  );
}

async function extractTextFromDocument(kind: AiAttachmentKind, mimeType: string, buffer: Buffer): Promise<string> {
  if (kind === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim().slice(0, AI_MAX_EXTRACTED_TEXT_CHARS);
  }

  if (kind === 'spreadsheet') {
    if (mimeType === 'text/csv') {
      return buffer.toString('utf8').trim().slice(0, AI_MAX_EXTRACTED_TEXT_CHARS);
    }
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const parts: string[] = [];
    for (const sheetName of workbook.SheetNames.slice(0, 8)) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
      if (csv.trim()) {
        parts.push(`--- Sheet: ${sheetName} ---\n${csv.trim()}`);
      }
    }
    return parts.join('\n\n').slice(0, AI_MAX_EXTRACTED_TEXT_CHARS);
  }

  if (kind === 'text') {
    return buffer.toString('utf8').trim().slice(0, AI_MAX_EXTRACTED_TEXT_CHARS);
  }

  return '';
}

export async function storeAttachmentForOwner(params: {
  ownerKey: string;
  isInternalUser: boolean;
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<{ meta: AiAttachmentMeta; duplicate: boolean }> {
  const safeName = sanitizeFileName(params.fileName);
  const cleanedBase64 = params.base64Data.includes(',')
    ? params.base64Data.slice(params.base64Data.indexOf(',') + 1)
    : params.base64Data;

  let buffer: Buffer;
  try {
    buffer = Buffer.from(cleanedBase64.trim(), 'base64');
  } catch {
    throw new AiUploadError('Invalid file encoding payload.', 400);
  }

  const { kind, mimeType } = validateAndClassifyBuffer(safeName, params.mimeType, buffer);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  // Duplicate check strictly within the SAME owner's non-expired uploads
  const now = Date.now();
  for (const existing of attachments.values()) {
    if (
      existing.ownerKey === params.ownerKey &&
      existing.meta.sha256 === sha256 &&
      new Date(existing.meta.expiresAt).getTime() > now
    ) {
      return { meta: existing.meta, duplicate: true };
    }
  }

  let extractedText: string | undefined;
  let extractedPreview: string | undefined;
  let retainedBase64: string | undefined;

  if (kind === 'image' || kind === 'pdf') {
    retainedBase64 = buffer.toString('base64');
  } else {
    try {
      extractedText = await extractTextFromDocument(kind, mimeType, buffer);
      extractedPreview = extractedText.slice(0, 220);
      if (!extractedText) {
        extractedText = '[Document contained no extractable text.]';
      }
    } catch {
      throw new AiUploadError(
        `Could not read the contents of "${safeName}". Please confirm the file is not password-protected or corrupted.`,
        422
      );
    }
  }

  const ttl = params.isInternalUser ? AI_INTERNAL_ATTACHMENT_TTL_MS : AI_PUBLIC_ATTACHMENT_TTL_MS;
  const meta: AiAttachmentMeta = {
    id: crypto.randomUUID(),
    fileName: safeName,
    mimeType,
    kind,
    sizeBytes: buffer.length,
    sha256,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttl).toISOString(),
    extractedPreview,
  };

  attachments.set(meta.id, {
    meta,
    ownerKey: params.ownerKey,
    base64Data: retainedBase64,
    extractedText,
  });

  return { meta, duplicate: false };
}

export function getOwnedAttachments(ownerKey: string, ids: string[]): StoredAttachment[] {
  const uniqueIds = Array.from(new Set(ids)).slice(0, AI_MAX_ATTACHMENTS_PER_MESSAGE);
  const now = Date.now();
  const result: StoredAttachment[] = [];
  for (const id of uniqueIds) {
    const item = attachments.get(id);
    if (!item || item.ownerKey !== ownerKey) continue;
    if (new Date(item.meta.expiresAt).getTime() <= now) {
      attachments.delete(id);
      continue;
    }
    result.push(item);
  }
  return result;
}

export function deleteOwnedAttachment(ownerKey: string, id: string): boolean {
  const item = attachments.get(id);
  if (!item || item.ownerKey !== ownerKey) return false;
  attachments.delete(id);
  return true;
}

export function checkRateLimit(ownerKey: string, limitPerMinute: number): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const existing = (rateBuckets.get(ownerKey) ?? []).filter((t) => t > windowStart);
  if (existing.length >= limitPerMinute) {
    rateBuckets.set(ownerKey, existing);
    return false;
  }
  existing.push(now);
  rateBuckets.set(ownerKey, existing);
  return true;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function recordUsage(role: string, isError: boolean): void {
  const day = getTodayKey();
  const entry = usageByDay.get(day) ?? { requests: 0, errors: 0, byRole: {} };
  entry.requests += 1;
  if (isError) entry.errors += 1;
  entry.byRole[role] = (entry.byRole[role] ?? 0) + 1;
  usageByDay.set(day, entry);
}

export function getTodayUsage(): { requests: number; errors: number } {
  const entry = usageByDay.get(getTodayKey());
  return { requests: entry?.requests ?? 0, errors: entry?.errors ?? 0 };
}

export function getOrCreateConversation(params: {
  conversationId?: string;
  ownerKey: string;
  scope: AiPortalScope;
  firstPromptTitle?: string;
}): StoredConversation {
  if (params.conversationId) {
    const existing = conversations.get(params.conversationId);
    if (existing && existing.ownerKey === params.ownerKey) {
      return existing;
    }
  }
  const now = new Date().toISOString();
  const convo: StoredConversation = {
    id: crypto.randomUUID(),
    ownerKey: params.ownerKey,
    scope: params.scope,
    title: (params.firstPromptTitle || 'New conversation').trim().slice(0, 60) || 'New conversation',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  conversations.set(convo.id, convo);
  return convo;
}

export function listOwnedConversations(ownerKey: string): AiConversationSummary[] {
  return Array.from(conversations.values())
    .filter((c) => c.ownerKey === ownerKey)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 30)
    .map((c) => ({
      id: c.id,
      title: c.title,
      scope: c.scope,
      messageCount: c.messages.length,
      updatedAt: c.updatedAt,
    }));
}

export function getOwnedConversation(ownerKey: string, id: string): StoredConversation | null {
  const convo = conversations.get(id);
  if (!convo || convo.ownerKey !== ownerKey) return null;
  return convo;
}

export function appendConversationMessage(
  convo: StoredConversation,
  message: Omit<AiChatMessage, 'id' | 'createdAt'>
): AiChatMessage {
  const saved: AiChatMessage = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...message,
  };
  convo.messages.push(saved);
  if (convo.messages.length > 80) {
    convo.messages = convo.messages.slice(-80);
  }
  convo.updatedAt = saved.createdAt;
  return saved;
}

export function normalizeExtractedDocument(raw: unknown): AiExtractedDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const validTypes = new Set<AiExtractedDocument['document_type']>([
    'supplier_invoice',
    'gst_invoice',
    'purchase_order',
    'stock_sheet',
    'delivery_note',
    'product_catalog',
    'other',
  ]);
  const docType = typeof obj.document_type === 'string' && validTypes.has(obj.document_type as AiExtractedDocument['document_type'])
    ? (obj.document_type as AiExtractedDocument['document_type'])
    : 'other';

  const toNumOrNull = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val.replace(/[,₹\s]/g, ''));
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  };

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      product_name: String(entry.product_name ?? '').trim(),
      sku: String(entry.sku ?? '').trim(),
      fabric_type: String(entry.fabric_type ?? '').trim(),
      color: String(entry.color ?? '').trim(),
      size: String(entry.size ?? '').trim(),
      quantity: toNumOrNull(entry.quantity),
      unit: String(entry.unit ?? '').trim(),
      unit_price: toNumOrNull(entry.unit_price),
      tax_percentage: toNumOrNull(entry.tax_percentage),
      tax_amount: toNumOrNull(entry.tax_amount),
      line_total: toNumOrNull(entry.line_total),
    }));

  const uncertain = Array.isArray(obj.uncertain_fields)
    ? obj.uncertain_fields.map((x) => String(x)).filter(Boolean)
    : [];

  return {
    document_type: docType,
    supplier_name: String(obj.supplier_name ?? '').trim(),
    invoice_number: String(obj.invoice_number ?? '').trim(),
    invoice_date: String(obj.invoice_date ?? '').trim(),
    gstin: String(obj.gstin ?? '').trim(),
    currency: String(obj.currency ?? 'INR').trim() || 'INR',
    items,
    subtotal: toNumOrNull(obj.subtotal),
    tax_total: toNumOrNull(obj.tax_total),
    grand_total: toNumOrNull(obj.grand_total),
    notes: String(obj.notes ?? '').trim(),
    requires_review: true, // Always enforce manual verification before any business mutation
    uncertain_fields: uncertain,
  };
}
