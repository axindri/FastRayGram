import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";

import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { CopyableInput } from "@/components/CopyableInput";
import { SubscriptionApps } from "@/components/SubscriptionApps";
import { XuiClientCard } from "@/components/XuiClientCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { XuiClient } from "@/types";

function Term({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-foreground">{children}</strong>;
}

function GuideStep({ children }: { children: ReactNode }) {
  return <li className="text-sm leading-6 text-muted-foreground">{children}</li>;
}

function ProfileGuideCard({ client }: { client: XuiClient }) {
  return (
    <Card className="min-w-0 max-w-full">
      <CardHeader>
        <CardTitle>
          <CardTitleWithIcon icon={BookOpen}>Как воспользоваться</CardTitleWithIcon>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex list-none flex-col gap-4">
          <GuideStep>
            Нажмите <Term>Добавить</Term> в нужном приложении — откроется приложение, и ссылка вставится автоматически.
            {client.sub_url ? (
              <span className="mt-3 block">
                <SubscriptionApps subUrl={client.sub_url} name={client.email} prioritizeGuideApps />
              </span>
            ) : null}
          </GuideStep>
          <GuideStep>
            Или скопируйте <Term>ссылку подписки</Term>, вставьте из <Term>буфера обмена</Term> в приложение с
            поддержкой <Term>VLESS</Term>.
            {client.sub_url ? (
              <span className="mt-3 block">
                <CopyableInput value={client.sub_url} buttonVariant="icon" />
              </span>
            ) : null}
          </GuideStep>
        </ul>
      </CardContent>
    </Card>
  );
}

export function ProfileSubscriptionSection({ client }: { client: XuiClient }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <XuiClientCard client={client} access="user" includeApps={false} includeSubUrl={false} includeExpiryDate={false} showExpiryHint />
      <ProfileGuideCard client={client} />
    </div>
  );
}
