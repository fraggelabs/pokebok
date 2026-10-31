/**
 * An empty card-shaped frame with the physical card proportion. Used while
 * the catalog has no data, and later as the loading skeleton for card images.
 */
export function CardSlot({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`aspect-card rounded-card border border-border bg-surface-sunken ${className}`}
    />
  );
}
