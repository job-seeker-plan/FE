import React from "react";
import type { CategoryComparison, PlanAnalysis } from "../types";
import { formatMan } from "../utils";
import { Panel } from "./Panel";

function Info({ text }: { text: string }) {
  return <span className="info-dot" title={text} aria-label={text}>i</span>;
}

function signedMan(value: number) {
  return `${value >= 0 ? "+" : "-"}${formatMan(Math.abs(value))}`;
}

/** 다음 달 예상지출 설명 카드: 큰 숫자 3개 -> 왼쪽 "내 지출, 평소와 뭐가 달라요?" / 오른쪽 "AI가 본 이유". */
export function SpendExplanation({ plan }: { plan: PlanAnalysis }) {
  if (plan.category_comparison.length === 0 && plan.spending_impacts.length === 0) {
    // 설명할 근거가 없는 경우: 기록이 아예 없거나, 막 쓰기 시작해서 비교할 "평소"가 아직 없는 경우.
    return (
      <Panel title="다음 달 예상지출">
        {plan.predicted_next_spend > 0 ? (
          <div className="explain-stats">
            <div className="explain-stat">
              <span>다음 달 예상지출 (지금까지 쓴 속도 기준)</span>
              <strong className="big">{formatMan(plan.predicted_next_spend)}</strong>
            </div>
            <p className="explain-muted" style={{ gridColumn: "span 2", alignSelf: "center", margin: 0, color: "#64748b", fontSize: 14 }}>
              가계부를 쓰기 시작한 지 얼마 안 돼서, 이번 달에 쓴 금액을 한 달치로 환산해 예상했어요.
              기록이 3개월 쌓이면 "평소와 뭐가 달라졌는지"와 AI가 본 이유를 보여드려요.
            </p>
          </div>
        ) : (
          <p className="explain-muted" style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
            아직 가계부 기록이 없어서 예상지출을 계산할 수 없어요. 지출을 입력하면 다음 달 예상이 시작돼요.
          </p>
        )}
      </Panel>
    );
  }
  const baseline = plan.personal_baseline_spend;
  const impactSum = plan.spending_impacts.reduce((sum, impact) => sum + (impact.direction === "increase" ? 1 : -1) * Math.abs(impact.impact_won), 0);
  const others = baseline == null ? 0 : plan.predicted_next_spend - baseline - impactSum;
  const diff = plan.predicted_next_spend - plan.recent_average_spend;
  const diffRate = plan.recent_average_spend > 0 ? (diff / plan.recent_average_spend) * 100 : 0;
  const incomeGap = plan.predicted_next_spend - plan.expected_monthly_income; // +면 지출이 수입보다 큼
  const hasIncome = plan.expected_monthly_income > 0;

  const changed = plan.category_comparison
    .filter((row) => row.status !== "flat")
    .sort((a, b) => Math.abs(b.current_won - b.average_won) - Math.abs(a.current_won - a.average_won));
  const flat = plan.category_comparison.filter((row) => row.status === "flat");
  // 막대는 변화가 있는 항목끼리의 최댓값 기준(고정비처럼 큰 항목이 섞이면 차이가 안 보여서).
  const maxValue = Math.max(1, ...changed.map((row) => Math.max(row.average_won, row.current_won)));

  return (
    <Panel title="다음 달 예상지출은 이렇게 봤어요">
      <div className="explain-stats">
        <div className="explain-stat">
          <span>다음 달 예상지출</span>
          <strong className="big">{formatMan(plan.predicted_next_spend)}</strong>
        </div>
        <div className="explain-stat">
          <span>최근 3개월 평균</span>
          <strong>{formatMan(plan.recent_average_spend)}</strong>
          <small>평균 대비 {diffRate >= 0 ? "+" : ""}{diffRate.toFixed(1)}%</small>
        </div>
        {hasIncome && (
          <div className="explain-stat">
            <span>월 예상수입 대비</span>
            <strong className={incomeGap > 0 ? "tone-up" : "tone-down"}>{incomeGap > 0 ? "+" : "-"}{formatMan(Math.abs(incomeGap))}</strong>
            <small>{incomeGap > 0 ? `지출이 수입(${formatMan(plan.expected_monthly_income)})보다 많아요` : `지출이 수입(${formatMan(plan.expected_monthly_income)})보다 적어요`}</small>
          </div>
        )}
      </div>

      {plan.big_spends.length > 0 && (
        <div className="big-spends">
          <span className="big-spends-label">이번 달 큰 지출</span>
          {plan.big_spends.map((spend, index) => (
            <span className="big-spend-chip" key={`${spend.date}-${index}`}>{spend.label} <b>{formatMan(spend.amount)}</b></span>
          ))}
        </div>
      )}

      <div className="spend-explain-grid">
        {plan.category_comparison.length > 0 && (
          <div className="explain-col">
            <h3 className="explain-title">
              내 지출, 평소와 뭐가 달라요?
              <Info text={plan.current_month_estimated
                ? "가계부에 입력한 숫자 기준이에요. 이번 달은 아직 끝나지 않아서 남은 날짜의 식비·교통비는 내 평소 하루 평균으로 채워 계산했어요."
                : "가계부에 입력한 숫자 기준이에요. 최근 평균과 이번 달을 비교해요."} />
            </h3>
            {changed.length === 0 && <p className="explain-muted">평소와 크게 다른 지출이 없어요.</p>}
            {changed.map((row: CategoryComparison) => {
              const delta = row.current_won - row.average_won;
              const tone = row.status === "down" ? "down" : "up";
              return (
                <div className="cmp-item" key={row.category}>
                  <div className="cmp-head">
                    <span className="cmp-label">{row.label}</span>
                    <span className={`cmp-chip ${tone}`}>{row.status === "new" ? "새로 생김" : `${delta >= 0 ? "▲" : "▼"} ${signedMan(delta)}`}</span>
                  </div>
                  <div className="cmp-track">
                    <div className={`cmp-fill ${tone}`} style={{ width: `${(row.current_won / maxValue) * 100}%` }} />
                    <div className="cmp-avg" style={{ left: `${(row.average_won / maxValue) * 100}%` }} />
                  </div>
                  <div className="cmp-sub">
                    평소 {formatMan(row.average_won)} → <b>이번 달 {formatMan(row.current_won)}</b>
                    {row.status !== "down" && row.highlights.length > 0 && ` · ${row.highlights[0].label} ${formatMan(row.highlights[0].amount)}`}
                  </div>
                </div>
              );
            })}
            {flat.length > 0 && (
              <p className="explain-muted">큰 변화 없음 · {flat.map((row) => `${row.label} ${formatMan(row.current_won)}`).join(" · ")}</p>
            )}
          </div>
        )}

        {plan.spending_impacts.length > 0 && (
          <div className="explain-col">
            <h3 className="explain-title">
              AI가 본 이유
              <Info text="AI가 학습한 패턴으로 내 최근 상태의 예상 지출을 먼저 구한 뒤, 이번 달 상황이 그 예상을 얼마나 바꿨는지 계산한 값(SHAP 기여도)이에요. 모델이 반응한 정도이며 실제 원인을 뜻하지는 않아요." />
            </h3>
            {baseline != null && (
              <div className="why-row muted">
                <span>내 평소 패턴 기준</span>
                <span>{formatMan(baseline)}</span>
              </div>
            )}
            {plan.spending_impacts.map((impact) => (
              <div className="why-row" key={impact.feature}>
                <span>{impact.description}</span>
                <strong className={impact.direction === "increase" ? "tone-up" : "tone-down"}>
                  {signedMan(impact.direction === "increase" ? Math.abs(impact.impact_won) : -Math.abs(impact.impact_won))}
                </strong>
              </div>
            ))}
            {baseline != null && Math.abs(others) >= 5_000 && (
              <div className="why-row muted">
                <span>그 외 항목</span>
                <span>{signedMan(others)}</span>
              </div>
            )}
            <div className="why-row total">
              <span>다음 달 예상</span>
              <strong>{formatMan(plan.predicted_next_spend)}</strong>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
