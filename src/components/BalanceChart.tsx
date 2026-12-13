import React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PlanAnalysis } from "../types";
import { formatMan } from "../utils";

type Row = {
  month: string;
  actual?: number;
  forecast?: number;
  band?: [number, number];
  income?: number;
  spend?: number;
  eventCost?: number;
  isCurrent?: boolean;
};

function buildRows(plan: PlanAnalysis): Row[] {
  const rows: Row[] = (plan.past_balances ?? []).map((past) => ({ month: past.month, actual: past.closing_cash }));
  const bandByMonth = new Map((plan.balance_bands ?? []).map((band) => [band.month, band]));
  // 예측선이 실제선의 마지막 점에서 이어지도록 같은 값을 한 번 더 넣는다.
  // 예상 범위도 같은 점에서 폭 0으로 시작해서 부채꼴로 퍼지게 한다.
  if (rows.length > 0) {
    const last = rows[rows.length - 1];
    rows[rows.length - 1] = { ...last, forecast: last.actual, band: last.actual == null ? undefined : [last.actual, last.actual] };
  }
  plan.monthly_cash_flows.forEach((flow, index) => {
    const band = bandByMonth.get(flow.month);
    // 정책 지원금 등으로 closing_cash가 다시 계산된 경우에도 범위가 어긋나지 않게 폭만 가져온다.
    const half = band ? (band.high - band.low) / 2 : null;
    rows.push({
      month: flow.month,
      forecast: flow.closing_cash,
      band: half == null ? undefined : [flow.closing_cash - half, flow.closing_cash + half],
      income: flow.income + flow.policy_support,
      spend: flow.predicted_spend,
      eventCost: flow.job_event_cost,
      isCurrent: index === 0,
    });
  });
  return rows;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const row = payload[0].payload;
  const isForecast = row.income !== undefined;
  const title = `${Number(row.month.slice(0, 4))}년 ${Number(row.month.slice(5))}월 말${row.isCurrent ? " (이번 달)" : ""}`;
  const line = { display: "flex", justifyContent: "space-between", gap: 16 } as const;
  return (
    <div className="chart-tooltip" style={{ minWidth: 160 }}>
      <div className="chart-tooltip-sub" style={{ marginBottom: 2 }}>{title}</div>
      {isForecast ? (
        <>
          <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}>{formatMan(row.forecast ?? 0)}</div>
          <div className="chart-tooltip-sub" style={{ marginBottom: 6 }}>예상 잔액</div>
          <div style={{ borderTop: "1px solid #eef2f7", paddingTop: 6 }}>
            <div style={line}><span className="chart-tooltip-sub">수입</span><span>+{formatMan(row.income ?? 0)}</span></div>
            <div style={line}><span className="chart-tooltip-sub">지출</span><span>-{formatMan(row.spend ?? 0)}</span></div>
            {(row.eventCost ?? 0) > 0 && <div style={line}><span className="chart-tooltip-sub">일정 비용</span><span style={{ color: "#c9811f" }}>-{formatMan(row.eventCost ?? 0)}</span></div>}
          </div>
          {row.band && <div className="chart-tooltip-sub" style={{ marginTop: 6 }}>범위 {formatMan(row.band[0])} ~ {formatMan(row.band[1])}</div>}
        </>
      ) : (
        <>
          <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}>{formatMan(row.actual ?? 0)}</div>
          <div className="chart-tooltip-sub">월말 잔액 (가계부 기준)</div>
        </>
      )}
    </div>
  );
}

// 면접·시험 같은 일정 비용이 있는 달은 주황색 큰 점으로 구분한다.
function renderForecastDot(props: { cx?: number; cy?: number; index?: number; payload?: Row }) {
  const { cx, cy, index, payload } = props;
  if (cx == null || cy == null || !payload) {
    return <g key={`dot-${index}`} />;
  }
  const hasEvent = (payload.eventCost ?? 0) > 0;
  return (
    <circle key={`dot-${index}`} cx={cx} cy={cy} r={hasEvent ? 6 : 4} fill={hasEvent ? "#f4b860" : "#fff"}
      stroke={hasEvent ? "#c9811f" : "#2563eb"} strokeWidth={2} />
  );
}

