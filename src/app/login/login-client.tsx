"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, FormStack, TextInput } from "@/components/ui/form";
import { cn } from "@/components/ui/utils";
import { authClient } from "@/lib/auth-client";

type Mode = "login" | "register";

export function LoginClient() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const name = String(formData.get("name") || "").trim();
    const invitationCode = String(formData.get("invitationCode") || "").trim();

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
    <Card className="p-4">
      <div className="grid grid-cols-2 rounded-2xl bg-zinc-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setMessage(null);
          }}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition",
            mode === "login" ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-500",
          )}
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          登录
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setMessage(null);
          }}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition",
            mode === "register" ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-500",
          )}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          注册
        </button>
      </div>

      <form className="mt-5" onSubmit={handleSubmit}>
        <FormStack>
          {mode === "register" ? (
            <FormField label="昵称">
              <TextInput name="name" type="text" autoComplete="name" required placeholder="例如：Tay" />
            </FormField>
          ) : null}

          <FormField label="邮箱">
            <TextInput
              name="email"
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
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={8}
                required
                placeholder="至少 8 位"
                className="pr-11"
              />
              <EyeOff
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
            </div>
          </FormField>

          {mode === "register" ? (
            <FormField label="邀请码" hint="没有邀请码时会创建新的家庭空间。">
              <TextInput
                name="invitationCode"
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

          <Button type="submit" size="lg" fullWidth disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {mode === "login" ? "登录 Paw Stock" : "创建账户"}
          </Button>
        </FormStack>
      </form>
    </Card>
  );
}
