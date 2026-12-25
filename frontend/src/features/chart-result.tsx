import { Select } from "@/components/ui/dropdown";
import { useState, useId } from "react";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Pin,
  Maximize2,
  Minimize2,
  Table2,
  ChartColumn,
  ImageDown,
  Trash2,
  FileSpreadsheet,
  Printer,
  ChartLine,
  ChartArea,
  ChartBar,
  ChartColumnStacked,
  ChartPie,
  ChartScatter,
  Grid3X3,
  Donut,
} from "lucide-react";
import { getInstanceByDom } from "echarts/core";
import { Plot } from "@/components/plot";
import { api } from "@/lib/api";
import { useText } from "@/stores/ui";
import type { Business, Filters } from "@/types/data";
import { Block } from "./overview";

const kinds = [
  "line",
  "area",
  "bar",
  "horizontal_bar",
  "stacked_bar",
  "pie",
  "donut",
  "scatter",
  "heatmap",
] as const;
const chart = z
  .strictObject({
    type: z.literal("chart"),
    title: z.string().max(140),
    chart_type: z.enum(kinds),
    currency: z.enum(["USD", "KHR"]).nullable(),
    start: z.string(),
    end: z.string(),
    summary: z.string(),
    labels: z.array(z.string().max(160)).min(1).max(366),
    datasets: z
      .array(
        z.strictObject({
          label: z.string().max(150),
          data: z.array(z.number().finite().nullable()).max(366),
        }),
      )
      .min(1)
      .max(4),
  })
  .refine((c) => c.datasets.every((d) => d.data.length === c.labels.length));
