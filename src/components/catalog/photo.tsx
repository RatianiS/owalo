import { cn } from "@/lib/cn";
import { imageSrcSet, imageUrl } from "@/lib/images";

type PhotoProps = {
  /** A path for `imageUrl()`. */
  path: string;
  /** About how wide the photo is shown, in px. */
  size: number;
  /** Among what a visitor sees first: loads without waiting to be scrolled to. */
  eager?: boolean;
  className?: string;
};

/**
 * One of Owala's square product shots: whole, never cropped, and holding still
 * even where the original rotates. It has no name of its own — wherever it
 * stands, the text beside it says what it shows.
 */
export function Photo({ path, size, eager = false, className }: PhotoProps) {
  return (
    <img
      src={imageUrl(path, size, { still: true })}
      srcSet={imageSrcSet(path, size, { still: true })}
      alt=""
      width={size}
      height={size}
      loading={eager ? undefined : "lazy"}
      decoding={eager ? undefined : "async"}
      className={cn("aspect-square object-contain", className)}
    />
  );
}
