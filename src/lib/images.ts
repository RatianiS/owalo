// Product photos are Owala's own, served straight from the image CDN behind
// owalalife.com (Shopify), which resizes them on request. The catalogue stores
// them as paths below this folder; a handful of gallery photos live on another
// host and are stored as full URLs.
export const IMAGE_BASE = "https://cdn.shopify.com/s/files/1/0439/2537/3087/";

type ImageOptions = {
  /** Ask for a still frame — some special editions only have a rotating GIF. */
  still?: boolean;
};

const isAbsolute = (path: string) => /^https?:\/\//.test(path);

/** A square photo `size` px wide, framed exactly as on owalalife.com. */
export function imageUrl(path: string, size: number, { still = false }: ImageOptions = {}): string {
  const join = path.includes("?") ? "&" : "?";
  if (isAbsolute(path)) return `${path}${join}width=${size}`;
  const format = still && /\.gif(\?|$)/i.test(path) ? "&format=png" : "";
  return `${IMAGE_BASE}${path}${join}width=${size}&height=${size}&crop=center${format}`;
}

/** 1x / 2x sources for a photo displayed about `size` px wide. */
export function imageSrcSet(path: string, size: number, options?: ImageOptions): string {
  return `${imageUrl(path, size, options)} 1x, ${imageUrl(path, size * 2, options)} 2x`;
}
