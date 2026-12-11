import { UserRound } from "lucide-react";

const SIZES = { sm: "size-10", md: "size-16", lg: "size-20" } as const;
const ICON = { sm: "size-5", md: "size-8", lg: "size-10" } as const;

/**
 * A student's profile picture. Until there is one (src is null), a placeholder silhouette holds
 * its place, so the layout does not change when photos arrive.
 */
export function Avatar({ name, src = null, size = "md" }: { name: string; src?: string | null; size?: keyof typeof SIZES }) {
  const box = `${SIZES[size]} shrink-0 overflow-hidden rounded-full`;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link from the private bucket
    return <img src={src} alt={`Photo of ${name}`} className={`${box} object-cover`} />;
  }
  return (
    <span role="img" aria-label={`No photo of ${name} yet`} className={`${box} grid place-items-center border border-line-2 bg-navy-50 text-navy/40`}>
      <UserRound aria-hidden="true" className={ICON[size]} strokeWidth={1.5} />
    </span>
  );
}
