import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';

type FaqTopic = 'all' | 'fabrics' | 'sizing' | 'orders' | 'care';

interface FaqItem {
  topic: Exclude<FaqTopic, 'all'>;
  topicLabel: string;
  q: string;
  a: string;
}

const FAQ_TOPICS: Array<{ id: FaqTopic; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'fabrics', label: 'Fabrics & GSM' },
  { id: 'sizing', label: 'Sizing & Fit' },
  { id: 'orders', label: 'Orders & Yardage' },
  { id: 'care', label: 'Wash & Care' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    topic: 'fabrics',
    topicLabel: 'Fabrics & GSM',
    q: 'What fabric weights and cotton weaves does ROZZOR carry?',
    a: 'We keep our floor focused on men’s monochrome cloth: crisp 140–180 GSM combed cotton and Egyptian poplin for daily shirts, 310 GSM diagonal twill for cargo trousers, and heavy 420 GSM loop-back French terry for boxy hoodies.',
  },
  {
    topic: 'fabrics',
    topicLabel: 'Fabrics & GSM',
    q: 'Are your product photos edited with color or true to finish?',
    a: 'Everything we cut is monochrome: jet black, silver mist, slate charcoal, and optic white. Every garment photo is presented in true black-and-white / silver-grey contrast so you see the weave texture without loud studio saturation.',
  },
  {
    topic: 'orders',
    topicLabel: 'Orders & Yardage',
    q: 'Can I buy uncut fabric by the meter as well as stitched garments?',
    a: 'Yes. Shop our Mens Clothing Fabrics and Pure Cotton Fabrics sections for continuous cut meterage (complete with our meterage estimator), or pick Readymade Garments for stitched shirts, kurtas, hoodies, and cargo pants.',
  },
  {
    topic: 'sizing',
    topicLabel: 'Sizing & Fit',
    q: 'How do sizes run across ROZZOR shirts, hoodies, and cargos?',
    a: 'Tops run S through XXL on a structured boxy-masculine block with clean shoulder drop. Cargo trousers run waist 28 to 36 with reinforced gussets. You can inspect fabric prices directly on our interactive hoodie & cargo model or ask ROZZOR AI for chest/length guidance.',
  },
  {
    topic: 'sizing',
    topicLabel: 'Sizing & Fit',
    q: 'How much cloth meterage do I need for a tailor-stitched shirt or 2-piece suit?',
    a: 'A long-sleeve men’s dress shirt generally takes 2.2 to 2.5 meters (58" width) depending on chest size. A kurta takes 2.5 to 3.0 meters, and a 2-piece suit takes 3.2 to 3.5 meters. Use the estimator on any fabric product page for exact math.',
  },
  {
    topic: 'care',
    topicLabel: 'Wash & Care',
    q: 'How should I wash jet black and optic white cotton so colors stay sharp?',
    a: 'Follow the woven care ribbon sewn inside every garment: machine wash cold at 30°C with similar monochrome tones, use mild liquid detergent without bleach, dry inside out in shade, and press on warm steam inside out.',
  },
  {
    topic: 'orders',
    topicLabel: 'Orders & Yardage',
    q: 'Do I have to sign in before checking prices or placing an inquiry?',
    a: 'Never. The storefront, fabric specs, interactive lookbook, and ROZZOR AI are open without login. Accounts are only for saving order history, syncing cart reservations, or accessing internal team portals.',
  },
  {
    topic: 'orders',
    topicLabel: 'Orders & Yardage',
    q: 'Can I upload a tailor sketch, swatch photo, or supplier PDF invoice?',
    a: 'Yes. Open ROZZOR AI and click the Plus (+) button beside the chat bar to attach JPG, PNG, WEBP, or PDF files. It reads labels, extracts fabric specs or invoice line items, and checks matching cloth in our catalog.',
  },
];

function cleanPhone(value: string | undefined): string {
  if (!value || value.trim().startsWith('[')) return '+91 98651 09136';
  return value.trim();
}

