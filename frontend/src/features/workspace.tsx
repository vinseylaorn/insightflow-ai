import { Select, ActionDropdown } from "@/components/ui/dropdown";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ChartColumn,
  Wallet,
  Boxes,
  Users,
  Store,
  Package,
  Settings,
  PanelLeft,
  Search,
  Moon,
  Sun,
  Globe,
  ChevronDown,
  Bell,
  Menu,
  ArrowUpRight,
  LogOut,
  Activity,
  CalendarDays,
  X,
  Building2,
  SlidersHorizontal,
  CalendarRange,
  MapPin,
  LayoutGrid,
} from "lucide-react";
import { useUI, useText } from "@/stores/ui";
import { api } from "@/lib/api";
import {
  dates,
  type Snapshot,
  type Profile,
  type Business,
} from "@/types/data";
import { Sparkles } from "lucide-react";
import { Assistant } from "./assistant";
import { Pins } from "./chart-result";
import { Logo } from "./login";
import { Overview } from "./overview";
import { Details } from "./details";
import { SettingsPage } from "./settings";

const englishRange = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

// Some browsers fall back to English for km-KH date ranges.
const months = [
  "មករា",
  "កុម្ភៈ",
  "មីនា",
  "មេសា",
  "ឧសភា",
  "មិថុនា",
  "កក្កដា",
  "សីហា",
  "កញ្ញា",
  "តុលា",
  "វិច្ឆិកា",
  "ធ្នូ",
];
function previewDates(start: string, end: string, km: boolean) {
  const from = new Date(start),
    to = new Date(end);
  if (!km) return englishRange.formatRange(from, to);
  const day = (date: Date) =>
    String(date.getUTCDate()).replace(
      /\d/g,
      (digit) => "០១២៣៤៥៦៧៨៩"[Number(digit)],
    );
  const label = (date: Date) => day(date) + " " + months[date.getUTCMonth()];
  if (start === end) return label(to);
  return (
    (from.getUTCMonth() === to.getUTCMonth() ? day(from) : label(from)) +
    " – " +
    label(to)
  );
}

