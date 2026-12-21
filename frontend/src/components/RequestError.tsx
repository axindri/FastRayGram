import { AlertCircle, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function RequestError({ title = "Не удалось загрузить данные", onRetry, busy = false }: {
  title?: string;
  onRetry?: () => void;
  busy?: boolean;
}) {
  return (
    <Alert variant="destructive">
      <AlertCircle aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>Попробуйте обновить данные.</p>
        {onRetry && (
          <Button variant="outline" size="sm" disabled={busy} onClick={onRetry}>
            <RefreshCw data-icon="inline-start" aria-hidden /> Повторить
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
