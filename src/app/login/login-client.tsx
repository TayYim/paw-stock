"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, FormStack, TextInput } from "@/components/ui/form";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS } from "@/components/ui/material-symbol";
import { cn } from "@/components/ui/utils";
import { authClient } from "@/lib/auth-client";

type Mode = "login" | "register";
type LoginFormValues = {
  name?: string;
  email: string;
  password: string;
  invitationCode?: string;
};

const subscribeToHydration = () => () => {};

function useHydrated() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

export function LoginClient() {
  const router = useRouter();
  const mounted = useHydrated();
  const [mode, setMode] = useState<Mode>("login");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<LoginFormValues>({
    shouldUnregister: true,
    defaultValues: {
      name: "",
      email: "",
      password: "",
      invitationCode: "",
    },
  });

  async function handleSubmit(values: LoginFormValues) {
    setPending(true);
    setMessage(null);

    const email = values.email.trim();
    const password = values.password;
    const name = values.name?.trim() ?? "";
    const invitationCode = values.invitationCode?.trim() ?? "";

    try {
      if (mode === "login") {
        const result = await authClient.signIn.email({
          email,
          password,
          callbackURL: "/app",
        });
        if (result.error) {
          setMessage(result.error.message || "登录失败，请检查邮箱和密码");
          return;
        }
      } else {
        const payload = {
          email,
          password,
          name,
          callbackURL: "/app",
          ...(invitationCode ? { invitationCode } : {}),
        } as Parameters<typeof authClient.signUp.email>[0] & { invitationCode?: string };
        const result = await authClient.signUp.email(payload);
        if (result.error) {
          setMessage(result.error.message || "注册失败，请稍后重试");
          return;
        }
      }

      router.replace("/app");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "操作失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="paw-login-card p-4">
      <div className="grid grid-cols-2 rounded-2xl bg-[var(--paw-tint)] p-1">
        <button
          type="button"
          disabled={!mounted}
          onClick={() => {
            setMode("login");
            setMessage(null);
            form.clearErrors();
          }}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70",
            mode === "login" ? "bg-white text-[var(--paw-ink)] shadow-sm" : "text-[var(--paw-muted)]",
          )}
        >
          <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.confirmed} className="text-[1.1rem]" />
          登录
        </button>
        <button
          type="button"
          disabled={!mounted}
          onClick={() => {
            setMode("register");
            setMessage(null);
            form.clearErrors();
          }}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70",
            mode === "register" ? "bg-white text-[var(--paw-ink)] shadow-sm" : "text-[var(--paw-muted)]",
          )}
        >
          <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.invitations} className="text-[1.1rem]" />
          注册
        </button>
      </div>

      <form className="mt-5" onSubmit={form.handleSubmit(handleSubmit)}>
        <FormStack>
          {mode === "register" ? (
            <FormField label="昵称">
              <TextInput
                {...form.register("name", { required: mode === "register" })}
                type="text"
                autoComplete="name"
                required
                placeholder="例如：Tay"
              />
            </FormField>
          ) : null}

          <FormField label="邮箱">
            <TextInput
              {...form.register("email", { required: true })}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              placeholder="name@example.com"
            />
          </FormField>

          <FormField label="密码">
            <div className="relative">
              <TextInput
                {...form.register("password", { required: true, minLength: 8 })}
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={8}
                required
                placeholder="至少 8 位"
                className="pr-11"
              />
              <MaterialSymbol
                icon={PAW_MATERIAL_SYMBOLS.blocked}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[var(--paw-faint)]"
              />
            </div>
          </FormField>

          {mode === "register" ? (
            <FormField label="邀请码" hint="首个用户可不填；已有家庭空间时请使用屋主或管理员提供的邀请码。">
              <TextInput
                {...form.register("invitationCode")}
                type="text"
                autoCapitalize="characters"
                placeholder="可选"
              />
            </FormField>
          ) : null}

          {message ? (
            <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium leading-5 text-red-700">
              {message}
            </p>
          ) : null}

          <Button type="submit" size="lg" fullWidth disabled={pending || !mounted}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {mode === "login" ? "登录 Paw Stock" : "创建账户"}
          </Button>
        </FormStack>
      </form>
    </Card>
  );
}
