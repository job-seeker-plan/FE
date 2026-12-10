import { useEffect, useState } from "react";
import { request } from "../api";
import type { CompanyAdvice, CompanySuggestion, HiringPosting, HiringSeason } from "../types";
import { SuggestInput } from "./SuggestInput";

type Company = HiringSeason["companies"][number];

const card = { padding: "12px 14px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", marginBottom: "16px" } as const;
const heading = { fontSize: "0.95em", margin: "0 0 8px" } as const;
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
      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginBottom: "8px" }}>
        {["", ...skills].map((name) => <button type="button" key={name} className={name === active ? "active" : "secondary"} aria-pressed={name === active} onClick={() => setSkill(name)}>{name || "전체"}</button>)}
      </div>
      <div style={{ maxHeight: "360px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px" }}>
        {shown.map((posting) => (
          <div key={posting.source_url || posting.title + posting.posted_date} style={{ border: "1px solid #e5e7eb", borderRadius: "8px", padding: "9px 12px" }}>
            <div style={{ fontSize: "0.88em", fontWeight: 600, color: "#1f2937" }}>{posting.title}</div>
            <div style={muted}>{posting.posted_date} · {posting.employment_type} · <a href={posting.source_url} target="_blank" rel="noreferrer">원문</a></div>
            {([["필수", posting.requirements], ["우대", posting.preferred]] as const).map(([label, lines]) => lines.length > 0 && (
              <div key={label} style={{ marginTop: "5px", fontSize: "0.84em", color: "#374151" }}>
                <strong>{label}</strong>
                <ul style={{ margin: "2px 0 0", paddingLeft: "18px" }}>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p style={{ ...muted, margin: "6px 0 0" }}>공고 내용을 항목별로 요약해 옮긴 것이에요. 정확한 문구는 원문에서 확인해 주세요.</p>
    </div>
  );
}

// 이보다 적은 회사는 비율이 과장돼 보여서 회색으로 두고 "표본 적음"을 붙인다.
const MIN_SAMPLE = 3;

/** 선택한 회사를 첫 열에 두고 같은 업종 회사와 비교한다. 다른 업종은 체크해야 나온다. */
function Comparison({ selected, companies }: { selected: Company; companies: Company[] }) {
  const [includeOthers, setIncludeOthers] = useState(false);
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

  const controls = (
    <>
      {outsiders.length > 0 && (
        <label style={{ ...muted, display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "8px", cursor: "pointer" }}>
          <input type="checkbox" checked={includeOthers} onChange={(event) => setIncludeOthers(event.target.checked)} />
          다른 업종도 보기 ({outsiders.map((c) => c.company).join(", ")})
        </label>
      )}
      {missing.length > 0 && <p style={{ ...muted, margin: "0 0 6px" }}>같은 업종 중 이 직무 수집 공고가 없는 회사: {missing.join(", ")}</p>}
    </>
  );
  if (ordered.length === 1) {
    return <>{controls}<p style={muted}>같은 업종({selected.industry})에 비교할 회사의 공고가 없어요.</p></>;
  }
  return (
    <div style={{ overflowX: "auto" }}>
      {controls}
      <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "3px", fontSize: "0.85em" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", fontWeight: 500, color: "#6b7280" }}>스킬</th>
            {columns.map(({ company, n }, index) => (
              <th key={company.company} style={{ fontWeight: 700, color: index === 0 ? "#1d4ed8" : "#374151" }}>
                {company.company}
                <div style={{ ...muted, fontWeight: 400 }}>{company.composition.split(" · ").slice(0, -1).join(" · ")}</div>
                {n < MIN_SAMPLE && <div style={{ fontSize: "0.75em", color: "#b45309", fontWeight: 600 }}>표본 적음</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={muted}>채용 방식</td>
            {columns.map(({ company }) => <td key={company.company} style={{ ...muted, textAlign: "center", padding: "5px" }}>{company.recruit}</td>)}
          </tr>
          {skills.map((skill) => (
            <tr key={skill}>
              <td style={{ fontWeight: 600, color: "#1f2937" }}>{skill}</td>
              {columns.map(({ company, counts, n }) => {
                const count = counts.get(skill)?.total ?? 0;
                const share = count / n;
                return (
                  <td key={company.company} title={`필수 ${counts.get(skill)?.required ?? 0}건 / 필수+우대 ${count}건`} style={{ textAlign: "center", padding: "5px", borderRadius: "6px", background: !count ? "#f3f4f6" : n < MIN_SAMPLE ? "#e5e7eb" : `rgba(37, 99, 235, ${0.18 + share * 0.72})`, color: n >= MIN_SAMPLE && share > 0.5 ? "#fff" : "#374151" }}>
                    {count ? `${count}/${n}` : "–"}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td style={{ ...muted, verticalAlign: "top" }}>{selected.company}에는 없는<br />그 회사 스킬</td>
            {columns.map(({ company, counts }, index) => (
              <td key={company.company} style={{ ...muted, textAlign: "center", verticalAlign: "top", padding: "5px" }}>
                {index === 0 ? "" : topSkills(counts, 20).filter((s) => !columns[0].counts.has(s)).slice(0, 3).join(", ") || "–"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p style={{ ...muted, margin: "6px 0 0" }}>칸은 "그 스킬을 필수·우대로 적은 공고 / 수집 공고"예요. 3건 미만인 회사는 회색이니 참고만 해 주세요. 채용 방식은 수집 공고 기준이며, 개별은 직무별 수시·상시 공고예요.</p>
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
    <div style={{ border: "2px solid #2563eb", borderRadius: "12px", overflow: "hidden", marginBottom: "16px", background: "#fff" }}>
      <button type="button" onClick={() => void toggle()} aria-expanded={open} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: "14px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: 0, cursor: "pointer", fontSize: "1em", fontWeight: 700 }}>
        <span>{company} {jobFamily} 준비 조언</span>
        <span>{open ? "접기 ▲" : "열기 ▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "16px 18px" }}>
          {status === "loading" && <p style={muted}>AI가 {company} 공고를 읽고 정리하는 중이에요...</p>}
          {status === "error" && <p style={{ color: "#dc2626" }}>조언을 불러오지 못했어요. 닫았다가 다시 열어 주세요.</p>}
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
  const selected = companies.find((c) => c.company === picked);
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
        {selected ? (
          <>
            <h3 style={{ ...heading, marginTop: "12px" }}>{selected.company} 연도별 흐름</h3>
            <Timeline company={selected} />
            <p style={{ ...muted, margin: "6px 0 0" }}>{selected.composition} · 전 직군 신입 공채 {selected.gongchae_months}</p>
          </>
        ) : <p style={{ ...muted, margin: 0 }}>회사를 입력하면 연도별 흐름, 다른 회사와의 비교, 공고 근거가 나와요.</p>}
      </div>
      {selected && (
        <>
          <div style={card}>
            <h3 style={heading}>{selected.company} vs 같은 업종 · {selected.industry}</h3>
            <Comparison key={selected.company} selected={selected} companies={companies} />
          </div>
          <div style={card}>
            <h3 style={heading}>공고 근거 · {selected.company}</h3>
            <Evidence key={selected.company} company={selected} />
          </div>
          <Advice key={selected.company} company={selected.company} jobFamily={jobFamily} />
        </>
      )}
    </>
  );
}
