import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  FileJson,
  FileSpreadsheet,
  FileText,
  Files,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  AiAttachmentMeta,
  AiChatMessage,
  AiExtractedDocument,
  AiPortalScope,
  AiStatusResponse,
} from '../shared/aiTypes.ts';
import {
  deleteAiAttachment,
  fetchAiStatus,
  sendAiStructuredExtraction,
  streamAiChat,
  uploadAiAttachment,
} from '../services/aiApi.ts';
import { useRozzor } from '../context/RozzorContext.tsx';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 4;

interface PendingAttachment {
  localId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
  progress: number;
  status: 'uploading' | 'ready' | 'error';
  error?: string;
  meta?: AiAttachmentMeta;
  duplicate?: boolean;
  controller?: AbortController;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatCurrency(val: number | null, currency = 'INR'): string {
  if (val === null || !Number.isFinite(val)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(val);
  } catch {
    return `${currency} ${val.toFixed(2)}`;
  }
}

const SCOPE_COPY: Record<
  AiPortalScope,
  { title: string; subtitle: string; welcome: string; prompts: string[] }
> = {
  storefront: {
    title: 'ROZZOR Assistant',
    subtitle: 'Styling, fabric weaves & photo lookup',
    welcome:
      'Welcome to ROZZOR Menswear. Ask about combed cotton shirting, collar & chest sizing, or tailored suiting sets — or tap + to attach a fabric photo, garment tag, or style reference.',
    prompts: [
      'Recommend breathable cotton fabrics',
      'Which menswear suits formal events?',
      'Show current active offers',
      'How should I care for fine cotton?',
    ],
  },
  ceo: {
    title: 'ROZZOR Intelligence',
    subtitle: 'Executive analytics, invoices & OCR',
    welcome:
      'Connected to your live ROZZOR catalog, orders, and branch metrics. Tap + to attach supplier invoices, GST bills, PDFs, DOCX files, or stock sheets for structured OCR extraction.',
    prompts: [
      'Summarize low-stock SKUs across catalog',
      'Show open restock requests',
      'Extract supplier invoice fields as JSON',
      'Compare stock readiness by category',
    ],
  },
  manager: {
    title: 'ROZZOR Intelligence',
    subtitle: 'Inventory planning, orders & OCR',
    welcome:
      'Ready to help with branch inventory, restock reviews, order fulfillment, and supplier bill extraction. Attach images, PDFs, DOCX, or spreadsheets using +.',
    prompts: [
      'Which items need restocking first?',
      'Summarize open restock requests',
      'Read this delivery note or GST bill',
    ],
  },
  staff: {
    title: 'ROZZOR Assistant',
    subtitle: 'Catalog lookup, orders & document OCR',
    welcome:
      'Ask about product SKUs, stock quantities, or variants. Tap + to upload a purchase order, packing slip, or fabric label photo for quick text extraction.',
    prompts: [
      'Check stock for cotton fabrics',
      'Extract SKU quantities from attached sheet',
      'Find matching garment variants',
    ],
  },
  rozzorwise: {
    title: 'ROZZORWise AI & OCR',
    subtitle: 'Unified Gemini assistant · text, image, PDF, DOCX & sheets',
    welcome:
      'Unified ROZZOR assistant connected to your live workspace snapshot. Ask about restocking, top sellers, or margins — or tap + to upload supplier invoices, GST bills, PDFs, DOCX files, or spreadsheets for instant OCR extraction.',
    prompts: [
      'What needs restocking?',
      'Top-selling products & margins',
      'Summarize 14-day sales trend',
      'Extract attached invoice as JSON',
    ],
  },
};

export function ExtractedDocumentCard({ doc }: { doc: AiExtractedDocument }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard.writeText(JSON.stringify(doc, null, 2)).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="rozzor-glass-surface mt-3 rounded-xl p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal pb-2.5">
        <div className="flex items-center gap-2">
          <FileJson className="h-4 w-4 text-silver" />
          <span className="font-semibold uppercase tracking-[0.06em] text-platinum">
            {doc.document_type.replace(/_/g, ' ')}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-charcoal-light px-2.5 py-1 text-[11px] font-medium text-silver-light hover:border-silver hover:text-platinum cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy JSON'}</span>
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] sm:grid-cols-4">
        <div>
          <span className="text-silver-dim">Supplier</span>
          <p className="truncate font-medium text-platinum">{doc.supplier_name || '—'}</p>
        </div>
        <div>
          <span className="text-silver-dim">Invoice #</span>
          <p className="truncate font-mono text-platinum">{doc.invoice_number || '—'}</p>
        </div>
        <div>
          <span className="text-silver-dim">Date</span>
          <p className="truncate font-mono text-platinum">{doc.invoice_date || '—'}</p>
        </div>
        <div>
          <span className="text-silver-dim">GSTIN</span>
          <p className="truncate font-mono text-platinum">{doc.gstin || '—'}</p>
        </div>
      </div>

