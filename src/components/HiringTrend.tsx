import { useEffect, useRef, useState } from "react";
import { request } from "../api";
import { hiringJobCategories } from "../constants";
import type { CompanySuggestion, HiringSeason, SkillRow } from "../types";
import { CompanyInsights } from "./CompanyInsights";
import { Panel } from "./Panel";
import { AnalyzingSteps, stepsDuration } from "./AnalyzingSteps";
import { SuggestInput, type Suggestion } from "./SuggestInput";

// 필수=진한색, 우대=연한색, 팀 사용 기술(요건 아님)=회색. 색만으로 구분하지 않도록 건수를 항상 같이 적는다.
const REQUIRED = "#2563eb";
const PREFERRED = "#93c5fd";
const STACK = "#cbd5e1";
// 이보다 적으면 비율(도넛·막대)이 의미가 없어 건수만 보여준다.
const MIN_FOR_RATIO = 3;

const card = { padding: "22px 24px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", marginBottom: "28px" } as const;
const heading = { fontSize: "1em", margin: "0 0 16px" } as const;
const muted = { fontSize: "0.8em", color: "#6b7280" } as const;

// 직무 입력창에서 함께 찾아 주는 말들. 보여주는 직무는 늘 수집 분류 안에서만 고른다.
const searchWords: Record<string, string> = {
  "데이터분석가": "데이터 분석 시각화 대시보드 SQL 태블로 BI 애널리스트 DA",
  "데이터엔지니어": "데이터 엔지니어링 파이프라인 ETL 웨어하우스 마트 DE",
  "데이터사이언티스트": "데이터 사이언스 모델링 예측 추천 DS",
  "AI/ML연구원": "인공지능 머신러닝 딥러닝 연구 LLM 비전",
  "AI/ML엔지니어": "인공지능 머신러닝 딥러닝 모델 서빙 LLM",
  "MLOps엔지니어": "머신러닝 운영 배포 인프라",
  "AI서비스개발자": "생성형 AI 에이전트 프롬프트 RAG",
  "백엔드개발자": "서버 backend Java Kotlin",
  "프론트엔드개발자": "웹 frontend React",
  "앱개발자": "모바일 안드로이드 android iOS",
  "웹기획": "UX 서비스기획 화면기획",
  "PL·PM·PO": "프로덕트 매니저 서비스기획 PM PO 기획자",
  "마케팅기획": "콘텐츠 SNS 마케터",
  "퍼포먼스마케터": "광고 그로스 마케터",
  "브랜드마케터": "브랜딩 카피 마케터",
  "CRM마케터": "고객관리 메시지 마케터",
  "전략·리서치": "시장조사 리서치 전략기획",
  "사업기획": "사업개발 제휴 BD",
  "UX/UI디자이너": "프로덕트 디자이너 피그마 디자인",
  "콘텐츠·브랜드디자이너": "그래픽 영상 편집 일러스트 디자인",
  "서비스운영": "운영 CS 어시스턴트",
  "MD": "상품기획 커머스 이커머스",
  "인사·채용": "HR 리크루팅",
  "총무·법무": "법무 총무 비서",
  "재무·회계·구매": "재무 회계 구매 정산"
};

type JobOption = Suggestion;

/** 입력한 말이 이름·대분류·관련 검색어에 들어 있는 세부 직무. 공고가 없는 직무는 뺀다. */
function findJobs(query: string, available: Set<string> | null): JobOption[] {
  const keyword = query.replace(/\s+/g, "").toLowerCase();
  const matches = (text: string) => !keyword || text.replace(/\s+/g, "").toLowerCase().includes(keyword);
  const options: JobOption[] = [];
  for (const [category, roles] of Object.entries(hiringJobCategories)) {
    const withPostings = roles.filter((role) => available === null || available.has(role));
    if (withPostings.length === 0) continue;
    const found = matches(category) ? withPostings : withPostings.filter((role) => matches(role) || searchWords[role]?.split(" ").some(matches));
    if (found.length === 0) continue;
    options.push(...found.map((role) => ({ value: role, label: role, hint: category })));
  }
  return options;
}

