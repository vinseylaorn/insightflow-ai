import { Select } from "@/components/ui/dropdown";
import { useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  ChartNoAxesCombined,
  PackageOpen,
  ReceiptText,
  ShoppingBag,
  Users,
  Wallet,
  ArrowRight,
  AlertTriangle,
  ChartArea,
  ChartLine,
  ChartColumn,
} from "lucide-react";
import { Plot, palette } from "@/components/plot";
import { money, type Amount, type Point, type Snapshot } from "@/types/data";
import { useText } from "@/stores/ui";

const cards = [
  [
    "revenue",
    "Total revenue",
    "ចំណូលសរុប",
    Wallet,
    "#554de9",
    "Net of discounts and refunds, before tax",
    "ក្រោយបញ្ចុះតម្លៃ និងសងប្រាក់ មុនពន្ធ",
  ],
  [
    "profit",
    "Net profit",
    "ប្រាក់ចំណេញសុទ្ធ",
    ChartNoAxesCombined,
    "#069879",
    "Revenue less cost of goods and expenses",
    "ចំណូលដកថ្លៃដើម និងចំណាយ",
  ],
  [
    "expenses",
    "Total expenses",
    "ចំណាយសរុប",
    ReceiptText,
    "#df8818",
    "Posted operating expenses",
    "ចំណាយប្រតិបត្តិការ",
  ],
  [
    "orders",
    "Total orders",
    "ការបញ្ជាទិញ",
    ShoppingBag,
    "#8461e5",
    "Completed orders",
    "វិក្កយបត្រដែលបានបញ្ចប់",
  ],
  [
    "customers",
    "Customers",
    "អតិថិជន",
    Users,
    "#3981de",
    "Distinct buyers",
    "អ្នកទិញមិនស្ទួន",
  ],
  [
    "average",
    "Avg. order value",
    "តម្លៃមធ្យម",
    Banknote,
    "#ba55b6",
    "Revenue per order",
    "ចំណូលក្នុងមួយវិក្កយបត្រ",
  ],
  [
    "inventory",
    "Inventory value",
    "តម្លៃស្តុក",
    Boxes,
    "#0b999b",
    "Closing stock at cost",
    "តម្លៃស្តុកចុងគ្រាតាមថ្លៃដើម",
  ],
  [
    "low",
    "Low stock products",
    "ទំនិញជិតអស់",
    PackageOpen,
    "#e66a4b",
    "Products below or at the reorder point",
    "ទំនិញតិចជាង ឬស្មើកម្រិតបញ្ជាទិញ",
  ],
] as const;
function Spark({ values, color }: { values: Amount[]; color: string }) {
  const nums = values.filter((v): v is number => v !== null);
  if (nums.length < 2) return null;
  const min = Math.min(...nums),
    range = Math.max(...nums) - min || 1;
  return (
    <svg className="spark" viewBox="0 0 88 32" aria-hidden>
      <path
        d={values
          .map((v, i) =>
            v === null
              ? ""
              : (i === 0 || values[i - 1] === null ? "M" : "L") +
                (2 + (i * 84) / (values.length - 1)) +
                " " +
                (29 - ((v - min) * 25) / range),
          )
          .join(" ")}
        fill="none"
        strokeWidth={2}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Block({
  title,
  action,
  children,
  wide = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={"box " + (wide ? "wide" : "")}>
      <div className="blockhead">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Breakdown({ data, cur }: { data: Point[]; cur: string }) {
  const t = useText();
  const items = data.slice(0, 5);
  if (data.length > 5)
    items.push({
      name: t("Other", "ផ្សេងៗ"),
      value: data.slice(5).reduce((s, r) => s + r.value, 0),
    });
  const total = items.reduce((s, r) => s + r.value, 0);
  if (!total) return <p>{t("No sales", "គ្មានការលក់")}</p>;
  return (
    <div className="breakdown">
      <div className="donut-box">
        <Plot
          labels={items.map((x) => x.name)}
          datasets={[{ label: "", data: items.map((x) => x.value) }]}
          kind="donut"
          currency={cur}
          height={190}
        />
        <div>
          <small>{t("Sales", "ការលក់")}</small>
          <b>{money(total, cur, true)}</b>
        </div>
      </div>
      <div className="keylist">
        {items.map((x, i) => (
          <div key={x.name} title={money(x.value, cur)}>
            <i style={{ background: palette[i] }} />
            <span>{x.name}</span>
            <b>{((x.value * 100) / total).toFixed(1)}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}
export function Overview({ d, go }: { d: Snapshot; go: (k: string) => void }) {
  const t = useText(),
    [kind, setKind] = useState("area");
  const cur = d.currency;
  const dates = d.series.map((x) => x.day);
  const [revenue, profit] = [t("Revenue", "ចំណូល"), t("Profit", "ចំណេញ")];
  const stock = d.stock ?? [];
  const link = (k: string) => (
    <button className="more" onClick={() => go(k)}>
      {t("View details", "មើលលម្អិត")}
      <ArrowRight size={14} />
    </button>
  );
  return (
    <>
      {d.quality !== "ok" && (
        <p className="notice">
          <AlertTriangle size={16} />
          {t(
            "Profit unavailable. Cost or expense records are incomplete.",
            "មិនអាចគណនាប្រាក់ចំណេញ ព្រោះខ្វះថ្លៃដើម ឬចំណាយ។",
          )}
        </p>
      )}
      <div className="cards">
        {cards.map(([key, en, kh, Icon, color, tip, tipKh]) => {
          const { value, previous, spark, delta } = d.metrics[key];
          const fmt = (v: Amount) =>
            v === null
              ? "—"
              : ["orders", "customers", "low"].includes(key)
                ? v.toLocaleString()
                : money(v, cur);
          return (
            <section
              className="kpi"
              key={key}
              tabIndex={0}
              title={
                t(tip, tipKh) +
                " · " +
                d.previous_start +
                " – " +
                d.previous_end
              }
            >
              <div className="key">
                <i style={{ color, background: color + "16" }}>
                  <Icon size={16} />
                </i>
                {t(en, kh)}
              </div>
              <div className="amount">
                <b>{fmt(value)}</b>
                <Spark values={spark} color={color} />
              </div>
              <div className="prior">
                {delta !== null && (
                  <strong
                    className={
                      delta === 0
                        ? "flat"
                        : delta > 0 !== ["low", "expenses"].includes(key)
                          ? "gain"
                          : "loss"
                    }
                  >
                    {delta < 0 ? (
                      <ArrowDownRight size={13} />
                    ) : (
                      <ArrowUpRight size={13} />
                    )}
                    {Math.abs(delta)}%
                  </strong>
                )}
                <span>
                  {t("vs", "ធៀប")} {fmt(previous)}
                </span>
              </div>
            </section>
          );
        })}
      </div>
      <div className="charts">
        <Block
          title={t("Revenue & profit", "ចំណូល និងចំណេញ")}
          action={
            <Select
              label={t("Chart type", "ប្រភេទក្រាហ្វ")}
              value={kind}
              onChange={setKind}
              options={[
                { value: "area", label: t("Area", "ផ្ទៃ"), icon: ChartArea },
                { value: "line", label: t("Line", "បន្ទាត់"), icon: ChartLine },
                { value: "bar", label: t("Bar", "សសរ"), icon: ChartColumn },
              ]}
            />
          }
        >
          <Plot
            labels={dates}
            kind={kind}
            currency={cur}
            datasets={[
              { label: revenue, data: d.series.map((x) => x.revenue) },
              { label: profit, data: d.series.map((x) => x.profit) },
            ]}
          />
        </Block>
        <Block title={t("Sales by category", "ការលក់តាមប្រភេទ")}>
          <Breakdown cur={cur} data={d.category} />
        </Block>
        {d.product && (
          <Block
            title={t("Top selling products", "ទំនិញលក់ដាច់")}
            action={link("products")}
          >
            <div className="rank">
              {[...d.product]
                .sort((a, b) => (b.units ?? 0) - (a.units ?? 0))
                .slice(0, 5)
                .map((p, i) => (
                  <div key={p.name}>
                    <i>{i + 1}</i>
                    <strong>{p.name}</strong>
                    <span>
                      {p.units} {t("units", "ឯកតា")}
                    </span>
                    <b>{money(p.value, cur)}</b>
                  </div>
                ))}
            </div>
          </Block>
        )}
        <Block title={t("Sales by branch", "ការលក់តាមសាខា")}>
          {d.branch.map((b, i) => (
            <div className="branchline" key={b.name}>
              {b.name}
              <b>{money(b.value, cur)}</b>
              <div>
                <i
                  style={{
                    width:
                      Math.max(0, (b.value / (d.branch[0].value || 1)) * 100) +
                      "%",
                    background: palette[i % palette.length],
                  }}
                />
              </div>
            </div>
          ))}
        </Block>
        <Block title={t("Sales by day & hour", "ការលក់តាមថ្ងៃ និងម៉ោង")}>
          <Plot
            labels={[]}
            datasets={[{ label: revenue, data: [] }]}
            heat={d.heat}
            currency={cur}
            kind="heatmap"
          />
        </Block>
        <Block title={t("Payment methods", "វិធីបង់ប្រាក់")}>
          <Breakdown cur={cur} data={d.payment} />
        </Block>
        <Block title={t("New customers", "អតិថិជនថ្មី")}>
          <Plot
            labels={dates}
            kind="bar"
            datasets={[
              {
                label: t("New customers", "អតិថិជនថ្មី"),
                data: d.series.map((x) => x.customers),
              },
            ]}
          />
        </Block>
        {d.stock && (
          <Block
            title={t("Inventory status", "ស្ថានភាពស្តុក")}
            action={link("inventory")}
          >
            <Plot
              kind="bar"
              labels={[t("Healthy", "ធម្មតា"), t("Low", "ជិតអស់"), t("Out", "អស់")]}
              datasets={[
                {
                  label: t("Branch items", "ទំនិញតាមសាខា"),
                  data: ["healthy", "low", "out"].map(
                    (s) => stock.filter((x) => x.status === s).length,
                  ),
                },
              ]}
            />
          </Block>
        )}
        <Block
          wide
          title={t(
            "Actual sales vs. 7-day moving average",
            "ការលក់ពិត និងមធ្យមភាគ ៧ ថ្ងៃមុន",
          )}
        >
          <Plot
            labels={dates}
            kind="line"
            currency={cur}
            datasets={[
              { label: revenue, data: d.series.map((x) => x.revenue) },
              {
                label: t("Baseline estimate", "តម្លៃប៉ាន់ស្មាន"),
                data: d.series.map((x) => x.baseline),
              },
            ]}
          />
        </Block>
      </div>
    </>
  );
}
