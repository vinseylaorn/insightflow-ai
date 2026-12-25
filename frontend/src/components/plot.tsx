"use client";
import * as echarts from "echarts/core";
import {
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  ScatterChart,
} from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  AriaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";
import { useUI } from "@/stores/ui";
import { money } from "@/types/data";

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  AriaComponent,
  CanvasRenderer,
]);
export const palette = [
  "#554de9",
  "#19b69b",
  "#f7ac44",
  "#8a6af3",
  "#48a4f0",
  "#f07f86",
  "#94a3b8",
  "#6acccd",
  "#ce7dd4",
  "#bd925a",
];
export type Dataset = { label: string; data: (number | null)[] };
export type PlotProps = {
  labels: string[];
  datasets: Dataset[];
  kind: string;
  currency?: string;
  height?: number;
  saveId?: string;
  heat?: number[][];
  compact?: boolean;
};
export function Plot({
  labels,
  datasets,
  kind,
  currency,
  height = 238,
  saveId,
  heat,
  compact,
}: PlotProps) {
  const ref = useRef<HTMLDivElement>(null),
    { dark, km } = useUI();
  useEffect(() => {
    const root = ref.current;
    if (!root || !datasets.length) return;
    const chart = echarts.init(root, undefined, {
      renderer: "canvas",
      devicePixelRatio: 2,
    });
    const color = dark ? "#bac7e0" : "#64748b",
      border = dark ? "#2a3852" : "#e8ecf4";
    const pie = kind === "pie" || kind === "donut",
      horizontal = kind === "horizontal_bar";
    const axis = {
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color, fontSize: 11, hideOverlap: true },
    };
    const categories = {
      ...axis,
      type: "category",
      data: labels,
      axisLabel: {
        ...axis.axisLabel,
        formatter: (s: string) =>
          /^\d{4}-\d\d-\d\d$/.test(s)
            ? new Date(s + "T00:00:00Z").toLocaleDateString(
                km ? "km-KH" : "en-US",
                { month: "short", day: "numeric", timeZone: "UTC" },
              )
            : s,
        width: 105,
        overflow: "truncate",
      },
      boundaryGap: kind !== "line" && kind !== "area",
    };
    const numeric = {
      ...axis,
      type: "value",
      axisLabel: {
        ...axis.axisLabel,
        formatter: (v: number) =>
          currency ? money(v, currency, true) : String(v),
      },
      splitLine: { lineStyle: { color: border, type: "dashed" } },
    };
    const common = {
      animationDuration: 350,
      color: palette,
      textStyle: {
        fontFamily: '"Inter Variable","Noto Sans Khmer Variable",sans-serif',
      },
      aria: { enabled: true },
      tooltip: {
        confine: true,
        renderMode: "richText",
        trigger: pie || kind === "heatmap" ? "item" : "axis",
        valueFormatter: (v: number) =>
          v == null ? "—" : currency ? money(v, currency) : v.toLocaleString(),
      },
    };
    if (pie)
      chart.setOption({
        ...common,
        series: [
          {
            type: "pie",
            radius: kind === "pie" ? "89%" : ["64%", "90%"],
            label: { show: false },
            itemStyle: {
              borderRadius: 4,
              borderWidth: 2,
              borderColor: dark ? "#111b30" : "#fff",
            },
            data: labels.map((name, i) => ({
              name,
              value: datasets[0].data[i],
            })),
          },
        ],
      });
    else if (kind === "heatmap") {
      const data =
        heat ??
        datasets[0].data.map((v, i) => [i % 7, Math.floor(i / 7), v ?? 0]);
      const days = km
        ? ["ចន្ទ", "អង្គារ", "ពុធ", "ព្រហ", "សុក្រ", "សៅរ៍", "អាទិត្យ"]
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const cols = heat
        ? Array.from(
            { length: 24 },
            (_, i) => String(i).padStart(2, "0") + ":00",
          )
        : Array.from({ length: 7 }, (_, i) => String(i + 1));
      chart.setOption({
        ...common,
        grid: { left: 4, right: 10, top: 8, bottom: 0, containLabel: true },
        tooltip: {
          renderMode: "richText",
          confine: true,
          formatter: (p: { value: number[] }) => {
            const [x, y, v] = p.value;
            return (
              (heat ? days[y] + " " + cols[x] : labels[7 * y + x]) +
              " · " +
              (currency ? money(v, currency) : v)
            );
          },
        },
        xAxis: { ...axis, type: "category", data: cols },
        yAxis: {
          ...axis,
          type: "category",
          data: heat
            ? days
            : Array.from({ length: Math.ceil(labels.length / 7) }, (_, i) =>
                String(i + 1),
              ),
        },
        visualMap: {
          min: 0,
          max: Math.max(...data.map((p) => p[2]), 1),
          show: false,
          inRange: {
            color: [dark ? "#263051" : "#eef2ff", "#a5b4fc", "#5045db"],
          },
        },
        series: [
          {
            type: "heatmap",
            data,
            itemStyle: {
              borderWidth: 2,
              borderColor: dark ? "#111b30" : "#fff",
              borderRadius: 4,
            },
          },
        ],
      });
    } else
      chart.setOption({
        ...common,
        legend: {
          show: !compact && datasets.length > 1,
          icon: "circle",
          itemWidth: 9,
          itemHeight: 9,
          left: 0,
          top: 0,
          textStyle: { color },
        },
        grid: {
          left: 4,
          right: 12,
          bottom: 4,
          top: !compact && datasets.length > 1 ? 46 : 16,
          containLabel: true,
        },
        xAxis: horizontal ? numeric : categories,
        yAxis: horizontal ? categories : numeric,
        series: datasets.map((ds, i) => ({
          name: ds.label,
          data: ds.data,
          type:
            kind === "line" || kind === "area"
              ? "line"
              : kind === "scatter"
                ? "scatter"
                : "bar",
          smooth: 0.28,
          showSymbol: labels.length === 1,
          symbol: "circle",
          symbolSize: 7,
          lineStyle: { width: 2.6 },
          stack: kind === "stacked_bar" ? "sum" : undefined,
          barMaxWidth: 28,
          itemStyle: { borderRadius: 5 },
          areaStyle:
            kind === "area"
              ? {
                  color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: palette[i] + "48" },
                    { offset: 1, color: palette[i] + "02" },
                  ]),
                }
              : undefined,
        })),
      });
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(root);
    return () => {
      resize.disconnect();
      chart.dispose();
    };
  }, [labels, datasets, dark, km, kind, currency, heat, compact]);
  return (
    <div id={saveId} ref={ref} style={{ height, width: "100%", minWidth: 0 }} />
  );
}