const percent = (count: number, total: number) => Math.round((count / total) * 100);

function Donut({ row, total }: { row: SkillRow; total: number }) {
  const mentioned = row.required + row.preferred + row.stack;
  const circumference = 2 * Math.PI * 30;
  return (
    <figure style={{ margin: 0, textAlign: "center", minWidth: "110px" }} title={`${row.skill}: 필수 ${row.required}건, 우대 ${row.preferred}건, 팀 사용 ${row.stack}건`}>
      <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${row.skill} ${percent(mentioned, total)}%`}>
        <circle cx="42" cy="42" r="30" fill="none" stroke="#e5e7eb" strokeWidth="10" />
        <circle cx="42" cy="42" r="30" fill="none" stroke={REQUIRED} strokeWidth="10" strokeDasharray={`${(mentioned / total) * circumference} ${circumference}`} transform="rotate(-90 42 42)" />
        <text x="42" y="47" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f2937">{percent(mentioned, total)}%</text>
      </svg>
      <figcaption>
        <div style={{ fontWeight: 600, fontSize: "0.88em", color: "#1f2937" }}>{row.skill}</div>
        <div style={muted}>{total}건 중 {mentioned}건</div>
      </figcaption>
    </figure>
  );
}

function StackedBar({ row, total }: { row: SkillRow; total: number }) {
  return (
    <div style={{ display: "flex", gap: "2px", height: "12px", flex: 1, background: "#f3f4f6", borderRadius: "4px", overflow: "hidden" }} title={`필수 ${row.required}건, 우대 ${row.preferred}건, 팀 사용 ${row.stack}건 / 공고 ${total}건`}>
      {row.required > 0 && <span style={{ width: `${(row.required / total) * 100}%`, background: REQUIRED }} />}
      {row.preferred > 0 && <span style={{ width: `${(row.preferred / total) * 100}%`, background: PREFERRED }} />}
      {row.stack > 0 && <span style={{ width: `${(row.stack / total) * 100}%`, background: STACK }} />}
    </div>
  );
}

function countLabel(row: SkillRow) {
  const parts = [row.required ? `필수 ${row.required}` : "", row.preferred ? `우대 ${row.preferred}` : "", row.stack ? `사용 ${row.stack}` : ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : "언급 없음";
}

function Legend() {
  return (
    <div style={{ ...muted, display: "flex", gap: "12px", marginBottom: "8px" }}>
      {[["필수", REQUIRED], ["우대", PREFERRED], ["팀 사용 기술 (요건 아님)", STACK]].map(([label, color]) => (
        <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: color }} />{label}
        </span>
      ))}
    </div>
  );
}

export function HiringTrend() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<HiringSeason | null>(null);
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);  // 연달아 누르면 마지막 요청만 반영한다
  const [error, setError] = useState<string | null>(null);
  const [availableRoles, setAvailableRoles] = useState<Set<string> | null>(null);

  // 수집된 공고가 없는 직무는 추천하지 않는다. 못 불러오면 아무것도 빼지 않는다.
  useEffect(() => {
    request<CompanySuggestion[]>("/hiring/companies?q=")
      .then((companies) => setAvailableRoles(new Set(companies.flatMap((item) => item.available_roles ?? []))))
      .catch(() => setAvailableRoles(null));
  }, []);

  const options = findJobs(query, availableRoles);
  const categories = Object.entries(hiringJobCategories)
    .filter(([, roles]) => availableRoles === null || roles.some((role) => availableRoles.has(role)))
    .map(([category]) => category);

  /** 세부 직무 이름을 그대로 치면 그 직무, 그 밖에는(직군 이름·관련어) 상위 직군으로 검색한다. */
  function resolveEnter(typed: string): Suggestion | undefined {
    const keyword = typed.replace(/\s+/g, "").toLowerCase();
    const exactRole = options.find((item) => item.value.replace(/\s+/g, "").toLowerCase() === keyword);
    if (exactRole) return exactRole;
    const category = categories.find((name) => name.toLowerCase() === keyword) ?? options[0]?.hint;
    return category ? { value: category, label: category, hint: "" } : undefined;
  }

  async function lookup(job: Suggestion) {
    const turn = ++latest.current;
    setQuery(job.label);
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const params = new URLSearchParams({ company: "전체", jobFamily: job.value });
      const [season] = await Promise.all([request<HiringSeason>(`/hiring/season?${params.toString()}`), stepsDuration(3)]);
      if (turn === latest.current) setResult(season);
    } catch (nextError) {
      if (turn === latest.current) setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      if (turn === latest.current) setLoading(false);
    }
  }

  const total = result?.n_postings_analyzed ?? 0;
  const showRatio = total >= MIN_FOR_RATIO;

  return (
    <Panel title="직무 트렌드 분석">
      <div className="jobs-filter-header">
        <div>
          <span className="eyebrow">JOB TREND</span>
          <h2>변화하는 직무 트렌드를 한눈에 확인해보세요</h2>
          <p style={{ ...muted, margin: "4px 0 0" }}>직무를 고르면 요구 스킬이 보이고, 같은 업종 기업끼리 비교할 수도 있어요.</p>
        </div>
      </div>
      <SuggestInput
        width={720}
        resolveEnter={resolveEnter}
        label="직무"
        placeholder="직무를 입력하고 Enter (예: 데이터, 백엔드, 마케터)"
        value={query}
        suggestions={options}
        emptyText="해당하는 직무의 수집 공고가 없어요."
        onType={setQuery}
        onPick={(job) => void lookup(job)}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "8px" }}>
        {categories.map((category) => {
          const active = result?.job_family === category;
          return <button type="button" key={category} className={active ? "active" : "secondary"} aria-pressed={active} style={{ borderRadius: "999px", fontWeight: 500, padding: "6px 14px" }} onClick={() => void lookup({ value: category, label: category, hint: "" })}>{category}</button>;
        })}
      </div>
      {loading && <AnalyzingSteps key={query} steps={[`${query} 공고를 모으는 중`, "필수·우대 스킬을 세는 중", "회사별로 비교하는 중"]} />}
      {error && <p style={{ color: "#dc2626" }}>{error}</p>}
      {result && (
        <div style={{ marginTop: "28px", padding: "28px 30px", background: "linear-gradient(135deg, #eff6ff, #f5f3ff)", border: "1px solid #dbeafe", borderRadius: "14px" }}>
          <div style={{ marginBottom: "14px" }}>
            <strong style={{ fontSize: "1.15em", color: "#1e3a8a" }}>{result.job_family}</strong>
            {total > 0 && <span style={{ ...muted, marginLeft: "8px" }}>수집 공고 {total}건 ({result.composition})</span>}
          </div>

          {total === 0 && <p style={{ margin: 0 }}>{result.basis}</p>}

          {total > 0 && (
            <>
              {showRatio && (
                <div style={card}>
                  <h3 style={heading}>가장 많이 언급된 스킬</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-around", gap: "12px" }}>
                    {result.skills.slice(0, 3).map((row) => <Donut key={row.skill} row={row} total={total} />)}
                  </div>
                </div>
              )}

              <div style={card}>
                <h3 style={heading}>요구 스킬</h3>
                <Legend />
                {!showRatio && <p style={muted}>공고가 {total}건뿐이라 참고만 해 주세요.</p>}
                {result.skills.map((row) => (
                  <div key={row.skill} style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px", fontSize: "0.88em" }}>
                    <span style={{ width: "130px", fontWeight: 600, color: "#1f2937" }}>{row.skill}</span>
                    <StackedBar row={row} total={total} />
                    <span style={{ ...muted, width: "96px" }}>{countLabel(row)}</span>
                  </div>
                ))}
              </div>

              <CompanyInsights key={result.job_family} companies={result.companies} jobFamily={result.job_family} />
            </>
          )}

          <p style={{ fontSize: "0.78em", color: "#9ca3af", margin: "0 0 10px" }}>{result.caveat}</p>
        </div>
      )}
    </Panel>
  );
}
