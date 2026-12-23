/** Geometry only; no route, patient, or form contents are transferred between documents. */
export type MotionOrigin = { left: number; top: number; right: number; bottom: number; at: number };
export const MOTION_MAX_AGE = 12_000;

export function navigationTarget(href: string, current: string): URL | null {
  try {
    const destination = new URL(href, current);
    const source = new URL(current);
    if (destination.origin !== source.origin || destination.pathname === source.pathname ||
      /^\/(?:api|auth|signed-out|logout)(?:\/|$)/.test(destination.pathname)) return null;
    return destination;
  } catch { return null; }
}

export function validOrigin(value: unknown, now: number): value is MotionOrigin {
  if (!value || typeof value !== 'object') return false;
  const origin = value as MotionOrigin;
  return [origin.left, origin.top, origin.right, origin.bottom, origin.at].every(Number.isFinite) &&
    origin.left >= 0 && origin.top >= 0 && origin.right <= 1 && origin.bottom <= 1 &&
    origin.left <= origin.right && origin.top <= origin.bottom && origin.at <= now &&
    now - origin.at <= MOTION_MAX_AGE;
}

/** Map the activated link's viewport geometry into the arriving content, not the entire document. */
export function sourceInset(origin: MotionOrigin, rect: Pick<DOMRect, 'left'|'top'|'width'|'height'>,
  viewportWidth: number, viewportHeight: number): string {
  const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));
  const left = clamp(origin.left * viewportWidth - rect.left, Math.max(0, rect.width - 2));
  const top = clamp(origin.top * viewportHeight - rect.top, Math.max(0, rect.height - 2));
  const right = clamp(rect.width - (origin.right * viewportWidth - rect.left), Math.max(0, rect.width - left - 2));
  const bottom = clamp(rect.height - (origin.bottom * viewportHeight - rect.top), Math.max(0, rect.height - top - 2));
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 22px)`;
}
