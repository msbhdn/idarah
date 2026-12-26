import { cn } from "cn";
import type { ComponentProps } from "react";

type HeadingProps = Omit<ComponentProps<"header">, "title"> & {
  title: string;
  description?: string;
};

export function Heading({ title, description, className, ...props }: HeadingProps) {
  return (
    <header className={cn(className)} {...props}>
      <h2 className="text-xl font-bold tracking-tight md:text-2xl">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </header>
  );
}
