import type { JSX } from "react";

export function DollyMark({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}): JSX.Element {
  const dimension = Number.isFinite(size) && size > 0 ? size : 24;
  return (
    <img
      src="/icons/icon-192.png"
      width={dimension}
      height={dimension}
      className={className}
      alt="Dolly Editor"
      draggable={false}
    />
  );
}
