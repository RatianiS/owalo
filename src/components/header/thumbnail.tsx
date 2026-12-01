import { cn } from "@/lib/cn";
import { imageSrcSet, imageUrl } from "@/lib/images";

type ThumbnailProps = {
  /** A path for `imageUrl()`. */
  image: string;
  /** How wide the photo is shown, in px — and asked for from the image CDN. */
  size: number;
  className?: string;
};

/**
 * A model's photo as the menus show it: small, square and whole. It stands next to the model's name,
 * so it says nothing of its own to a screen reader.
 */
export function Thumbnail({ image, size, className }: ThumbnailProps) {
  return (
    <img
      src={imageUrl(image, size, { still: true })}
      srcSet={imageSrcSet(image, size, { still: true })}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn("object-contain", className)}
    />
  );
}
