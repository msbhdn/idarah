import { cn } from "cn";
import { useState } from "react";

const SIZE_CLASSES = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-20 text-xl",
} as const;

export interface UserAvatarProps {
  name: string;
  image?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

/** Menghasilkan hingga dua huruf inisial dari nama pengguna dengan fallback "U". */
export function getUserInitials(name: string): string {
  const tokens = name
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ""))
    .filter(Boolean);

  if (tokens.length === 0) return "U";
  if (tokens.length === 1) return tokens[0]!.slice(0, 2).toUpperCase();
  return `${tokens[0]![0]}${tokens[tokens.length - 1]![0]}`.toUpperCase();
}

/** Menampilkan foto profil pengguna berbentuk lingkaran dengan fallback inisial. */
export function UserAvatar({ name, image, size = "md", className }: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(image && failedSrc !== image);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full border border-border bg-muted font-medium text-foreground/80",
        SIZE_CLASSES[size],
        className
      )}
      {...(!showImage ? { role: "img", "aria-label": name } : {})}
    >
      {showImage ? (
        <img
          src={image!}
          alt={name}
          className="size-full object-cover"
          onError={() => setFailedSrc(image ?? null)}
        />
      ) : (
        <span aria-hidden="true">{getUserInitials(name)}</span>
      )}
    </span>
  );
}
