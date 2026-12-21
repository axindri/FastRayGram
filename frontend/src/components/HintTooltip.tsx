import { Button } from "@/components/ui/button";
import { HelpCircle } from "lucide-react";
import type { ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type HintTooltipProps = {
  title: ReactNode;
};

export function HintTooltip({ title }: HintTooltipProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs"
          aria-label="Подсказка"
        >
          <HelpCircle />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-auto max-w-xs">
        {title}
      </PopoverContent>
    </Popover>
  );
}
