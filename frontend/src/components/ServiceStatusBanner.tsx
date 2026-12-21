import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CONTACT_MESSAGE } from "@/constants";
import { useServiceStatus } from "@/hooks/useServiceStatus";

export function ServiceStatusBanner() {
  const { loading, statusError, paymentBlocked } = useServiceStatus();

  if (loading || !paymentBlocked) {
    return null;
  }

  const warning = statusError
    ? {
        title: "Не удалось проверить статус сервисов",
        description: `Платежи отключены до восстановления работоспособности. ${CONTACT_MESSAGE}`,
      }
    : {
        title: "Некоторые сервисы временно недоступны",
        description: `Платежи отключены до восстановления работоспособности. ${CONTACT_MESSAGE}`,
      };

  return (
    <Alert variant="warning">
      <AlertTriangle />
      <AlertTitle>{warning.title}</AlertTitle>
      <AlertDescription>{warning.description}</AlertDescription>
    </Alert>
  );
}
