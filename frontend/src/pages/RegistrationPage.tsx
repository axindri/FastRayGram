import { PageShell } from "@/components/PageShell";
import { Spinner } from "@/components/ui/spinner";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Eye, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";

import { buildRegistrationLink } from "@/features/accounts/links";
import { createRegistrationCode, disableRegistrationCode, extendRegistrationCode, fetchRegistrationCodes } from "@/features/accounts/api";
import { CopyableInput } from "@/components/CopyableInput";
import { TableIconAction } from "@/components/TableIconAction";
import { PaginatedList } from "@/components/PaginatedList";
import { RegistrationCodeCard, RegistrationStatusBadge, RegistrationLimit } from "@/components/RegistrationCodeCard";
import { ListViewToggle, ResponsiveDataList, type ListViewMode } from "@/components/ResponsiveDataList";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDate } from "@/utils/datetime";
import { SectionCard } from "@/components/SectionCard";
import { emptyPaginated } from "@/utils/pagination";
import type { Paginated, RegistrationCode } from "@/types";

export function RegistrationPage() {
  const [validDays, setValidDays] = useState(7);
  const [maxRegistrations, setMaxRegistrations] = useState(1);
  const [validDaysError, setValidDaysError] = useState("");
  const [maxRegistrationsError, setMaxRegistrationsError] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createdLink, setCreatedLink] = useState("");

  const [codes, setCodes] = useState<Paginated<RegistrationCode>>(() => emptyPaginated());
  const [codesLoading, setCodesLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [view, setView] = useState<ListViewMode>("table");
  const [detailId, setDetailId] = useState<number | null>(null);
  const detail = codes.items.find((item) => item.id === detailId);

  const loadCodes = useCallback(
    async (page: number) => {
      setCodesLoading(true);
      setListError(false);

      try {
        setCodes(await fetchRegistrationCodes(page, codes.limit));
      } catch {
        setListError(true);
      } finally {
        setCodesLoading(false);
      }
    },
    [codes.limit],
  );

  useEffect(() => {
    void loadCodes(1);
  }, [loadCodes]);

  const onCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validDays) {
      setValidDaysError("Введите срок");
      toast.error("Введите срок");
      return;
    }

    if (!Number.isInteger(validDays) || validDays < 1 || validDays > 365) {
      setValidDaysError("От 1 до 365 дней");
      toast.error("От 1 до 365 дней");
      return;
    }

    if (!Number.isInteger(maxRegistrations) || maxRegistrations < 0 || maxRegistrations > 10000) {
      setMaxRegistrationsError("От 0 до 10000 (0 — без лимита)");
      toast.error("От 0 до 10000 (0 — без лимита)");
      return;
    }

    setValidDaysError("");
    setMaxRegistrationsError("");
    setCreateLoading(true);
    setCreatedLink("");

    try {
      const code = await createRegistrationCode(validDays, maxRegistrations);
      setCreatedLink(buildRegistrationLink(code.code));
      toast.success("Код регистрации создан");
      await loadCodes(1);
    } catch {
    } finally {
      setCreateLoading(false);
    }
  };

  const onExtend = async (id: number, extendDays: number) => {
    setActionId(id);

    try {
      await extendRegistrationCode(id, extendDays);
      toast.success(`Срок действия кода продлён на ${extendDays} дн.`);
      await loadCodes(codes.page);
    } catch {
    } finally {
      setActionId(null);
    }
  };

  const onDisable = async (id: number) => {
    setActionId(id);

    try {
      await disableRegistrationCode(id);
      toast.success("Код отключён");
      await loadCodes(codes.page);
    } catch {
    } finally {
      setActionId(null);
    }
  };

  const renderCode = (item: RegistrationCode) => (
    <RegistrationCodeCard key={item.id} item={item} onExtend={onExtend} onDisable={onDisable}
      extendLoading={actionId === item.id} disableLoading={actionId === item.id} />
  );

  return (
    <PageShell>
      <SectionCard title="Создать код" hint="Сгенерируйте ссылку и отправьте её новому пользователю" footer={
        <Button type="submit" form="create-registration-code" disabled={createLoading}>
          {createLoading ? <Spinner data-icon="inline-start" /> : null}
          Создать
        </Button>
      }>
        <form id="create-registration-code" onSubmit={onCreate} noValidate>
          <FieldGroup>
            <Field data-invalid={Boolean(validDaysError)}>
              <FieldLabel htmlFor="valid-days">Срок действия кода, дней</FieldLabel>
              <Input id="valid-days" type="number" min={1} max={365} value={validDays} aria-invalid={Boolean(validDaysError)} onChange={(event) => setValidDays(Number(event.target.value))} />
              {validDaysError ? <FieldError>{validDaysError}</FieldError> : null}
            </Field>

            <Field data-invalid={Boolean(maxRegistrationsError)}>
              <FieldLabel htmlFor="max-registrations">Макс. регистраций по коду</FieldLabel>
              <Input
                id="max-registrations"
                type="number"
                min={0}
                max={10000}
                value={maxRegistrations}
                aria-invalid={Boolean(maxRegistrationsError)}
                onChange={(event) => setMaxRegistrations(Number(event.target.value))}
              />
              <FieldDescription>0 — без ограничения</FieldDescription>
              {maxRegistrationsError ? <FieldError>{maxRegistrationsError}</FieldError> : null}
            </Field>
          </FieldGroup>
        </form>

        {createdLink ? <CopyableInput label="Ссылка для регистрации" value={createdLink} /> : null}
      </SectionCard>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="outline" disabled={codesLoading} onClick={() => void loadCodes(codes.page)}>
            {codesLoading ? <Spinner /> : <RefreshCw data-icon="inline-start" />} Обновить
          </Button>
          <ListViewToggle value={view} onChange={setView} />
        </div>
        <PaginatedList
          page={codes.page}
          pages={codes.pages}
          total={codes.total}
          loading={codesLoading}
          error={listError}
          onRetry={() => void loadCodes(codes.page)}
          empty={!codes.items.length}
          emptyDescription="Кодов пока нет"
          entity="кодов"
          onPageChange={(page) => void loadCodes(page)}
        >
          <ResponsiveDataList items={codes.items} rowKey={(item) => item.id} label="Коды регистрации" view={view}
            renderCard={renderCode}
            columns={[
              { label: "Код", render: (item) => <span className="block max-w-48 truncate font-medium" title={item.code}>{item.code}</span> },
              { label: "Статус", render: (item) => <RegistrationStatusBadge item={item} /> },
              { label: "Регистраций", render: (item) => <RegistrationLimit item={item} /> },
              { label: "Действует до", render: (item) => formatDate(item.expires_at) },
              { label: "Создан", render: (item) => formatDate(item.created_at) },
              { label: "Действия", align: "right", render: (item) => <TableIconAction label={`Открыть код ${item.code}`} icon={<Eye aria-hidden />} onClick={() => setDetailId(item.id)} /> },
            ]} />
        </PaginatedList>
      </div>
      <Sheet open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="w-full sm:max-w-xl">
          <SheetHeader className="pr-12">
            <SheetTitle>Код регистрации</SheetTitle>
            <SheetDescription>Ссылка, срок действия и лимит регистраций.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
            {detail ? renderCode(detail) : null}
          </div>
        </SheetContent>
      </Sheet>
    </PageShell>
  );
}
