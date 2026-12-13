import type { SVGProps } from "react";

/**
 * The mark of Instagram or of Facebook, drawn as the site's other icons are: a line of the text's own colour
 * on a 24px grid. (The icon set the site uses no longer carries the marks of brands.)
 *
 * Both are named here rather than taken from `SOCIALS`, which lists only the networks on show: while one is
 * left out there, its mark stays ready for its return.
 */
export function SocialIcon({ id, ...props }: { id: "instagram" | "facebook" } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {id === "instagram" ? (
        <>
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </>
      ) : (
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      )}
    </svg>
  );
}
