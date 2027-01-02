import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { RozzorShirtCrest, RozzorWovenTag } from './RozzorBrandMark.tsx';

function cleanContactValue(raw: string | undefined, fallback: string): string {
  const val = raw?.trim() ?? '';
  if (!val || val.startsWith('[')) return fallback;
  return val;
}

export function ContactPopupModal() {
  const { contactModalOpen, setContactModalOpen, settings, showToast } = useRozzor();
  const [copiedField, setCopiedField] = useState<'gmail' | 'phone' | null>(null);
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [inquiryNote, setInquiryNote] = useState('');

  useEffect(() => {
    if (!contactModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContactModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [contactModalOpen, setContactModalOpen]);

  const gmailAddress = cleanContactValue(settings?.emailPlaceholder, 'robogarmentstvl@gmail.com');
  const phoneNumber = cleanContactValue(settings?.phonePlaceholder, '+91 98651 09136');
  const showroomAddress = cleanContactValue(
    settings?.addressPlaceholder,
    'ROBO Garments · Tirunelveli, Tamil Nadu'
  );
  const operatingHours = cleanContactValue(
    settings?.hoursPlaceholder,
    'Mon – Sat · 10:00 AM – 8:30 PM IST'
  );

  const phoneDigits = phoneNumber.replace(/[^\d+]/g, '');
  const whatsappDigits = phoneNumber.replace(/\D/g, '');

  const copyValue = async (value: string, field: 'gmail' | 'phone', label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      showToast(`${label} copied: ${value}`, 'success');
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      showToast(`Use ${label}: ${value}`, 'info');
    }
  };

  const composedSubject = encodeURIComponent(
    `ROZZOR Menswear Inquiry${senderName.trim() ? ` — ${senderName.trim()}` : ''}`
  );
  const composedBody = encodeURIComponent(
    [
      senderName.trim() ? `Name: ${senderName.trim()}` : '',
      senderContact.trim() ? `Contact: ${senderContact.trim()}` : '',
      inquiryNote.trim()
        ? `\nInquiry:\n${inquiryNote.trim()}`
        : 'Hello ROZZOR Menswear team, I would like details on fabric bolts / tailored shirting.',
    ]
      .filter(Boolean)
      .join('\n')
  );

  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    gmailAddress
  )}&su=${composedSubject}&body=${composedBody}`;

  const mailtoUrl = `mailto:${gmailAddress}?subject=${composedSubject}&body=${composedBody}`;

  return (
    <>
      {/* Dual Floating Direct Triggers on Bottom-Left: 1) Auto-dial Phone (tel:), 2) Direct WhatsApp */}
      {!contactModalOpen && (
        <div
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 sm:bottom-5 sm:left-5"
          aria-label="Direct call and WhatsApp quick actions"
        >
          <a
            href={`tel:${phoneDigits}`}
            className="rozzor-glass-btn-solid rozzor-squircle-sm group inline-flex h-11 items-center gap-2 px-3.5 text-xs font-semibold shadow-editorial transition-transform hover:scale-[1.03]"
            aria-label={`Call ROZZOR directly at ${phoneNumber}`}
            title={`Call ${phoneNumber}`}
          >
            <Phone className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="hidden md:inline font-mono-tabular">{phoneNumber}</span>
          </a>

          <a
            href={`https://wa.me/${whatsappDigits.length >= 8 ? whatsappDigits : '919865109136'}?text=${encodeURIComponent(
              'Hello ROZZOR / ROBO Garments Tirunelveli, I would like details on shirts, hoodies, and cotton fabrics.'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rozzor-glass-btn rozzor-squircle-sm group inline-flex h-11 items-center gap-2 px-3.5 text-xs font-semibold shadow-editorial transition-transform hover:scale-[1.03]"
            aria-label="Message ROZZOR directly on WhatsApp"
            title="Chat on WhatsApp"
          >
            <MessageSquare className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        </div>
      )}

      {contactModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ROZZOR Direct Contact Concierge"
        >
          <button
            type="button"
            onClick={() => setContactModalOpen(false)}
            className="fixed inset-0 bg-jet-deep/82 backdrop-blur-[4px] transition-opacity cursor-pointer"
            aria-label="Close contact dialog"
          />

          <div className="rozzor-modal-in rozzor-hang-tag rozzor-squircle relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8">
            <button
              type="button"
              onClick={() => setContactModalOpen(false)}
              className="rozzor-glass-btn rozzor-squircle-xs absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center cursor-pointer"
              aria-label="Close contact popup"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header Crest */}
            <div className="flex flex-wrap items-center gap-3.5 pr-10">
              <div className="rozzor-garment-tag rozzor-squircle-xs flex h-12 w-12 shrink-0 items-center justify-center">
                <RozzorShirtCrest size={26} className="text-platinum" />
              </div>
              <div>
                <RozzorWovenTag label="Showroom & Mill Desk" code="Menswear" />
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[0.04em] text-platinum sm:text-3xl">
                  ROZZOR Concierge
                </h2>
                <p className="mt-0.5 text-xs text-silver-muted">
                  Direct Gmail, phone, and WhatsApp line for cloth yardage, hoodie sizing, or showroom orders.
                </p>
              </div>
            </div>

            {/* Primary Gmail & Phone Cards */}
            <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
              {/* Gmail Card */}
              <div className="rozzor-glass-surface rozzor-squircle-md flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver">
                      <Mail className="h-3.5 w-3.5" />
                      Gmail Direct
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyValue(gmailAddress, 'gmail', 'Gmail address')}
                      className="rozzor-glass-btn inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      {copiedField === 'gmail' ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2.5 break-all font-mono-tabular text-sm font-semibold text-platinum">
                    {gmailAddress}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={gmailComposeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rozzor-glass-btn-solid inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                  >
                    <span>Open Gmail</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={mailtoUrl}
                    className="rozzor-glass-btn inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-medium"
                  >
                    Mail App
                  </a>
                </div>
              </div>

              {/* Phone Card */}
              <div className="rozzor-glass-surface flex flex-col justify-between rounded-xl p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver">
                      <Phone className="h-3.5 w-3.5" />
                      Direct Phone
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyValue(phoneNumber, 'phone', 'Phone number')}
                      className="rozzor-glass-btn inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      {copiedField === 'phone' ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2.5 font-mono-tabular text-base font-semibold text-platinum">
                    {phoneNumber}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`tel:${phoneDigits}`}
                    className="rozzor-glass-btn-solid inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call Now</span>
                  </a>
                  {whatsappDigits.length >= 8 && (
                    <a
                      href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                        'Hello ROZZOR Menswear, I would like to inquire about your garments and fabrics.'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rozzor-glass-btn inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Showroom & Hours Tag Row + Live Tirunelveli Map Card */}
            <div className="rozzor-squircle-md mt-3.5 space-y-3 border border-charcoal bg-jet/75 p-4 text-xs text-silver-muted">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-silver" />
                  <div>
                    <p className="font-semibold text-platinum">{showroomAddress}</p>
                    <p className="mt-0.5 font-mono-tabular text-[11px] text-silver-dim">
                      8.6444084° N, 77.7444719° E
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-silver" />
                  <span>{operatingHours}</span>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-charcoal-light bg-charcoal-dark">
                <iframe
                  title="ROBO Garments / ROZZOR Tirunelveli Showroom Map"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=77.7364%2C8.6384%2C77.7524%2C8.6504&layer=mapnik&marker=8.6444084%2C77.7444719"
                  className="h-36 w-full border-0 grayscale contrast-[1.08]"
                  loading="lazy"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="https://www.openstreetmap.org/?mlat=8.6444084&mlon=77.7444719#map=17/8.6444084/77.7444719"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rozzor-glass-btn-solid inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                >
                  <MapPin className="h-3 w-3" />
                  <span>Directions (OpenStreetMap)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://maps.google.com/maps?q=8.6444084%2C77.7444719&z=17&hl=en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rozzor-glass-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                >
                  <span>Google Maps Pin</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* Quick Gmail Inquiry Composer */}
            <div className="mt-5 border-t border-charcoal pt-5">
              <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.18em] text-silver">
                Compose Quick Gmail Message
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your name"
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
                <input
                  type="text"
                  value={senderContact}
                  onChange={(e) => setSenderContact(e.target.value)}
                  placeholder="Your phone or Gmail"
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={inquiryNote}
                onChange={(e) => setInquiryNote(e.target.value)}
                placeholder="Ask about men's shirting fabric yardage, ready shirts, kurta sizing, or wholesale inquiry..."
                className="mt-3 w-full resize-none rounded-lg border border-charcoal-light bg-jet p-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-silver-dim">
                  Opens pre-filled draft straight to {gmailAddress}
                </span>
                <a
                  href={gmailComposeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => showToast('Opening Gmail inquiry draft.', 'info')}
                  className="rozzor-glass-btn-solid inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Send via Gmail</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
