import type { ReactNode } from "react";

export function InboxSection(props: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h2 className="text-xs font-medium text-muted-foreground">{props.title}</h2>
      {props.children}
    </section>
  );
}
