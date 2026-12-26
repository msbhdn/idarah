import { cn } from "cn";
import type { ComponentProps } from "react";

type HeadingProps = Omit<ComponentProps<"header">, "title"> & {
  title: string;
  description?: string;
};

export function HeadingSmall({ title, description, className, ...props }: HeadingProps) {
  return (
    <header className={cn(className)} {...props}>
      <h3 className="font-heading text-base leading-normal font-medium">{title}</h3>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </header>
  );
}
