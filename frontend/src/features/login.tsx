"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Globe2, Layers, LoaderCircle, Play } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useText, useUI } from "@/stores/ui";
import { Button } from "@/components/ui/button";
import { FlowArt } from "@/components/flow-art";

const fields = z.object({
  email: z.string().optional(),
  password: z.string().optional(),
  otp: z.string().optional(),
  name: z.string().optional(),
  token: z.string().optional(),
});
export function Logo() {
  return (
    <div className="if-logo">
      <span>
        <Layers size={22} strokeWidth={2.4} />
      </span>
      <b>
        InsightFlow <em>AI</em>
      </b>
    </div>
  );
}
export function Login({ done }: { done: () => void }) {
  const t = useText(),
    { toggle, km } = useUI();
  const [mode, set] = useState("login"),
    [error, fail] = useState(""),
    [otp, need] = useState(false),
    [busy, wait] = useState(false);
  const { register, handleSubmit, reset } = useForm<z.infer<typeof fields>>({
    resolver: zodResolver(fields),
    shouldUnregister: true,
  });
  const names: Record<string, string> = {
    login: t("Sign in", "ចូលគណនី"),
    register: t("Create account", "បង្កើតគណនី"),
    "forgot-password": t("Forgot password?", "ភ្លេចពាក្យសម្ងាត់?"),
    "reset-password": t("Reset password", "កំណត់ពាក្យសម្ងាត់ថ្មី"),
    "verify-email": t("Verify email", "ផ្ទៀងផ្ទាត់អ៊ីមែល"),
  };
  function change(next: string) {
    reset();
    need(false);
    fail("");
    set(next);
  }
  async function submit(data: unknown, path = mode) {
    wait(true);
    fail("");
    try {
      const result = await api<{ otp_required?: boolean }>(
        "auth/" + path,
        "",
        data,
      );
      if (result.otp_required) need(true);
      else if (path === "register") change("verify-email");
      else if (path === "forgot-password") change("reset-password");
      else if (path === "reset-password") change("login");
      else done();
    } catch (e) {
      fail(
        e instanceof ApiError && e.status === 429
          ? t("Try again in a minute.", "សាកម្ដងទៀតក្នុងមួយនាទី។")
          : t(
              "Unable to continue. Check the details or retry.",
              "សូមពិនិត្យព័ត៌មាន រួចព្យាយាមម្ដងទៀត។",
            ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <main className="signin">
      <div className="welcome">
        <Logo />
        <FlowArt />
        <div>
          <h1>
            {t("Your business, in focus.", "មើលឃើញលទ្ធផលអាជីវកម្មរបស់អ្នក")}
          </h1>
          <p>
            {t(
              "Explore sales, profit and inventory across your branches.",
              "វិភាគការលក់ ប្រាក់ចំណេញ និងស្តុកតាមសាខា។",
            )}
          </p>
        </div>
      </div>
      <div className="entry">
        <button className="switch" onClick={() => toggle("km")}>
          <Globe2 size={16} />
          {km ? "English" : "ខ្មែរ"}
        </button>
        <form onSubmit={handleSubmit((d) => submit(d))}>
          <div className="phone-logo">
            <Logo />
          </div>
          <h1>
            {mode === "login" ? t("Welcome back", "សូមស្វាគមន៍") : names[mode]}
          </h1>
          {mode === "login" && (
            <>
              <p>
                {t(
                  "Start with a sample Cambodian retail business.",
                  "សាកប្រើជាមួយទិន្នន័យហាងលក់រាយនៅកម្ពុជា។",
                )}
              </p>
              <Button
                disabled={busy}
                type="button"
                onClick={() => submit({}, "demo")}
              >
                <Play size={16} fill="currentColor" />
                {t("Explore demo dashboard", "បើកផ្ទាំងទិន្នន័យគំរូ")}
              </Button>
              <div className="divider">
                {t("or sign in with email", "ឬចូលដោយអ៊ីមែល")}
              </div>
            </>
          )}
          {mode === "register" && (
            <label>
              {t("Full name", "ឈ្មោះ")}
              <input {...register("name")} required maxLength={80} />
            </label>
          )}
          {["login", "register", "forgot-password"].includes(mode) && (
            <label>
              {t("Email", "អ៊ីមែល")}
              <input
                type="email"
                {...register("email")}
                autoComplete="email"
                required
                placeholder="name@company.com"
              />
            </label>
          )}
          {["verify-email", "reset-password"].includes(mode) && (
            <>
              <p>
                {t(
                  "Use the code in the local development mailbox. Delivery instructions are in the README.",
                  "ប្រើកូដពីប្រអប់សំបុត្រសាកល្បង។ សូមមើល README។",
                )}
              </p>
              <label>
                {t("Code", "លេខកូដ")}
                <input {...register("token")} required />
              </label>
            </>
          )}
          {["login", "register", "reset-password"].includes(mode) && (
            <label>
              {t("Password", "ពាក្យសម្ងាត់")}
              <input
                {...register("password")}
                type="password"
                minLength={mode === "login" ? 1 : 12}
                maxLength={128}
                required
                placeholder={
                  mode === "login"
                    ? "••••••••"
                    : t("At least 12 characters", "យ៉ាងតិច ១២ តួអក្សរ")
                }
              />
            </label>
          )}
          {otp && (
            <label>
              {t("Authenticator code", "កូដផ្ទៀងផ្ទាត់")}
              <input {...register("otp")} required maxLength={6} />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <Button
            type="submit"
            variant={mode === "login" ? "outline" : "default"}
            disabled={busy}
          >
            {names[mode]}
            {busy ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <ArrowRight size={16} />
            )}
          </Button>
          <div className="flex justify-between flex-wrap">
            {(mode === "login"
              ? ["register", "forgot-password"]
              : ["login"]
            ).map((m) => (
              <button key={m} type="button" onClick={() => change(m)}>
                {names[m]}
              </button>
            ))}
          </div>
        </form>
      </div>
    </main>
  );
}
