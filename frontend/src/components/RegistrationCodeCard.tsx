import { DetailGrid } from "@/components/DetailValue";
import { Spinner } from "@/components/ui/spinner";
import { useState } from "react";
import { Ban } from "lucide-react";

import { buildRegistrationLink } from "@/features/accounts/links";
import { formatDate, isUtcDatePast } from "@/utils/datetime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupText } from "@/components/ui/input-group";
import { UsageProgress } from "@/components/UsageProgress";
import { BADGE_STYLES } from "@/lib/badge-styles";
import type { RegistrationCode } from "@/types";

import { ConfirmIconAction } from "@/components/ConfirmIconAction";
import { CopyableInput } from "@/components/CopyableInput";

type RegistrationCodeCardProps = {
  item: RegistrationCode;
  onExtend: (id: number, extendDays: number) => void;
  onDisable: (id: number) => void;
  extendLoading?: boolean;
  disableLoading?: boolean;
};

function codeStatus(item: RegistrationCode): { label: string; active: boolean } {
  if (!item.enable) {
    return { label: "Отключён", active: false };
  }

  if (isUtcDatePast(item.expires_at)) {
    return { label: "Истёк", active: false };
  }

  if (item.max_registrations > 0 && item.registrations_count >= item.max_registrations) {
    return { label: "Исчерпан", active: false };
  }

  return { label: "Активен", active: true };
}

export function RegistrationLimit({ item }: { item: RegistrationCode }) {
  if (item.max_registrations === 0) {
    return `${item.registrations_count} / без лимита`;
  }

  return `${item.registrations_count} / ${item.max_registrations}`;
}

export function RegistrationStatusBadge({ item }: { item: RegistrationCode }) {
  const status = codeStatus(item);
  return <Badge variant="outline" className={status.active ? BADGE_STYLES.success : BADGE_STYLES.error}>{status.label}</Badge>;
}

export function RegistrationCodeCard({
  item,
  onExtend,
  onDisable,
  extendLoading = false,
  disableLoading = false,
}: RegistrationCodeCardProps) {
  const [extendDays, setExtendDays] = useState(7);
  const registrationLink = buildRegistrationLink(item.code);
  const isDisabled = !item.enable;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{item.code}</CardTitle>
        <CardAction>
          <div className="flex flex-wrap items-center gap-2">
            <RegistrationStatusBadge item={item} />
            {!isDisabled ? (
              <ConfirmIconAction
                label="Отключить"
                title="Отключить код регистрации?"
                ariaLabel="Отключить код"
                icon={<Ban />}
                loading={disableLoading}
                disabled={disableLoading}
                destructive
                onConfirm={() => onDisable(item.id)}
              />
            ) : null}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <UsageProgress label="Регистраций" used={item.registrations_count} limit={item.max_registrations}>
          <RegistrationLimit item={item} />
        </UsageProgress>
        <DetailGrid items={[
          { label: "Действует до", value: formatDate(item.expires_at) },
          { label: "Создан", value: formatDate(item.created_at) },
        ]} />
        <CopyableInput label="Ссылка для регистрации" value={registrationLink} />
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <InputGroup className="w-32">
          <InputGroupInput
            type="number"
            min={1}
            max={365}
            value={extendDays}
            onChange={(event) => setExtendDays(Number(event.target.value) || 1)}
            aria-label="Продлить на количество дней"
            disabled={isDisabled || extendLoading}
          />
          <InputGroupAddon align="inline-end"><InputGroupText>дней</InputGroupText></InputGroupAddon>
        </InputGroup>
        <Button
          type="button"
          variant="outline"
          disabled={extendLoading || isDisabled}
          onClick={() => onExtend(item.id, extendDays)}
        >
          {extendLoading ? <Spinner data-icon="inline-start" /> : null}
          Продлить
        </Button>
      </CardFooter>
    </Card>
  );
}
