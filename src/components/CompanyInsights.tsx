import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { request } from "../api";
import type { CompanyAdvice, CompanySuggestion, HiringPosting, HiringSeason } from "../types";
import { SuggestInput } from "./SuggestInput";
import { AnalyzingSteps, stepsDuration } from "./AnalyzingSteps";

type Company = HiringSeason["companies"][number];

const card = { padding: "22px 24px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", marginBottom: "28px" } as const;
const heading = { fontSize: "1em", margin: "0 0 16px" } as const;
const muted = { fontSize: "0.8em", color: "#6b7280" } as const;

/** 그 공고들에서 스킬이 필수/우대로 몇 번 나왔는지 (팀 사용 기술은 요건이 아니라서 뺀다). */
function countSkills(postings: HiringPosting[]) {
  const counts = new Map<string, { required: number; total: number }>();
  for (const posting of postings) {
    for (const skill of new Set([...posting.required_keywords, ...posting.preferred_keywords])) {
      const row = counts.get(skill) ?? { required: 0, total: 0 };
      row.total += 1;
      if (posting.required_keywords.includes(skill)) row.required += 1;
      counts.set(skill, row);
    }
  }
  return counts;
}

const topSkills = (counts: Map<string, { total: number }>, limit: number) =>
  [...counts.entries()].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0])).slice(0, limit).map(([skill]) => skill);

