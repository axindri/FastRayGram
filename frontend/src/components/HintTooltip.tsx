import { Button } from "@/components/ui/button";
import { HelpCircle } from "lucide-react";
import type { ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type HintTooltipProps = {
  title: ReactNode;
  label: string;
};

export function HintTooltip({ title, label }: HintTooltipProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon"
          aria-label={label}
        >
          <HelpCircle aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" collisionPadding={12} className="max-w-[calc(100vw-1.5rem)]" aria-label={label}>
        {title}
      </PopoverContent>
    </Popover>
  );
}
