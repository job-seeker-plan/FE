import { useState } from "react";
import { CalendarCheck, CalendarPlus, RotateCcw, Search } from "lucide-react";
import type { JobEvent, JobFilter, LinkareerRecruitment, LinkareerRecruitmentResult } from "../types";
import { employmentTypes, jobCategoryTree } from "../constants";
import { HiringTrend } from "../components/HiringTrend";
import { Panel } from "../components/Panel";
import { Select } from "../components/Select";
import { request } from "../api";
import { pageNumbers } from "../utils";

const emptyFilter: JobFilter = {
  keyword: "", jobMajorCategory: "", regions: [], employmentType: "any", experience: "any", deadlineWithinDays: "any"
};

const linkareerJobCategory: Record<string, string> = {
  "기획·전략": "100001",
  "마케팅·홍보": "100002",
  "영업": "100005",
  "IT·개발·데이터": "100003",
  "디자인": "100004",
  "경영·사무": "100001",
  "생산·제조": "100006"
};

const linkareerRegion: Record<string, string> = {
  "서울": "2", "부산": "3", "대구": "4", "인천": "5", "광주": "6", "대전": "7", "울산": "8", "경기": "9", "강원": "10",
  "충청": "11", "전라": "25", "경상": "26", "제주": "27", "세종": "28", "해외": "29"
};

const jobRegionOptions = [
  "서울", "부산", "대구", "인천", "광주", "대전", "울산", "경기", "강원", "충청", "전라", "경상", "제주", "세종", "해외"
];

