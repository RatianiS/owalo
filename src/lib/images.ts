// Product photos and colour swatches are served by Amazon's image CDN,
// which resizes them on the fly based on the suffix in the file name.
const CDN = "https://m.media-amazon.com/images/I/";

/** Product photo scaled to the given height in px. */
export function photoUrl(id: string, height: number): string {
  return `${CDN}${id}._AC_SY${height}_.jpg`;
}

/** 1x / 2x sources for a photo displayed at roughly `height` px. */
export function photoSrcSet(id: string, height: number): string {
  return `${photoUrl(id, height)} 1x, ${photoUrl(id, height * 2)} 2x`;
}

/** Small square colour/pattern chip, the same one Amazon uses on its colour buttons. */
export function swatchUrl(id: string): string {
  return `${CDN}${id}._SS64_.jpg`;
}
