import { useEffect } from "react";

import { useAuth } from "@/auth";
import { PageShell } from "@/components/PageShell";
import { ProfileResultPage } from "@/components/ProfileResultPage";

export function PaymentSuccessPage() {
  const { refreshUser } = useAuth();

  useEffect(() => {
    void refreshUser().catch(() => {
    });
  }, [refreshUser]);

  return (
    <PageShell>
      <ProfileResultPage
        status="success"
        title="Оплата прошла успешно"
        subTitle="Нужно ещё немного времени на обработку платежа в нашей системе, пожалуйста, подождите."
      />
    </PageShell>
  );
}