export function Workspace({ profile }: { profile: Profile }) {
  const [id, pick] = useState(profile.businesses[0]?.id);
  const business = profile.businesses.find((x) => x.id === id);
  if (!business)
    return (
      <button
        onClick={async () => {
          await api("auth/logout", "", {});
          location.reload();
        }}
      >
        No authorized business · Sign out
      </button>
    );
  return <Dashboard key={id} b={business} profile={profile} pick={pick} />;
}
function Dashboard({
  b,
  profile,
  pick,
}: {
  b: Business;
  profile: Profile;
  pick: (id: string) => void;
}) {
  const { compact, dark, km, toggle } = useUI(),
    t = useText();
  const anchor =
    b.anchor ??
    new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Phnom_Penh" });
  const [route, routeTo] = useState("overview"),
    [mobile, drawer] = useState(false),
    [searchOpen, setSearchOpen] = useState(false),
    [search, find] = useState("");
  const [preset, select] = useState("30"),
    [period, range] = useState(dates(anchor, "30")),
    [branch, choose] = useState(""),
    [category, filter] = useState(""),
    [currency, denom] = useState("USD");
  const filters = {
    ...period,
    category,
    branch,
    currency,
    lang: km ? "km" : "en",
  };
  const query = useQuery({
    queryKey: ["snapshot", b.id, filters],
    queryFn: () =>
      api<Snapshot>("dashboard/summary?" + new URLSearchParams(filters), b.id),
    enabled: !!period.start && !!period.end && period.end >= period.start,
  });
  const d = query.data;
  const [focus, focusOn] = useState("");
  function go(k: string, term = "") {
    focusOn(term);
    routeTo(k);
    drawer(false);
    setSearchOpen(false);
    find("");
    window.scrollTo(0, 0);
  }
  const permit = (key: string) => b.rights.includes(key);
  const nav = [
    ["overview", t("Overview", "ទិដ្ឋភាពទូទៅ"), LayoutDashboard, "read", "main"],
    ["assistant", t("AI Assistant", "ជំនួយការ AI"), Sparkles, "ai", "main"],
    [
      "sales",
      t("Sales analytics", "ការលក់"),
      ChartColumn,
      "details",
      "analytics",
    ],
    [
      "profit",
      t("Revenue & profit", "ចំណូល និងចំណេញ"),
      Wallet,
      "details",
      "analytics",
    ],
    ["products", t("Products", "ផលិតផល"), Package, "details", "analytics"],
    ["inventory", t("Inventory", "ស្តុក"), Boxes, "details", "analytics"],
    ["customers", t("Customers", "អតិថិជន"), Users, "customers", "analytics"],
    ["branches", t("Branches", "សាខា"), Store, "details", "analytics"],
    ["settings", t("Settings", "ការកំណត់"), Settings, "read", "management"],
  ] as const;
  const links = nav.filter((row) => permit(row[3]));
  const labels: Record<string, string> = {
    main: t("Workspace", "កន្លែងធ្វើការ"),
    analytics: t("Analytics", "វិភាគទិន្នន័យ"),
    management: t("Management", "គ្រប់គ្រង"),
  };
  const groups = Object.keys(labels);
  const periods: Record<string, string> = {
    today: t("Today", "ថ្ងៃនេះ"),
    yesterday: t("Yesterday", "ម្សិលមិញ"),
    "7": t("Last 7 days", "៧ ថ្ងៃចុងក្រោយ"),
    "30": t("Last 30 days", "៣០ ថ្ងៃចុងក្រោយ"),
    month: t("This month", "ខែនេះ"),
    last: t("Last month", "ខែមុន"),
    year: t("This year", "ឆ្នាំនេះ"),
    custom: t("Custom range", "ជ្រើសរើសថ្ងៃ"),
  };
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector(".dropdown:popover-open")
      ) {
        setSearchOpen(false);
        drawer(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        document
          .querySelector<HTMLElement>(".dropdown:popover-open")
          ?.hidePopover();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const low = d?.stock?.filter((r) => r.status !== "healthy") ?? [];
  const presets = [
    "today",
    "yesterday",
    "7",
    "30",
    "month",
    "last",
    "year",
    "custom",
  ].map((value) => {
    const { start, end } = dates(anchor, value);
    return {
      value,
      label: periods[value],
      detail: value === "custom" ? undefined : previewDates(start, end, km),
      divider: value === "custom",
      icon: value === "custom" ? CalendarRange : undefined,
    };
  });
  const accountActions = (
    <>
      <div className="dropdown-head">
        <span className="avatar">{profile.name[0]}</span>
        <div>
          <strong>{profile.name}</strong>
          <small>{profile.email}</small>
        </div>
      </div>
      <button onClick={() => go("settings")}>
        <Settings size={16} />
        {t("Settings", "ការកំណត់")}
      </button>
      <button
        className="sign-out"
        onClick={async () => {
          await api("auth/logout", "", {});
          location.reload();
        }}
      >
        <LogOut size={16} />
        {t("Sign out", "ចាកចេញ")}
      </button>
    </>
  );
  const title = links.find((x) => x[0] === route)?.[1] ?? "";
  return (
    <div
      className={
        "desk " + (compact ? "mini " : "") + (mobile ? "mobile-open" : "")
      }
    >
      {mobile && (
        <button
          aria-label="Close"
          className="veil"
          onClick={() => drawer(false)}
        />
      )}
      <aside>
        <div className="barlogo">
          <Logo />
          <button
            className="collapse"
            aria-label="Collapse menu"
            onClick={() => toggle("compact")}
          >
            <PanelLeft size={17} />
          </button>
        </div>
        <nav>
          {groups.map((group) => (
            <div key={group}>
              <small>{labels[group]}</small>
              {links
                .filter((row) => row[4] === group)
                .map(([k, name, Icon]) => (
                  <button
                    key={k}
                    aria-label={name}
                    title={name}
                    aria-current={route === k ? "page" : undefined}
                    className={route === k ? "chosen" : ""}
                    onClick={() => go(k)}
                  >
                    <Icon size={18} />
                    <span>{name}</span>
                  </button>
                ))}
            </div>
          ))}
          <a className="status-link" href="/status" title="System status">
            <Activity size={18} />
            <span>{t("System status", "ស្ថានភាពប្រព័ន្ធ")}</span>
            <ArrowUpRight size={14} />
          </a>
        </nav>
        <ActionDropdown
          className="account"
          label={profile.name}
          align="start"
          trigger={
            <>
              <span className="avatar">
                {profile.name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <span>
                {profile.name}
                <small>{b.role}</small>
              </span>
              <ChevronDown size={15} className="caret" />
            </>
          }
        >
          {accountActions}
        </ActionDropdown>
      </aside>
      <div className="stage">
        <div className="topbar">
          <button
            className="hamburger"
            aria-label="Menu"
            onClick={() => drawer(true)}
          >
            <Menu size={19} />
          </button>
          <Select
            className="store"
            align="start"
            icon={Building2}
            label={t("Business", "អាជីវកម្ម")}
            value={b.id}
            onChange={pick}
            options={profile.businesses.map((x) => ({
              value: x.id,
              label: x.name,
              icon: Building2,
            }))}
          />
          <Select
            className="location"
            align="start"
            icon={Store}
            label={t("Branch", "សាខា")}
            value={branch}
            onChange={choose}
            options={[
              { value: "", label: t("All branches", "គ្រប់សាខា"), icon: Store },
              ...b.branches.map((x) => ({
                value: x.id,
                label: x.name,
                icon: MapPin,
              })),
            ]}
          />
          <span className="grow" />
          <button
            className="search"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
          >
            <Search size={16} />
            <span>{t("Search", "ស្វែងរក")}</span>
            <kbd>⌘ K</kbd>
          </button>
          <button aria-label="Language" onClick={() => toggle("km")}>
            <Globe size={17} />
            {km ? "EN" : "ខ្មែរ"}
          </button>
          <button aria-label="Theme" onClick={() => toggle("dark")}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <ActionDropdown
            className="alerts"
            label={t("Notifications", "ការជូនដំណឹង")}
            trigger={
              <>
                <Bell size={18} />
                {low.length > 0 && <i />}
              </>
            }
          >
            <div className="dropdown-head">
              <Bell size={16} />
              <strong>{t("Stock alerts", "ការជូនដំណឹងស្តុក")}</strong>
              <span className="demo">{low.length}</span>
            </div>
            {!low.length && <p>{t("No alerts", "គ្មានការជូនដំណឹង")}</p>}
            {low.map((x) => (
              <button key={x.name + x.branch} onClick={() => go("inventory")}>
                <Package size={16} />
                <span>
                  {x.name}
                  <small>{x.branch}</small>
                </span>
                <span className="quantity">{x.count}</span>
              </button>
            ))}
          </ActionDropdown>
          <ActionDropdown
            label={t("Profile", "គណនី")}
            trigger={<span className="avatar">{profile.name[0]}</span>}
          >
            {accountActions}
          </ActionDropdown>
        </div>
        <main className="content">
          <div className="title-row">
            <div>
              <div className="flex items-center gap-3">
                <h1>{title}</h1>
                {profile.demo && (
                  <span className="demo">{t("Demo data", "ទិន្នន័យគំរូ")}</span>
                )}
              </div>
              <p>
                {period.start} — {period.end} <span>·</span>{" "}
                {t("Phnom Penh time", "ម៉ោងភ្នំពេញ")}
              </p>
            </div>
            <div className="controls">
              <Select
                label={t("Currency", "រូបិយប័ណ្ណ")}
                value={currency}
                onChange={denom}
                options={[
                  { value: "USD", label: "USD", detail: "$" },
                  { value: "KHR", label: "KHR", detail: "៛" },
                ]}
              />
              <Select
                label={t("Category", "ប្រភេទ")}
                value={category}
                onChange={filter}
                icon={SlidersHorizontal}
                options={[
                  {
                    value: "",
                    label: t("All categories", "គ្រប់ប្រភេទ"),
                    icon: LayoutGrid,
                  },
                  ...Object.entries(d?.categories ?? {}).map(
                    ([value, label]) => ({ value, label, icon: Package }),
                  ),
                ]}
              />
              <Select
                label={t("Period", "រយៈពេល")}
                value={preset}
                icon={CalendarDays}
                options={presets}
                onChange={(value) => {
                  select(value);
                  if (value !== "custom") range(dates(anchor, value));
                }}
              />
            </div>
          </div>
          {preset === "custom" && (
            <div className="custom">
              {(["start", "end"] as const).map((k) => (
                <input
                  type="date"
                  aria-label={k}
                  key={k}
                  max={anchor}
                  value={period[k]}
                  onChange={(e) => range({ ...period, [k]: e.target.value })}
                />
              ))}
            </div>
          )}
          {route === "assistant" ? null : route === "settings" ? (
            <SettingsPage b={b} profile={profile} />
          ) : !period.start || !period.end || period.end < period.start ? (
            <p role="alert">{t("Check the date range.", "សូមពិនិត្យកាលបរិច្ឆេទ។")}</p>
          ) : query.isError ? (
            <button onClick={() => query.refetch()}>
              {t("Could not load data · Retry", "ទាញទិន្នន័យមិនបាន · សាកម្ដងទៀត")}
            </button>
          ) : !d ? (
            <div className="loading" />
          ) : d.empty ? (
            <div className="box empty">
              {t(
                "No verified records for this period. Choose a covered date range or try the demo.",
                "គ្មានទិន្នន័យសម្រាប់រយៈពេលនេះ។ សូមប្ដូរថ្ងៃ ឬសាកគណនីគំរូ។",
              )}
            </div>
          ) : route === "overview" ? (
            <Overview d={d} go={go} />
          ) : (
            <Details
              title={title}
              key={route + JSON.stringify(filters) + focus}
              initial={focus}
              route={route}
              d={d}
            />
          )}
          {permit("ai") && route === "overview" && d && !d.empty && (
            <Pins b={b} filters={filters} />
          )}
          {permit("ai") && (
            <Assistant
              b={b}
              filters={filters}
              provider={profile.provider}
              full={route === "assistant"}
              expand={(value) => go(value ? "assistant" : "overview")}
            />
          )}
        </main>
      </div>
      {searchOpen && (
        <div className="veil" onClick={() => setSearchOpen(false)}>
          <section
            className="dialog"
            role="dialog"
            aria-modal
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close" onClick={() => setSearchOpen(false)}>
              <X size={18} />
            </button>
            <h2>{t("Search", "ស្វែងរក")}</h2>
            <input
              autoFocus
              value={search}
              placeholder={t(
                "Pages, products or customers",
                "ទំព័រ ផលិតផល ឬអតិថិជន",
              )}
              onChange={(e) => find(e.target.value)}
            />
            {[
              ...links.map(([k, n]) => [k, n]),
              ...(d?.product ?? []).map((x) => ["products", x.name]),
              ...(d?.customer ?? []).map((x) => ["customers", x.name]),
            ]
              .filter(([, n]) => n.toLowerCase().includes(search.toLowerCase()))
              .slice(0, 12)
              .map(([k, n]) => (
                <button
                  key={n}
                  onClick={() =>
                    go(k, links.some((row) => row[1] === n) ? "" : n)
                  }
                >
                  {n}
                </button>
              ))}
          </section>
        </div>
      )}
    </div>
  );
}