export function JobsView({ addedJobEventIds, onJobEventAdded }: { addedJobEventIds: Set<string>; onJobEventAdded: (event: JobEvent) => void }) {
  const [filter, setFilter] = useState<JobFilter>(emptyFilter);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [result, setResult] = useState<LinkareerRecruitmentResult | null>(null);
  const [addingJobId, setAddingJobId] = useState<string | null>(null);
  const [jobEventError, setJobEventError] = useState<string | null>(null);

  function updateFilter<K extends keyof JobFilter>(key: K, value: JobFilter[K]) {
    setFilter((current) => ({ ...current, [key]: value }));
  }
  function reset() {
    setFilter(emptyFilter);
    setSearched(false);
    setSearchError(null);
    setResult(null);
  }

  const visibleJobs = result?.jobs.filter((job) => {
    const searchable = [job.title, job.company, ...job.categories, ...job.locations, job.employment_type].join(" ").toLowerCase();
    const experienceMatches = filter.experience === "any"
      || (filter.experience === "entry" && searchable.includes("신입"))
      || (filter.experience === "experienced" && searchable.includes("경력"))
      || (filter.experience === "intern" && searchable.includes("인턴"))
      || (filter.experience === "contract" && searchable.includes("계약"));
    const deadline = /^\d{4}-\d{2}-\d{2}$/.test(job.deadline) ? new Date(`${job.deadline}T23:59:59`) : null;
    const daysUntilDeadline = deadline ? Math.ceil((deadline.getTime() - Date.now()) / 86_400_000) : null;
    const deadlineMatches = filter.deadlineWithinDays === "any"
      || (daysUntilDeadline !== null && daysUntilDeadline >= 0 && daysUntilDeadline <= Number(filter.deadlineWithinDays));
    return experienceMatches && deadlineMatches;
  }) ?? [];

  // 채용공고를 캘린더의 "서류 마감" 일정으로 추가한다. memo에 "job:<공고id>"를
  // 남겨 중복 추가를 막고(addedJobEventIds), 성공하면 부모(main.tsx)의 전역
  // events 상태에도 반영해 캘린더/일정 목록이 바로 갱신되도록 한다.
  async function addJobToSchedule(job: LinkareerRecruitment) {
    if (addedJobEventIds.has(job.id) || addingJobId === job.id) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(job.deadline)) {
      setJobEventError("마감일이 명확하지 않아 자동으로 일정을 추가할 수 없어요. 공고 원문에서 마감일을 확인해 주세요.");
      return;
    }
    setJobEventError(null);
    setAddingJobId(job.id);
    try {
      const savedEvent = await request<JobEvent>("/events", {
        method: "POST",
        body: JSON.stringify({
          title: `${job.company} · ${job.title}`,
          event_type: "document_deadline",
          event_date: job.deadline,
          expected_cost: 0,
          memo: `job:${job.id}`
        })
      });
      onJobEventAdded(savedEvent);
    } catch {
      setJobEventError("일정을 추가하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setAddingJobId(null);
    }
  }

  async function searchJobs(page = 1) {
    try {
      setSearching(true);
      setSearchError(null);
      setSearched(true);
      setResult(await request<LinkareerRecruitmentResult>("/jobs/search", {
        method: "POST",
        body: JSON.stringify({
          keyword: filter.keyword,
          category_id: linkareerJobCategory[filter.jobMajorCategory] || null,
          region_id: linkareerRegion[filter.regions[0] ?? ""] || null,
          job_type: filter.employmentType === "any" ? null : filter.employmentType,
          page,
          region_name: filter.regions[0] ?? null,
          experience: filter.experience === "any" ? null : filter.experience,
          deadline_within_days: filter.deadlineWithinDays === "any" ? null : Number(filter.deadlineWithinDays)
        })
      }));
    } catch {
      setResult(null);
      setSearchError("채용공고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSearching(false);
    }
  }

  const totalPages = result ? Math.ceil(result.total_count / result.page_size) : 0;
  const resultPageNumbers = result ? pageNumbers(result.page, totalPages) : [];
  const rangeStart = result ? (result.page - 1) * result.page_size + 1 : 0;
  const rangeEnd = result ? rangeStart + result.jobs.length - 1 : 0;

  return (
    <section className="jobs-page">
      <Panel title="채용공고 찾기">
        <div className="jobs-filter-header">
          <div><span className="eyebrow">JOB SEARCH</span><h2>원하는 조건의 공고를 찾아보세요</h2></div>
          <button className="secondary" type="button" onClick={reset}><RotateCcw size={15} />초기화</button>
        </div>
        <div className="job-primary-filters">
          <label className="job-primary-field"><span>검색어</span><input placeholder="예: 백엔드, 마케팅, 인턴" value={filter.keyword} onChange={(event) => updateFilter("keyword", event.target.value)} /></label>
          <label className="job-primary-field"><span>지역</span><Select value={filter.regions[0] ?? ""} onChange={(value) => updateFilter("regions", value ? [value] : [])} options={[{ value: "", label: "전체 지역" }, ...jobRegionOptions.map((region) => ({ value: region, label: region }))]} /></label>
          <label className="job-primary-field"><span>직무</span><Select value={filter.jobMajorCategory} onChange={(value) => updateFilter("jobMajorCategory", value)} options={[{ value: "", label: "전체 직무" }, ...Object.keys(jobCategoryTree).map((category) => ({ value: category, label: category }))]} /></label>
        </div>
        <div className="job-filter-row">
          <label><span>고용 형태</span><Select value={filter.employmentType} onChange={(value) => updateFilter("employmentType", value)} options={employmentTypes} /></label>
          <label><span>경력 조건</span><Select value={filter.experience} onChange={(value) => updateFilter("experience", value as JobFilter["experience"])} options={[{ value: "any", label: "전체 경력" }, { value: "entry", label: "신입 가능" }, { value: "experienced", label: "경력직" }, { value: "intern", label: "인턴" }, { value: "contract", label: "계약직" }]} /></label>
          <label><span>마감 조건</span><Select value={filter.deadlineWithinDays} onChange={(value) => updateFilter("deadlineWithinDays", value as JobFilter["deadlineWithinDays"])} options={[{ value: "any", label: "전체 마감" }, { value: "7", label: "7일 이내 마감" }, { value: "30", label: "30일 이내 마감" }]} /></label>
        </div>
        <button className="job-search-button" type="button" disabled={searching} onClick={() => void searchJobs()}><Search size={17} />{searching ? "채용공고를 불러오는 중" : "조건에 맞는 공고 검색"}</button>
      </Panel>
      <Panel title="검색 결과">
        {searchError && <p className="jobs-search-error">{searchError}</p>}
        {jobEventError && <p className="jobs-search-error">{jobEventError}</p>}
        {!searchError && result && visibleJobs.length > 0 && <div className="job-result-list">
          <p className="jobs-result-note">공개 채용공고 {result.total_count.toLocaleString()}건 중 {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()}번째 · 현재 페이지 필터 결과 {visibleJobs.length}건{result.cached ? " · 최근 검색 결과" : ""}</p>
          {visibleJobs.map((job) => <article className="job-result-card" key={job.id}>
            <div><strong>{job.title}</strong><span>{job.company}</span></div>
            <div className="job-result-meta"><span>{job.locations.join(" · ") || "근무지 원문 확인"}</span><span>{job.categories.join(" · ") || job.employment_type}</span><span>{job.employment_type} · {job.deadline}</span></div>
            <button
              type="button"
              className="secondary icon-button-text"
              disabled={addedJobEventIds.has(job.id) || addingJobId === job.id}
              onClick={() => void addJobToSchedule(job)}
            >
              {addedJobEventIds.has(job.id)
                ? <><CalendarCheck size={14} />서류마감에 추가됨</>
                : <><CalendarPlus size={14} />{addingJobId === job.id ? "추가 중" : "일정 추가"}</>}
            </button>
          </article>)}
          {totalPages > 1 && <nav className="job-pagination" aria-label="공고 검색 결과 페이지">
            <button type="button" className="secondary" disabled={searching || result.page === 1} onClick={() => void searchJobs(result.page - 1)}>이전</button>
            {resultPageNumbers.map((page) => <button type="button" key={page} className={page === result.page ? "active" : "secondary"} disabled={searching || page === result.page} onClick={() => void searchJobs(page)}>{page}</button>)}
            <button type="button" className="secondary" disabled={searching || result.page === totalPages} onClick={() => void searchJobs(result.page + 1)}>다음</button>
          </nav>}
        </div>}
        {!searchError && result && visibleJobs.length === 0 && <div className="jobs-empty-state"><Search size={30} /><strong>현재 페이지에 맞는 공고가 없어요</strong><span>경력·마감 조건을 바꾸거나 다음 페이지를 확인해 주세요.</span></div>}
        {!searchError && !result && <div className="jobs-empty-state"><Search size={30} /><strong>{searched ? "표시할 공고가 없어요" : "조건을 설정해보세요"}</strong><span>{searched ? "검색어·직무·지역을 바꿔 다시 시도해 주세요." : "검색어·직무·지역을 설정하면 공개 채용공고를 불러옵니다."}</span></div>}
      </Panel>
      <HiringTrend />
    </section>
  );
}
