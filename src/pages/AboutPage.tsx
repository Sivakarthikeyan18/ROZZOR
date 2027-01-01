import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Compass,
  Copy,
  Layers,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Ruler,
  Scissors,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { RozzorShirtCrest } from '../components/RozzorBrandMark.tsx';

// ROBO Garments / ROZZOR Menswear showroom coordinates (Tirunelveli, Tamil Nadu)
const SHOWROOM_LAT = 8.6444084;
const SHOWROOM_LON = 77.7444719;
const OSM_BBOX = '77.7364%2C8.6384%2C77.7524%2C8.6504';
const OSM_EMBED_URL = `https://www.openstreetmap.org/export/embed.html?bbox=${OSM_BBOX}&layer=mapnik&marker=${SHOWROOM_LAT}%2C${SHOWROOM_LON}`;
const OSM_DIRECTIONS_URL = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=%3B${SHOWROOM_LAT}%2C${SHOWROOM_LON}`;
const OSM_FULL_MAP_URL = `https://www.openstreetmap.org/?mlat=${SHOWROOM_LAT}&mlon=${SHOWROOM_LON}#map=17/${SHOWROOM_LAT}/${SHOWROOM_LON}`;
const GOOGLE_MAPS_PIN_URL = `https://maps.google.com/maps?q=${SHOWROOM_LAT}%2C${SHOWROOM_LON}&z=17&hl=en`;

function cleanField(value: string | undefined, fallback: string): string {
  if (!value || value.trim().startsWith('[')) return fallback;
  return value.trim();
}

