import { Spinner } from "@/components/ui/spinner";
import { AlertCircle, ExternalLink } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { registerUser, validateRegistrationCode } from "@/features/accounts/api";
import { buildAuthLink } from "@/features/accounts/links";
import { linkTelegram } from "@/features/security/api";
import { useAuth } from "@/auth";
import { AuthPageShell } from "@/components/AuthPageShell";
import { MARK_HINT, MARK_MAX_LENGTH, TOKEN_KEY, USERNAME_HINT, USERNAME_MAX_LENGTH, USERNAME_PATTERN } from "@/constants";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { RegistrationContactMode, type RegistrationContactMode as RegistrationContactModeType } from "@/enums";

type FieldErrors = {
  username?: string;
  mark?: string;
  telegram?: string;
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
  if (!trimmed) return "Укажите контакт для связи";
  if (trimmed.length > MARK_MAX_LENGTH) return `Не более ${MARK_MAX_LENGTH} символов`;
  return undefined;
}

export function RegisterPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code")?.trim() || "";
  const telegramCode = searchParams.get("telegram_code")?.trim() || "";

  const [validating, setValidating] = useState(true);
  const [codeValid, setCodeValid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [mark, setMark] = useState("");
  const [contactMode, setContactMode] = useState<RegistrationContactModeType>(RegistrationContactMode.Telegram);
  const [botUrl, setBotUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (user) {
      navigate("/profile", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (telegramCode) setContactMode(RegistrationContactMode.Telegram);
  }, [telegramCode]);

  const registrationBotUrl = (() => {
    if (!botUrl || !/^[A-Za-z0-9_-]{1,48}$/.test(code)) return "";
    try {
      const url = new URL(botUrl);
      url.searchParams.set("start", `register_${code}`);
      return url.toString();
    } catch {
      return "";
    }
  })();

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
        setBotUrl(result.telegram_bot_url);
        if (!result.telegram_bot_url && !telegramCode) setContactMode(RegistrationContactMode.Contact);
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
  }, [code, telegramCode]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || !codeValid) {
      return;
    }

    const nextFieldErrors: FieldErrors = {
      username: validateUsername(username),
      mark: contactMode === RegistrationContactMode.Contact ? validateMark(mark) : undefined,
      telegram: contactMode === RegistrationContactMode.Telegram && !telegramCode
        ? "Сначала откройте бота и перейдите по ссылке или выберите контакт для связи"
        : undefined,
    };

    setFieldErrors(nextFieldErrors);

    if (Object.values(nextFieldErrors).some(Boolean)) {
      toast.error(Object.values(nextFieldErrors).filter(Boolean).join(". "));
      if (nextFieldErrors.username) document.getElementById("username")?.focus();
      else if (nextFieldErrors.mark) document.getElementById("mark")?.focus();
      return;
    }

    setLoading(true);
    let createdToken = "";

    try {
      createdToken = await registerUser({
        code,
        username: username.trim(),
        mark: contactMode === RegistrationContactMode.Contact ? mark.trim() : "",
      });
      localStorage.setItem(TOKEN_KEY, createdToken);
      if (contactMode === RegistrationContactMode.Telegram && telegramCode) {
        try {
          await linkTelegram(telegramCode, { silent: true });
          toast.success("Telegram привязан");
        } catch {
          toast.error("Аккаунт создан. Telegram можно привязать в настройках.");
        }
      }
      await login(createdToken);
      navigate("/profile", { replace: true });
    } catch {
      if (createdToken) {
        window.location.replace(buildAuthLink(createdToken));
      } else {
        setLoading(false);
      }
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

                <Tabs value={contactMode} onValueChange={(value) => {
                  setContactMode(value as RegistrationContactModeType);
                  setFieldErrors((current) => ({ ...current, mark: undefined, telegram: undefined }));
                }}>
                  <TabsList aria-label="Способ связи">
                    <TabsTrigger value={RegistrationContactMode.Telegram} disabled={!registrationBotUrl && !telegramCode}>Telegram</TabsTrigger>
                    <TabsTrigger value={RegistrationContactMode.Contact}>Контакт для связи</TabsTrigger>
                  </TabsList>
                  <TabsContent value={RegistrationContactMode.Telegram} className="pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {registrationBotUrl ? (
                        <Button variant="outline" asChild>
                          <a href={registrationBotUrl} target="_blank" rel="noopener noreferrer">
                            {telegramCode ? "Получить новую ссылку" : "Привязать Telegram"}
                            <ExternalLink data-icon="inline-end" />
                          </a>
                        </Button>
                      ) : null}
                      {telegramCode ? <Badge variant="outline" className={BADGE_STYLES.success}>Ссылка получена</Badge> : null}
                    </div>
                    {fieldErrors.telegram ? <FieldError>{fieldErrors.telegram}</FieldError> : null}
                  </TabsContent>
                  <TabsContent value={RegistrationContactMode.Contact} className="pt-2">
                    <Field data-invalid={Boolean(fieldErrors.mark)}>
                      <FieldLabel htmlFor="mark">Контакт для связи</FieldLabel>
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
                  </TabsContent>
                </Tabs>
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
