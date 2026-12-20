import { PageShell } from "@/components/PageShell";
import { ProfileResultPage } from "@/components/ProfileResultPage";

export function PaymentFailPage() {
  return (
    <PageShell>
      <ProfileResultPage
        status="error"
        title="Нет успешной оплаты"
        subTitle="Если возникли трудности или что-то пошло не так, пожалуйста, обратитесь по кнопке «Помощь»."
      />
    </PageShell>
  );
}
