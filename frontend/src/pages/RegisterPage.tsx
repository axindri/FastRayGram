import { Spinner } from "@/components/ui/spinner";
import { AlertCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";

import { buildAuthLink } from "@/features/accounts/links";
import { registerUser, validateRegistrationCode } from "@/features/accounts/api";
import { useAuth } from "@/auth";
import { HintTooltip } from "@/components/HintTooltip";
import { AuthPageShell } from "@/components/AuthPageShell";
import { MARK_HINT, MARK_MAX_LENGTH, USERNAME_HINT, USERNAME_MAX_LENGTH, USERNAME_PATTERN } from "@/constants";

type FieldErrors = {
  username?: string;
  mark?: string;
};

function validateUsername(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Введите username";
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Не более ${USERNAME_MAX_LENGTH} символов`;
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return "Только латинские буквы и цифры";
  }
  return undefined;
}

function validateMark(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Укажите контакт для связи";
  }
  if (trimmed.length > MARK_MAX_LENGTH) {
    return `Не более ${MARK_MAX_LENGTH} символов`;
  }
  return undefined;
}

export function RegisterPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code")?.trim() || "";

  const [validating, setValidating] = useState(true);
  const [codeValid, setCodeValid] = useState(false);
  const [registrationExpiryDays, setRegistrationExpiryDays] = useState(3);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [mark, setMark] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (user) {
      navigate("/profile", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (!code) {
      setValidating(false);
      setCodeValid(false);
      toast.error("Недействительная ссылка для регистрации", { id: "registration-code" });
      return;
    }

    let cancelled = false;

    void (async () => {
      setValidating(true);

      try {
        const result = await validateRegistrationCode(code);
        if (cancelled) {
          return;
        }

        setCodeValid(result.valid);
        setRegistrationExpiryDays(result.registration_expiry_days);
        if (!result.valid) {
          toast.error("Код регистрации недействителен или истёк", { id: "registration-code" });
        }
      } catch {
        if (!cancelled) {
          setCodeValid(false);
        }
      } finally {
        if (!cancelled) {
          setValidating(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!codeValid) {
      return;
    }

    const nextFieldErrors: FieldErrors = {
      username: validateUsername(username),
      mark: validateMark(mark),
    };

    setFieldErrors(nextFieldErrors);

    if (nextFieldErrors.username || nextFieldErrors.mark) {
      toast.error(Object.values(nextFieldErrors).filter(Boolean).join(". "));
      return;
    }

    setLoading(true);

    try {
      const token = await registerUser({
        code,
        username: username.trim(),
        mark: mark.trim(),
      });
      window.location.replace(buildAuthLink(token));
    } catch {
      setLoading(false);
    }
  };

  return (
    <AuthPageShell title="Регистрация">
      <Card>
        <CardContent>
          {validating ? (
            <div className="grid min-h-[120px] place-items-center">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : !codeValid ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Регистрация недоступна</AlertTitle>
              <AlertDescription>Проверьте ссылку для регистрации.</AlertDescription>
            </Alert>
          ) : (
            <form id="register-form" onSubmit={onSubmit}>
              <FieldGroup>
                <Field data-invalid={Boolean(fieldErrors.username)}>
                  <FieldLabel htmlFor="username">Username</FieldLabel>
                  <Input
                    id="username"
                  name="username"
                  spellCheck={false}
                    placeholder="Alex"
                    autoComplete="username"
                    maxLength={USERNAME_MAX_LENGTH}
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    aria-invalid={Boolean(fieldErrors.username)}
                  />
                  <FieldDescription>{USERNAME_HINT}</FieldDescription>
                  {fieldErrors.username ? <FieldError>{fieldErrors.username}</FieldError> : null}
                </Field>

                <Field data-invalid={Boolean(fieldErrors.mark)}>
                  <FieldLabel htmlFor="mark" className="inline-flex items-center gap-1">
                    Контакт для связи
                    <HintTooltip title="Укажите Telegram или e-mail, по которому с вами можно связаться." />
                  </FieldLabel>
                  <Input
                    id="mark"
                  name="mark"
                  spellCheck={false}
                    placeholder="@username или name@example.com"
                    autoComplete="email"
                    maxLength={MARK_MAX_LENGTH}
                    value={mark}
                    onChange={(event) => setMark(event.target.value)}
                    aria-invalid={Boolean(fieldErrors.mark)}
                  />
                  <FieldDescription>{MARK_HINT}</FieldDescription>
                  {fieldErrors.mark ? <FieldError>{fieldErrors.mark}</FieldError> : null}
                </Field>

                <Alert variant="default">
                  <AlertCircle />
                  <AlertTitle>После регистрации</AlertTitle>
                  <AlertDescription>Подписка будет активна {registrationExpiryDays} дн.</AlertDescription>
                </Alert>
                <Alert variant="default">
                  <AlertCircle />
                  <AlertTitle>После входа</AlertTitle>
                  <AlertDescription>Ссылку для повторного входа можно скопировать в профиле.</AlertDescription>
                </Alert>
              </FieldGroup>
            </form>
          )}
        </CardContent>
        {!validating && codeValid ? (
        <CardFooter>
          <Button type="submit" form="register-form" disabled={loading} className="w-full">
            {loading ? "Регистрация…" : "Зарегистрироваться"}
          </Button>
        </CardFooter>
        ) : null}
      </Card>

    </AuthPageShell>
  );
}
