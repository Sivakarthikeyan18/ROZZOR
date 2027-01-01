import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  FileJson,
  FileSpreadsheet,
  FileText,
  Files,
  Image as ImageIcon,
  Layers,
  Loader2,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  ScanText,
  Sparkles,
  Square,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { RozzorShirtCrest } from '../components/RozzorBrandMark.tsx';
import type {
  AiAttachmentMeta,
  AiChatMessage,
  AiConversationSummary,
  AiPortalScope,
  AiStatusResponse,
} from '../shared/aiTypes.ts';
import {
  deleteAiAttachment,
  fetchAiConversation,
  fetchAiConversations,
  fetchAiStatus,
  sendAiStructuredExtraction,
  streamAiChat,
  uploadAiAttachment,
} from '../services/aiApi.ts';
import { ExtractedDocumentCard } from '../components/RozzorAssistant.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';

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

type SidebarView = 'chat' | 'all_chats' | 'capabilities' | 'guide';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RozzorAiPage() {
  const { user, navigate, categories, settings, theme, toggleTheme, showToast } = useRozzor();

  const scope: AiPortalScope =
    user?.role === 'ceo' || user?.role === 'manager' || user?.role === 'staff'
      ? user.role
      : 'storefront';
  const isInternal = scope !== 'storefront';
  const displayName = user?.fullName?.trim().split(/\s+/)[0] || 'Guest';

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarView, setSidebarView] = useState<SidebarView>('chat');
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [conversationTitle, setConversationTitle] = useState('New chat');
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

  const refreshMetadata = useCallback(() => {
    void fetchAiStatus()
      .then((res) => setStatus(res))
      .catch(() => {});
    void fetchAiConversations()
      .then((list) => setConversations(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshMetadata();
  }, [refreshMetadata]);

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

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const handleNewChat = () => {
    streamAbortRef.current?.abort();
    setConversationId(undefined);
    setConversationTitle('New chat');
    setMessages([]);
    setStreamingText('');
    setBannerError(null);
    setIsSending(false);
    setSidebarView('chat');
    setSidebarOpen(false);
  };

  const handleOpenConversation = async (id: string) => {
    const loaded = await fetchAiConversation(id);
    if (!loaded) {
      showToast('Conversation is no longer available.', 'info');
      return;
    }
    setConversationId(loaded.id);
    setConversationTitle(loaded.title || 'Conversation');
    setMessages(loaded.messages);
    setStreamingText('');
    setBannerError(null);
    setSidebarView('chat');
    setSidebarOpen(false);
  };

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      setPlusMenuOpen(false);
      if (!fileList || fileList.length === 0) return;

      const remaining = MAX_FILES - pendingFiles.length;
      if (remaining <= 0) {
        setBannerError(`You can attach up to ${MAX_FILES} files per message.`);
        return;
      }

      setBannerError(null);
      const selected = Array.from(fileList).slice(0, remaining);
      if (fileList.length > remaining) {
        showToast(`Attached the first ${remaining} file(s) (max ${MAX_FILES} per message).`, 'info');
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

  const sendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    const readyFiles = pendingFiles.filter((f) => f.status === 'ready' && f.meta);
    if (pendingFiles.some((f) => f.status === 'uploading')) {
      setBannerError('Please wait for your attachment to finish uploading.');
      return;
    }
    if (!text && readyFiles.length === 0) return;

    setSidebarView('chat');
    setBannerError(null);
    setIsSending(true);
    setStreamingText('');
    if (!promptOverride) setInput('');

    const attachmentIds = readyFiles.map((f) => f.meta!.id);
    const optimisticAtts = readyFiles.map((f) => f.meta!);
    const tempUserMsg: AiChatMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      text: text || `[Attached ${optimisticAtts.length} file(s)]`,
      attachments: optimisticAtts,
      extractedJson: null,
      createdAt: new Date().toISOString(),
    };

    if (!conversationId && text) {
      setConversationTitle(text.slice(0, 48));
    }

    readyFiles.forEach((item) => {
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
      refreshMetadata();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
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

  const quickChips = [
    'Recommend cotton fabrics',
    'Menswear formal suiting',
    'Check active offers',
    'Read fabric care & sizing',
  ];

  const capabilityCards = [
    {
      icon: Layers,
      title: 'Fabric & Weave Guide',
      desc: 'Compare GSM, breathable cotton shirtings, and structured menswear suiting sets.',
      onClick: () => void sendMessage('Compare ROZZOR cotton fabrics and menswear weaves available right now.'),
    },
    {
      icon: ImageIcon,
      title: 'Photo & Tag Lookup',
      desc: 'Tap + to attach fabric swatches, garment photos, or care labels.',
      onClick: () => imageInputRef.current?.click(),
    },
    {
      icon: ScanText,
      title: 'Document & Invoice OCR',
      desc: 'Upload PDF, DOCX, XLSX, or CSV files for structured JSON extraction.',
      onClick: () => {
        setExtractJsonMode(true);
        multiInputRef.current?.click();
      },
    },
    {
      icon: Sparkles,
      title: 'Orders, Sizing & Promos',
      desc: 'Ask about verified discounts, fit advice, and order tracking.',
      onClick: () => void sendMessage('Show currently active approved offers and top catalog picks.'),
    },
  ];

  const renderComposerCard = (compact: boolean) => (
    <form
      onSubmit={handleSubmit}
      className={`rozzor-glass-surface w-full rounded-3xl p-3 sm:p-4 transition-all ${
        compact ? 'max-w-3xl mx-auto' : 'max-w-3xl mx-auto'
      }`}
    >
      {/* Attachment Preview Chips */}
      {pendingFiles.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {pendingFiles.map((file) => (
            <div
              key={file.localId}
              className="rozzor-glass-surface relative flex w-[184px] flex-col rounded-xl p-2 text-[10px]"
            >
              <div className="flex items-center gap-2 pr-5">
                {file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={file.fileName}
                    className="h-8 w-8 shrink-0 rounded-md border border-charcoal object-cover"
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

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void sendMessage();
          }
        }}
        rows={compact ? 2 : 3}
        placeholder={
          extractJsonMode
            ? 'Ask or upload an invoice, PDF, DOCX, CSV, or spreadsheet to extract structured JSON...'
            : 'Ask ROZZOR AI about fabrics, garments, sizing, offers, or attach photos & PDFs...'
        }
        className="w-full resize-none bg-transparent px-1.5 py-1 text-sm text-platinum placeholder:text-silver-dim focus:outline-none"
      />

      {/* Bottom Toolbar inside Glass Composer (matching screenshot) */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {/* ChatGPT-style + Attachment Menu */}
          <div ref={plusContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setPlusMenuOpen((v) => !v)}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${
                plusMenuOpen ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
              }`}
              aria-label="Attach files"
              aria-expanded={plusMenuOpen}
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
            </button>

            {plusMenuOpen && (
              <div className="rozzor-modal-in rozzor-glass-surface absolute bottom-11 left-0 z-30 w-56 overflow-hidden rounded-2xl p-1.5">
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

          <button
            type="button"
            onClick={() => setExtractJsonMode(false)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium cursor-pointer ${
              !extractJsonMode ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Fabric &amp; Style</span>
          </button>

          <button
            type="button"
            onClick={() => setExtractJsonMode(true)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium cursor-pointer ${
              extractJsonMode ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>Document OCR &amp; JSON</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isSending ? (
            <button
              type="button"
              onClick={() => {
                streamAbortRef.current?.abort();
                setIsSending(false);
              }}
              className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
              aria-label="Stop response"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() && pendingFiles.every((f) => f.status !== 'ready')}
              className="rozzor-glass-btn-solid inline-flex h-10 w-10 items-center justify-center rounded-full disabled:opacity-40 cursor-pointer"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>
    </form>
  );

  return (
    <div className="relative flex min-h-screen bg-jet text-silver-light">
      <AmbientBackdrop variant="subtle" />

      {/* Hidden File Inputs for + Menu */}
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

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#070707]/75 backdrop-blur-xs lg:hidden cursor-pointer"
          aria-label="Close ROZZOR AI menu"
        />
      )}

      {/* Left Sidebar (matching screenshot layout in ROZZOR monochrome glass) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-charcoal bg-jet-deep/92 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-center gap-2.5">
            <span className="rozzor-glass-btn-solid flex h-9 w-9 shrink-0 items-center justify-center rounded-md">
              <RozzorShirtCrest size={20} />
            </span>
            <div>
              <p className="font-display text-sm font-bold tracking-[0.12em] text-platinum">
                ROZZOR AI
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
                Menswear Concierge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rozzor-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-lg lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3.5 py-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="rozzor-glass-btn flex h-10 w-full items-center gap-2 rounded-xl px-3.5 text-xs font-semibold cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" />
            <span>New Chat</span>
          </button>
        </div>

        <nav className="space-y-0.5 px-3 py-2" aria-label="ROZZOR AI sections">
          <button
            type="button"
            onClick={() => {
              setSidebarView('all_chats');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              sidebarView === 'all_chats'
                ? 'rozzor-glass-btn'
                : 'text-silver-soft hover:bg-charcoal/60 hover:text-platinum'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Files className="h-4 w-4" />
              <span>All Chats</span>
            </span>
            <span className="font-mono text-[11px] text-silver-dim">{conversations.length}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSidebarView('capabilities');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              sidebarView === 'capabilities'
                ? 'rozzor-glass-btn'
                : 'text-silver-soft hover:bg-charcoal/60 hover:text-platinum'
            }`}
          >
            <Zap className="h-4 w-4" />
            <span>Capabilities</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSidebarView('guide');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              sidebarView === 'guide'
                ? 'rozzor-glass-btn'
                : 'text-silver-soft hover:bg-charcoal/60 hover:text-platinum'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>ROZZOR Store Guide</span>
          </button>
        </nav>

        <div className="mt-2 flex-1 overflow-y-auto border-t border-charcoal px-3.5 py-3">
          <p className="px-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
            Recent
          </p>
          <div className="mt-2 space-y-1">
            {conversations.length === 0 ? (
              <p className="px-1.5 text-[11px] text-silver-dim">No recent chats yet.</p>
            ) : (
              conversations.slice(0, 12).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void handleOpenConversation(c.id)}
                  className={`block w-full truncate rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    c.id === conversationId && sidebarView === 'chat'
                      ? 'rozzor-glass-btn font-medium'
                      : 'text-silver-muted hover:bg-charcoal/60 hover:text-platinum'
                  }`}
                >
                  {c.title}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-charcoal p-3.5">
          <div className="rozzor-glass-surface rounded-xl px-3 py-2.5">
            <p className="text-xs font-semibold text-platinum">ROZZOR Workspace</p>
            <p className="mt-0.5 text-[11px] text-silver-muted">
              {status ? (status.configured ? 'Connected · Ready' : 'Awaiting API key in Secrets') : 'Checking status...'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rozzor-glass-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Website</span>
          </button>
        </div>
      </aside>

      {/* Main Dedicated Canvas */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-charcoal bg-jet/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rozzor-glass-btn inline-flex h-9 w-9 items-center justify-center rounded-xl lg:hidden cursor-pointer"
              aria-label="Open ROZZOR AI menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Sparkles className="h-4 w-4 shrink-0 text-silver" />
            <span className="truncate text-sm font-medium text-platinum">{conversationTitle}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isInternal && (
              <button
                type="button"
                onClick={() => navigate('/rozzorwise')}
                className="rozzor-glass-btn hidden h-9 items-center rounded-xl px-3 text-xs font-medium sm:inline-flex cursor-pointer"
              >
                ROZZORWise
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="rozzor-glass-btn inline-flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Invert to light mode' : 'Invert to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rozzor-glass-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </header>

        {status && !status.configured && (
          <div className="border-b border-charcoal bg-charcoal-dark/80 px-4 py-2 text-center text-xs text-silver-soft">
            Gemini AI is awaiting configuration. Add your API key in <strong className="text-platinum">Settings &gt; Secrets</strong> to start chatting or extracting documents.
          </div>
        )}

        {/* Secondary Sidebar Views (All Chats / Capabilities / Store Guide) */}
        {sidebarView === 'all_chats' ? (
          <main className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-4 py-10 sm:px-8">
            <h1 className="font-display text-3xl font-medium text-platinum">All Chats</h1>
            <p className="mt-1 text-xs text-silver-muted">
              Isolated to your active ROZZOR session. Click any thread to continue.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {conversations.length === 0 ? (
                <div className="rozzor-glass-surface rounded-2xl p-6 text-xs text-silver-muted sm:col-span-2">
                  No chats recorded in this session yet. Start a new chat to begin.
                </div>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void handleOpenConversation(c.id)}
                    className="rozzor-glass-surface rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    <p className="truncate text-sm font-semibold text-platinum">{c.title}</p>
                    <p className="mt-1 text-[11px] text-silver-dim">
                      {c.messageCount} message(s) · Updated {new Date(c.updatedAt).toLocaleTimeString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          </main>
        ) : sidebarView === 'capabilities' ? (
          <main className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-4 py-10 sm:px-8">
            <h1 className="font-display text-3xl font-medium text-platinum">
              ROZZOR AI Capabilities
            </h1>
            <p className="mt-1 text-xs text-silver-muted">
              Unified Google Gemini multimodal engine for textile styling, catalog guidance, and built-in document OCR.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {capabilityCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={card.onClick}
                    className="rozzor-glass-surface rounded-2xl p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span className="rozzor-glass-btn-solid inline-flex h-10 w-10 items-center justify-center rounded-xl">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h2 className="mt-3 text-sm font-semibold text-platinum">{card.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-silver-muted">{card.desc}</p>
                  </button>
                );
              })}
            </div>
          </main>
        ) : sidebarView === 'guide' ? (
          <main className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-4 py-10 sm:px-8">
            <h1 className="font-display text-3xl font-medium text-platinum">ROZZOR Store Guide</h1>
            <p className="mt-1 text-xs text-silver-muted">
              Confirmed categories and store policy notices directly from ROZZOR.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {categories.map((cat) => (
                <div key={cat.slug} className="rozzor-glass-surface rounded-2xl p-5">
                  <h2 className="text-sm font-semibold text-platinum">{cat.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-silver-muted">{cat.description}</p>
                </div>
              ))}
            </div>
            {settings && (
              <div className="rozzor-glass-surface mt-5 space-y-2 rounded-2xl p-5 text-xs text-silver-muted">
                <p>{settings.tradeModeNotice}</p>
                <p>{settings.shippingPolicyNotice}</p>
                <p>{settings.returnPolicyNotice}</p>
              </div>
            )}
          </main>
        ) : messages.length === 0 && !isSending ? (
          /* Hero Empty State — Matches MIRA Screenshot Structure in ROZZOR Silverish-White Glass */
          <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
            <div className="w-full max-w-4xl space-y-7 text-center">
              <div className="flex flex-wrap items-center justify-center gap-3.5">
                <span className="rozzor-glass-btn-solid inline-flex h-12 w-12 items-center justify-center rounded-2xl">
                  <Sparkles className="h-5 w-5" strokeWidth={2} />
                </span>
                <h1 className="font-display text-3xl font-normal tracking-tight text-platinum sm:text-[42px]">
                  {getTimeGreeting()}, <span className="rozzor-silver-text font-medium">{displayName}</span>
                </h1>
              </div>

              {renderComposerCard(false)}

              {bannerError && (
                <div className="rozzor-glass-surface mx-auto flex max-w-xl items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs text-platinum">
                  <span>{bannerError}</span>
                  <button
                    type="button"
                    onClick={() => setBannerError(null)}
                    className="opacity-75 hover:opacity-100 cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* 4 Suggestion Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendMessage(chip)}
                    className="rozzor-glass-btn rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* 4 Glass Feature Cards */}
              <div className="grid gap-3.5 pt-2 text-left sm:grid-cols-2 lg:grid-cols-4">
                {capabilityCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={card.onClick}
                      className="rozzor-glass-surface group flex flex-col justify-between rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-1 cursor-pointer"
                    >
                      <span className="rozzor-glass-btn inline-flex h-9 w-9 items-center justify-center rounded-xl">
                        <Icon className="h-4 w-4 text-silver" />
                      </span>
                      <div className="mt-4">
                        <h2 className="text-xs font-semibold text-platinum">{card.title}</h2>
                        <p className="mt-1 text-[11px] leading-relaxed text-silver-muted">{card.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </main>
        ) : (
          /* Active Chat Thread */
          <>
            <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={msg.role === 'user' ? 'ml-auto max-w-[85%]' : 'mr-auto max-w-[96%]'}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap sm:text-[13px] ${
                        msg.role === 'user'
                          ? 'rozzor-glass-btn-solid font-medium'
                          : 'rozzor-glass-surface text-silver-light'
                      }`}
                    >
                      {msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium ${
                                msg.role === 'user'
                                  ? 'bg-jet/12 text-jet'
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
                    <div className="rozzor-glass-surface rounded-2xl px-4 py-3 text-xs leading-relaxed text-silver-light whitespace-pre-wrap sm:text-[13px]">
                      {streamingText || (
                        <span className="inline-flex items-center gap-2 text-silver-muted">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>
                            {extractJsonMode ? 'Extracting structured OCR data...' : 'Thinking...'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <div ref={scrollEndRef} />
              </div>
            </main>

            <div className="border-t border-charcoal bg-jet/85 px-4 py-3 backdrop-blur-md sm:px-8">
              {bannerError && (
                <div className="rozzor-glass-surface mx-auto mb-2 flex max-w-3xl items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] text-platinum">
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
              {renderComposerCard(true)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