const incomeSourceText: Record<string, string> = {
  ledger: "가계부 최근 3개월 평균 수입",
  blend: "가계부 기록이 아직 적어서 가계부 평균과 설정한 예상수입을 섞은 수입",
  profile: "가계부 기록이 없어서 설정한 월 예상수입",
};

export function BalanceChart({ plan }: { plan: PlanAnalysis }) {
  const rows = buildRows(plan);
  const hasBand = rows.some((row) => row.band);
  const hasActual = rows.some((row) => row.actual !== undefined);
  // y축 범위를 데이터보다 위아래로 넉넉히 넓혀서, 예상 범위(음영)가 상대적으로 얇아 보이게 한다.
  const values = rows.flatMap((row) => [row.actual, row.forecast, ...(row.band ?? [])]).filter((value): value is number => value != null);
  const lowest = Math.min(0, ...values);   // 0원 선은 항상 보이게
  const highest = Math.max(0, ...values);
  const padding = Math.max((highest - lowest) * 0.25, 100000);
  const yDomain: [number, number] | ["auto", "auto"] = values.length > 0 ? [lowest - padding, highest + padding] : ["auto", "auto"];
  return (
    <>
      <div className="chart">
        <ResponsiveContainer>
          <ComposedChart data={rows} margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#d7dee8" />
            <XAxis dataKey="month" interval={0} tickFormatter={(month: string) => `${month.slice(2, 4)}.${month.slice(5)}`} />
            <YAxis domain={yDomain} tickFormatter={(value) => `${Math.round(Number(value) / 10000)}만`} width={54} />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Tooltip content={<ChartTooltip />} />
            {hasBand && <Area type="linear" dataKey="band" stroke="none" fill="#2563eb" fillOpacity={0.12} isAnimationActive={false} connectNulls={false} />}
            <Line type="linear" dataKey="actual" stroke="#2563eb" strokeWidth={3} dot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
            <Line type="linear" dataKey="forecast" stroke="#2563eb" strokeWidth={3} strokeDasharray="6 5" dot={renderForecastDot} isAnimationActive={false} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-legend">
        {hasActual && <span><i className="legend-line" /> 실제 (가계부 기준)</span>}
        <span><i className="legend-line dashed" /> 예측</span>
        {hasBand && <span><i className="legend-band" /> 예상 범위</span>}
        {plan.monthly_cash_flows.some((flow) => flow.job_event_cost > 0) && <span><i className="legend-dot" /> 일정 비용 있는 달</span>}
      </div>
      {plan.expected_monthly_income > 0 && (
        <span className="impact-list-hint" style={{ marginTop: 8 }}>
          {incomeSourceText[plan.income_source] ?? "월 예상수입"} {formatMan(plan.expected_monthly_income)}으로 계산했어요.
          {plan.income_source === "ledger" && " 면접·시험 일정 비용은 해당 월에 반영돼요."}
        </span>
      )}
      {plan.income_volatile && plan.recent_income_min != null && plan.recent_income_max != null && (
        <span className="impact-list-hint">
          최근 3개월 수입이 {formatMan(plan.recent_income_min)}~{formatMan(plan.recent_income_max)}으로 들쭉날쭉해서 예상 범위가 넓어요.
        </span>
      )}
      {plan.income_source !== "ledger" && (
        <span className="impact-list-hint">
          기록이 아직 적어서 예상이 단순해요. 월세·통신비 같은 고정비까지 입력하면 더 정확해지고, 달마다 달라지는 모양으로 보여드려요.
        </span>
      )}
    </>
  );
}
