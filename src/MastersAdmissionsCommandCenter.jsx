import React, { useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  LayoutDashboard,
  CalendarClock,
  CheckSquare,
  Wallet,
  GraduationCap,
  ExternalLink,
  Plus,
  Trash2,
  Edit3,
  Search,
  X,
  CheckCircle2,
  Clock,
  BookOpen,
  Compass,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  Sparkles,
  Check,
  Map,
  ArrowRight
} from 'lucide-react';

const LOCALE = 'en-GB';

function formatINR(value) {
  if (value === null || value === undefined || value === '' || (typeof value === 'string' && isNaN(Number(value)))) {
    return '—';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

function formatNumber(value) {
  if (value === null || value === undefined || value === '' || (typeof value === 'string' && isNaN(Number(value)))) {
    return '—';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(num);
}

function isErrorString(val) {
  if (typeof val !== 'string') return false;
  const errors = ['#DIV/0!', '#REF!', '#VALUE!', '#N/A', '#NAME?', '#NUM!', '#NULL!', 'Loading...', '#ERROR!', 'Error'];
  return errors.some((e) => val.includes(e));
}

function extractFirstUrl(text) {
  if (typeof text !== 'string') return null;
  const match = text.match(/https?:\/\/[^\s|]+/);
  return match ? match[0] : null;
}

function parseISODate(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function diffDays(targetStr, asOfStr) {
  const t = parseISODate(targetStr);
  const a = parseISODate(asOfStr);
  if (!t || !a) return null;
  return Math.round((t.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function findRange(data, name, fallbackIdx) {
  if (!Array.isArray(data)) return { range: null, rangeIndex: fallbackIdx };
  const found = data.find((d) => d?.name === name);
  if (found) return { range: found, rangeIndex: found.index_ ?? fallbackIdx };
  const fb = data[fallbackIdx];
  return { range: fb || null, rangeIndex: fb?.index_ ?? fallbackIdx };
}

function parseTableByHeader(rows, headerKeyword) {
  if (!Array.isArray(rows)) return { headers: [], items: [] };
  const hIdx = rows.findIndex((r) =>
    (r.row || []).some((cell) => String(cell || '').toLowerCase().includes(headerKeyword.toLowerCase()))
  );
  if (hIdx === -1) return { headers: [], items: [] };
  const headers = (rows[hIdx].row || []).map((h) => String(h || '').trim());
  const items = [];
  for (let i = hIdx + 1; i < rows.length; i++) {
    const r = rows[i].row || [];
    if (r.every((c) => c === null || c === undefined || c === '')) break;
    items.push(rows[i]);
  }
  return { headers, items };
}

function parseAllTablesByHeader(rows, headerKeyword) {
  if (!Array.isArray(rows)) return [];
  const tables = [];
  let i = 0;
  while (i < rows.length) {
    const row = rows[i]?.row || [];
    if (row.some((cell) => String(cell || '').toLowerCase().includes(headerKeyword.toLowerCase()))) {
      const title = i > 0 && rows[i - 1]?.row?.[0] ? String(rows[i - 1].row[0]) : '';
      const headers = row.map((h) => String(h || '').trim());
      const items = [];
      let j = i + 1;
      while (j < rows.length) {
        const r = rows[j]?.row || [];
        if (r.every((c) => c === null || c === undefined || c === '')) break;
        items.push(rows[j]);
        j++;
      }
      tables.push({ title, headers, items });
      i = j + 1;
    } else {
      i++;
    }
  }
  return tables;
}

function getQuarterLabel(dateStr) {
  const d = parseISODate(dateStr);
  if (!d) return 'Unscheduled';
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `${d.getFullYear()} Q${q}`;
}

function getBadgeStyle(text) {
  if (!text) return 'bg-slate-100 text-slate-700 border-slate-200';
  const lower = String(text).toLowerCase();
  if (lower.includes('critical') || lower.includes('closed')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (lower.includes('open') || lower.includes('ready') || lower.includes('submitted') || lower.includes('accepted')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (lower.includes('high') || lower.includes('confirmed') || lower.includes('in progress')) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (lower.includes('tentative') || lower.includes('projected') || lower.includes('medium') || lower.includes('backup')) {
    return 'bg-sky-50 text-sky-700 border-sky-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function App({ data, updateItem, deleteItem, insertItem, moveItem, followLink }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeDegreeTab, setActiveDegreeTab] = useState('Deg_MSc_MS');
  const [activeExamTab, setActiveExamTab] = useState('Exam_GATE');
  const [globalSearch, setGlobalSearch] = useState('');
  const [planningAsOf, setPlanningAsOf] = useState('2026-11-28');
  const [careerGoal, setCareerGoal] = useState('AI/ML & Computer Vision');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [next7DaysChecked, setNext7DaysChecked] = useState({});

  // Map all 18 workbook tabs dynamically by name
  const { range: dashboardRange } = useMemo(() => findRange(data, '00_Main_Dashboard', 0), [data]);
  const { range: timelineRange, rangeIndex: timelineRangeIdx } = useMemo(() => findRange(data, 'Master_Timeline_2026_2028', 14), [data]);
  const { range: checklistRange, rangeIndex: checklistRangeIdx } = useMemo(() => findRange(data, 'Doc_SOP_LOR_Checklist', 15), [data]);
  const { range: budgetRange, rangeIndex: budgetRangeIdx } = useMemo(() => findRange(data, 'Budget_ROI_Calculator', 16), [data]);
  const { range: trackerRange, rangeIndex: trackerRangeIdx } = useMemo(() => findRange(data, 'Personal_Application_Tracker', 17), [data]);

  const degreeTabs = useMemo(() => [
    { id: 'Deg_MSc_MS', label: 'MSc / MS', ...findRange(data, 'Deg_MSc_MS', 1) },
    { id: 'Deg_MTech_MEng', label: 'MTech / MEng', ...findRange(data, 'Deg_MTech_MEng', 2) },
    { id: 'Deg_MBA', label: 'MBA', ...findRange(data, 'Deg_MBA', 3) }
  ], [data]);

  const examTabs = useMemo(() => [
    { id: 'Exam_GATE', label: 'GATE CS & DA', ...findRange(data, 'Exam_GATE', 4) },
    { id: 'Exam_IIITH_PGEE', label: 'IIIT-H PGEE', ...findRange(data, 'Exam_IIITH_PGEE', 5) },
    { id: 'Exam_CAT', label: 'CAT', ...findRange(data, 'Exam_CAT', 6) },
    { id: 'Exam_XAT', label: 'XAT', ...findRange(data, 'Exam_XAT', 7) },
    { id: 'Exam_SNAP_NMAT', label: 'SNAP & NMAT', ...findRange(data, 'Exam_SNAP_NMAT', 8) },
    { id: 'Exam_CMAT_MAT_CET', label: 'CMAT / MAT / CET', ...findRange(data, 'Exam_CMAT_MAT_CET', 9) },
    { id: 'Exam_CUET_PG_JAM_ISI', label: 'CUET PG / JAM / ISI', ...findRange(data, 'Exam_CUET_PG_JAM_ISI', 10) },
    { id: 'Exam_GRE_GMAT', label: 'GRE & GMAT', ...findRange(data, 'Exam_GRE_GMAT', 11) },
    { id: 'Exam_IELTS_TOEFL', label: 'IELTS & TOEFL', ...findRange(data, 'Exam_IELTS_TOEFL', 12) },
    { id: 'Exam_Germany_APS_dMAT', label: 'Germany APS & dMAT', ...findRange(data, 'Exam_Germany_APS_dMAT', 13) }
  ], [data]);

  // --- Dashboard Derived Data ---
  const dashboardRows = dashboardRange?.data || [];
  const snapshotRows = useMemo(() => dashboardRows.slice(4, 8), [dashboardRows]);
  const radarSection = useMemo(() => parseTableByHeader(dashboardRows, 'Deadline / date'), [dashboardRows]);
  const radarRows = radarSection.items;
  const examLookupSection = useMemo(() => parseTableByHeader(dashboardRows, 'Exam / route'), [dashboardRows]);
  const examLookupRows = examLookupSection.items;
  const strategyRulesRows = useMemo(() => dashboardRows.slice(55, 60), [dashboardRows]);

  const [radarFilter, setRadarFilter] = useState('ALL');
  const [examSearch, setExamSearch] = useState('');

  const filteredRadar = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return radarRows.filter((item) => {
      const r = item.row || [];
      if (!r[0] && !r[1]) return false;
      if (q && !r.some((c) => String(c || '').toLowerCase().includes(q))) return false;
      const status = String(r[3] || '').toLowerCase();
      const days = diffDays(String(r[0] || ''), planningAsOf);
      if (radarFilter === 'NEXT7') return days !== null && days >= 0 && days <= 7;
      if (radarFilter === 'NEXT30') return days !== null && days >= 0 && days <= 30;
      if (radarFilter === 'NEXT90') return days !== null && days >= 0 && days <= 90;
      if (radarFilter === 'CLOSED') return status.includes('closed');
      if (radarFilter === 'CONFIRMED') return status.includes('confirmed');
      if (radarFilter === 'TENTATIVE') return status.includes('tentative');
      if (radarFilter === 'PROJECTED') return status.includes('projected');
      return true;
    });
  }, [radarRows, radarFilter, planningAsOf, globalSearch]);

  const filteredExams = useMemo(() => {
    const q = (examSearch || globalSearch).trim().toLowerCase();
    return examLookupRows.filter((item) => {
      const r = item.row || [];
      if (!r[0]) return false;
      if (!q) return true;
      return r.some((cell) => String(cell || '').toLowerCase().includes(q));
    });
  }, [examLookupRows, examSearch, globalSearch]);

  // --- Timeline Derived Data ---
  const timelineSection = useMemo(() => parseTableByHeader(timelineRange?.data || [], 'Start date'), [timelineRange]);
  const timelineRows = timelineSection.items;
  const [timelineSearch, setTimelineSearch] = useState('');
  const [timelineWorkstream, setTimelineWorkstream] = useState('ALL');
  const [timelinePriority, setTimelinePriority] = useState('ALL');
  const [timelineView, setTimelineView] = useState('TABLE');
  const [timelineModal, setTimelineModal] = useState(null);

  const workstreams = useMemo(() => {
    const set = new Set();
    timelineRows.forEach((item) => {
      if (item.row?.[3]) set.add(item.row[3]);
    });
    return ['ALL', ...Array.from(set)];
  }, [timelineRows]);

  const priorities = useMemo(() => {
    const set = new Set();
    timelineRows.forEach((item) => {
      if (item.row?.[6]) set.add(item.row[6]);
    });
    return ['ALL', ...Array.from(set)];
  }, [timelineRows]);

  const filteredTimeline = useMemo(() => {
    const q = (timelineSearch || globalSearch).trim().toLowerCase();
    return timelineRows.filter((item) => {
      const r = item.row || [];
      if (!r[4]) return false;
      if (timelineWorkstream !== 'ALL' && r[3] !== timelineWorkstream) return false;
      if (timelinePriority !== 'ALL' && r[6] !== timelinePriority) return false;
      if (!q) return true;
      return r.some((c) => String(c || '').toLowerCase().includes(q));
    });
  }, [timelineRows, timelineSearch, timelineWorkstream, timelinePriority, globalSearch]);

  // --- Checklist Derived Data ---
  const checklistSection = useMemo(() => parseTableByHeader(checklistRange?.data || [], 'Category'), [checklistRange]);
  const checklistRows = checklistSection.items;
  const [checkCat, setCheckCat] = useState('ALL');
  const [checkStatus, setCheckStatus] = useState('ALL');
  const [checkSearch, setCheckSearch] = useState('');
  const [checkModal, setCheckModal] = useState(null);

  const checklistCategories = useMemo(() => {
    const set = new Set();
    checklistRows.forEach((item) => {
      if (item.row?.[0]) set.add(item.row[0]);
    });
    return ['ALL', ...Array.from(set)];
  }, [checklistRows]);

  const checklistStats = useMemo(() => {
    let total = 0;
    let done = 0;
    checklistRows.forEach((item) => {
      if (!item.row?.[1]) return;
      total++;
      const st = String(item.row[3] || '').toLowerCase();
      if (st === 'ready' || st === 'submitted' || st === 'completed' || st === 'done') done++;
    });
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [checklistRows]);

  const filteredChecklist = useMemo(() => {
    const q = (checkSearch || globalSearch).trim().toLowerCase();
    return checklistRows.filter((item) => {
      const r = item.row || [];
      if (!r[1]) return false;
      if (checkCat !== 'ALL' && r[0] !== checkCat) return false;
      if (checkStatus !== 'ALL' && (r[3] || 'Not started') !== checkStatus) return false;
      if (!q) return true;
      return r.some((c) => String(c || '').toLowerCase().includes(q));
    });
  }, [checklistRows, checkCat, checkStatus, checkSearch, globalSearch]);

  // --- Budget Derived Data ---
  const budgetSection = useMemo(() => parseTableByHeader(budgetRange?.data || [], 'Pathway / scenario'), [budgetRange]);
  const budgetRows = budgetSection.items;
  const [editingBudgetIdx, setEditingBudgetIdx] = useState(null);
  const [budgetForm, setBudgetForm] = useState({});
  const [budgetScenario, setBudgetScenario] = useState('EXPECTED');
  const [budgetCurrency, setBudgetCurrency] = useState('INR');
  const [fxRates, setFxRates] = useState({ USD: 84.5, EUR: 90.2, GBP: 107.5 });
  const [loanAmount, setLoanAmount] = useState(2000000);
  const [loanRate, setLoanRate] = useState(9.5);
  const [loanYears, setLoanYears] = useState(7);

  const monthlyEMI = useMemo(() => {
    const P = Number(loanAmount) || 0;
    const r = (Number(loanRate) || 0) / 12 / 100;
    const n = (Number(loanYears) || 1) * 12;
    if (P <= 0) return 0;
    if (r === 0) return P / n;
    return (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }, [loanAmount, loanRate, loanYears]);

  const formatBudgetVal = (inrVal) => {
    if (inrVal === null || inrVal === undefined || inrVal === '' || isErrorString(inrVal)) return inrVal || '—';
    const num = Number(inrVal);
    if (!Number.isFinite(num)) return '—';
    if (budgetCurrency === 'INR') return formatINR(num);
    const rate = fxRates[budgetCurrency] || 1;
    const converted = num / rate;
    return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: budgetCurrency, maximumFractionDigits: 0 }).format(converted);
  };

  const maxBudgetCost = useMemo(() => {
    const vals = [];
    budgetRows.forEach((item) => {
      const net = Number(item.row?.[5]);
      const high = Number(item.row?.[7]);
      if (Number.isFinite(net) && net > 0) vals.push(net);
      if (Number.isFinite(high) && high > 0) vals.push(high);
    });
    return vals.length ? Math.max(...vals) : 1;
  }, [budgetRows]);

  const budgetScale = useMemo(() => {
    return d3.scaleLinear().domain([0, maxBudgetCost]).range([0, 100]);
  }, [maxBudgetCost]);

  // --- Tracker Derived Data ---
  const trackerSection = useMemo(() => parseTableByHeader(trackerRange?.data || [], 'Institution'), [trackerRange]);
  const trackerRows = trackerSection.items;
  const activeTrackerRows = useMemo(
    () => trackerRows.filter((item) => item.row && item.row.some((c) => c !== null && c !== undefined && c !== '')),
    [trackerRows]
  );
  const [trackerFilters, setTrackerFilters] = useState({ country: 'ALL', degree: 'ALL', intake: 'ALL', status: 'ALL', tier: 'ALL' });
  const [trackerModal, setTrackerModal] = useState(null);

  const filteredTrackerRows = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return activeTrackerRows.filter((item) => {
      const r = item.row || [];
      if (trackerFilters.country !== 'ALL' && r[2] !== trackerFilters.country) return false;
      if (trackerFilters.degree !== 'ALL' && r[3] !== trackerFilters.degree) return false;
      if (trackerFilters.intake !== 'ALL' && String(r[4]) !== trackerFilters.intake) return false;
      if (trackerFilters.status !== 'ALL' && r[9] !== trackerFilters.status) return false;
      if (trackerFilters.tier !== 'ALL' && r[5] !== trackerFilters.tier) return false;
      if (q && !r.some((c) => String(c || '').toLowerCase().includes(q))) return false;
      return true;
    });
  }, [activeTrackerRows, trackerFilters, globalSearch]);

  const openTrackerAdd = () => {
    const firstEmpty = trackerRows.find((item) => !item.row || item.row.every((c) => c === null || c === undefined || c === ''));
    setTrackerModal({
      mode: firstEmpty ? 'edit' : 'insert',
      rowIndex: firstEmpty ? firstEmpty.index_ : undefined,
      values: ['', '', '', 'MSc / MS', '2027', 'Target', '', '', 'Tentative', 'Researching', '', '', '']
    });
  };

  // --- KPI & Smart Predictive Metrics ---
  const kpis = useMemo(() => {
    const upcomingConfirmed = radarRows.filter((item) => {
      const st = String(item.row?.[3] || '').toLowerCase();
      const d = diffDays(String(item.row?.[0] || ''), planningAsOf);
      return st.includes('confirmed') && !st.includes('closed') && d !== null && d >= 0;
    }).length;
    const closedRegs = radarRows.filter((item) => String(item.row?.[3] || '').toLowerCase().includes('closed')).length;
    const actionExams = radarRows.filter((item) => String(item.row?.[3] || '').toLowerCase().includes('open')).length;
    const shortlisted = activeTrackerRows.length;
    const submitted = activeTrackerRows.filter((item) => String(item.row?.[9] || '').toLowerCase().includes('submitted')).length;
    const totalBudget = activeTrackerRows.reduce((acc, item) => acc + (Number(item.row?.[10]) || 0), 0);
    const scholarshipTracked = activeTrackerRows.filter((item) => {
      const f = String(item.row?.[12] || '').toLowerCase();
      return f && !f.includes('none') && !f.includes('not');
    }).length;
    return { upcomingConfirmed, closedRegs, actionExams, shortlisted, submitted, totalBudget, scholarshipTracked };
  }, [radarRows, activeTrackerRows, planningAsOf]);

  const readinessScore = useMemo(() => {
    const docWeight = checklistStats.pct * 0.45;
    const trackerWeight = Math.min(100, activeTrackerRows.length * 15) * 0.30;
    const timelineDone = timelineRows.filter((r) => String(r.row?.[5] || '').toLowerCase().includes('completed')).length;
    const timelineWeight = (timelineRows.length ? (timelineDone / timelineRows.length) * 100 : 0) * 0.25;
    return Math.round(docWeight + trackerWeight + timelineWeight);
  }, [checklistStats, activeTrackerRows, timelineRows]);

  const careerRecommendations = {
    'AI/ML & Computer Vision': {
      primary: 'MSc / MS in CS, AI or Data Science (Germany / USA / UK) + Indian MTech (GATE CS/DA, IIITH PGEE)',
      rationale: 'Directly leverages your ISRO weld-defect CV research, PaperSense, and Iris projects.',
      targetTab: 'degrees',
      degreeId: 'Deg_MSc_MS'
    },
    'Systems & Software Engineering': {
      primary: 'MTech CSE (GATE CS, IIITH PGEE, ISI) or MEng / MS CS (Canada / Germany / Ireland)',
      rationale: 'Strong alignment with B.Tech CSE core systems and Quantum Resistance Checker.',
      targetTab: 'degrees',
      degreeId: 'Deg_MTech_MEng'
    },
    'Product Management & Consulting': {
      primary: 'Indian MBA (CAT 2027, XAT 2027, CMAT) or MSc Business Analytics / MiM',
      rationale: 'Indian MBA accepts freshers; defer international MBA until 2–4 years work experience.',
      targetTab: 'degrees',
      degreeId: 'Deg_MBA'
    }
  };

  const tabs = [
    { id: 'start-here', label: 'Start Here', icon: Map },
    { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
    { id: 'degrees', label: 'Degree Pathways', icon: Compass, badge: 3 },
    { id: 'exams', label: 'Exam Library', icon: BookOpen, badge: 10 },
    { id: 'timeline', label: 'Master Timeline', icon: CalendarClock, badge: filteredTimeline.length },
    { id: 'checklist', label: 'Docs & Portfolio', icon: CheckSquare, badge: `${checklistStats.done}/${checklistStats.total}` },
    { id: 'budget', label: 'Budget & ROI', icon: Wallet },
    { id: 'tracker', label: 'Application Tracker', icon: GraduationCap, badge: activeTrackerRows.length }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Master&apos;s Admissions Command Center
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Siddharth Singh • B.Tech CSE VIT Vellore (7.14/10 | 71.4%) • Intakes 2027 &amp; 2028
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {globalSearch && (
                  <button onClick={() => setGlobalSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Clock className="w-3.5 h-3.5" />
                {kpis.actionExams} Open Actions
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Readiness: {readinessScore}%
              </span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex gap-1 mt-4 overflow-x-auto pb-1 -mb-px">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600 bg-indigo-50/50'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                  {tab.badge !== undefined && (
                    <span className={`px-1.5 py-0.5 text-xs rounded-full ${isActive ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'}`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* ================= TAB 0: START HERE – MY MASTER'S ROADMAP ================= */}
        {activeTab === 'start-here' && (
          <div className="space-y-6">
            {/* Hero Banner */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-2">
                    <Compass className="w-3.5 h-3.5" /> Beginner-Friendly Guide
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">START HERE – MY MASTER&apos;S ROADMAP</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    A clear, step-by-step overview of your profile, degree options, exams, deadlines, budget, and next actions.
                    Original planning baseline: <span className="font-semibold text-slate-800">November 28, 2026</span>.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`px-2.5 py-1 text-xs font-medium rounded-md border ${getBadgeStyle('[Confirmed]')}`}>[Confirmed] Official</span>
                  <span className={`px-2.5 py-1 text-xs font-medium rounded-md border ${getBadgeStyle('[Tentative]')}`}>[Tentative] Subject to notice</span>
                  <span className={`px-2.5 py-1 text-xs font-medium rounded-md border ${getBadgeStyle('[Projected]')}`}>[Projected] Estimate</span>
                  <span className={`px-2.5 py-1 text-xs font-medium rounded-md border ${getBadgeStyle('[Closed]')}`}>[Closed] Window ended</span>
                </div>
              </div>
            </section>

            {/* (1) My Profile at a Glance */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <h3 className="text-base font-bold text-slate-900 mb-1">1. My Profile at a Glance</h3>
              <p className="text-xs text-slate-500 mb-4">Your academic baseline, research strengths, and strategic positioning from the Command Center.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {snapshotRows.map((item, idx) => {
                  const r = item.row || [];
                  return (
                    <React.Fragment key={idx}>
                      {[0, 2, 4, 6].map((col) => {
                        if (!r[col]) return null;
                        return (
                          <div key={`${idx}-${col}`} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                            <div className="text-xs font-medium text-slate-500">{r[col]}</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{r[col + 1] || '—'}</div>
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>

            {/* (2) Understanding the Three Degree Options */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">2. Understanding the Three Degree Options</h3>
                  <p className="text-xs text-slate-500">How MSc/MS, MTech/MEng, and MBA differ for a B.Tech CSE fresher.</p>
                </div>
                <button
                  onClick={() => setActiveTab('degrees')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Explore Degree Pathways <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    id: 'Deg_MSc_MS',
                    title: 'MSc / MS (CS, AI, Data Science)',
                    badge: 'Best-Fit Technical',
                    summary: 'Research or coursework-oriented master’s in Computer Science, AI, or Data Science across India, Germany, USA, UK, Canada, Ireland, and Australia.',
                    fit: 'Strong alignment with your ISRO weld-defect CV research, PaperSense, and Iris projects.'
                  },
                  {
                    id: 'Deg_MTech_MEng',
                    title: 'MTech / MEng (Engineering)',
                    badge: 'Core Engineering',
                    summary: 'Indian MTech (GATE CS/DA, IIIT-H PGEE, ISI) or international MEng/MASc. Focuses on deep systems, algorithms, and applied engineering.',
                    fit: 'GATE 2027 registration is [Closed]; target IIIT-H PGEE 2027 or plan GATE 2028.'
                  },
                  {
                    id: 'Deg_MBA',
                    title: 'MBA / Management',
                    badge: 'Business & Product',
                    summary: '2-year Indian MBA (CAT, XAT, CMAT) accepts freshers. International traditional MBA typically expects 2–4 years of work experience.',
                    fit: 'Viable in India now (XAT 2027 / CMAT 2027 / CAT 2027); defer abroad MBA or consider MiM/MSBA.'
                  }
                ].map((deg) => (
                  <div key={deg.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3">
                    <div>
                      <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded bg-indigo-50 text-indigo-700 border border-indigo-200 mb-2">
                        {deg.badge}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{deg.title}</h4>
                      <p className="text-xs text-slate-600 mt-1.5">{deg.summary}</p>
                      <p className="text-xs text-slate-700 mt-2 font-medium">{deg.fit}</p>
                    </div>
                    <button
                      onClick={() => {
                        setActiveDegreeTab(deg.id);
                        setActiveTab('degrees');
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                    >
                      View {deg.title.split(' ')[0]} Matrix <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* (3) India vs Abroad Comparison */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <h3 className="text-base font-bold text-slate-900 mb-1">3. India vs Abroad Comparison</h3>
              <p className="text-xs text-slate-500 mb-4">Key trade-offs in cost, admissions criteria, and timelines.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">India (MTech / MSc / MBA)</h4>
                  <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
                    <li><span className="font-semibold">Cost:</span> Public MTech/MSc ₹1–7 lakh; Flagship MBA ₹15–30 lakh (FMS much lower).</li>
                    <li><span className="font-semibold">Admissions:</span> Entrance-exam driven (GATE, PGEE, CAT, XAT, CMAT, CUET PG).</li>
                    <li><span className="font-semibold">7.14 CGPA (71.4%):</span> Clears general 60%/50% minimums at many institutes; exam score is decisive.</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">Abroad (Germany / UK / Ireland / USA / Canada / Australia)</h4>
                  <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
                    <li><span className="font-semibold">Cost:</span> Germany public ₹25–38 lakh; UK/Ireland ₹35–65 lakh; USA ₹60 lakh–₹1.3 crore.</li>
                    <li><span className="font-semibold">Admissions:</span> Holistic (GPA, prerequisites, SOP, LORs, projects) + English test (IELTS/TOEFL) + APS/dMAT for Germany.</li>
                    <li><span className="font-semibold">7.14 CGPA (71.4%):</span> Constraint at top-tier US/UK/Canada; target holistic &amp; module-matched programmes.</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* (4) Which Exams Do I Actually Need? + EXAMS YOU DO NOT NEED TO TAKE TOGETHER */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">4. Which Exams Do I Actually Need?</h3>
                  <p className="text-xs text-slate-500">Take only the exams required by your chosen pathway—never pay for redundant tests.</p>
                </div>
                <button
                  onClick={() => setActiveTab('exams')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Exam Library <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="font-bold text-slate-900 mb-1">Technical India</div>
                  <p className="text-slate-600">IIIT-H PGEE 2027 <span className="font-medium">[Tentative]</span>, ISI/CMI <span className="font-medium">[Tentative]</span>, or GATE CS/DA 2028 <span className="font-medium">[Projected]</span>.</p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="font-bold text-slate-900 mb-1">Technical Abroad</div>
                  <p className="text-slate-600">One English test (IELTS Academic or TOEFL iBT), GRE only if shortlist requires, plus APS + dMAT if Germany.</p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="font-bold text-slate-900 mb-1">Indian MBA</div>
                  <p className="text-slate-600">XAT 2027 (Dec 6) &amp; CMAT 2027 (Dec 20) if targeting 2027; CAT 2027 <span className="font-medium">[Projected]</span> for 2028.</p>
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5 mb-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> EXAMS YOU DO NOT NEED TO TAKE TOGETHER
                </div>
                <ul className="text-xs text-amber-900 space-y-1 list-disc pl-4">
                  <li>Do <span className="font-semibold">NOT</span> take both IELTS and TOEFL—pick one accepted by your shortlist.</li>
                  <li>Do <span className="font-semibold">NOT</span> take both GRE and GMAT by default—GRE is for MS/MSc; defer GMAT unless applying to MBA/business master&apos;s.</li>
                  <li>Do <span className="font-semibold">NOT</span> register for MAT/CMAT/XAT unless an Indian MBA in 2027 is a live, ROI-checked option for you.</li>
                </ul>
              </div>
            </section>

            {/* (5) What is Open, What is Closed, and What Comes Next? */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">5. What is Open, What is Closed, and What Comes Next?</h3>
                  <p className="text-xs text-slate-500">Live status snapshot as of planning baseline Nov 28, 2026.</p>
                </div>
                <button
                  onClick={() => setActiveTab('timeline')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Full Master Timeline <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                  <div className="font-bold text-emerald-900">Open Now [Confirmed]</div>
                  <ul className="space-y-1 text-emerald-900 list-disc pl-4">
                    <li>XAT 2027 registration (closes Dec 6, 2026)</li>
                    <li>MAT Dec 2026 PBT (Dec 14) / CBT (Dec 21)</li>
                    <li>CMAT 2027 normal window (closes Dec 20, 2026)</li>
                    <li>dMAT Jan cycle (closes Jan 4, 2027)</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-2">
                  <div className="font-bold text-rose-900">Closed [Closed]</div>
                  <ul className="space-y-1 text-rose-900 list-disc pl-4">
                    <li>GATE 2027 fresh registration (defects only till Nov 30)</li>
                    <li>CAT 2026 registration (exam Nov 29)</li>
                    <li>SNAP 2026 &amp; NMAT 2026 main registration</li>
                    <li>IIT JAM 2027 registration (no CS paper)</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-2">
                  <div className="font-bold text-sky-900">Coming Next [Tentative] / [Projected]</div>
                  <ul className="space-y-1 text-sky-900 list-disc pl-4">
                    <li>IIIT-H PGEE 2027 &amp; ISI/CMI 2027 notices [Tentative]</li>
                    <li>CUET PG 2027 (Mar 1–25 window) [Tentative]</li>
                    <li>GATE 2028 &amp; CAT 2027 (Aug–Nov 2027) [Projected]</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* (6) My Recommended Pathways (Plan A, Plan B, Plan C) */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <h3 className="text-base font-bold text-slate-900 mb-1">6. My Recommended Pathways (Plan A, Plan B, Plan C)</h3>
              <p className="text-xs text-slate-500 mb-4">Structured fallback strategy so you never miss an intake.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    plan: 'Plan A: Technical Master’s Abroad (2027)',
                    color: 'border-indigo-200 bg-indigo-50/40',
                    desc: 'Target Germany (public MSc via APS + dMAT), Ireland/UK (1-year MSc), or holistic US MS CS/AI programmes.',
                    action: 'Prepare SOP, LORs, IELTS/TOEFL, and dMAT Jan 4 deadline.'
                  },
                  {
                    plan: 'Plan B: Technical Master’s India (2027–2028)',
                    color: 'border-emerald-200 bg-emerald-50/40',
                    desc: 'Monitor IIIT-H PGEE 2027 and ISI/CMI 2027 [Tentative]. Build a disciplined GATE CS/DA 2028 [Projected] plan if needed.',
                    action: 'Keep core CS & math sharp; track PGEE from Jan 2027.'
                  },
                  {
                    plan: 'Plan C: Indian MBA (2027 or 2028)',
                    color: 'border-amber-200 bg-amber-50/40',
                    desc: 'Register for XAT 2027 (Dec 6) / CMAT 2027 (Dec 20) if MBA 2027 is live, or target CAT 2027 [Projected] for 2028.',
                    action: 'Defer international MBA until 2–4 years of work experience.'
                  }
                ].map((p) => (
                  <div key={p.plan} className={`rounded-xl border p-4 space-y-2 ${p.color}`}>
                    <div className="text-sm font-bold text-slate-900">{p.plan}</div>
                    <p className="text-xs text-slate-700">{p.desc}</p>
                    <div className="text-xs font-semibold text-slate-800 pt-1">Next: {p.action}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* (7) Which Colleges Should I Target? */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">7. Which Colleges Should I Target?</h3>
                  <p className="text-xs text-slate-500">Indicative Ambitious, Target, and Safer tiers for India &amp; Abroad (verify each programme&apos;s rules).</p>
                </div>
                <button
                  onClick={() => setActiveTab('tracker')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Application Tracker <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="text-sm font-bold text-slate-900">India</div>
                  <div><span className="font-semibold text-rose-700">Ambitious:</span> IISc, IIT Bombay/Delhi/Madras/Kanpur (MTech); IIM A/B/C, FMS, XLRI (MBA).</div>
                  <div><span className="font-semibold text-indigo-700">Target:</span> IIIT-H (PGEE), ISI Kolkata, NIT Trichy/Surathkal/Warangal; IIM K/I, IIT MBA.</div>
                  <div><span className="font-semibold text-emerald-700">Safer (conditional):</span> Recognised public-university MSc/MTech or placement-verified MBA (CMAT/CET).</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="text-sm font-bold text-slate-900">Abroad</div>
                  <div><span className="font-semibold text-rose-700">Ambitious:</span> TUM, RWTH Aachen, TU Berlin (Germany); Imperial, UCL, Edinburgh (UK); CMU, Stanford, UIUC (USA).</div>
                  <div><span className="font-semibold text-indigo-700">Target:</span> Saarland, Stuttgart, Bonn (Germany); Manchester, Glasgow, Bristol (UK); TCD, UCD (Ireland); Northeastern, Iowa (USA).</div>
                  <div><span className="font-semibold text-emerald-700">Safer (conditional):</span> Module-matched public German/Irish/UK programmes where 71.4% meets published entry thresholds.</div>
                </div>
              </div>
            </section>

            {/* (8) How Much Money Will I Need? */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">8. How Much Money Will I Need?</h3>
                  <p className="text-xs text-slate-500">Live broad INR planning ranges from your Budget &amp; ROI Calculator.</p>
                </div>
                <button
                  onClick={() => setActiveTab('budget')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Budget &amp; ROI Calculator <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {budgetRows.map((item) => {
                  const r = item.row || [];
                  return (
                    <div key={item.index_} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-xs font-semibold text-slate-800 truncate" title={r[0]}>{r[0]}</div>
                      <div className="text-sm font-bold text-indigo-700 mt-1">
                        {isErrorString(r[5]) ? r[5] : formatINR(r[5])}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Range: {formatINR(r[6])} – {formatINR(r[7])}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* (9) What Do I Need to Prepare? */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">9. What Do I Need to Prepare? (5 Stages)</h3>
                  <p className="text-xs text-slate-500">Current readiness: {checklistStats.done} of {checklistStats.total} items ready ({checklistStats.pct}%).</p>
                </div>
                <button
                  onClick={() => setActiveTab('checklist')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Docs &amp; Portfolio Checklist <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                {[
                  { stage: 'Stage 1: Academic & ID', items: '10th/12th, all B.Tech marksheets, VIT CGPA PDF, backlog history, Passport, Aadhaar.' },
                  { stage: 'Stage 2: Research & Projects', items: 'ISRO weld-defect summary, PaperSense, Iris, Quantum Resistance Checker repos.' },
                  { stage: 'Stage 3: CV, SOP & LORs', items: '1–2 page technical CV, tailored SOPs, 2 academic + 1 research/work LORs.' },
                  { stage: 'Stage 4: Tests & Germany APS', items: 'IELTS/TOEFL, GRE (if needed), APS ₹18,000 + dMAT certificate.' },
                  { stage: 'Stage 5: Finance & Visa', items: 'Official fee quotes, sponsor bank statements, loan sanction, visa forms.' }
                ].map((s) => (
                  <div key={s.stage} className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between">
                    <div>
                      <div className="font-bold text-slate-900 mb-1">{s.stage}</div>
                      <p className="text-slate-600">{s.items}</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('checklist')}
                      className="mt-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 text-left"
                    >
                      Update in Docs &amp; Portfolio →
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* (10) My Next 7 Days + Your Next Move */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">10. My Next 7 Days</h3>
                <p className="text-xs text-slate-500">Immediate checklist from Nov 28, 2026 to keep your momentum high.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {[
                  { id: 'd1', text: 'Decide if Indian MBA 2027 is active; if yes, register for XAT 2027 before Dec 6 [Confirmed].' },
                  { id: 'd2', text: 'If already applied to GATE 2027, check scrutiny-defect rectification before Nov 30 [Confirmed].' },
                  { id: 'd3', text: 'Shortlist 8–12 target programmes (India + Abroad) and log them in Application Tracker.' },
                  { id: 'd4', text: 'If targeting Germany, review APS + dMAT Jan 4 deadline and gather semester marksheets.' },
                  { id: 'd5', text: 'Request official VIT transcript & download VIT CGPA conversion PDF (71.4%).' },
                  { id: 'd6', text: 'Draft 1-page ISRO weld-defect research summary and reach out to LOR mentors.' }
                ].map((task) => {
                  const checked = !!next7DaysChecked[task.id];
                  return (
                    <label
                      key={task.id}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                        checked ? 'bg-emerald-50/70 border-emerald-200 text-slate-500 line-through' : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNext7DaysChecked({ ...next7DaysChecked, [task.id]: !checked })}
                        className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs font-medium">{task.text}</span>
                    </label>
                  );
                })}
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-indigo-950">Your Next Move</div>
                  <p className="text-xs text-indigo-800 mt-0.5">
                    Jump directly into any detailed workspace to update deadlines, documents, budgets, or university applications.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { tab: 'dashboard', label: 'Command Center' },
                    { tab: 'degrees', label: 'Degree Pathways' },
                    { tab: 'exams', label: 'Exam Library' },
                    { tab: 'timeline', label: 'Master Timeline' },
                    { tab: 'checklist', label: 'Docs & Portfolio' },
                    { tab: 'budget', label: 'Budget & ROI' },
                    { tab: 'tracker', label: 'Application Tracker' }
                  ].map((btn) => (
                    <button
                      key={btn.tab}
                      onClick={() => setActiveTab(btn.tab)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 1: COMMAND CENTER ================= */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                { label: 'Upcoming Confirmed', val: kpis.upcomingConfirmed, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
                { label: 'Closed Regs', val: kpis.closedRegs, color: 'text-rose-700 bg-rose-50 border-rose-200' },
                { label: 'Exams Actionable', val: kpis.actionExams, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { label: 'Shortlisted', val: kpis.shortlisted, color: 'text-sky-700 bg-sky-50 border-sky-200' },
                { label: 'Submitted', val: kpis.submitted, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { label: 'Docs Completed', val: `${checklistStats.done}/${checklistStats.total}`, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { label: 'Tracked Budget', val: kpis.totalBudget > 0 ? formatINR(kpis.totalBudget) : '—', color: 'text-slate-700 bg-white border-slate-200' },
                { label: 'Scholarships', val: kpis.scholarshipTracked, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' }
              ].map((k) => (
                <div key={k.label} className={`rounded-xl border p-3 shadow-2xs ${k.color}`}>
                  <div className="text-[11px] font-medium opacity-80 truncate">{k.label}</div>
                  <div className="text-lg font-bold mt-0.5 truncate">{k.val}</div>
                </div>
              ))}
            </section>

            {/* Smart Predictive Features & Career-to-Degree Selector */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" /> Admission Readiness Score
                  </h2>
                  <span className="text-lg font-bold text-indigo-600">{readinessScore}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${readinessScore}%` }} />
                </div>
                <p className="text-xs text-slate-600">
                  Weighted: 45% Docs ({checklistStats.pct}%), 30% Shortlist ({activeTrackerRows.length} apps), 25% Timeline progress.
                </p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Deadline Risk:</span>
                  <span className="font-semibold text-amber-700">{kpis.actionExams > 0 ? 'Active Windows Open' : 'Low'}</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" /> Exam ROI &amp; Forecast
                </h2>
                <div className="text-xs text-slate-700 space-y-1.5">
                  {(() => {
                    const topExam = examLookupRows.find((it) => String(it.row?.[6] || '').toLowerCase().includes('high')) || examLookupRows[0];
                    const nextOpen = radarRows
                      .filter((it) => {
                        const d = diffDays(String(it.row?.[0] || ''), planningAsOf);
                        return d !== null && d >= 0 && String(it.row?.[3] || '').toLowerCase().includes('open');
                      })
                      .sort((a, b) => (diffDays(String(a.row?.[0] || ''), planningAsOf) ?? 999) - (diffDays(String(b.row?.[0] || ''), planningAsOf) ?? 999))[0];
                    return (
                      <>
                        <div>
                          <span className="font-semibold">Top Priority Route:</span>{' '}
                          {topExam ? `${topExam.row?.[0]} (${topExam.row?.[5] || topExam.row?.[1]})` : 'No exam routes loaded'}
                        </div>
                        <div>
                          <span className="font-semibold">Next Open Window:</span>{' '}
                          {nextOpen ? `${nextOpen.row?.[2] || nextOpen.row?.[1]} (${nextOpen.row?.[0]})` : 'No open windows after planning date'}
                        </div>
                        <div>
                          <span className="font-semibold">App Health:</span>{' '}
                          {activeTrackerRows.length === 0 ? 'Add universities in Tracker to compute per-school health.' : `${activeTrackerRows.length} programmes monitored.`}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-indigo-600" /> Career-to-Degree Recommender
                </h2>
                <select
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-slate-50"
                >
                  {Object.keys(careerRecommendations).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <div className="text-xs text-slate-700">
                  <div className="font-semibold text-indigo-700">{careerRecommendations[careerGoal].primary}</div>
                  <p className="text-slate-500 mt-1">{careerRecommendations[careerGoal].rationale}</p>
                </div>
                <button
                  onClick={() => {
                    setActiveDegreeTab(careerRecommendations[careerGoal].degreeId);
                    setActiveTab('degrees');
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Recommended Pathway →
                </button>
              </div>
            </section>

            {/* Applicant Snapshot */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Applicant Profile: Siddharth Singh
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {snapshotRows.map((item, idx) => {
                  const r = item.row || [];
                  return (
                    <React.Fragment key={idx}>
                      {[0, 2, 4, 6].map((col) => {
                        if (!r[col]) return null;
                        return (
                          <div key={`${idx}-${col}`} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                            <div className="text-xs font-medium text-slate-500">{r[col]}</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{r[col + 1] || '—'}</div>
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>

            {/* Urgent Action & Deadline Radar */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Urgent Action &amp; Deadline Radar</h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-slate-500">Planning as of:</span>
                    <input
                      type="date"
                      value={planningAsOf}
                      onChange={(e) => setPlanningAsOf(e.target.value)}
                      className="px-2 py-0.5 text-xs border border-slate-200 rounded bg-slate-50"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'ALL', label: 'All' },
                    { id: 'NEXT7', label: 'Next 7d' },
                    { id: 'NEXT30', label: 'Next 30d' },
                    { id: 'NEXT90', label: 'Next 90d' },
                    { id: 'CLOSED', label: 'Closed' },
                    { id: 'CONFIRMED', label: 'Confirmed' },
                    { id: 'TENTATIVE', label: 'Tentative' },
                    { id: 'PROJECTED', label: 'Projected' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setRadarFilter(f.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                        radarFilter === f.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Deadline</th>
                      <th className="py-3 px-4">Action / Milestone</th>
                      <th className="py-3 px-4">Exam / Process</th>
                      <th className="py-3 px-4">Registration Status</th>
                      <th className="py-3 px-4">Date Confidence</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Notes</th>
                      <th className="py-3 px-4 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRadar.map((item) => {
                      const r = item.row || [];
                      const url = extractFirstUrl(r[6]);
                      const rawStatus = String(r[3] || '');
                      const lowerSt = rawStatus.toLowerCase();
                      const regStatus = lowerSt.includes('closed')
                        ? 'Closed'
                        : lowerSt.includes('open')
                        ? 'Open'
                        : lowerSt.includes('existing')
                        ? 'Existing Only'
                        : 'Active / Conditional';
                      const dateConf = lowerSt.includes('confirmed')
                        ? 'Confirmed'
                        : lowerSt.includes('tentative')
                        ? 'Tentative'
                        : lowerSt.includes('projected')
                        ? 'Projected'
                        : rawStatus.replace(/[\[\]]/g, '') || '—';
                      return (
                        <tr key={item.index_} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">{r[0]}</td>
                          <td className="py-2.5 px-4 font-medium text-slate-900">{r[1]}</td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{r[2]}</td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(regStatus)}`}>
                              {regStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(dateConf)}`}>
                              {dateConf}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[4])}`}>
                              {r[4]}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">{r[5]}</td>
                          <td className="py-2.5 px-4 text-right">
                            {url && (
                              <button
                                onClick={() => followLink(url)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                              >
                                Portal <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Master Exam & Cost Quick-Lookup */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Master Exam & Cost Quick-Lookup</h2>
                  <p className="text-xs text-slate-500">Compare degrees, regions, windows, and indicative fees</p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={examSearch}
                    onChange={(e) => setExamSearch(e.target.value)}
                    placeholder="Search exams, regions..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Exam / Route</th>
                      <th className="py-3 px-4">Degree</th>
                      <th className="py-3 px-4">Region</th>
                      <th className="py-3 px-4">Registration / Deadline</th>
                      <th className="py-3 px-4">Exam Window</th>
                      <th className="py-3 px-4">Cost / ROI</th>
                      <th className="py-3 px-4">Priority Tier</th>
                      <th className="py-3 px-4 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExams.map((item) => {
                      const r = item.row || [];
                      const url = extractFirstUrl(r[7]);
                      return (
                        <tr key={item.index_} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">{r[0]}</td>
                          <td className="py-2.5 px-4 text-slate-700">{r[1]}</td>
                          <td className="py-2.5 px-4 text-slate-600">{r[2]}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-700">{r[3]}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-700">{r[4]}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-700">{r[5]}</td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[6])}`}>
                              {r[6]}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {url && (
                              <button
                                onClick={() => followLink(url)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                              >
                                Link <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Strategy Rules & Data Quality */}
            {strategyRulesRows.length > 0 && (
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
                  Strategy Rules & Data Quality
                </h2>
                <div className="space-y-3">
                  {strategyRulesRows.map((item) => {
                    const r = item.row || [];
                    if (!r[0]) return null;
                    return (
                      <div key={item.index_} className="bg-slate-50 rounded-lg p-3.5 border border-slate-100">
                        <div className="text-xs font-bold uppercase tracking-wide text-indigo-700 mb-2">
                          {r[0]}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {[1, 3, 5, 7].map((col) => {
                            if (!r[col] && !r[col + 1]) return null;
                            return (
                              <div key={col} className="bg-white rounded-md p-2.5 border border-slate-200/70">
                                <div className="text-xs font-semibold text-slate-800">{r[col] || '—'}</div>
                                <div className="text-xs text-slate-600 mt-0.5">{r[col + 1] || '—'}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ================= DEGREE PATHWAYS (3 DEDICATED PAGES) ================= */}
        {activeTab === 'degrees' && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              {degreeTabs.map((dt) => (
                <button
                  key={dt.id}
                  onClick={() => setActiveDegreeTab(dt.id)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    activeDegreeTab === dt.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {dt.label}
                </button>
              ))}
            </div>
            {degreeTabs.filter((d) => d.id === activeDegreeTab).map((dt) => {
              const rows = dt.range?.data || [];
              const tables = parseAllTablesByHeader(rows, 'Region');
              const q = globalSearch.trim().toLowerCase();
              return (
                <div key={dt.id} className="space-y-4">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                    <h2 className="text-base font-semibold text-slate-900">{rows[0]?.row?.[0] || dt.label}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{rows[1]?.row?.[0] || ''}</p>
                  </div>
                  {tables.map((tbl, tIdx) => {
                    const filtered = tbl.items.filter((it) => !q || (it.row || []).some((c) => String(c || '').toLowerCase().includes(q)));
                    return (
                      <div key={tIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        {tbl.title && (
                          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                            {tbl.title}
                          </div>
                        )}
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                              <tr>
                                {tbl.headers.map((h, i) => (
                                  <th key={i} className="py-3 px-4">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filtered.map((item) => {
                                const r = item.row || [];
                                const lastIdx = tbl.headers.length - 1;
                                const url = extractFirstUrl(r[lastIdx]);
                                return (
                                  <tr key={item.index_} className="hover:bg-slate-50/80">
                                    {tbl.headers.map((_, cIdx) => {
                                      if (cIdx === lastIdx) {
                                        return (
                                          <td key={cIdx} className="py-2.5 px-4 text-right whitespace-nowrap">
                                            {url ? (
                                              <button onClick={() => followLink(url)} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800">
                                                Source <ExternalLink className="w-3 h-3" />
                                              </button>
                                            ) : (
                                              <span className="text-xs text-slate-400">{r[cIdx] || '—'}</span>
                                            )}
                                          </td>
                                        );
                                      }
                                      if (cIdx === 1 || (tbl.headers[cIdx] || '').toLowerCase().includes('status')) {
                                        return (
                                          <td key={cIdx} className="py-2.5 px-4">
                                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[cIdx])}`}>
                                              {r[cIdx] || '—'}
                                            </span>
                                          </td>
                                        );
                                      }
                                      return (
                                        <td key={cIdx} className={`py-2.5 px-4 text-xs ${cIdx === 0 ? 'font-medium text-slate-900 whitespace-nowrap' : 'text-slate-700 max-w-xs'}`}>
                                          {r[cIdx] || '—'}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {/* ================= EXAM LIBRARY (10 DEDICATED PAGES) ================= */}
        {activeTab === 'exams' && (
          <div className="space-y-4">
            <div className="flex gap-1.5 flex-wrap">
              {examTabs.map((et) => (
                <button
                  key={et.id}
                  onClick={() => setActiveExamTab(et.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    activeExamTab === et.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {et.label}
                </button>
              ))}
            </div>
            {examTabs.filter((e) => e.id === activeExamTab).map((et) => {
              const rows = et.range?.data || [];
              const matrix = parseTableByHeader(rows, 'Area');
              const q = globalSearch.trim().toLowerCase();
              const filtered = matrix.items.filter((it) => !q || (it.row || []).some((c) => String(c || '').toLowerCase().includes(q)));
              return (
                <div key={et.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-slate-200">
                    <h2 className="text-base font-semibold text-slate-900">{rows[0]?.row?.[0] || et.label}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{rows[1]?.row?.[0] || ''}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <tr>
                          {matrix.headers.map((h, i) => (
                            <th key={i} className="py-3 px-4">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filtered.map((item) => {
                          const r = item.row || [];
                          const url = extractFirstUrl(r[7]);
                          return (
                            <tr key={item.index_} className="hover:bg-slate-50/80">
                              <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">{r[0] || '—'}</td>
                              <td className="py-2.5 px-4 font-medium text-slate-800">{r[1] || '—'}</td>
                              <td className="py-2.5 px-4 text-xs text-slate-600 max-w-sm">{r[2] || '—'}</td>
                              <td className="py-2.5 px-4 text-xs font-mono text-slate-700 whitespace-nowrap">{r[3] || '—'}</td>
                              <td className="py-2.5 px-4">
                                <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[4])}`}>
                                  {r[4] || '—'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs">{r[5] || '—'}</td>
                              <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">{r[6] || '—'}</td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                {url && (
                                  <button onClick={() => followLink(url)} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800">
                                    Official <ExternalLink className="w-3 h-3" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ================= TAB 2: MASTER TIMELINE ================= */}
        {activeTab === 'timeline' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Master Timeline (Nov 2026 – Feb 2028)</h2>
                <p className="text-xs text-slate-500">Live days-until-start calculated by Google Sheets</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  {['TABLE', 'MONTH', 'QUARTER'].map((v) => (
                    <button
                      key={v}
                      onClick={() => setTimelineView(v)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md ${timelineView === v ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600'}`}
                    >
                      {v === 'TABLE' ? 'List' : v === 'MONTH' ? 'Month' : 'Quarter'}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={timelineSearch}
                    onChange={(e) => setTimelineSearch(e.target.value)}
                    placeholder="Search milestones..."
                    className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <select
                  value={timelineWorkstream}
                  onChange={(e) => setTimelineWorkstream(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {workstreams.map((ws) => (
                    <option key={ws} value={ws}>
                      {ws === 'ALL' ? 'All Workstreams' : ws}
                    </option>
                  ))}
                </select>
                <select
                  value={timelinePriority}
                  onChange={(e) => setTimelinePriority(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {priorities.map((pr) => (
                    <option key={pr} value={pr}>
                      {pr === 'ALL' ? 'All Priorities' : pr}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() =>
                    setTimelineModal({
                      mode: 'insert',
                      values: ['', '', '', 'MBA', '', '[Tentative]', 'Medium', '', '']
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <Plus className="w-4 h-4" /> Add Milestone
                </button>
              </div>
            </div>

            {timelineView === 'TABLE' ? (
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Start</th>
                      <th className="py-3 px-4">End</th>
                      <th className="py-3 px-4">Workstream</th>
                      <th className="py-3 px-4">Task / Milestone</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4 text-right">Days Left</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTimeline.map((item) => {
                      const r = item.row || [];
                      const daysLeft = r[9];
                      const url = extractFirstUrl(r[8]);
                      const isDone = String(r[5] || '').toLowerCase().includes('completed');
                      const dDiff = diffDays(String(r[0] || ''), planningAsOf);
                      const computedState = isDone ? 'Completed' : dDiff !== null && dDiff < 0 ? 'Overdue' : 'Upcoming';
                      return (
                        <tr key={item.index_} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">{r[0]}</td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{r[1]}</td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-md">
                              {r[3]}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-900 font-medium max-w-md">
                            <div>{r[4]}</div>
                            {r[7] && <div className="text-xs text-slate-500 font-normal mt-0.5">{r[7]}</div>}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex flex-col gap-1">
                              <span className={`inline-block w-fit px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[5])}`}>
                                {r[5]}
                              </span>
                              <span className={`inline-block w-fit px-1.5 py-0.5 text-[10px] font-semibold rounded ${computedState === 'Completed' ? 'bg-emerald-100 text-emerald-800' : computedState === 'Overdue' ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'}`}>
                                {computedState}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[6])}`}>
                              {r[6]}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold">
                            {isErrorString(daysLeft) ? (
                              <span className="text-rose-600">{daysLeft}</span>
                            ) : daysLeft !== null && daysLeft !== undefined && daysLeft !== '' ? (
                              <span className={Number(daysLeft) <= 14 ? 'text-rose-600' : 'text-slate-700'}>
                                {formatNumber(daysLeft)}d
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {url && (
                                <button
                                  onClick={() => followLink(url)}
                                  title="Open official source"
                                  className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => updateItem(timelineRangeIdx, item.index_, [undefined, undefined, undefined, undefined, undefined, '[Completed]', undefined, undefined, undefined, undefined])}
                                title="Mark Complete"
                                className="p-1.5 text-slate-500 hover:text-emerald-600 rounded"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  setTimelineModal({
                                    mode: 'edit',
                                    rowIndex: item.index_,
                                    values: [...r.slice(0, 9)]
                                  })
                                }
                                title="Edit"
                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setConfirmDelete({ rangeIndex: timelineRangeIdx, rowIndex: item.index_, label: r[4] || 'this milestone' })}
                                title="Delete"
                                className="p-1.5 text-slate-500 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[650px] overflow-y-auto bg-slate-50/50">
                {(() => {
                  const groups = {};
                  filteredTimeline.forEach((item) => {
                    const r = item.row || [];
                    const key = timelineView === 'MONTH' ? (r[2] || String(r[0] || '').slice(0, 7) || 'Unscheduled') : getQuarterLabel(String(r[0] || ''));
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(item);
                  });
                  return Object.entries(groups).map(([groupName, items]) => (
                    <div key={groupName} className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                      <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-900">{groupName}</span>
                        <span className="text-xs font-medium text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">{items.length}</span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {items.map((item) => {
                          const r = item.row || [];
                          const isDone = String(r[5] || '').toLowerCase().includes('completed');
                          const dDiff = diffDays(String(r[0] || ''), planningAsOf);
                          const computedState = isDone ? 'Completed' : dDiff !== null && dDiff < 0 ? 'Overdue' : 'Upcoming';
                          return (
                            <div key={item.index_} className="p-3 text-xs space-y-1.5 hover:bg-slate-50">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-slate-500">{r[0]}</span>
                                <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${computedState === 'Completed' ? 'bg-emerald-100 text-emerald-800' : computedState === 'Overdue' ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'}`}>
                                  {computedState}
                                </span>
                              </div>
                              <div className="font-semibold text-slate-900">{r[4]}</div>
                              <div className="flex items-center justify-between pt-1">
                                <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">{r[3]}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => updateItem(timelineRangeIdx, item.index_, [undefined, undefined, undefined, undefined, undefined, '[Completed]', undefined, undefined, undefined, undefined])}
                                    title="Mark Complete"
                                    className="p-1 text-slate-400 hover:text-emerald-600"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setTimelineModal({ mode: 'edit', rowIndex: item.index_, values: [...r.slice(0, 9)] })}
                                    title="Edit"
                                    className="p-1 text-slate-400 hover:text-indigo-600"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: DOCS, SOP & LOR CHECKLIST ================= */}
        {activeTab === 'checklist' && (
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-slate-900">
                  Document & Portfolio Readiness ({checklistStats.done} of {checklistStats.total} ready)
                </span>
                <span className="text-sm font-bold text-indigo-600">{checklistStats.pct}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${checklistStats.pct}%` }}
                />
              </div>
            </div>

            {/* Checklist Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={checkSearch}
                      onChange={(e) => setCheckSearch(e.target.value)}
                      placeholder="Search documents..."
                      className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <select
                    value={checkCat}
                    onChange={(e) => setCheckCat(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {checklistCategories.map((c) => (
                      <option key={c} value={c}>
                        {c === 'ALL' ? 'All Categories' : c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={checkStatus}
                    onChange={(e) => setCheckStatus(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {['ALL', 'Not started', 'In progress', 'Ready', 'Submitted', 'N/A'].map((s) => (
                      <option key={s} value={s}>
                        {s === 'ALL' ? 'All Statuses' : s}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() =>
                    setCheckModal({
                      mode: 'insert',
                      values: ['Academic', '', "All master's", 'Not started', '', '', '', '']
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <Plus className="w-4 h-4" /> Add Document
                </button>
              </div>

              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Document / Task</th>
                      <th className="py-3 px-4">Needed For</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4">Target Date</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const grouped = {};
                      filteredChecklist.forEach((item) => {
                        const cat = item.row?.[0] || 'Other';
                        if (!grouped[cat]) grouped[cat] = [];
                        grouped[cat].push(item);
                      });
                      return Object.entries(grouped).map(([cat, items]) => (
                        <React.Fragment key={cat}>
                          <tr className="bg-slate-100/80">
                            <td colSpan={7} className="py-2 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">
                              {cat} ({items.length})
                            </td>
                          </tr>
                          {items.map((item) => {
                            const r = item.row || [];
                            const url = extractFirstUrl(r[7]);
                            return (
                              <tr key={item.index_} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-4 whitespace-nowrap">
                                  <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-md">
                                    {r[0]}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 max-w-md">
                                  <div className="font-medium text-slate-900">{r[1]}</div>
                                  {r[6] && <div className="text-xs text-slate-500 mt-0.5">{r[6]}</div>}
                                </td>
                                <td className="py-2.5 px-4 text-xs text-slate-600">{r[2]}</td>
                                <td className="py-2.5 px-4">
                                  <select
                                    value={r[3] || 'Not started'}
                                    onChange={(e) => {
                                      updateItem(checklistRangeIdx, item.index_, [undefined, undefined, undefined, e.target.value]);
                                    }}
                                    className={`px-2 py-1 text-xs font-medium rounded-md border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${getBadgeStyle(r[3])}`}
                                  >
                                    {['Not started', 'In progress', 'Ready', 'Submitted', 'N/A'].map((st) => (
                                      <option key={st} value={st} className="bg-white text-slate-900">
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5 px-4 text-xs text-slate-700">{r[4] || '—'}</td>
                                <td className="py-2.5 px-4 text-xs font-mono text-slate-700">{r[5] || '—'}</td>
                                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    {url && (
                                      <button
                                        onClick={() => followLink(url)}
                                        className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                                      >
                                        <ExternalLink className="w-4 h-4" />
                                      </button>
                                    )}
                                    <button
                                      onClick={() =>
                                        setCheckModal({
                                          mode: 'edit',
                                          rowIndex: item.index_,
                                          values: [...r.slice(0, 8)]
                                        })
                                      }
                                      className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setConfirmDelete({ rangeIndex: checklistRangeIdx, rowIndex: item.index_, label: r[1] || 'this document' })}
                                      className="p-1.5 text-slate-500 hover:text-rose-600 rounded"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: BUDGET & ROI CALCULATOR ================= */}
        {activeTab === 'budget' && (
          <div className="space-y-6">
            {/* Budget Controls: Currency, Exchange Rates, Scenario & Loan EMI */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Currency &amp; Scenario Controls</h2>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 mr-1.5">Display:</span>
                    {['INR', 'USD', 'EUR', 'GBP'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setBudgetCurrency(c)}
                        className={`px-2.5 py-1 rounded border mr-1 font-medium ${budgetCurrency === c ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div>
                    <span className="text-slate-500 mr-1.5">Scenario:</span>
                    {['LOW', 'EXPECTED', 'HIGH'].map((sc) => (
                      <button
                        key={sc}
                        onClick={() => setBudgetScenario(sc)}
                        className={`px-2.5 py-1 rounded border mr-1 font-medium ${budgetScenario === sc ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200'}`}
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                  {['USD', 'EUR', 'GBP'].map((cur) => (
                    <div key={cur}>
                      <label className="block text-slate-500 mb-0.5">1 {cur} (INR)</label>
                      <input
                        type="number"
                        value={fxRates[cur]}
                        onChange={(e) => setFxRates({ ...fxRates, [cur]: Number(e.target.value) || 1 })}
                        className="w-full px-2 py-1 border border-slate-200 rounded"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Education Loan &amp; EMI Estimator</h2>
                  <span className="text-sm font-bold text-indigo-600">{formatINR(monthlyEMI)} / mo</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="block text-slate-500 mb-0.5">Loan (INR)</label>
                    <input type="number" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded" />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-0.5">Interest (% p.a.)</label>
                    <input type="number" step="0.1" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded" />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-0.5">Tenure (Years)</label>
                    <input type="number" value={loanYears} onChange={(e) => setLoanYears(e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded" />
                  </div>
                </div>
              </div>
            </section>

            {/* Visual Cost Comparison */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Net Estimated Cost & Planning Range by Pathway (INR)</h2>
                  <p className="text-xs text-slate-500">
                    Bar shows Net Estimated Cost (Google Sheets formula); shaded band shows Low–High planning range
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2 rounded-sm bg-indigo-600 inline-block" /> Net Cost
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2 rounded-sm bg-sky-200 border border-sky-300 inline-block" /> Low–High Range
                  </span>
                </div>
              </div>
              <div className="space-y-3">
                {budgetRows.map((item) => {
                  const r = item.row || [];
                  const activeCost = budgetScenario === 'LOW' ? r[6] : budgetScenario === 'HIGH' ? r[7] : r[5];
                  const lowRange = Number(r[6]);
                  const highRange = Number(r[7]);
                  const netPct = Number.isFinite(Number(activeCost)) ? budgetScale(Number(activeCost)) : 0;
                  const lowPct = Number.isFinite(lowRange) ? budgetScale(lowRange) : 0;
                  const highPct = Number.isFinite(highRange) ? budgetScale(highRange) : 0;
                  return (
                    <div key={item.index_} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <div className="col-span-4 sm:col-span-3 font-medium text-slate-700 truncate" title={r[0]}>
                        {r[0]}
                      </div>
                      <div className="col-span-4 sm:col-span-6 relative bg-slate-100 rounded-full h-3.5 overflow-hidden">
                        {Number.isFinite(lowRange) && Number.isFinite(highRange) && highPct > lowPct && (
                          <div
                            className="absolute top-0 bottom-0 bg-sky-200/80 border-x border-sky-400"
                            style={{ left: `${lowPct}%`, width: `${Math.max(2, highPct - lowPct)}%` }}
                            title={`Range: ${formatBudgetVal(lowRange)} – ${formatBudgetVal(highRange)}`}
                          />
                        )}
                        <div
                          className="relative h-full bg-indigo-600 rounded-full transition-all duration-300 opacity-90"
                          style={{ width: `${Math.max(2, netPct)}%` }}
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-3 text-right font-mono">
                        <span className="font-semibold text-slate-900">
                          {isErrorString(activeCost) ? <span className="text-rose-600">{activeCost}</span> : formatBudgetVal(activeCost)}
                        </span>
                        <span className="hidden md:inline text-slate-400 ml-1.5">
                          ({formatBudgetVal(r[6])}–{formatBudgetVal(r[7])})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Editable Budget Table */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Editable Budget & Payback Model</h2>
                <p className="text-xs text-slate-500">
                  Click Edit on any row to update Tuition, Living, Tests/APS, Scholarship, Low/High Range, or Monthly Savings. Net Cost & Payback recalculate in Google Sheets.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Pathway / Scenario</th>
                      <th className="py-3 px-4 text-right">Tuition</th>
                      <th className="py-3 px-4 text-right">Living</th>
                      <th className="py-3 px-4 text-right">Tests / APS</th>
                      <th className="py-3 px-4 text-right">Scholarship</th>
                      <th className="py-3 px-4 text-right bg-emerald-50/60 text-emerald-900">Net Cost (Sheet)</th>
                      <th className="py-3 px-4 text-right">Low Range</th>
                      <th className="py-3 px-4 text-right">High Range</th>
                      <th className="py-3 px-4 text-right">Monthly Savings</th>
                      <th className="py-3 px-4 text-right bg-indigo-50/60 text-indigo-900">Payback (Mo)</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {budgetRows.map((item) => {
                      const r = item.row || [];
                      const isEditing = editingBudgetIdx === item.index_;
                      return (
                        <tr key={item.index_} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            <div>{r[0]}</div>
                            {r[10] && <div className="text-xs text-slate-500 font-normal max-w-xs truncate" title={r[10]}>{r[10]}</div>}
                          </td>
                          {[1, 2, 3, 4].map((col) => (
                            <td key={col} className="py-2.5 px-4 text-right font-mono text-xs">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={budgetForm[col] ?? ''}
                                  onChange={(e) => setBudgetForm({ ...budgetForm, [col]: e.target.value })}
                                  className="w-24 px-2 py-1 text-right border border-indigo-300 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                              ) : (
                                formatBudgetVal(r[col])
                              )}
                            </td>
                          ))}
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-bold text-emerald-800 bg-emerald-50/30">
                            {isErrorString(r[5]) ? <span className="text-rose-600">{r[5]}</span> : formatBudgetVal(r[5])}
                          </td>
                          {[6, 7].map((col) => (
                            <td key={col} className="py-2.5 px-4 text-right font-mono text-xs text-slate-600">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={budgetForm[col] ?? ''}
                                  onChange={(e) => setBudgetForm({ ...budgetForm, [col]: e.target.value })}
                                  className="w-24 px-2 py-1 text-right border border-indigo-300 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                              ) : (
                                formatBudgetVal(r[col])
                              )}
                            </td>
                          ))}
                          <td className="py-2.5 px-4 text-right font-mono text-xs">
                            {isEditing ? (
                              <input
                                type="number"
                                value={budgetForm[8] ?? ''}
                                onChange={(e) => setBudgetForm({ ...budgetForm, 8: e.target.value })}
                                className="w-24 px-2 py-1 text-right border border-indigo-300 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            ) : (
                              formatBudgetVal(r[8])
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-indigo-800 bg-indigo-50/30">
                            {isErrorString(r[9]) ? (
                              <span className="text-rose-600">{r[9]}</span>
                            ) : r[9] !== null && r[9] !== undefined && r[9] !== '' ? (
                              `${formatNumber(r[9])} mo`
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex gap-1">
                                <button
                                  onClick={() => {
                                    updateItem(budgetRangeIdx, item.index_, [
                                      undefined,
                                      Number(budgetForm[1] || 0),
                                      Number(budgetForm[2] || 0),
                                      Number(budgetForm[3] || 0),
                                      Number(budgetForm[4] || 0),
                                      undefined,
                                      Number(budgetForm[6] || 0),
                                      Number(budgetForm[7] || 0),
                                      Number(budgetForm[8] || 0),
                                      undefined
                                    ]);
                                    setEditingBudgetIdx(null);
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium bg-indigo-600 text-white rounded hover:bg-indigo-700"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingBudgetIdx(null)}
                                  className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded hover:bg-slate-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setEditingBudgetIdx(item.index_);
                                  setBudgetForm({
                                    1: r[1] ?? 0,
                                    2: r[2] ?? 0,
                                    3: r[3] ?? 0,
                                    4: r[4] ?? 0,
                                    6: r[6] ?? 0,
                                    7: r[7] ?? 0,
                                    8: r[8] ?? 0
                                  });
                                }}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 5: PERSONAL APPLICATION TRACKER ================= */}
        {activeTab === 'tracker' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Personal Application Tracker (2027–2028)</h2>
                <p className="text-xs text-slate-500">
                  {activeTrackerRows.length} active programmes logged. Days to deadline recalculates in Google Sheets.
                </p>
              </div>
              <button
                onClick={openTrackerAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4" /> Add Programme
              </button>
            </div>

            {activeTrackerRows.length === 0 ? (
              <div className="p-12 text-center">
                <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-900">No applications logged yet</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Start adding your shortlisted universities and programmes to track deadlines, exam requirements, and funding status.
                </p>
                <button
                  onClick={openTrackerAdd}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <Plus className="w-4 h-4" /> Add First Programme
                </button>
              </div>
            ) : (
              <>
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 text-xs">
                  {[
                    { key: 'country', label: 'Country', idx: 2 },
                    { key: 'degree', label: 'Degree', idx: 3 },
                    { key: 'intake', label: 'Intake', idx: 4 },
                    { key: 'tier', label: 'Tier', idx: 5 },
                    { key: 'status', label: 'Status', idx: 9 }
                  ].map((f) => {
                    const opts = Array.from(new Set(activeTrackerRows.map((it) => it.row?.[f.idx]).filter(Boolean)));
                    return (
                      <select
                        key={f.key}
                        value={trackerFilters[f.key]}
                        onChange={(e) => setTrackerFilters({ ...trackerFilters, [f.key]: e.target.value })}
                        className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="ALL">All {f.label}s</option>
                        {opts.map((o) => (
                          <option key={String(o)} value={String(o)}>{String(o)}</option>
                        ))}
                      </select>
                    );
                  })}
                </div>
                <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Institution & Programme</th>
                      <th className="py-3 px-4">Country / Degree</th>
                      <th className="py-3 px-4">Intake / Tier</th>
                      <th className="py-3 px-4">Deadline</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Est. Cost (INR)</th>
                      <th className="py-3 px-4 text-right">Days Left</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTrackerRows.map((item) => {
                      const r = item.row || [];
                      const url = extractFirstUrl(r[13]);
                      return (
                        <tr key={item.index_} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">{r[0] || '—'}</div>
                            <div className="text-xs text-slate-600">{r[1] || '—'}</div>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-700">
                            <div>{r[2] || '—'}</div>
                            <div className="text-slate-500">{r[3] || '—'}</div>
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <span className="font-medium text-slate-800">{r[4] || '—'}</span>
                            {r[5] && (
                              <span className="ml-1.5 px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">
                                {r[5]}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <div className="font-mono text-slate-800">{r[7] || '—'}</div>
                            <div className="text-slate-500">{r[8] || ''}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle(r[9])}`}>
                              {r[9] || 'Researching'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-800">
                            {formatINR(r[10])}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold">
                            {isErrorString(r[11]) ? (
                              <span className="text-rose-600">{r[11]}</span>
                            ) : r[11] !== null && r[11] !== undefined && r[11] !== '' ? (
                              `${formatNumber(r[11])}d`
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {url && (
                                <button
                                  onClick={() => followLink(url)}
                                  className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  setTrackerModal({
                                    mode: 'edit',
                                    rowIndex: item.index_,
                                    values: [
                                      r[0] ?? '',
                                      r[1] ?? '',
                                      r[2] ?? '',
                                      r[3] ?? '',
                                      r[4] ?? '',
                                      r[5] ?? '',
                                      r[6] ?? '',
                                      r[7] ?? '',
                                      r[8] ?? '',
                                      r[9] ?? '',
                                      r[10] ?? '',
                                      r[12] ?? '',
                                      r[13] ?? ''
                                    ]
                                  })
                                }
                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setConfirmDelete({ rangeIndex: trackerRangeIdx, rowIndex: item.index_, label: `${r[0] || ''} ${r[1] || ''}`.trim() || 'this programme' })}
                                className="p-1.5 text-slate-500 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* ================= MODALS ================= */}
      {/* Timeline Modal */}
      {timelineModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {timelineModal.mode === 'insert' ? 'Add Timeline Milestone' : 'Edit Timeline Milestone'}
              </h3>
              <button onClick={() => setTimelineModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Start Date (YYYY-MM-DD)</label>
                <input
                  type="text"
                  value={timelineModal.values[0] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[0] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">End Date (YYYY-MM-DD)</label>
                <input
                  type="text"
                  value={timelineModal.values[1] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[1] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Workstream</label>
                <input
                  type="text"
                  value={timelineModal.values[3] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[3] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
                <input
                  type="text"
                  value={timelineModal.values[6] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[6] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Task / Milestone</label>
                <input
                  type="text"
                  value={timelineModal.values[4] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[4] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Status / Confidence</label>
                <input
                  type="text"
                  value={timelineModal.values[5] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[5] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Notes / Dependency</label>
                <input
                  type="text"
                  value={timelineModal.values[7] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[7] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Official Source URL</label>
                <input
                  type="text"
                  value={timelineModal.values[8] || ''}
                  onChange={(e) => {
                    const v = [...timelineModal.values];
                    v[8] = e.target.value;
                    setTimelineModal({ ...timelineModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setTimelineModal(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const payload = [...timelineModal.values.slice(0, 9), undefined];
                  if (timelineModal.mode === 'insert') {
                    insertItem(timelineRangeIdx, undefined, payload);
                  } else {
                    updateItem(timelineRangeIdx, timelineModal.rowIndex, payload);
                  }
                  setTimelineModal(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checklist Modal */}
      {checkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {checkModal.mode === 'insert' ? 'Add Document Task' : 'Edit Document Task'}
              </h3>
              <button onClick={() => setCheckModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                <input
                  type="text"
                  value={checkModal.values[0] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[0] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={checkModal.values[3] || 'Not started'}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[3] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  {['Not started', 'In progress', 'Ready', 'Submitted', 'N/A'].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Document / Task</label>
                <input
                  type="text"
                  value={checkModal.values[1] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[1] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Needed For</label>
                <input
                  type="text"
                  value={checkModal.values[2] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[2] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Owner</label>
                <input
                  type="text"
                  value={checkModal.values[4] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[4] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Target Date</label>
                <input
                  type="text"
                  value={checkModal.values[5] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[5] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Notes / Quality Check</label>
                <input
                  type="text"
                  value={checkModal.values[6] || ''}
                  onChange={(e) => {
                    const v = [...checkModal.values];
                    v[6] = e.target.value;
                    setCheckModal({ ...checkModal, values: v });
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCheckModal(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (checkModal.mode === 'insert') {
                    insertItem(checklistRangeIdx, undefined, checkModal.values);
                  } else {
                    updateItem(checklistRangeIdx, checkModal.rowIndex, checkModal.values);
                  }
                  setCheckModal(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tracker Modal */}
      {trackerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {trackerModal.mode === 'insert' ? 'Add Programme' : 'Edit Programme'}
              </h3>
              <button onClick={() => setTrackerModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                { idx: 0, label: 'Institution' },
                { idx: 1, label: 'Programme' },
                { idx: 2, label: 'Country' },
                { idx: 3, label: 'Degree' },
                { idx: 4, label: 'Intake Year' },
                { idx: 5, label: 'Tier' },
                { idx: 6, label: 'Required Exams' },
                { idx: 7, label: 'Application Deadline (YYYY-MM-DD)' },
                { idx: 8, label: 'Date Confidence' },
                { idx: 9, label: 'Application Status' },
                { idx: 10, label: 'Estimated Total Cost (INR)', type: 'number' },
                { idx: 11, label: 'Funding / Scholarship Status' },
                { idx: 12, label: 'Official Programme URL / Notes', full: true }
              ].map((field) => (
                <div key={field.idx} className={field.full ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{field.label}</label>
                  <input
                    type={field.type || 'text'}
                    value={trackerModal.values[field.idx] || ''}
                    onChange={(e) => {
                      const v = [...trackerModal.values];
                      v[field.idx] = e.target.value;
                      setTrackerModal({ ...trackerModal, values: v });
                    }}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setTrackerModal(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const v = trackerModal.values;
                  const payload = [
                    v[0],
                    v[1],
                    v[2],
                    v[3],
                    v[4],
                    v[5],
                    v[6],
                    v[7],
                    v[8],
                    v[9],
                    v[10] ? Number(v[10]) : '',
                    undefined,
                    v[11],
                    v[12]
                  ];
                  if (trackerModal.mode === 'insert') {
                    insertItem(trackerRangeIdx, undefined, payload);
                  } else {
                    updateItem(trackerRangeIdx, trackerModal.rowIndex, payload);
                  }
                  setTrackerModal(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Save Programme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Confirm Deletion</h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete <span className="font-semibold text-slate-900">{confirmDelete.label}</span>? This will update the Google Sheet.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteItem(confirmDelete.rangeIndex, confirmDelete.rowIndex);
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