export function FaqPage() {
  const { settings, navigate, setContactModalOpen } = useRozzor();
  const [activeTopic, setActiveTopic] = useState<FaqTopic>('all');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const phone = cleanPhone(settings?.phonePlaceholder);
  const digits = phone.replace(/[^\d]/g, '');

  const visibleFaqs =
    activeTopic === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.topic === activeTopic);

  return (
    <main className="relative overflow-x-clip pb-20">
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 pb-9 pt-8 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>

          <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver">
            Customer Help · Fabrics, Fit &amp; Care
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-platinum sm:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-muted">
            Straight answers about cotton GSM weights, yardage cuts, boxy menswear sizing, and garment wash longevity.
          </p>

          {/* Topic Filter Squircles */}
          <div className="mt-7 flex flex-wrap gap-2">
            {FAQ_TOPICS.map((topic) => {
              const active = activeTopic === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setActiveTopic(topic.id);
                    setOpenIndex(0);
                  }}
                  className={`rozzor-squircle-sm min-h-[38px] px-4 text-xs font-semibold transition-all cursor-pointer ${
                    active ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn text-silver-light'
                  }`}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-3.5">
          {visibleFaqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className={`rozzor-glass-surface rozzor-squircle-md overflow-hidden transition-all duration-200 ${
                  isOpen ? 'border-silver/50 shadow-[0_20px_44px_-22px_rgba(0,0,0,0.85)]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer sm:px-6"
                  aria-expanded={isOpen}
                >
                  <div className="space-y-1">
                    <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver-dim">
                      0{idx + 1} · {item.topicLabel}
                    </span>
                    <p className="text-sm font-semibold text-platinum sm:text-base">{item.q}</p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-silver transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-platinum' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-charcoal/80 px-5 pb-5 pt-4 text-xs leading-relaxed text-silver-muted sm:px-6 sm:text-sm">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Menswear Block Sizing Quick Chart */}
        <div className="rozzor-glass-surface rozzor-squircle mt-10 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-charcoal pb-4">
            <div>
              <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver-dim">
                Quick Fit Reference
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-platinum">
                Standard Menswear Measurements
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/about#directions')}
              className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <span>Visit Showroom for Fitting</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-charcoal font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-silver-dim">
                  <th className="pb-3 pr-4">Tag Size</th>
                  <th className="pb-3 pr-4">Chest (in)</th>
                  <th className="pb-3 pr-4">Shoulder (in)</th>
                  <th className="pb-3 pr-4">Top Length (in)</th>
                  <th className="pb-3">Cargo Waist</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal/70 font-mono-tabular text-silver-light">
                {[
                  ['S', '38"', '17.5"', '27.0"', '28 – 29'],
                  ['M', '40"', '18.2"', '28.0"', '30 – 31'],
                  ['L', '42"', '19.0"', '29.0"', '32 – 33'],
                  ['XL', '44"', '19.8"', '30.0"', '34 – 35'],
                  ['XXL', '46"', '20.5"', '31.0"', '36'],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td className="py-3 pr-4 font-bold text-platinum">{row[0]}</td>
                    <td className="py-3 pr-4">{row[1]}</td>
                    <td className="py-3 pr-4">{row[2]}</td>
                    <td className="py-3 pr-4">{row[3]}</td>
                    <td className="py-3">{row[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Direct Help Strip */}
        <div className="rozzor-glass-surface rozzor-squircle mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-platinum">
              Still need an answer?
            </h2>
            <p className="mt-1 text-xs text-silver-muted sm:text-sm">
              Speak directly with our textile floor, start a WhatsApp chat, or upload a fabric photo to ROZZOR AI.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={`tel:${phone.replace(/[^\d+]/g, '')}`}
              className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-4 text-xs font-semibold"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{phone}</span>
            </a>
            <a
              href={`https://wa.me/${digits}?text=${encodeURIComponent('Hi ROZZOR Menswear, I have a question about fabrics and sizing.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-4 text-xs font-semibold"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => setContactModalOpen(true)}
              className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-4 text-xs font-semibold cursor-pointer"
            >
              <span>Message Form</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/rozzor-ai')}
              className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Open ROZZOR AI</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
