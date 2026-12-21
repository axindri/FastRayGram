import { BookOpen } from "lucide-react";
import { Separator } from "@/components/ui/separator";

import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { CopyableInput } from "@/components/CopyableInput";
import { SubscriptionApps } from "@/components/SubscriptionApps";
import { XuiClientCard } from "@/components/XuiClientCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { XuiClient } from "@/types";

function ProfileGuideCard({ client }: { client: XuiClient }) {
  return (
    <Card className="min-w-0 max-w-full">
      <CardHeader>
        <CardTitle>
          <CardTitleWithIcon icon={BookOpen}>Как воспользоваться</CardTitleWithIcon>
        </CardTitle>
        <CardDescription>Нажмите «Добавить» в нужном приложении, чтобы автоматически подключить подписку.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {client.sub_url ? (
          <>
            <SubscriptionApps subUrl={client.sub_url} name={client.email} prioritizeGuideApps />
            <Separator />
            <CopyableInput label="Ссылка для ручного подключения" value={client.sub_url} buttonVariant="icon" />
            <p className="text-sm text-muted-foreground">Скопируйте ссылку в любое приложение с поддержкой VLESS.</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Ссылка подписки пока недоступна.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function ProfileSubscriptionSection({ client }: { client: XuiClient }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <XuiClientCard client={client} access="user" includeApps={false} includeSubUrl={false} includeExpiryDate={false} showExpiryHint />
      <ProfileGuideCard client={client} />
    </div>
  );
}
