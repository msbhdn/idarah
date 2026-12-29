import type { SVGProps } from "react";

export type IdarahLogoVariant = "primary" | "monochrome" | "secondary";

export interface IdarahLogoProps extends SVGProps<SVGSVGElement> {
  variant?: IdarahLogoVariant;
  fillColor?: string;
}

const VARIANT_COLORS: Record<IdarahLogoVariant, { color: string }> = {
  primary: {
    color: "var(--primary, #C70036)",
  },
  monochrome: {
    color: "currentColor",
  },
  secondary: {
    color: "var(--secondary, #FFB86A)",
  },
};

export function LogoIcon({ variant = "primary", fillColor, ...props }: IdarahLogoProps) {
  const palette = VARIANT_COLORS[variant];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="16 0 68 100"
      fill="none"
      role="img"
      aria-label="idarah"
      {...props}
    >
      <circle cx="50" cy="11" r="11" fill={fillColor ?? palette.color} />
      <path
        d="M16 100V62a34 34 0 0 1 68 0v38H64V62a14 14 0 0 0-28 0v38Z"
        fill={fillColor ?? palette.color}
      />
    </svg>
  );
}
