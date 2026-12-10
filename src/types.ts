export type ViewKey = "overview" | "jobs" | "calendar" | "policies" | "settings";
export type Status = "stable" | "caution" | "risk";

export type AuthUser = {
  user_id: string;
  provider: string;
  email: string;
  name: string;
};

export type AuthProvider = {
  key: string;
  label: string;
  configured: boolean;
};

export type UserProfile = {
  user_id: string;
  available_cash: number;
  monthly_income: number;
  age: number;
  region: string;
  employment_status: "unemployed" | "employed" | "any";
  monthly_income_for_policy: number;
  target_job_month: string;
};

export type JobEvent = {
  id: string;
  title: string;
  event_type: string;
  event_date: string;
  expected_cost: number;
  memo: string;
  source_email_id: string | null;
};

export type EmailPreviewEvent = {
  message_id: string;
  title: string;
  event_type: string;
  event_date: string;
  memo: string;
};

export type FinanceTransactionType = "income" | "expense";

export type FinanceTransaction = {
  id: string;
  occurred_on: string;
  type: FinanceTransactionType;
  category: string;
  amount: number;
  memo: string;
  deduct_from_available_cash: boolean;
};

export type MatchedPolicy = {
  id: string;
  name: string;
  region?: string;
  region_codes?: string[];
  benefit_amount: number | null;
  description: string;
  application_period: string;
  matched_reasons: string[];
  missing_reasons: string[];
};

export type MonthlyCashFlow = {
  month: string;
  opening_cash: number;
  income: number;
  policy_support: number;
  predicted_spend: number;
  job_event_cost: number;
  closing_cash: number;
};

export type PlanAnalysis = {
  predicted_next_spend: number;
  recent_average_spend: number;
  spend_delta: number;
  spend_delta_rate: number;
  months_until_shortage: number | null;
  shortage_month: string | null;
  target_month_balance: number;
  target_shortage_amount: number;
  recommended_monthly_spend_limit: number;
  status: Status;
  monthly_cash_flows: MonthlyCashFlow[];
  guide: string;
  guide_personalized: boolean;
  guide_context_count: number;
  spending_impacts: SpendingImpact[];
  personal_baseline_spend: number | null;
  category_comparison: CategoryComparison[];
  current_month_estimated: boolean;
  expected_monthly_income: number;
  income_source: "ledger" | "blend" | "profile";
  past_balances: { month: string; closing_cash: number }[];
  balance_bands: { month: string; low: number; high: number }[];
  recent_income_min: number | null;
  recent_income_max: number | null;
  income_volatile: boolean;
  big_spends: { date: string; label: string; amount: number }[];
};

export type CategoryComparison = {
  category: string;
  label: string;
  average_won: number;
  current_won: number;
  status: "up" | "down" | "flat" | "new";
  highlights: { date: string; label: string; amount: number }[];
};

export type SpendingImpact = {
  feature: string;
  description: string;
  impact_won: number;
  direction: "increase" | "decrease";
};

export type EventForm = {
  id?: string;
  title: string;
  event_type: string;
  event_date: string;
  expected_cost: string;
};

export type ProfileForm = {
  user_id: string;
  available_cash: string;
  monthly_income: string;
  age: string;
  region: string;
  monthly_income_for_policy: string;
  target_job_month: string;
};

export type FinancialContextForm = {
  goal: string;
  burden: string;
  pledge: string;
  first_question: string;
};

export type FinancialContext = {
  text: string;
  data_type: string;
  related_category: string;
  emotion_tag: string | null;
  urgency_level: string;
};

export type JobFilter = {
  keyword: string;
  jobMajorCategory: string;
  regions: string[];
  employmentType: string;
  experience: "any" | "entry" | "experienced" | "intern" | "contract";
  deadlineWithinDays: "any" | "7" | "30";
};

export type LinkareerRecruitment = {
  id: string;
  title: string;
  company: string;
  categories: string[];
  locations: string[];
  employment_type: string;
  deadline: string;
  url: string;
};

export type LinkareerRecruitmentResult = {
  jobs: LinkareerRecruitment[];
  source_url: string;
  total_count: number;
  page: number;
  page_size: number;
  cached: boolean;
};

export type TransactionForm = {
  id?: string;
  occurred_on: string;
  type: FinanceTransactionType;
  category: string;
  amount: string;
  memo: string;
  deduct_from_available_cash: boolean;
};

export type SkillRow = { skill: string; required: number; preferred: number; stack: number };

export type HiringPosting = {
  title: string;
  posted_date: string;
  employment_type: string;
  source_url: string;
  requirements: string[];
  preferred: string[];
  required_keywords: string[];
  preferred_keywords: string[];
  stack_keywords: string[];
};

export type CompanyAdvice = { headline: string; recent: string; change: string; compare: string; prepare: string[] };

export type HiringSeason = {
  company_advice: CompanyAdvice | null;
  job_family: string;
  n_postings_analyzed: number;
  composition: string;
  skills: SkillRow[];
  companies: {
    company: string;
    industry: string;
    postings: HiringPosting[];
    n_postings: number;
    composition: string;
    skills: SkillRow[];
    gongchae_months: string;
    recruit: string;
    gongchae: { start_date: string; end_date: string | null; source_name: string; source_url: string }[];
  }[];
  jd_evidence: { company: string; chunk_text: string; posted_date: string; distance: number | null }[];
  basis: string;
  caveat: string;
};

export type CompanySuggestion = {
  company: string;
  industry: string;
  available_roles: string[];
};