      {doc.items.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-lg border border-charcoal">
          <table className="w-full min-w-[440px] text-left text-[11px]">
            <thead className="bg-charcoal-dark text-silver-dim">
              <tr>
                <th className="px-2.5 py-1.5 font-medium">Item / Fabric</th>
                <th className="px-2 py-1.5 font-medium">SKU</th>
                <th className="px-2 py-1.5 font-medium">Qty</th>
                <th className="px-2 py-1.5 font-medium">Rate</th>
                <th className="px-2 py-1.5 font-medium">Tax</th>
                <th className="px-2.5 py-1.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/80">
              {doc.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-2.5 py-1.5 text-platinum">
                    <span className="font-medium">{item.product_name || 'Unnamed item'}</span>
                    {(item.fabric_type || item.color || item.size) && (
                      <span className="block text-[10px] text-silver-dim">
                        {[item.fabric_type, item.color, item.size].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-silver-soft">{item.sku || '—'}</td>
                  <td className="px-2 py-1.5 font-mono text-silver-light">
                    {item.quantity ?? '—'} {item.unit}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-silver-light">
                    {formatCurrency(item.unit_price, doc.currency)}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-silver-soft">
                    {item.tax_percentage !== null ? `${item.tax_percentage}%` : '—'}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono font-medium text-platinum">
                    {formatCurrency(item.line_total, doc.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal pt-2.5 text-[11px]">
        <div className="flex flex-wrap gap-4 font-mono">
          <span className="text-silver-muted">
            Subtotal: <strong className="text-platinum">{formatCurrency(doc.subtotal, doc.currency)}</strong>
          </span>
          <span className="text-silver-muted">
            Tax: <strong className="text-platinum">{formatCurrency(doc.tax_total, doc.currency)}</strong>
          </span>
          <span className="text-silver-muted">
            Grand Total: <strong className="text-platinum">{formatCurrency(doc.grand_total, doc.currency)}</strong>
          </span>
        </div>
      </div>

      {doc.uncertain_fields.length > 0 && (
        <p className="mt-2 text-[11px] text-silver-muted">
          Verify carefully: {doc.uncertain_fields.join(', ')}
        </p>
      )}

      <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-charcoal-light bg-charcoal-dark px-2.5 py-2 text-[10px] text-silver-soft">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-silver" />
        <span>
          Manual review required before posting. No inventory, purchase, or financial records were changed automatically.
        </span>
      </div>
    </div>
  );
}

export interface RozzorAssistantProps {
  scope: AiPortalScope;
  inline?: boolean;
  onClose?: () => void;
  workspaceSummary?: string;
}

export function RozzorAssistant({
  scope,
  inline = false,
  onClose,
  workspaceSummary,
}: RozzorAssistantProps) {
  const { showToast, navigate } = useRozzor();
  const copy = SCOPE_COPY[scope];
  const isInternal = scope !== 'storefront';

  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[]>([]);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [extractJsonMode, setExtractJsonMode] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const plusContainerRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const multiInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void fetchAiStatus()
      .then((res) => setStatus(res))
      .catch(() => {
        // silent status check failure; send endpoint reports real error
      });
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, streamingText, isSending]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (plusContainerRef.current && !plusContainerRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    if (plusMenuOpen) {
      document.addEventListener('mousedown', onDocClick);
      return () => document.removeEventListener('mousedown', onDocClick);
    }
  }, [plusMenuOpen]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      setPlusMenuOpen(false);
      if (!fileList || fileList.length === 0) return;

      const remainingSlots = MAX_FILES - pendingFiles.length;
      if (remainingSlots <= 0) {
        setBannerError(`You can attach up to ${MAX_FILES} files per message.`);
        return;
      }

      setBannerError(null);
      const selected = Array.from(fileList).slice(0, remainingSlots);
      if (fileList.length > remainingSlots) {
        showToast(`Attached the first ${remainingSlots} file(s) (max ${MAX_FILES} per message).`, 'info');
      }

      for (const file of selected) {
        const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const isImg = file.type.startsWith('image/');
        const previewUrl = isImg ? URL.createObjectURL(file) : undefined;

        if (file.size > MAX_BYTES) {
          setPendingFiles((prev) => [
            ...prev,
            {
              localId,
              fileName: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
              previewUrl,
              progress: 0,
              status: 'error',
              error: 'Exceeds 8 MB limit.',
            },
          ]);
          continue;
        }

        const controller = new AbortController();
        setPendingFiles((prev) => [
          ...prev,
          {
            localId,
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            previewUrl,
            progress: 5,
            status: 'uploading',
            controller,
          },
        ]);

        uploadAiAttachment({
          file,
          signal: controller.signal,
          onProgress: (pct) => {
            setPendingFiles((prev) =>
              prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
            );
          },
        })
          .then(({ attachment, duplicate }) => {
            setPendingFiles((prev) =>
              prev.map((item) =>
                item.localId === localId
                  ? { ...item, status: 'ready', progress: 100, meta: attachment, duplicate, controller: undefined }
                  : item
              )
            );
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') {
              setPendingFiles((prev) => {
                const target = prev.find((i) => i.localId === localId);
                if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
                return prev.filter((i) => i.localId !== localId);
              });
              return;
            }
            setPendingFiles((prev) =>
              prev.map((item) =>
                item.localId === localId
                  ? {
                      ...item,
                      status: 'error',
                      progress: 0,
                      error: err instanceof Error ? err.message : 'Upload failed.',
                      controller: undefined,
                    }
                  : item
              )
            );
          });
      }
    },
    [pendingFiles.length, showToast]
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFilesSelected(e.target.files);
    e.target.value = '';
  };

  const handleRemovePending = (localId: string) => {
    setPendingFiles((prev) => {
      const item = prev.find((p) => p.localId === localId);
      if (item?.status === 'uploading' && item.controller) {
        item.controller.abort();
      }
      if (item?.meta?.id) {
        void deleteAiAttachment(item.meta.id);
      }
      if (item?.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const handleNewChat = () => {
    streamAbortRef.current?.abort();
    setConversationId(undefined);
    setMessages([]);
    setStreamingText('');
    setBannerError(null);
    setIsSending(false);
  };

  const handleStopStream = () => {
    streamAbortRef.current?.abort();
    setIsSending(false);
  };

  const sendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    const readyAttachments = pendingFiles.filter((f) => f.status === 'ready' && f.meta);
    const stillUploading = pendingFiles.some((f) => f.status === 'uploading');

    if (stillUploading) {
      setBannerError('Please wait for your attachment to finish uploading.');
      return;
    }
    if (!text && readyAttachments.length === 0) return;

    setBannerError(null);
    setIsSending(true);
    setStreamingText('');
    if (!promptOverride) setInput('');

    const attachmentIds = readyAttachments.map((f) => f.meta!.id);
    const optimisticAttachments = readyAttachments.map((f) => f.meta!);
    const tempUserMsg: AiChatMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      text: text || `[Attached ${optimisticAttachments.length} file(s)]`,
      attachments: optimisticAttachments,
      extractedJson: null,
      createdAt: new Date().toISOString(),
    };

    // Clear attachment chips from composer once dispatched
    readyAttachments.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setPendingFiles((prev) => prev.filter((f) => f.status === 'error'));
    setMessages((prev) => [...prev, tempUserMsg]);

    const abortController = new AbortController();
    streamAbortRef.current = abortController;

    try {
      if (extractJsonMode) {
        const res = await sendAiStructuredExtraction({
          conversationId,
          scope,
          message: text,
          attachmentIds,
          workspaceSummary,
          signal: abortController.signal,
        });
        setConversationId(res.conversationId);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          res.userMessage,
          res.assistantMessage,
        ]);
      } else {
        await streamAiChat({
          conversationId,
          scope,
          message: text,
          attachmentIds,
          workspaceSummary,
          signal: abortController.signal,
          onStart: ({ conversationId: nextId, userMessage }) => {
            setConversationId(nextId);
            setMessages((prev) => prev.map((m) => (m.id === tempUserMsg.id ? userMessage : m)));
          },
          onDelta: (chunk) => {
            setStreamingText((prev) => prev + chunk);
          },
          onDone: ({ conversationId: nextId, assistantMessage }) => {
            setConversationId(nextId);
            setStreamingText('');
            setMessages((prev) => [...prev, assistantMessage]);
          },
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (streamingText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `stopped-${Date.now()}`,
              role: 'assistant',
              text: `${streamingText}\n\n[Generation stopped]`,
              attachments: [],
              extractedJson: null,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
        setStreamingText('');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Unable to complete your request.';
      setStreamingText('');
      setBannerError(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: msg,
          attachments: [],
          extractedJson: null,
          createdAt: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
      streamAbortRef.current = null;
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const wrapperClass = inline
    ? 'flex h-[620px] flex-col overflow-hidden rounded-2xl border border-charcoal bg-charcoal-dark'
    : 'flex h-full flex-col bg-jet text-silver-light';

  return (
    <div className={wrapperClass}>
      {/* Hidden File Inputs for the + Menu */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".docx,.xlsx,.xls,.csv,.txt"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={multiInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.pdf,.docx,.xlsx,.xls,.csv,.txt"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-charcoal bg-jet-deep/85 px-4 py-3.5 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="rozzor-glass-surface flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-platinum">
            <Sparkles className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-display text-sm font-semibold text-platinum">
              {copy.title}
            </h3>
            <p className="truncate text-[11px] text-silver-dim">{copy.subtitle}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!inline && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                navigate('/rozzor-ai');
              }}
              className="rozzor-glass-btn inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium cursor-pointer"
              title="Open dedicated ROZZOR AI workspace"
            >
              <Maximize2 className="h-3 w-3" />
              <span className="hidden sm:inline">Full Page</span>
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleNewChat}
              className="rozzor-glass-btn inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium cursor-pointer"
              title="Start new conversation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rozzor-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Availability Notice (No API key input UI!) */}
      {status && !status.configured && (
        <div className="border-b border-charcoal bg-charcoal-dark px-4 py-2.5 text-[11px] text-silver-soft">
          Gemini AI is awaiting configuration. Add your key in <strong className="text-platinum">Settings &gt; Secrets</strong> to activate live chat and OCR extraction.
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
        {messages.length === 0 && !isSending && (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-4 text-xs leading-relaxed text-silver-light">
              {copy.welcome}
            </div>
            <div className="flex flex-wrap gap-2">
              {copy.prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-xl border border-charcoal-light bg-jet-deep px-3 py-1.5 text-left text-[11px] text-silver-light transition-colors hover:border-silver hover:text-platinum cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={msg.role === 'user' ? 'ml-auto max-w-[88%]' : 'mr-auto max-w-[96%]'}
          >
            <div
              className={`rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-silver text-jet font-medium'
                  : msg.isError
                  ? 'border border-silver/40 bg-charcoal text-platinum'
                  : 'border border-charcoal bg-charcoal-dark text-silver-light'
              }`}
            >
              {msg.attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {msg.attachments.map((att) => (
                    <span
                      key={att.id}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium ${
                        msg.role === 'user'
                          ? 'bg-jet/15 text-jet'
                          : 'border border-charcoal-light bg-jet text-silver-soft'
                      }`}
                    >
                      {att.kind === 'image' ? (
                        <ImageIcon className="h-3 w-3" />
                      ) : att.kind === 'spreadsheet' ? (
                        <FileSpreadsheet className="h-3 w-3" />
                      ) : (
                        <FileText className="h-3 w-3" />
                      )}
                      <span className="max-w-[160px] truncate">{att.fileName}</span>
                    </span>
                  ))}
                </div>
              )}
              {msg.text}
              {msg.extractedJson && <ExtractedDocumentCard doc={msg.extractedJson} />}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="mr-auto max-w-[96%]">
            <div className="rounded-2xl border border-charcoal bg-charcoal-dark px-4 py-3 text-xs leading-relaxed text-silver-light whitespace-pre-wrap">
              {streamingText || (
                <span className="inline-flex items-center gap-2 text-silver-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{extractJsonMode ? 'Extracting structured OCR data...' : 'Thinking...'}</span>
                </span>
              )}
            </div>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Inline Error Alert */}
      {bannerError && (
        <div className="mx-4 mb-2 flex items-center justify-between gap-2 rounded-xl border border-charcoal-edge bg-charcoal px-3 py-2 text-[11px] text-platinum">
          <span className="truncate">{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-charcoal bg-jet-deep px-3.5 py-3 sm:px-4">
        {/* Structured OCR Mode Toggle (shown prominently for internal workspaces) */}
        {isInternal && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setExtractJsonMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                extractJsonMode
                  ? 'border-silver bg-silver text-jet'
                  : 'border-charcoal-light bg-charcoal-dark text-silver-soft hover:border-silver hover:text-platinum'
              }`}
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>Extract Invoice / Stock Sheet JSON</span>
            </button>
            <span className="text-[10px] text-silver-dim">
              JPG · PNG · WEBP · PDF · DOCX · XLSX · CSV
            </span>
          </div>
        )}

        {/* Attachment Preview Strip */}
        {pendingFiles.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {pendingFiles.map((file) => (
              <div
                key={file.localId}
                className="relative flex w-[180px] flex-col rounded-xl border border-charcoal-light bg-charcoal-dark p-2 text-[10px]"
              >
                <div className="flex items-center gap-2 pr-5">
                  {file.previewUrl ? (
                    <img
                      src={file.previewUrl}
                      alt={file.fileName}
                      className="h-8 w-8 shrink-0 rounded-md object-cover border border-charcoal"
                    />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-charcoal bg-jet text-silver">
                      <FileText className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-platinum">{file.fileName}</p>
                    <p className="text-silver-dim">
                      {file.status === 'error'
                        ? file.error
                        : file.duplicate
                        ? 'Reused duplicate'
                        : formatFileSize(file.sizeBytes)}
                    </p>
                  </div>
                </div>
                {file.status === 'uploading' && (
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-jet">
                    <div
                      className="h-full bg-silver transition-all duration-150"
                      style={{ width: `${file.progress}%` }}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleRemovePending(file.localId)}
                  className="absolute right-1.5 top-1.5 rounded p-0.5 text-silver-dim hover:bg-charcoal hover:text-platinum cursor-pointer"
                  aria-label={file.status === 'uploading' ? 'Cancel upload' : 'Remove attachment'}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input Row with ChatGPT-style + Attachment Button */}
        <div className="relative flex items-end gap-2">
          <div ref={plusContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setPlusMenuOpen((v) => !v)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                plusMenuOpen ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
              }`}
              aria-label="Attach files"
              aria-expanded={plusMenuOpen}
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
            </button>

            {plusMenuOpen && (
              <div className="rozzor-modal-in rozzor-glass-surface absolute bottom-12 left-0 z-30 w-56 overflow-hidden rounded-2xl p-1.5">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-silver-light hover:bg-charcoal/70 hover:text-platinum cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4 text-silver" />
                  <span>Upload Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-silver-light hover:bg-charcoal/70 hover:text-platinum cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-silver" />
                  <span>Upload PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-silver-light hover:bg-charcoal/70 hover:text-platinum cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-silver" />
                  <span>Upload Document</span>
                </button>
                <div className="my-1 border-t border-charcoal" />
                <button
                  type="button"
                  onClick={() => multiInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-silver-light hover:bg-charcoal/70 hover:text-platinum cursor-pointer"
                >
                  <Files className="h-4 w-4 text-silver" />
                  <span>Upload Multiple Files</span>
                </button>
              </div>
            )}
          </div>

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            rows={1}
            placeholder={
              extractJsonMode
                ? 'Optional note — or press Send to extract invoice/sheet JSON...'
                : isInternal
                ? 'Ask ROZZOR or attach an invoice, PDF, DOCX, or photo...'
                : 'Ask about fabrics, fits, offers, or attach a photo...'
            }
            className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-charcoal-light bg-jet px-3.5 py-2.5 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
          />

          {isSending ? (
            <button
              type="button"
              onClick={handleStopStream}
              className="rozzor-glass-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl cursor-pointer"
              aria-label="Stop generating"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() && pendingFiles.every((f) => f.status !== 'ready')}
              className="rozzor-glass-btn-solid inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-40 cursor-pointer"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export function RozzorAssistantDrawer({
  open,
  onClose,
  scope,
  workspaceSummary,
}: {
  open: boolean;
  onClose: () => void;
  scope: AiPortalScope;
  workspaceSummary?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="ROZZOR AI Assistant"
    >
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 bg-[#070707]/65 backdrop-blur-xs cursor-pointer"
        aria-label="Close assistant backdrop"
      />
      <div className="rozzor-modal-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-charcoal-edge bg-jet shadow-[0_0_60px_rgba(0,0,0,0.75)]">
        <RozzorAssistant scope={scope} onClose={onClose} workspaceSummary={workspaceSummary} />
      </div>
    </div>
  );
}

export function RozzorAssistantLauncher({ scope = 'storefront' }: { scope?: AiPortalScope }) {
  const { navigate } = useRozzor();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onDoubleClick={() => navigate('/rozzor-ai')}
        className="rozzor-glass-btn-solid fixed bottom-5 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full px-4 text-xs font-semibold cursor-pointer"
        aria-label="Open ROZZOR AI Assistant"
      >
        <MessageSquare className="h-4 w-4" strokeWidth={2} />
        <span className="hidden sm:inline">ROZZOR AI</span>
      </button>
      <RozzorAssistantDrawer open={open} onClose={() => setOpen(false)} scope={scope} />
    </>
  );
}
