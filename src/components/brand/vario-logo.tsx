/**
 * VARIO Marketing Agency brand assets.
 * Source PNG is /public/vario-logo.png (1922×915 — wordmark centered with
 * navy padding on the sides). All renderers crop to a square so only the
 * centered wordmark + "Marketing agency" tagline is visible.
 */

const LOGO_SRC = '/vario-logo-square.png'

/** Default square render. Pass `size` for both width and height. */
export function VarioLogo({
  size = 40,
  radius = 8,
}: {
  size?: number
  height?: number
  radius?: number
}) {
  return (
    <img
      src={LOGO_SRC}
      alt="VARIO Marketing Agency"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        objectFit: 'cover',
        objectPosition: 'center',
        display: 'block',
        flexShrink: 0,
      }}
    />
  )
}

/** Backwards-compat aliases. */
export const VarioMark = VarioLogo
export const VarioBanner = VarioLogo
export const VarioFullLogo = VarioLogo