export function ChartResult({
  raw,
  b,
  mid,
  widget,
}: {
  raw: unknown;
  b: Business;
  mid?: string;
  widget?: string;
}) {
  const parsed = chart.safeParse(raw),
    t = useText();
  if (!parsed.success)
    return (
      <p role="alert">
        {t("No valid chart for this selection.", "មិនមានក្រាហ្វសម្រាប់ជម្រើសនេះ។")}
      </p>
    );
  return <Result c={parsed.data} b={b} mid={mid} widget={widget} />;
}
function Result({
  c,
  b,
  mid,
  widget,
}: {
  c: z.infer<typeof chart>;
  b: Business;
  mid?: string;
  widget?: string;
}) {
  const [kind, set] = useState(c.chart_type),
    [table, show] = useState(false),
    [full, expand] = useState(false),
    [msg, notify] = useState("");
  const t = useText(),
    id = useId(),
    client = useQueryClient();
  const names = [
    t("Line", "បន្ទាត់"),
    t("Area", "ផ្ទៃ"),
    t("Bar", "សសរ"),
    t("Horizontal bar", "សសរផ្ដេក"),
    t("Stacked bar", "សសរជង់"),
    t("Pie", "រង្វង់"),
    t("Donut", "រង្វង់ប្រហោង"),
    t("Scatter", "ពង្រាយ"),
    t("Heatmap", "ផែនទីកម្ដៅ"),
  ];
  const fileName = "InsightFlow-" + c.start + "-" + c.end;
  async function action(key: string) {
    notify("");
    try {
      if (key === "pin" || key === "unpin") {
        if (widget)
          await api("dashboard/widgets/" + widget, b.id, undefined, "DELETE");
        else
          await api("dashboard/widgets", b.id, {
            message_id: mid,
            chart_type: kind,
          });
        await client.invalidateQueries({ queryKey: ["widgets", b.id] });
        notify(t("Dashboard updated", "បានកែផ្ទាំងទិន្នន័យ"));
        return;
      }
      const verified = chart.parse(
        await api("ai/messages/" + mid + "/export", b.id),
      );
      if (key === "excel") {
        const { default: write } = await import("write-excel-file/browser");
        await write([
          [
            verified.title,
            verified.start,
            verified.end,
            verified.currency ?? "",
          ],
          ["", ...verified.datasets.map((x) => x.label)],
          ...verified.labels.map((x, i) => [
            x,
            ...verified.datasets.map((ds) => ds.data[i]),
          ]),
        ]).toFile(fileName + ".xlsx");
      } else if (key === "pdf") {
        await document.fonts.ready;
        const section = document.getElementById(id + "report");
        if (!section) return;
        section.classList.add("print-target");
        try {
          window.print();
        } finally {
          section.classList.remove("print-target");
        }
      } else {
        const plot = getInstanceByDom(document.getElementById(id)!);
        if (!plot) throw new Error();
        const a = document.createElement("a");
        a.download = fileName + ".png";
        a.href = plot.getDataURL({
          type: "png",
          pixelRatio: 2,
          backgroundColor: "#fff",
        });
        a.click();
      }
    } catch {
      notify(
        t(
          "Unable to complete this action. Check your access or saved chart limit.",
          "មិនអាចបញ្ចប់បាន។ ពិនិត្យសិទ្ធិ ឬចំនួនក្រាហ្វដែលបានរក្សាទុក។",
        ),
      );
    }
  }
  const canExport = mid && b.rights.includes("export");
  const unsupported = (k: string) =>
    ["pie", "donut", "heatmap"].includes(k) &&
    (c.datasets.length > 1 ||
      c.datasets[0].data.some((x) => x === null || x < 0));
  const effective = unsupported(kind) ? "bar" : kind;
  return (
    <section
      id={id + "report"}
      className={"result " + (full ? "fullplot" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") expand(false);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <strong>
          {c.title} {c.currency && "· " + c.currency}
        </strong>
        <Select
          label={t("Visualization", "ប្រភេទក្រាហ្វ")}
          value={effective}
          onChange={(value) => set(z.enum(kinds).parse(value))}
          options={kinds.map((value, i) => ({
            value,
            label: names[i],
            disabled: unsupported(value),
            icon: [
              ChartLine,
              ChartArea,
              ChartColumn,
              ChartBar,
              ChartColumnStacked,
              ChartPie,
              Donut,
              ChartScatter,
              Grid3X3,
            ][i],
          }))}
        />
      </div>
      <p className="print-only">
        {c.start} – {c.end} · {c.summary.replaceAll("**", "")}
      </p>
      {!table && (
        <Plot
          saveId={id}
          height={full ? Math.max(300, window.innerHeight - 235) : 223}
          kind={effective}
          labels={c.labels}
          datasets={c.datasets}
          currency={c.currency ?? undefined}
        />
      )}
      <div className={table ? "scroll" : "scroll print-only"}>
        <table>
          <thead>
            <tr>
              <th>{t("Label", "ស្លាក")}</th>
              {c.datasets.map((s) => (
                <th key={s.label}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.labels.map((x, i) => (
              <tr key={i}>
                <td>{x}</td>
                {c.datasets.map((s) => (
                  <td key={s.label}>{s.data[i]?.toLocaleString() ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button title={t("View data", "មើលទិន្នន័យ")} onClick={() => show(!table)}>
          {table ? <ChartColumn /> : <Table2 />}
        </button>
        <button title={t("Expand", "ពង្រីក")} onClick={() => expand(!full)}>
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
        {mid && (
          <button
            title={t("Save to dashboard", "រក្សាទុកលើផ្ទាំងទិន្នន័យ")}
            onClick={() => action("pin")}
          >
            <Pin />
          </button>
        )}
        {widget && (
          <button title={t("Remove", "ដកចេញ")} onClick={() => action("unpin")}>
            <Trash2 />
          </button>
        )}
        {canExport && (
          <>
            {!table && (
              <button title="PNG" onClick={() => action("png")}>
                <ImageDown />
              </button>
            )}
            <button title="Excel" onClick={() => action("excel")}>
              <FileSpreadsheet />
              Excel
            </button>
            <button title="PDF" onClick={() => action("pdf")}>
              <Printer />
              PDF
            </button>
          </>
        )}
      </div>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
export function Pins({ b, filters }: { b: Business; filters: Filters }) {
  const t = useText();
  const saved = useQuery({
    queryKey: ["widgets", b.id, filters],
    queryFn: () =>
      api<{ id: string; chart: unknown }[]>(
        "dashboard/widgets/results",
        b.id,
        filters,
      ),
  });
  if (!saved.data?.length) return null;
  return (
    <Block title={t("Saved charts", "ក្រាហ្វដែលបានរក្សាទុក")}>
      <div className="pinned">
        {saved.data.map((x) => (
          <div key={x.id}>
            <ChartResult raw={x.chart} b={b} widget={x.id} />
            {!x.chart && (
              <button
                onClick={async () => {
                  await api(
                    "dashboard/widgets/" + x.id,
                    b.id,
                    undefined,
                    "DELETE",
                  );
                  void saved.refetch();
                }}
              >
                {t("Remove", "ដកចេញ")}
              </button>
            )}
          </div>
        ))}
      </div>
    </Block>
  );
}
