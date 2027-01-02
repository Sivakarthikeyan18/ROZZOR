export interface SeoMetaInput {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'product';
  jsonLd?: Record<string, unknown> | null;
}

const JSON_LD_ELEMENT_ID = 'rozzor-dynamic-jsonld';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applySeoMeta({ title, description, image, type = 'website', jsonLd }: SeoMetaInput): void {
  if (typeof document === 'undefined') return;
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('property', 'og:type', type);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:site_name', 'ROZZOR');
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  if (image) {
    const absImage = image.startsWith('http') ? image : `${window.location.origin}${image}`;
    setMetaTag('property', 'og:image', absImage);
    setMetaTag('name', 'twitter:image', absImage);
  }
  setCanonical(canonicalUrl);

  const existing = document.getElementById(JSON_LD_ELEMENT_ID);
  if (jsonLd) {
    const script = existing ?? document.createElement('script');
    script.id = JSON_LD_ELEMENT_ID;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(jsonLd);
    if (!existing) document.head.appendChild(script);
  } else if (existing) {
    existing.remove();
  }
}
