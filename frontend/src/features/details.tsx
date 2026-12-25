import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowDownUp } from "lucide-react";
import { Block } from "./overview";
import { Plot } from "@/components/plot";
import { money, type Snapshot } from "@/types/data";
import { useText } from "@/stores/ui";

export function Details({
  route,
  d,
  initial,
  title,
}: {
  route: string;
  d: Snapshot;
  initial: string;
  title: string;
}) {
  const t = useText();
  const [page, set] = useState(0),
    [q, search] = useState(initial),
    [rev, flip] = useState(false);
  const fmt = (v: number | null) => money(v, d.currency);
  const stock = route === "inventory",
    time = ["profit", "sales"].includes(route);
  const group =
    route === "branches"
      ? d.branch
      : route === "products"
        ? d.product
        : d.customer;
  const labels = [
    t("Revenue", "ចំណូល"),
    t("Expenses", "ចំណាយ"),
    t("Net profit", "ចំណេញសុទ្ធ"),
    t("Orders", "ការបញ្ជាទិញ"),
  ];
  const fields = stock
    ? [
        t("Product", "ផលិតផល"),
        t("Branch", "សាខា"),
        t("Available", "ស្តុក"),
        t("Reorder point", "កម្រិតបញ្ជាទិញ"),
        t("Status", "ស្ថានភាព"),
      ]
    : time
      ? [t("Date", "ថ្ងៃ"), ...labels]
      : [
          title,
          ...(route === "products" ? [t("Units", "ចំនួន")] : []),
          labels[0],
        ];
  const statuses: Record<string, string> = {
    healthy: t("Healthy", "ធម្មតា"),
    out: t("Out of stock", "អស់ស្តុក"),
    low: t("Low stock", "ជិតអស់"),
  };
  const rows = stock
    ? (d.stock ?? []).map((x) => [
        x.name,
        x.branch,
        x.count,
        x.threshold,
        statuses[x.status],
      ])
    : time
      ? d.series
          .map((x) => [
            x.day,
            fmt(x.revenue),
            fmt(x.expenses),
            fmt(x.profit),
            x.orders,
          ])
          .reverse()
      : (group ?? []).map((x) => [
          x.name,
          ...(x.units === undefined ? [] : [x.units]),
          fmt(x.value),
        ]);
  const list = rows.filter((r) =>
    r.join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  if (rev) list.reverse();
  const subset = group?.slice(0, 10) ?? [];
  const shortage = (d.stock ?? [])
    .filter((r) => r.status !== "healthy")
    .slice(0, 10);
  return (
    <div className="detail grid gap-4">
      <Block
        title={
          stock
            ? t("Below reorder point", "ស្តុកជិតអស់")
            : time
              ? title
              : t("Top by revenue", "ចំណូលច្រើនជាងគេ")
        }
      >
        {time ? (
          <Plot
            labels={d.series.map((x) => x.day)}
            kind="area"
            currency={d.currency}
            datasets={[
              { label: labels[0], data: d.series.map((x) => x.revenue) },
              ...(route === "profit"
                ? [
                    { label: labels[2], data: d.series.map((x) => x.profit) },
                    { label: labels[1], data: d.series.map((x) => x.expenses) },
                  ]
                : []),
            ]}
          />
        ) : stock ? (
          shortage.length ? (
            <Plot
              labels={shortage.map((x) => x.name + " · " + x.branch)}
              kind="horizontal_bar"
              datasets={[
                { label: fields[2], data: shortage.map((x) => x.count) },
                { label: fields[3], data: shortage.map((x) => x.threshold) },
              ]}
            />
          ) : (
            <p>{t("No shortages", "គ្មានទំនិញជិតអស់")}</p>
          )
        ) : (
          <Plot
            labels={subset.map((x) => x.name)}
            currency={d.currency}
            kind="bar"
            datasets={[{ label: labels[0], data: subset.map((x) => x.value) }]}
          />
        )}
      </Block>
      <Block
        title={title + " · " + list.length}
        action={
          <button
            aria-label="Sort"
            onClick={() => {
              flip(!rev);
              set(0);
            }}
          >
            <ArrowDownUp size={16} />
            {t("Reverse order", "តម្រៀបបញ្ច្រាស")}
          </button>
        }
      >
        <input
          value={q}
          onChange={(e) => {
            set(0);
            search(e.target.value);
          }}
          placeholder={t("Search rows", "ស្វែងរកទិន្នន័យ")}
        />
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {fields.map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.slice(page * 12, page * 12 + 12).map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.length && <p>{t("No matches", "រកមិនឃើញទិន្នន័យ")}</p>}
        <div className="flex items-center gap-3 justify-end">
          <button
            aria-label="Previous"
            disabled={!page}
            onClick={() => set(page - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          {page + 1} / {Math.max(1, Math.ceil(list.length / 12))}
          <button
            aria-label="Next"
            disabled={(page + 1) * 12 >= list.length}
            onClick={() => set(page + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </Block>
    </div>
  );
}