function Timeline({ company }: { company: Company }) {
  const years = [...new Set(company.postings.map((p) => p.posted_date.slice(0, 4)))].sort();
  const byYear = years.map((year) => {
    const postings = company.postings.filter((p) => p.posted_date.startsWith(year));
    return { year, n: postings.length, counts: countSkills(postings) };
  });
  const skills = topSkills(countSkills(company.postings), 8);
  if (skills.length === 0) return <p style={muted}>공고에 적힌 스킬이 없어 흐름을 볼 수 없어요.</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "3px", fontSize: "0.85em" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", fontWeight: 500, color: "#6b7280" }}>스킬</th>
            {byYear.map((y) => <th key={y.year} style={{ fontWeight: 600 }}>{y.year}<div style={{ ...muted, fontWeight: 400 }}>공고 {y.n}건</div></th>)}
          </tr>
        </thead>
        <tbody>
          {skills.map((skill) => (
            <tr key={skill}>
              <td style={{ fontWeight: 600, color: "#1f2937" }}>{skill}</td>
              {byYear.map((y) => {
                const count = y.counts.get(skill)?.total ?? 0;
                const share = count / y.n;
                return (
                  <td key={y.year} style={{ textAlign: "center", padding: "5px", borderRadius: "6px", background: count ? `rgba(37, 99, 235, ${0.18 + share * 0.72})` : "#f3f4f6", color: share > 0.5 ? "#fff" : "#374151" }}>
                    {count ? `${count}/${y.n}` : "–"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ ...muted, margin: "6px 0 0" }}>{years.length < 2 ? "한 해 공고만 있어 변화는 비교할 수 없어요. " : ""}연도별 공고 수가 적어 추세라기보다 "그해 공고에는 이랬다"로 봐 주세요.</p>
    </div>
  );
}

function Evidence({ company }: { company: Company }) {
  const [skill, setSkill] = useState("");
  // 같은 요건으로 다시 올라온 공고는 하나만 보여준다.
  const unique = [...new Map(company.postings.map((p) => [JSON.stringify([p.requirements, p.preferred]), p])).values()];
  const skills = topSkills(countSkills(company.postings), 8);
  const active = skills.includes(skill) ? skill : "";
  const shown = unique.filter((p) => !active || p.required_keywords.includes(active) || p.preferred_keywords.includes(active));
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
        {["", ...skills].map((name) => (
          <button type="button" key={name} className={name === active ? "active" : "secondary"} aria-pressed={name === active} style={{ borderRadius: "999px", fontWeight: 500, fontSize: "0.82em", padding: "4px 12px" }} onClick={() => setSkill(name)}>{name || "전체"}</button>
        ))}
      </div>
      <div style={{ maxHeight: "min(240px, 32vh)", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px", paddingRight: "4px" }}>
        {shown.map((posting) => (
          <article key={posting.source_url || posting.title + posting.posted_date} style={{ background: "#f8fafc", borderRadius: "12px", padding: "12px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
              <strong style={{ fontSize: "0.92em", color: "#111827" }}>{posting.title}</strong>
              <a href={posting.source_url} target="_blank" rel="noreferrer" style={{ fontSize: "0.78em", color: "#2563eb", textDecoration: "none", whiteSpace: "nowrap" }}>원문 ↗</a>
            </div>
            <div style={{ display: "flex", gap: "6px", margin: "5px 0 2px" }}>
              {[posting.posted_date, posting.employment_type].map((text) => <span key={text} style={{ fontSize: "0.74em", color: "#6b7280", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "999px", padding: "1px 8px" }}>{text}</span>)}
            </div>
            {([["필수", posting.requirements, "#dbeafe", "#1d4ed8"], ["우대", posting.preferred, "#e5e7eb", "#4b5563"]] as const).map(([label, lines, background, color]) => lines.length > 0 && (
              <div key={label} style={{ display: "flex", gap: "10px", marginTop: "8px", fontSize: "0.83em", color: "#374151" }}>
                <span style={{ background, color, fontWeight: 700, borderRadius: "6px", padding: "1px 7px", height: "fit-content", whiteSpace: "nowrap" }}>{label}</span>
                <ul style={{ margin: 0, paddingLeft: "16px", lineHeight: 1.65 }}>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
              </div>
            ))}
          </article>
        ))}
      </div>
      <p style={{ ...muted, margin: "8px 0 0" }}>공고 내용을 항목별로 옮긴 것이에요. 정확한 문구는 원문에서 확인해 주세요.</p>
    </div>
  );
}

// 이보다 적은 회사는 비율이 과장돼 보여서 회색으로 두고 "표본 적음"을 붙인다.
const MIN_SAMPLE = 3;
// "비교 중" 줄에 처음 보여줄 회사 수(선택한 회사 포함).
const CHIP_LIMIT = 6;

/** 선택한 회사를 첫 열에 두고 같은 업종 회사와 비교한다. 다른 업종은 체크해야 나온다. */
function Comparison({ selected, companies }: { selected: Company; companies: Company[] }) {
  const [includeOthers, setIncludeOthers] = useState(false);
  const [showAllChips, setShowAllChips] = useState(false);
  const [registered, setRegistered] = useState<CompanySuggestion[]>([]);
  useEffect(() => {
    request<CompanySuggestion[]>("/hiring/companies?q=").then(setRegistered).catch(() => setRegistered([]));
  }, []);

  const rest = companies.filter((c) => c.company !== selected.company);
  const peers = rest.filter((c) => c.industry === selected.industry);
  const outsiders = rest.filter((c) => c.industry !== selected.industry);
  const ordered = [selected, ...peers, ...(includeOthers ? outsiders : [])];
  const columns = ordered.map((c) => ({ company: c, counts: countSkills(c.postings), n: c.postings.length }));
  const skills = topSkills(columns[0].counts, 8);
  // 같은 업종인데 이 직무 공고가 없어 표에 안 나오는 회사
  const missing = registered
    .filter((item) => item.industry === selected.industry && !companies.some((c) => c.company === item.company))
    .map((item) => item.company);

  const chip = { display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 11px", borderRadius: "999px", fontSize: "0.82em", border: "1px solid #e5e7eb", background: "#fff", color: "#374151" } as const;
  const rowLabel = { ...muted, width: "92px", flexShrink: 0, paddingTop: "5px" } as const;
  const chipRow = { display: "flex", flexWrap: "wrap", gap: "6px" } as const;
  const mine = columns[0];
  const others = columns.slice(1);
  // 칩이 너무 길어지지 않게 공고가 많은 순으로 CHIP_LIMIT개만 보여주고 나머지는 "더 보기"로 접는다(표에는 전부 반영).
  const sortedOthers = [...others].sort((a, b) => b.n - a.n);
  const visibleColumns = showAllChips ? [mine, ...sortedOthers] : [mine, ...sortedOthers.slice(0, CHIP_LIMIT - 1)];
  const hiddenCount = showAllChips ? 0 : Math.max(0, columns.length - visibleColumns.length);
  const otherIndustries = [...new Set(outsiders.map((c) => c.industry))].filter(Boolean).slice(0, 5).join(" · ");
  const otherN = others.reduce((sum, c) => sum + c.n, 0);
  const otherShare = (skill: string) => others.reduce((sum, c) => sum + (c.counts.get(skill)?.total ?? 0), 0) / otherN;
  const percentOf = (share: number) => Math.round(share * 100);
  // 선택한 회사에는 없는데 다른 회사 2곳 이상이 상위 스킬로 요구하는 것만, 많은 순으로 8개(공고 3건 미만 회사는 제외).
  const missingSkills = (() => {
    const tally = new Map<string, number>();
    others.filter((c) => c.n >= MIN_SAMPLE).forEach(({ counts }) => {
      topSkills(counts, 10).filter((s) => !mine.counts.has(s)).forEach((s) => tally.set(s, (tally.get(s) ?? 0) + 1));
    });
    return [...tally.entries()].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
  })();

  const controls = (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px 14px", background: "#f8fafc", border: "1px solid #eef2f7", borderRadius: "12px", marginBottom: "14px" }}>
      <div style={{ display: "flex", gap: "8px" }}>
        <span style={rowLabel}>비교 중</span>
        <div style={chipRow}>
          {visibleColumns.map(({ company, n }, index) => (
            <span key={company.company} title={`채용 방식: ${company.recruit}`} style={{ ...chip, ...(index === 0 ? { background: "#2563eb", borderColor: "#2563eb", color: "#fff", fontWeight: 600 } : null) }}>
              {company.company}
              <span style={{ opacity: 0.75, fontSize: "0.92em" }}>{n}건</span>
            </span>
          ))}
          {hiddenCount > 0 && (
            <button type="button" onClick={() => setShowAllChips(true)} style={{ ...chip, cursor: "pointer", color: "#6b7280", borderStyle: "dashed" }}>+ {hiddenCount}곳 더 보기</button>
          )}
          {showAllChips && columns.length > CHIP_LIMIT && (
            <button type="button" onClick={() => setShowAllChips(false)} style={{ ...chip, cursor: "pointer", color: "#6b7280", borderStyle: "dashed" }}>접기</button>
          )}
        </div>
      </div>
      {missing.length > 0 && (
        <div style={{ display: "flex", gap: "8px" }}>
          <span style={rowLabel}>공고 없음</span>
          <span style={{ ...muted, fontSize: "0.82em", paddingTop: "5px" }}>{missing.join(", ")}</span>
        </div>
      )}
      {outsiders.length > 0 && (
        <div style={{ display: "flex", gap: "8px" }}>
          <span style={rowLabel}>다른 업종</span>
          <div style={chipRow}>
            <button type="button" aria-pressed={includeOthers} onClick={() => setIncludeOthers((current) => !current)} title={outsiders.map((c) => c.company).join(" · ")} style={{ ...chip, cursor: "pointer", borderColor: "#93c5fd", color: "#1d4ed8", fontWeight: 600 }}>
              {includeOthers ? "− 빼기" : `+ 다른 업종 ${outsiders.length}곳 함께 보기`}
            </button>
            {!includeOthers && <span style={{ ...muted, fontSize: "0.82em", paddingTop: "5px" }}>{otherIndustries}</span>}
          </div>
        </div>
      )}
    </div>
  );

  if (ordered.length === 1) {
    return <>{controls}<p style={muted}>같은 업종({selected.industry})에 비교할 회사의 공고가 없어요.</p></>;
  }

  return (
    <div>
      {controls}
      <div style={{ ...muted, display: "flex", gap: "16px", marginBottom: "6px" }}>
        {([[selected.company, "#2563eb", mine.n], ["타기업 평균", "#94a3b8", otherN]] as const).map(([label, color, n]) => (
          <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: color }} />{label} · {n}건
          </span>
        ))}
      </div>
      {skills.map((skill) => {
        const a = percentOf((mine.counts.get(skill)?.total ?? 0) / mine.n);
        const b = percentOf(otherShare(skill));
        const dot = (left: number, color: string, size: number) => <span style={{ position: "absolute", left: `${left}%`, top: "50%", width: size, height: size, borderRadius: "50%", background: color, border: "2px solid #fff", transform: "translate(-50%, -50%)", boxSizing: "border-box" }} />;
        return (
          <div key={skill} title={`${skill}: ${selected.company} ${a}% / 타기업 평균 ${b}%`} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "11px 0", borderBottom: "1px solid #f3f4f6", fontSize: "0.88em" }}>
            <span style={{ width: "130px", fontWeight: 600, color: "#1f2937" }}>{skill}</span>
            <div style={{ position: "relative", flex: 1, height: "18px", margin: "0 8px" }}>
              <span style={{ position: "absolute", left: 0, right: 0, top: "8px", height: "2px", background: "#e5e7eb" }} />
              <span style={{ position: "absolute", left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%`, top: "7px", height: "4px", background: a >= b ? "#bfdbfe" : "#e2e8f0" }} />
              {dot(b, "#94a3b8", 14)}
              {dot(a, "#2563eb", 16)}
            </div>
            <span style={{ width: "100px", textAlign: "right", color: "#6b7280" }}><strong style={{ color: "#1d4ed8" }}>{a}%</strong> · {b}%</span>
          </div>
        );
      })}
      {mine.n < MIN_SAMPLE && <p style={{ ...muted, color: "#b45309" }}>{selected.company} 공고가 {mine.n}건뿐이라 참고만 해 주세요.</p>}
      {missingSkills.length > 0 && (
        <div style={{ marginTop: "12px" }}>
          <div style={{ ...muted, marginBottom: "6px" }}>{selected.company}에는 없는데 다른 기업 여러 곳이 요구하는 스킬</div>
          <div style={chipRow}>
            {missingSkills.map(([skill, count]) => <span key={skill} style={chip}>{skill}<span style={{ opacity: 0.7, fontSize: "0.92em" }}>{count}곳</span></span>)}
          </div>
        </div>
      )}
      <p style={{ ...muted, margin: "10px 0 0" }}>점이 오른쪽일수록 그 스킬을 적은 공고의 비율이 높아요. 타기업 평균은 비교 중인 회사들의 공고를 합쳐 계산해요. 수집 공고 기준이며, 개별은 직무별 수시·상시 공고예요.</p>
    </div>
  );
}

/** 접어 두었다가 열 때만 AI를 부른다. */
function Advice({ company, jobFamily }: { company: string; jobFamily: string }) {
  const [open, setOpen] = useState(false);
  const [advice, setAdvice] = useState<CompanyAdvice | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function toggle() {
    setOpen((current) => !current);
    if (advice || status === "loading") return;
    setStatus("loading");
    try {
      const params = new URLSearchParams({ company, jobFamily });
      const result = await request<HiringSeason>(`/hiring/season?${params.toString()}`);
      setAdvice(result.company_advice);
      setStatus(result.company_advice ? "idle" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div style={{ border: "1px solid #dbeafe", borderRadius: "14px", overflow: "hidden", marginBottom: "28px", background: "#fff", boxShadow: "0 4px 14px rgba(37, 99, 235, 0.08)" }}>
      <button type="button" onClick={() => void toggle()} aria-expanded={open} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", padding: "14px 16px", background: "linear-gradient(135deg, #eff6ff, #f5f3ff)", color: "#1e3a8a", border: "none", borderRadius: 0, cursor: "pointer", textAlign: "left" }}>
        <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "10px", background: "#2563eb", color: "#fff", flexShrink: 0 }}><Sparkles size={18} /></span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: "0.98em", fontWeight: 700 }}>{company} {jobFamily} 직무 · 커리어 전략</span>
          <span style={{ display: "block", fontSize: "0.78em", fontWeight: 400, color: "#6b7280" }}>수집 공고를 바탕으로 AI가 맞춤 준비 방향을 제안해요</span>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div style={{ padding: "16px 18px" }}>
          {status === "loading" && <p style={muted}>AI가 {company} 공고를 읽고 정리하는 중이에요...</p>}
          {status === "error" && <p style={{ color: "#dc2626" }}>커리어 전략을 불러오지 못했어요. 닫았다가 다시 열어 주세요.</p>}
          {advice && (
            <>
              <p style={{ margin: "0 0 14px", fontSize: "1.15em", fontWeight: 800, color: "#1e3a8a", lineHeight: 1.5 }}>{advice.headline}</p>
              {([["요즘 트렌드", advice.recent], ["해가 갈수록", advice.change], ["타 기업과 비교", advice.compare]] as const).map(([label, text]) => (
                <div key={label} style={{ marginBottom: "10px" }}>
                  <span style={{ display: "inline-block", fontSize: "0.78em", fontWeight: 700, color: "#1d4ed8", background: "#dbeafe", padding: "2px 8px", borderRadius: "6px" }}>{label}</span>
                  <p style={{ margin: "4px 0 0", fontSize: "0.94em", lineHeight: 1.65, color: "#1f2937" }}>{text}</p>
                </div>
              ))}
              <div style={{ marginTop: "14px", padding: "12px 14px", background: "#eff6ff", borderRadius: "10px" }}>
                <strong style={{ color: "#1e3a8a" }}>지금 준비할 것</strong>
                <ol style={{ margin: "6px 0 0", paddingLeft: "20px", lineHeight: 1.7, fontSize: "0.94em", color: "#1f2937" }}>
                  {advice.prepare.map((item) => <li key={item}>{item}</li>)}
                </ol>
              </div>
              <p style={{ ...muted, margin: "10px 0 0" }}>AI가 수집 공고를 바탕으로 쓴 글이라 틀릴 수 있어요. 위의 표와 공고 근거로 확인해 주세요.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function CompanyInsights({ companies, jobFamily }: { companies: Company[]; jobFamily: string }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const keyword = query.trim().toLowerCase();
  const [ready, setReady] = useState("");  // 단계 표시가 끝난 회사
  useEffect(() => {
    setReady("");
    if (!picked) return;
    let cancelled = false;
    void stepsDuration(3).then(() => { if (!cancelled) setReady(picked); });
    return () => { cancelled = true; };
  }, [picked]);
  const analyzing = picked !== "" && ready !== picked;
  const selected = analyzing ? undefined : companies.find((c) => c.company === picked);
  // 이 직무에 공고가 있는 회사만. "카카오"를 치면 카카오뱅크 같은 계열사도 같이 뜬다.
  const suggestions = companies
    .filter((c) => c.company.toLowerCase().includes(keyword))
    .map((c) => ({ value: c.company, label: c.company, hint: `${c.industry} · ${c.n_postings}건` }));

  return (
    <>
      <div style={card}>
        <h3 style={heading}>기업별 분석</h3>
        <SuggestInput
          label="회사명"
          placeholder="회사명을 입력하고 Enter (예: 네이버, 카카오)"
          value={query}
          suggestions={suggestions}
          emptyText="이 직무의 수집 공고가 없는 회사예요."
          onType={(text) => { setQuery(text); setPicked(""); }}
          onPick={(item) => { setQuery(item.label); setPicked(item.value); }}
        />
        {analyzing ? (
          <AnalyzingSteps key={picked} steps={[`${picked} 공고를 읽는 중`, "연도별 흐름을 정리하는 중", "같은 업종과 비교하는 중"]} />
        ) : selected ? (
          <>
            <h3 style={{ ...heading, marginTop: "12px" }}>{selected.company} 연도별 흐름</h3>
            <Timeline company={selected} />
            <p style={{ ...muted, margin: "6px 0 0" }}>{selected.composition} · 전 직군 신입 공채 {selected.gongchae_months}</p>
          </>
        ) : <p style={{ ...muted, margin: 0 }}>회사를 입력하면 연도별 흐름, 다른 회사와의 비교, JD 인사이트가 나와요.</p>}
      </div>
      {selected && (
        <>
          <div style={card}>
            <h3 style={heading}>{selected.company} vs 같은 업종 · {selected.industry}</h3>
            <Comparison key={selected.company} selected={selected} companies={companies} />
          </div>
          <div style={card}>
            <h3 style={heading}>JD 인사이트 · {selected.company}</h3>
            <Evidence key={selected.company} company={selected} />
          </div>
          <Advice key={selected.company} company={selected.company} jobFamily={jobFamily} />
        </>
      )}
    </>
  );
}
