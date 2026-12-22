import type { ReactNode } from "react";

import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

type SectionCardProps = {
  title: ReactNode;
  hint?: ReactNode;
  extra?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
};

export function SectionCard({ title, hint, extra, footer, children }: SectionCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {hint ? <CardDescription className="col-span-full">{hint}</CardDescription> : null}
        {extra ? <CardAction>{extra}</CardAction> : null}
      </CardHeader>
      {children ? <CardContent className="flex flex-col gap-3">{children}</CardContent> : null}
      {footer ? <CardFooter className="flex-wrap gap-2">{footer}</CardFooter> : null}
    </Card>
  );
}
