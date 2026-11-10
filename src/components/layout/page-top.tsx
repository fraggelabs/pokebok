import type { ReactNode } from "react";

/**
 * A page top with art (Themes, Sets, Illustrators): the title and a line of text in the top corner, the same at
 * every width, over the page tops' bronze glow, with the art fading in softly around them. The fade
 * is a mask of a fixed size from that corner (like the glows, never a share of the panel): clear for
 * the first third, then easing in with the glows' curve, so the art shows to the right and below on
 * a phone and a wide screen alike. The panel is a little taller than the theme tiles (about 40 px at
 * every width), so it reads as the page top rather than one more panel.
 *
 * On a phone the art would fill most of the first screen under a few words, so there the page top is
 * a small panel with only the glow and the text; the art starts at the sm breakpoint (and a hidden
 * lazy image is never fetched).
 *
 * Pale art fading out over the near-black panel of the dark theme leaves a milky haze, so a page top
 * can have its own night version of the art (`image.dark`). Without one, the dark theme darkens the
 * day version a little instead.
 */
const ART =
  "absolute inset-0 -z-10 h-full w-full rounded-[inherit] object-cover object-[60%_75%] [mask-image:radial-gradient(60rem_26rem_at_0%_0%,transparent_32%,rgb(0_0_0/0.06)_44%,rgb(0_0_0/0.22)_56%,rgb(0_0_0/0.5)_68%,rgb(0_0_0/0.78)_80%,rgb(0_0_0/0.94)_91%,black)]";

export function PageTop({
  id,
  title,
  image,
  children,
  after,
}: {
  id: string;
  title: string;
  /** Our own art, 3:1, with a calm left side for the text; `dark` is the same scene by night. */
  image: { src: string; dark?: string; width: number; height: number };
  children: ReactNode;
  /** Something under the text, such as a search box (Illustrators). */
  after?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="noise relative overflow-hidden rounded-corner border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage stage-violet"
    >
      {/* eslint-disable @next/next/no-img-element -- our own static images */}
      {image.dark ? (
        // Day and night versions: only the one for the current theme is shown, and a hidden lazy
        // image is never fetched.
        <>
          <img
            src={image.src}
            alt=""
            width={image.width}
            height={image.height}
            loading="lazy"
            decoding="async"
            className={`${ART} hidden sm:block sm:dark:hidden`}
          />
          <img
            src={image.dark}
            alt=""
            width={image.width}
            height={image.height}
            loading="lazy"
            decoding="async"
            className={`${ART} hidden sm:dark:block`}
          />
        </>
      ) : (
        <img
          src={image.src}
          alt=""
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className={`${ART} hidden sm:block dark:brightness-[.62] dark:contrast-[1.15] dark:saturate-[1.1]`}
        />
      )}
      {/* eslint-enable @next/next/no-img-element */}
      <div className="flex flex-col px-5 py-6 sm:min-h-[19rem] sm:px-10 sm:py-10 xl:min-h-[21rem]">
        {/* Only the text gets the halo and full-strength colours; a search box keeps its own. */}
        <div className="max-w-md text-on-art">
          <h1
            id={id}
            className="font-display text-3xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl"
          >
            {title}
          </h1>
          <p className="mt-3 leading-relaxed text-pretty sm:mt-4 sm:text-lg">{children}</p>
        </div>
        {after}
      </div>
    </section>
  );
}
