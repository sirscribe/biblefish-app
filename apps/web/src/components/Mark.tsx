/**
 * The logo, from the supplied files.
 *
 * The letterforms are customized, so this never retypes the name in a font.
 * Fills are baked into the files: primary (Navy + Ember) on Shore, reversed
 * (Shore + Ember) on Navy. `auto` follows the theme without a flash.
 *
 * See docs/branding/260926_Biblefish_Brand_Guide.md.
 */

type Surface = "light" | "dark" | "auto";

const LOCKUP = {
  light: "/brand/biblefish_lockup_primary.svg",
  dark: "/brand/biblefish_lockup_reversed.svg",
} as const;

const MARK = {
  light: "/brand/biblefish_mark_primary.svg",
  dark: "/brand/biblefish_mark_reversed.svg",
} as const;

function Pair({
  light,
  dark,
  surface,
  className,
  alt,
}: {
  light: string;
  dark: string;
  surface: Surface;
  className: string;
  alt: string;
}) {
  if (surface === "light" || surface === "dark") {
    return <img src={surface === "light" ? light : dark} alt={alt} className={className} />;
  }
  return (
    <span className="inline-flex">
      <img src={light} alt={alt} className={`logo-on-light ${className}`} />
      <img src={dark} alt={alt} className={`logo-on-dark ${className}`} />
    </span>
  );
}

/** Full lockup. Minimum comfortable width is 120px; h-7 clears that. */
export function Wordmark({
  surface = "auto",
  className = "h-7 w-auto",
}: {
  surface?: Surface;
  className?: string;
}) {
  return (
    <Pair
      light={LOCKUP.light}
      dark={LOCKUP.dark}
      surface={surface}
      className={className}
      alt="Biblefish"
    />
  );
}

/** Mark only, for tight spaces where the name is already on screen. */
export function FishMark({
  surface = "auto",
  className = "h-7 w-auto",
  alt = "",
}: {
  surface?: Surface;
  className?: string;
  alt?: string;
}) {
  return (
    <Pair light={MARK.light} dark={MARK.dark} surface={surface} className={className} alt={alt} />
  );
}
