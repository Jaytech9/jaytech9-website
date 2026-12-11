// All design gallery pieces: the ones in src/content/designs.json plus those uploaded in CRM → Gallery.
// Both come out in the same shape, so the gallery page and the home page "Recent designs" strip treat
// them alike. CRM pieces come first in their own order; then the file's pieces.
import { getCollection, type CollectionEntry } from 'astro:content';
import { designCategories } from '../content.config';
import { showPlaceholders } from '../data/services';
import { getCrmGallery, mediaUrl, type CrmGalleryItem } from './crm';
import { platforms, type PlatformId } from '../data/brand-glyphs';

// thumb: a small copy (about 640 px) for grids, so phones don't download the full picture until it's opened.
// links: the social posts it was shared on (one "Watch on …" button each in the viewer).
export type SocialLink = { platform: PlatformId; url: string };
export type Design = { id: string; data: CollectionEntry<'designs'>['data']; thumb?: string; links: SocialLink[] };

const isPlatform = (p: unknown): p is PlatformId => typeof p === 'string' && p in platforms;

/** A CRM piece's links: the `socials` list (migration 0006), else the older single platform + post_url. */
export function crmLinks(g: Pick<CrmGalleryItem, 'socials' | 'platform' | 'post_url'>): SocialLink[] {
  if (g.socials) {
    try {
      const list = JSON.parse(g.socials) as { platform?: unknown; url?: unknown }[];
      if (Array.isArray(list))
        return list
          .filter((l) => isPlatform(l.platform) && typeof l.url === 'string' && /^https:\/\//.test(l.url))
          .map((l) => ({ platform: l.platform as PlatformId, url: l.url as string }));
    } catch { /* use the old columns */ }
  }
  return g.post_url && /^https:\/\//.test(g.post_url) ? [{ platform: isPlatform(g.platform) ? g.platform : 'other', url: g.post_url }] : [];
}
const thumbKey = (key: string) => (/\.webp$/.test(key) ? key.replace(/\.webp$/, '.sm.webp') : null);

export async function getDesigns(): Promise<Design[]> {
  const fromFile = (await getCollection('designs'))
    .filter((d) => showPlaceholders || !d.data.placeholder)
    .sort((a, b) => a.data.order - b.data.order)
    .map((d) => ({ id: d.id, data: d.data, links: d.data.postUrl ? [{ platform: (d.data.platform ?? 'other') as PlatformId, url: d.data.postUrl }] : [] }));
  const fromCrm: Design[] = (await getCrmGallery())
    .filter((g) => (designCategories as readonly string[]).includes(g.category))
    .map((g, i) => ({
      id: `crm-${g.id.slice(0, 8)}`,
      links: crmLinks(g),
      thumb: thumbKey(g.image_key) ? mediaUrl(thumbKey(g.image_key)!) : undefined,
      data: {
        order: i,
        title: g.title,
        category: g.category as Design['data']['category'],
        year: g.year,
        client: g.client ?? undefined,
        note: g.note ?? undefined,
        alt: g.alt || g.title,
        image: { src: mediaUrl(g.image_key), width: g.image_w, height: g.image_h },
        video: g.video_key ? mediaUrl(g.video_key) : undefined,
        // The card badge shows the first link's app.
        platform: (crmLinks(g)[0]?.platform ?? undefined) as Design['data']['platform'],
        postUrl: crmLinks(g)[0]?.url,
        tags: [],
        featured: !!g.featured,
        placeholder: false,
      },
    }));
  return [...fromCrm, ...fromFile];
}
