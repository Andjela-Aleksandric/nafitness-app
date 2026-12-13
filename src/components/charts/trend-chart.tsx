"use client";
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

export interface TrendPoint { date: string; value: number | null }

// Recharts is ~100 kB; load it only where a chart is actually on screen, after the page is interactive.
const Impl = dynamic(() => import("./trend-chart-impl"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-[14px] bg-subtle/60" />,
});

type Props = ComponentProps<typeof Impl>;

/** Single-series trend chart (line or bar). The box keeps its height while the chart code loads. */
export function TrendChart(props: Props) {
  if (!props.data.some((d) => d.value != null)) return null;
  return <div style={{ height: props.height ?? 220 }} className="w-full">{<Impl {...props} />}</div>;
}
