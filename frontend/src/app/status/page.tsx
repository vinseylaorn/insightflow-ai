"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  Database,
  Globe2,
  Layers3,
  LoaderCircle,
  Monitor,
  Moon,
  RefreshCw,
  Server,
  Sun,
} from "lucide-react";
import { messages } from "@/i18n/messages";
import { FlowArt } from "@/components/flow-art";
import { probe } from "@/services/status";
import type { Readiness } from "@/types/status";

const services = [
  { key: "web", name: "Next.js", Icon: Monitor },
  { key: "api", name: "FastAPI", Icon: Server },
  { key: "postgres", name: "PostgreSQL", Icon: Database },
  { key: "redis", name: "Redis", Icon: Layers3 },
] as const;

export default function Home() {
  const [locale, setLocale] = useState<"en" | "km">("en");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Asia/Phnom_Penh"
    >
      <div className="shell min-h-screen" data-theme={dark ? "dark" : "light"}>
        <header>
          <div className="wrap flex items-center justify-between">
            <div className="brand flex items-center gap-2.5">
              <span className="mark">
                <ArrowUpRight size={23} strokeWidth={3} />
              </span>
              <span>
                InsightFlow <strong>AI</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                className="language"
                lang={locale === "en" ? "km" : "en"}
                onClick={() => setLocale(locale === "en" ? "km" : "en")}
              >
                <Globe2 size={17} />
                {locale === "en" ? "ខ្មែរ" : "English"}
              </button>
              <span className="rule" />
              <button
                className="theme"
                aria-label={messages[locale][dark ? "light" : "dark"]}
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
            </div>
          </div>
        </header>
        <MonitorPanel />
      </div>
    </NextIntlClientProvider>
  );
}

function MonitorPanel() {
  const t = useTranslations();
  const [snapshot, setSnapshot] = useState<{
    data: Readiness | null;
    time: Date;
  }>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const data = await probe("/api/status");
    setSnapshot({ data, time: new Date() });
    pending.current = false;
    setBusy(false);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const data = snapshot?.data;
  const state = !snapshot ? "checking" : (data?.status ?? "unreachable");
  const time = snapshot?.time.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Phnom_Penh",
  });
  return (
    <main className="wrap">
      <div className="heading flex items-center justify-between gap-3">
        <h1>{t("heading")}</h1>
        <button className="refresh" disabled={busy} onClick={refresh}>
          <RefreshCw className={busy ? "spin" : ""} size={16} />
          {t("refresh")}
        </button>
      </div>
      <section className="hero" aria-live="polite">
        <FlowArt />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="signal" data-state={state}>
              {!snapshot ? (
                <LoaderCircle className="spin" />
              ) : state === "ready" ? (
                <Check strokeWidth={3} />
              ) : (
                <CircleAlert />
              )}
            </span>
            <h2>{t(state)}</h2>
          </div>
          <p>
            {time ? (
              <>
                {t("time")} · <time>{time} ICT</time>
              </>
            ) : (
              t("summary")
            )}
          </p>
          {state === "unreachable" && <p>{t("retry")}</p>}
        </div>
      </section>
      <section className="panel">
        <div className="caption flex items-center justify-between gap-2">
          <h2 id="services">{t("services")}</h2>
          <span className="flex items-center gap-2">
            <Clock3 size={15} />
            {t("auto")}
          </span>
        </div>
        <table aria-labelledby="services">
          <thead>
            <tr>
              <th>{t("service")}</th>
              <th>{t("technology")}</th>
              <th>{t("health")}</th>
            </tr>
          </thead>
          <tbody>
            {services.map(({ key, Icon, name }) => {
              const status =
                key === "web"
                  ? "ok"
                  : !snapshot
                    ? "checking"
                    : key === "api"
                      ? data
                        ? "ok"
                        : "unavailable"
                      : (data?.[key] ?? "unknown");
              return (
                <tr key={key}>
                  <th scope="row">
                    <div className="flex items-center gap-3">
                      <span className="tile" data-icon={key}>
                        <Icon size={19} />
                      </span>
                      <div>
                        {t(key)}
                        <small>{name}</small>
                      </div>
                    </div>
                  </th>
                  <td>{name}</td>
                  <td>
                    <span className="pill" data-state={status}>
                      {t(status)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}
