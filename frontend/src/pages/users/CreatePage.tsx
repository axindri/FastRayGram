import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { buildAuthLink } from "@/features/accounts/links";
import { createUser } from "@/features/accounts/api";
import { useAuth } from "@/auth";
import { CopyableInput } from "@/components/CopyableInput";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel, FieldDescription, FieldSet, FieldLegend } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FLOW_NONE, FLOW_OPTIONS, MARK_HINT, MARK_MAX_LENGTH, USERNAME_HINT, USERNAME_MAX_LENGTH } from "@/constants";
import { useAppConfig } from "@/hooks/useAppConfig";
import type { UserRole } from "@/types";
import { getAssignableRoleOptions, validateCreateUser, type CreateUserFieldErrors, type CreateUserForm } from "@/utils/username";

export function UsersCreatePage() {
  const { user: currentUser } = useAuth();
  const { config } = useAppConfig();
  const roleOptions = getAssignableRoleOptions(currentUser?.role);

  const defaultExpiryDays = config?.default_expiry_time_days ?? 30;
  const defaultLimitIps = config?.default_limit_ips ?? 5;
  const [loading, setLoading] = useState(false);
  const [authLink, setAuthLink] = useState("");
  const [form, setForm] = useState<CreateUserForm>({ username: "", role: "user", limit_ips: 5 });
  const [fieldErrors, setFieldErrors] = useState<CreateUserFieldErrors>({});

  useEffect(() => {
    if (!config) {
      return;
    }
    setForm((prev) => ({
      ...prev,
      expiry_time_days: config.default_expiry_time_days,
      limit_ips: config.default_limit_ips,
      flow: prev.flow || config.default_flow || "",
    }));
  }, [config]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateCreateUser(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors).join(". "));
      return;
    }

    setLoading(true);
    setAuthLink("");

    try {
      const token = await createUser({
        ...form,
        username: form.username.trim(),
        mark: form.mark || "",
        flow: form.flow || "",
        limit_ips: form.limit_ips ?? defaultLimitIps,
        total_gb: form.total_gb ?? 0,
        expiry_time_days: form.expiry_time_days ?? defaultExpiryDays,
        enable: true,
      });
      setAuthLink(buildAuthLink(token));
      toast.success("Пользователь создан");
    } catch {
    } finally {
      setLoading(false);
    }
  };

  return (
    <SectionCard title="Создать пользователя" hint="Будет создан пользователь и его XUI-клиент" footer={
        <Button type="submit" form="create-user-form" disabled={loading}>
          {loading ? <Spinner data-icon="inline-start" /> : null}
          Создать
        </Button>
      }>
      <form id="create-user-form" onSubmit={onSubmit}>
        <FieldGroup>
          <Field data-invalid={Boolean(fieldErrors.username)}>
            <FieldLabel htmlFor="create-username">Username</FieldLabel>
            <Input
              id="create-username"
                  name="username"
                  spellCheck={false}
              placeholder="Alex"
              maxLength={USERNAME_MAX_LENGTH}
              value={form.username}
              aria-invalid={Boolean(fieldErrors.username)}
              onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
            />
            <FieldDescription>{USERNAME_HINT}</FieldDescription>
                  {fieldErrors.username ? <FieldError>{fieldErrors.username}</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="create-role">Роль</FieldLabel>
            <Select value={form.role} onValueChange={(value) => setForm((prev) => ({ ...prev, role: value as UserRole }))}>
              <SelectTrigger id="create-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {roleOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field data-invalid={Boolean(fieldErrors.mark)}>
            <FieldLabel htmlFor="create-mark">Заметка</FieldLabel>
            <Input
              id="create-mark"
                  name="mark"
                  spellCheck={false}
              placeholder="Заметка или комментарий"
              maxLength={MARK_MAX_LENGTH}
              value={form.mark ?? ""}
              aria-invalid={Boolean(fieldErrors.mark)}
              onChange={(event) => setForm((prev) => ({ ...prev, mark: event.target.value }))}
            />
            <FieldDescription>{MARK_HINT}</FieldDescription>
                  {fieldErrors.mark ? <FieldError>{fieldErrors.mark}</FieldError> : null}
          </Field>

          <FieldSet>
            <FieldLegend>Подписка</FieldLegend>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="create-flow">Flow</FieldLabel>
                <Select
                  value={form.flow || FLOW_NONE}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      flow: value === FLOW_NONE ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger id="create-flow" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {FLOW_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="create-limit-ips">Лимит IP</FieldLabel>
                  <Input
                    id="create-limit-ips"
                    type="number"
                    placeholder={String(defaultLimitIps)}
                    value={form.limit_ips ?? ""}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        limit_ips: event.target.value === "" ? undefined : Number(event.target.value),
                      }))
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="create-total-gb">Трафик, ГБ</FieldLabel>
                  <Input
                    id="create-total-gb"
                    type="number"
                    placeholder="0"
                    value={form.total_gb ?? ""}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        total_gb: event.target.value === "" ? undefined : Number(event.target.value),
                      }))
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="create-expiry">Срок действия, дней</FieldLabel>
                  <Input
                    id="create-expiry"
                    type="number"
                    placeholder={String(defaultExpiryDays)}
                    value={form.expiry_time_days ?? ""}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        expiry_time_days: event.target.value === "" ? undefined : Number(event.target.value),
                      }))
                    }
                  />
                </Field>
              </div>
            </FieldGroup>
          </FieldSet>
        </FieldGroup>
      </form>

      {authLink ? <CopyableInput label="Ссылка для входа" value={authLink} /> : null}
    </SectionCard>
  );
}