export function AboutPage() {
  const { settings, categories, navigate, theme, setContactModalOpen } = useRozzor();
  const [copiedAddr, setCopiedAddr] = useState(false);

  const address = cleanField(
    settings?.addressPlaceholder,
    'ROBO Garments · Tirunelveli, Tamil Nadu'
  );
  const phone = cleanField(settings?.phonePlaceholder, '+91 98651 09136');
  const email = cleanField(settings?.emailPlaceholder, 'robogarmentstvl@gmail.com');
  const hours = cleanField(settings?.hoursPlaceholder, 'Mon – Sat · 10:00 AM – 8:30 PM IST');
  const telHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const whatsappDigits = phone.replace(/\D/g, '');

  const handleCopyAddress = () => {
    void navigator.clipboard.writeText(`${address} (${SHOWROOM_LAT}, ${SHOWROOM_LON})`);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 2200);
  };

  return (
    <main className="relative overflow-x-clip pb-20">
      {/* Header Banner */}
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>

          <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver">
            About ROZZOR · ROBO Garments, Tirunelveli
          </p>
          <h1 className="mt-2 max-w-3xl font-display text-4xl font-bold tracking-tight text-platinum sm:text-5xl">
            Honest Cotton, Heavy Twill, and Straight-Cut Menswear.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-silver-muted sm:text-base">
            We run our men&apos;s textile floor and ready-to-wear cutting room in Tirunelveli, Tamil Nadu. Instead of chasing loud seasonal drops, we mill crisp shirting bolts, heavy French terry hoodies, and wide utility cargos that hold their shape after fifty washes.
          </p>
        </div>
      </section>

      {/* Mill Story & Craft Standards */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rozzor-hang-tag rozzor-squircle relative overflow-hidden p-7 sm:p-10 lg:col-span-7">
            <div className="pointer-events-none absolute -right-12 -top-12 opacity-[0.06]" aria-hidden="true">
              <RozzorShirtCrest size={250} className="text-platinum" />
            </div>

            <div className="relative z-10 flex h-full flex-col justify-between gap-7">
              <div className="space-y-4">
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.18em] text-silver">
                  Our House Standard
                </p>
                <h2 className="font-display text-2xl font-bold text-platinum sm:text-3xl">
                  Built strictly for men who judge clothes by cloth weight and seam work.
                </h2>
                <p className="text-sm leading-relaxed text-silver-muted">
                  Walk into our showroom and you will feel the cloth before seeing a price tag. Our long-staple Egyptian cotton poplin is double-mercerized so collars stay crisp through humid afternoons. Our utility cargo pants are cut from 310 GSM twill so knees do not bag out.
                </p>
                <p className="text-sm leading-relaxed text-silver-muted">
                  Every piece goes out in monochrome black, white, silver, or slate grey with matte 400gsm silver-foil hang tags, stitched neck labels, and clear yardage specs for customers who buy both cut bolts and finished garments.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-charcoal pt-6">
                <button
                  type="button"
                  onClick={() => navigate('/catalog')}
                  className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-6 text-xs font-semibold cursor-pointer"
                >
                  <span>Browse Full Catalogue</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/faq')}
                  className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-5 text-xs font-semibold cursor-pointer"
                >
                  <span>Sizing &amp; Wash FAQ</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <div className="rozzor-glass-surface rozzor-squircle-md p-6">
              <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                <Layers className="h-4 w-4" />
              </div>
              <p className="mt-4 font-mono-tabular text-2xl font-bold text-platinum">140–420 GSM</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-silver">
                Measured Cloth Weights
              </p>
              <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                Breathable 140 GSM shirting poplin up to heavy 420 GSM loop-back French terry fleece.
              </p>
            </div>

            <div className="rozzor-glass-surface rozzor-squircle-md p-6">
              <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                <Scissors className="h-4 w-4" />
              </div>
              <p className="mt-4 font-mono-tabular text-2xl font-bold text-platinum">100% Menswear</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-silver">
                Single Focus Block
              </p>
              <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                Structured shoulders, clean French seams, and twin-needle pocket bar-tacks.
              </p>
            </div>

            <div className="rozzor-glass-surface rozzor-squircle-md p-6">
              <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                <Ruler className="h-4 w-4" />
              </div>
              <p className="mt-4 font-mono-tabular text-2xl font-bold text-platinum">S – XXL / 28–36</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-silver">
                True To Pattern
              </p>
              <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                Cut meterage fabrics plus standard &amp; relaxed menswear sizing across every drop.
              </p>
            </div>

            <div className="rozzor-glass-surface rozzor-squircle-md overflow-hidden p-0">
              <div className="relative h-full min-h-[168px]">
                <SafeImage
                  src={categories[0]?.imageUrl || ''}
                  alt="ROZZOR monochrome shirting fabrics"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-jet/90 via-jet/30 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-silver">
                    Monochrome Cloth Floor
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-platinum">
                    Black · White · Silver · Slate
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* OpenStreetMap Location & Directions Section */}
      <section
        id="directions"
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10"
        aria-label="Showroom location and OpenStreetMap directions"
      >
        <div className="rozzor-glass-surface rozzor-squircle overflow-hidden p-6 sm:p-8 lg:p-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.18em] text-silver">
                Visit The Showroom · OpenStreetMap
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-platinum sm:text-4xl">
                Find Our Fabric House &amp; Fitting Room
              </h2>
              <p className="mt-2 max-w-xl text-sm text-silver-muted">
                Walk in to inspect bolts in person, get measured for shirts or kurtas, or pick up online reservations.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <a
                href={OSM_DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-5 text-xs font-semibold"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Get Directions (OpenMaps)</span>
              </a>
              <a
                href={GOOGLE_MAPS_PIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-4 text-xs font-semibold"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Google Maps Pin</span>
              </a>
              <a
                href={OSM_FULL_MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-4 text-xs font-semibold"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Open Full Map</span>
              </a>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* High-Contrast Embedded OpenStreetMap */}
            <div className="lg:col-span-7">
              <div className="rozzor-squircle-md relative aspect-[16/10] w-full overflow-hidden border border-charcoal-light bg-jet">
                <iframe
                  title="ROBO Garments / ROZZOR Tirunelveli Showroom on OpenStreetMap"
                  src={OSM_EMBED_URL}
                  loading="lazy"
                  className={`h-full w-full border-0 transition-all duration-300 ${
                    theme === 'dark'
                      ? 'invert-[0.88] hue-rotate-180 contrast-[1.12]'
                      : 'contrast-[1.08]'
                  }`}
                />
                <div className="pointer-events-none absolute bottom-3 left-3 rozzor-squircle-xs border border-charcoal-edge bg-jet/90 px-3 py-1.5 text-[11px] font-medium text-platinum shadow-md backdrop-blur-sm">
                  Tirunelveli · {SHOWROOM_LAT}° N, {SHOWROOM_LON}° E
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-silver-dim">
                Map data © OpenStreetMap contributors · Exact pin for ROBO Garments, Tirunelveli ({SHOWROOM_LAT}, {SHOWROOM_LON}).
              </p>
            </div>

            {/* Address, Hours & Instant Contact Cards */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-5">
              <div className="space-y-3">
                <div className="rozzor-glass-surface rozzor-squircle-sm p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-silver" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
                          Showroom Address
                        </p>
                        <p className="mt-1 text-sm font-medium text-platinum">{address}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedAddr ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedAddr ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="rozzor-glass-surface rozzor-squircle-sm p-4">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-silver" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
                        Showroom Hours
                      </p>
                      <p className="mt-1 text-sm font-medium text-platinum">{hours}</p>
                      <p className="mt-0.5 text-xs text-silver-muted">
                        Sunday closed · Private bulk appointments available by call
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={telHref}
                    className="rozzor-glass-surface rozzor-squircle-sm p-4 transition-colors hover:border-silver/50"
                  >
                    <Phone className="h-4 w-4 text-silver" />
                    <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
                      Tap to Dial
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-semibold text-platinum">
                      {phone}
                    </p>
                  </a>

                  <button
                    type="button"
                    onClick={() => setContactModalOpen(true)}
                    className="rozzor-glass-surface rozzor-squircle-sm p-4 text-left transition-colors hover:border-silver/50 cursor-pointer"
                  >
                    <Mail className="h-4 w-4 text-silver" />
                    <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
                      Email Desk
                    </p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-platinum">
                      {email}
                    </p>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/rozzor-ai')}
                className="rozzor-glass-btn rozzor-squircle-sm flex w-full items-center justify-between px-5 py-3.5 text-xs font-semibold cursor-pointer"
              >
                <span>Need yardage math or fabric advice before visiting? Open ROZZOR AI</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-silver" />
              </button>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                  'Hello ROBO Garments / ROZZOR Tirunelveli, I would like showroom location details and garment pricing.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rozzor-glass-btn-solid rozzor-squircle-sm flex w-full items-center justify-between px-5 py-3.5 text-xs font-semibold"
              >
                <span>Chat directly on WhatsApp ({phone})</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
