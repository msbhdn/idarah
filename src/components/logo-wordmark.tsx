import type { SVGProps } from "react";

export type IdarahWordMarkVariant = "primary" | "monochrome" | "secondary";

export interface IdarahWordMarkProps extends SVGProps<SVGSVGElement> {
  variant?: IdarahWordMarkVariant;
  fillColor?: string;
}

const VARIANT_COLORS: Record<IdarahWordMarkVariant, { color: string }> = {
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

export function LogoWordMark({ variant = "primary", fillColor, ...props }: IdarahWordMarkProps) {
  const palette = VARIANT_COLORS[variant];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="234 772 1464 388"
      fill="none"
      role="img"
      aria-label="idarah wordmark"
      {...props}
    >
      <circle cx="276.5" cy="814.5" r="42.4" fill={fillColor ?? palette.color} />
      <path d="M241.5 888H312V1152H241.5Z" fill={fillColor ?? palette.color} />
      <path
        d="M548.7 793H619V1020.3A139.2 139.2 0 1 1 548.7 899ZM480.2 951.9a68.4 68.4 0 1 0 0 136.8a68.4 68.4 0 1 0 0-136.8Z"
        fill={fillColor ?? palette.color}
      />
      <path
        d="M925.8 1020.3V1152H855.2V1020.3A68.4 68.4 0 1 0 826.7 1076V1153.6A139.2 139.2 0 1 1 925.8 1020.3Z"
        fill={fillColor ?? palette.color}
      />
      <path
        d="M956.4 1152V1020.3A139.2 139.2 0 0 1 1095.4 881.2V952A68.6 68.6 0 0 0 1026.8 1020.3V1152Z"
        fill={fillColor ?? palette.color}
      />
      <path
        d="M1387.6 1020.3V1152H1317.2V1020.3A68.4 68.4 0 1 0 1288.8 1076V1153.6A139.2 139.2 0 1 1 1387.6 1020.3Z"
        fill={fillColor ?? palette.color}
      />
      <path
        d="M1420.2 793H1490.4V900A139.2 139.2 0 0 1 1697.4 1020.3V1152H1627V1020.3A68.3 68.3 0 0 0 1490.4 1020.3V1152H1420.2Z"
        fill={fillColor ?? palette.color}
      />
    </svg>
  );
}
