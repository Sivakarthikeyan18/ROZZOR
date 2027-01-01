export type AiPortalScope = 'storefront' | 'ceo' | 'manager' | 'staff' | 'rozzorwise';

export type AiAttachmentKind = 'image' | 'pdf' | 'docx' | 'spreadsheet' | 'text';

export interface AiAttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  kind: AiAttachmentKind;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  expiresAt: string;
  extractedPreview?: string;
}

export interface AiExtractedInvoiceItem {
  product_name: string;
  sku: string;
  fabric_type: string;
  color: string;
  size: string;
  quantity: number | null;
  unit: string;
  unit_price: number | null;
  tax_percentage: number | null;
  tax_amount: number | null;
  line_total: number | null;
}

export interface AiExtractedDocument {
  document_type:
    | 'supplier_invoice'
    | 'gst_invoice'
    | 'purchase_order'
    | 'stock_sheet'
    | 'delivery_note'
    | 'product_catalog'
    | 'other';
  supplier_name: string;
  invoice_number: string;
  invoice_date: string;
  gstin: string;
  currency: string;
  items: AiExtractedInvoiceItem[];
  subtotal: number | null;
  tax_total: number | null;
  grand_total: number | null;
  notes: string;
  requires_review: boolean;
  uncertain_fields: string[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachments: AiAttachmentMeta[];
  extractedJson: AiExtractedDocument | null;
  createdAt: string;
  model?: string;
  isError?: boolean;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  scope: AiPortalScope;
  messageCount: number;
  updatedAt: string;
}

export interface AiStatusResponse {
  configured: boolean;
  model: string;
  maxFileSizeBytes: number;
  maxAttachmentsPerMessage: number;
  supportedExtensions: string[];
  usageToday: {
    requests: number;
    errors: number;
  };
}
