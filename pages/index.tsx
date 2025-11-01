
// pages/index.tsx
import React, { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";

// ---------------- Firebase Anonymous (v9 modular) ----------------
// Use Vercel env vars: NEXT_PUBLIC_FIREBASE_*
// Provide fallbacks for local dev (replace <> before deploy)
import { initializeApp, getApps } from "firebase/app";
import { getAuth, onAuthStateChanged, signInAnonymously } from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "<YOUR_API_KEY>",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "<YOUR_AUTH_DOMAIN>",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "<YOUR_PROJECT_ID>",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "<YOUR_STORAGE_BUCKET>",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "<YOUR_SENDER_ID>",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "<YOUR_APP_ID>",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------- helpers ----------
function pmtForFV({ fv, rateMonthly, periods }: { fv: number; rateMonthly: number; periods: number }) {
  if (!rateMonthly || rateMonthly === 0) return fv / periods;
  const numerator = fv * rateMonthly;
  const denom = Math.pow(1 + rateMonthly, periods) - 1;
  return denom === 0 ? fv / periods : numerator / denom;
}

function formatNumber(n: any) {
  if (n === null || n === undefined || isNaN(n)) return "";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(n));
}

function parseNumber(str: any) {
  if (typeof str !== "string") return Number(str) || 0;
  const clean = str.replace(/,/g, "").trim();
  const val = Number(clean);
  return isFinite(val) ? val : 0;
}

// ---------- Goal Form ----------
function GoalForm({ onAdd, onUpdate, goalToEdit, clearEdit }:
  { onAdd: (g:any)=>void; onUpdate:(id:string, g:any)=>void; goalToEdit:any; clearEdit:()=>void }) {

  const [name, setName] = useState("הגדלת ההון הזוגי");
  const [customName, setCustomName] = useState("");

  const [targetStr, setTargetStr] = useState(formatNumber(100000));
  const [initialStr, setInitialStr] = useState(formatNumber(0));
  const [years, setYears] = useState(5);

  const [manualReturn, setManualReturn] = useState(false);
  const [annualReturnPct, setAnnualReturnPct] = useState(8); // default S&P

  useEffect(() => {
    if (!goalToEdit) {
      if (name === "קניית דירה") setTargetStr(formatNumber(400000));
      else if (name === "הגדלת ההון הזוגי") setTargetStr(formatNumber(100000));
      else if (name === "אחר") setTargetStr(formatNumber(10000));
    }
  }, [name, goalToEdit]);

  useEffect(() => {
    if (goalToEdit) {
      setName(goalToEdit.name === "אחר" ? "אחר" : goalToEdit.name);
      setCustomName(goalToEdit.name === "אחר" ? goalToEdit.customName || "" : "");
      setTargetStr(formatNumber(goalToEdit.target));
      setInitialStr(formatNumber(goalToEdit.initial));
      setYears(goalToEdit.years);
      setAnnualReturnPct(goalToEdit.annualReturnPct ?? 8);
      setManualReturn(goalToEdit.manualReturn ?? false);
    }
  }, [goalToEdit]);

  const target = parseNumber(targetStr);
  const initial = parseNumber(initialStr);
  const months = years * 12;
  const rateMonthly = (annualReturnPct / 100) / 12;

  const monthlyNoReturn = useMemo(
    () => Math.max(0, pmtForFV({ fv: Math.max(0, target - initial), rateMonthly: 0, periods: months })),
    [target, initial, months]
  );

  const monthlyWithReturn = useMemo(
    () => Math.max(0, pmtForFV({ fv: Math.max(0, target - initial), rateMonthly, periods: months })),
    [target, initial, months, rateMonthly]
  );

  const currency = (n:number) =>
    new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", maximumFractionDigits: 0 }).format(
      isFinite(n) ? n : 0
    );

  const displayName = name === "אחר" ? (customName || "מטרה מותאמת אישית") : name;

  const resetForm = () => {
    setName("הגדלת ההון הזוגי");
    setCustomName("");
    setTargetStr(formatNumber(100000));
    setInitialStr(formatNumber(0));
    setYears(5);
    setAnnualReturnPct(8);
    setManualReturn(false);
  };

  const handleSubmit = () => {
    const payload = {
      name,
      customName: name === "אחר" ? customName : undefined,
      label: displayName,
      target,
      years,
      initial,
      annualReturnPct,
      manualReturn,
      monthlyWithReturn: Math.round(monthlyWithReturn),
      monthlyNoReturn: Math.round(monthlyNoReturn),
      createdAt: serverTimestamp(),
    };
    if (goalToEdit) {
      onUpdate(goalToEdit.id, payload);
      clearEdit();
    } else {
      onAdd(payload);
    }
    resetForm();
  };

  return (
    <div className="p-5 rounded-2xl shadow-lg bg-white/70 backdrop-blur border">
      <h2 className="text-xl font-semibold mb-4">הגדרת מטרה</h2>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">שם המטרה</label>
            <select
              className="w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring"
              value={name}
              onChange={(e) => setName(e.target.value)}
            >
              <option>הגדלת ההון הזוגי</option>
              <option>קניית דירה</option>
              <option>אחר</option>
            </select>
          </div>
          {name === "אחר" && (
            <div>
              <label className="block text-sm mb-1">תיאור קצר</label>
              <input
                className="w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="לדוגמה: רכב, טיול גדול, לימודים"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">סכום יעד (₪)</label>
            <input
              type="text"
              inputMode="numeric"
              className="w-full px-3 py-2 rounded-xl border"
              value={targetStr}
              onChange={(e) => setTargetStr(formatNumber(parseNumber(e.target.value)))}
            />
          </div>
          <div>
            <label className="block text-sm mb-1">הון התחלתי (₪)</label>
            <input
              type="text"
              inputMode="numeric"
              className="w-full px-3 py-2 rounded-xl border"
              value={initialStr}
              onChange={(e) => setInitialStr(formatNumber(parseNumber(e.target.value)))}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">טווח (שנים)</label>
            <input
              type="number"
              min={1}
              className="w-full px-3 py-2 rounded-xl border"
              value={years}
              onChange={(e) => setYears(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-sm mb-1">בחירת מסלול השקעה פשוט</label>
            <div className="flex flex-wrap gap-2 items-center">
              <button
                type="button"
                onClick={() => { setAnnualReturnPct(8); setManualReturn(false); }}
                className={`px-3 py-2 rounded-lg border ${annualReturnPct === 8 && !manualReturn ? 'bg-black text-white' : 'bg-white'}`}
              >
                S&P 500 (מומלץ) ~8%
              </button>
              <button
                type="button"
                onClick={() => { setAnnualReturnPct(10); setManualReturn(false); }}
                className={`px-3 py-2 rounded-lg border ${annualReturnPct === 10 && !manualReturn ? 'bg-black text-white' : 'bg-white'}`}
              >
                Nasdaq‑100 ~10%
              </button>
              <button
                type="button"
                onClick={() => { setAnnualReturnPct(0); setManualReturn(false); }}
                className={`px-3 py-2 rounded-lg border ${annualReturnPct === 0 && !manualReturn ? 'bg-black text-white' : 'bg-white'}`}
              >
                בלי השקעה 0%
              </button>
              <button
                type="button"
                onClick={() => { setManualReturn(true); }}
                className={`px-3 py-2 rounded-lg border ${manualReturn ? 'bg-black text-white' : 'bg-white'}`}
              >
                אחר (הזינו תשואה)
              </button>
              {manualReturn && (
                <span className="inline-flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min={-50}
                    max={50}
                    className="w-28 px-3 py-2 rounded-lg border text-sm"
                    value={annualReturnPct}
                    onChange={(e) => setAnnualReturnPct(Number(e.target.value))}
                  />
                  <span className="text-sm">% תשואה שנתית</span>
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1">המספרים הם ממוצעים רב‑שנתיים משוערים, לשימוש קל בלבד.</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border">
            <div className="text-sm text-slate-700">ללא השקעה</div>
            <div className="text-2xl font-semibold">{currency(monthlyNoReturn)}</div>
          </div>
          <div className="p-4 rounded-xl bg-emerald-50 border">
            <div className="text-sm text-emerald-700">עם השקעה</div>
            <div className="text-2xl font-semibold text-emerald-700">{currency(monthlyWithReturn)}</div>
          </div>
        </div>

        <div className="pt-4 flex flex-wrap gap-3">
          <button className="px-4 py-2 rounded-xl bg-black text-white hover:opacity-90" onClick={handleSubmit}>
            {goalToEdit ? "עדכון מטרה" : "הוסף לרשימת מטרות"}
          </button>
          {goalToEdit && (
            <button className="px-4 py-2 rounded-xl border hover:bg-slate-50" onClick={() => { clearEdit(); resetForm(); }}>
              בטל עריכה
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Goals List ----------
function GoalsList({ goals, onRemove, onEdit }:{goals:any[]; onRemove:(id:string)=>void; onEdit:(g:any)=>void}) {
  const totalMonthlyWithReturn = goals.reduce((s, g) => s + (g.monthlyWithReturn || 0), 0);
  const totalMonthlyNoReturn = goals.reduce((s, g) => s + (g.monthlyNoReturn || 0), 0);

  const currency = (n:number) => new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", maximumFractionDigits: 0 }).format(n || 0);

  if (!goals.length) {
    return (
      <div className="p-5 rounded-2xl bg-white/70 border shadow-sm">
        <p className="text-slate-600">אין עדיין מטרות. הוסיפו מטרה בלשונית השמאלית.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-slate-50 border">
        <div className="flex flex-wrap gap-6 items-center">
          <div>
            <div className="text-sm text-slate-500">סה"כ חודשי (ללא תשואה)</div>
            <div className="text-xl font-semibold">{currency(totalMonthlyNoReturn)}</div>
          </div>
          <div>
            <div className="text-sm text-emerald-700">סה"כ חודשי (עם תשואה)</div>
            <div className="text-xl font-semibold text-emerald-700">{currency(totalMonthlyWithReturn)}</div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {goals.map((g) => (
          <motion.div key={g.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-2xl bg-white/80 border shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-base font-semibold">{g.label}</div>
                <div className="text-xs text-slate-500">יעד: {g.target?.toLocaleString?.("en-US")} ₪ • טווח: {g.years} שנים • תשואה משוערת {g.annualReturnPct}% • הון התחלתי {g.initial?.toLocaleString?.("en-US")} ₪</div>
              </div>
              <div className="flex items-center gap-2">
                <button className="text-slate-600 hover:text-blue-700" onClick={() => onEdit(g)} title="ערוך">✎</button>
                <button className="text-slate-500 hover:text-red-600" onClick={() => onRemove(g.id)} title="הסר">✕</button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border">
                <div className="text-xs text-slate-500">חודשי ללא תשואה</div>
                <div className="text-lg font-semibold">{(g.monthlyNoReturn || 0).toLocaleString("en-US")} ₪</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border">
                <div className="text-xs text-emerald-700">חודשי עם תשואה</div>
                <div className="text-lg font-semibold text-emerald-700">{(g.monthlyWithReturn || 0).toLocaleString("en-US")} ₪</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ---------- Fund Hints ----------
function FundHints() {
  return (
    <div className="p-5 rounded-2xl bg-white/70 border shadow-sm space-y-3">
      <h3 className="text-lg font-semibold">מסלולי השקעה מוצעים (פשוט)</h3>
      <p className="text-slate-700 text-sm">
        דיבידנד הוא חלק מהרווחים שחברה מחלקת למשקיעים. יש שתי אפשרויות:
        <br />• <span className="font-medium">קרן מחלקת</span> – הדיבידנד נכנס אליכם לחשבון.
        <br />• <span className="font-medium">קרן צוברת</span> – הדיבידנד מושקע אוטומטית וקונה לכם עוד יחידות.
      </p>
      <p className="text-slate-700 text-sm">
        בשיטה הצוברת, כל פעם שנקנות עוד יחידות – גם הן גדלות בעתיד. זה כמו כדור שלג שמתגלגל וצובר עוד ועוד, מה שעוזר להגדיל את החיסכון לאורך זמן.
      </p>

      <div className="grid md:grid-cols-2 gap-4 text-sm">
        <div className="p-3 rounded-xl bg-slate-50 border">
          <div className="font-medium mb-1">S&P 500 – קרנות צוברות דיבידנדים (פשוט להחזקה):</div>
          <ul className="list-disc pr-5 space-y-1">
            <li>
              iShares Core S&P 500 UCITS ETF (Acc) —{" "}
              <a
                href="https://www.blackrock.com/il/individual/en/products/253743/ishares-sp-500-b-ucits-etf-acc-fund"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline"
              >
                CSPX <span aria-hidden>↗</span>
              </a>
            </li>
            <li>
              Vanguard S&P 500 UCITS ETF (USD) Acc —{" "}
              <a
                href="https://fund-docs.vanguard.com/ie00bfmxxd54-en.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline"
              >
                VUAG <span aria-hidden>↗</span>
              </a>
            </li>
          </ul>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border">
          <div className="font-medium mb-1">Nasdaq‑100 – קרנות צוברות דיבידנדים:</div>
          <ul className="list-disc pr-5 space-y-1">
            <li>
              iShares NASDAQ‑100 UCITS ETF (Acc) —{" "}
              <a
                href="https://www.ishares.com/uk/individual/en/products/253741/ishares-nasdaq-100-ucits-etf"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline"
              >
                CNDX <span aria-hidden>↗</span>
              </a>
            </li>
            <li>
              Invesco EQQQ NASDAQ‑100 UCITS ETF (Acc) —{" "}
              <a
                href="https://www.invesco.com/il/en/financial-products/etfs/invesco-eqqq-nasdaq-100-ucits-etf-acc.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline"
              >
                EQQQ Acc <span aria-hidden>↗</span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// ---------- Quick Tests ----------
function QuickTests() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const p0 = pmtForFV({ fv: 100000, rateMonthly: 0, periods: 60 });
    console.assert(formatNumber(1000000) === "1,000,000", "formatNumber should add commas");
    console.assert(parseNumber("1,234") === 1234, "parseNumber should strip commas");
    console.assert(Math.abs(p0 - 1666.6667) < 0.1, "pmtForFV zero-rate basic check");
    const p1 = pmtForFV({ fv: 100000, rateMonthly: 0.08 / 12, periods: 60 });
    console.assert(isFinite(p1) && p1 > 0, "pmtForFV positive with rate");
    const p2 = pmtForFV({ fv: 100000, rateMonthly: 0.10 / 12, periods: 60 });
    console.assert(p2 > 0 && p2 < p1, "10% yearly should require less monthly than 8% for same FV");
  }, []);

  const examples = [
    { title: "formatNumber", input: 1000000, output: formatNumber(1000000) },
    { title: "parseNumber", input: "1,234", output: String(parseNumber("1,234")) },
    { title: "pmt zero-rate (100k/60)", input: "fv=100k,r=0,n=60", output: pmtForFV({ fv: 100000, rateMonthly: 0, periods: 60 }).toFixed(2) },
    { title: "pmt 8%/yr, 5y", input: "fv=100k,r=0.08/12,n=60", output: pmtForFV({ fv: 100000, rateMonthly: 0.08/12, periods: 60 }).toFixed(2) },
    { title: "pmt 10%/yr, 5y", input: "fv=100k,r=0.10/12,n=60", output: pmtForFV({ fv: 100000, rateMonthly: 0.10/12, periods: 60 }).toFixed(2) },
  ];

  return (
    <div className="p-3 rounded-xl bg-amber-50/60 border text-xs">
      <button className="px-3 py-1 rounded-lg border hover:bg-amber-100" onClick={() => setOpen(!open)}>
        {open ? "הסתר בדיקות (למתכנן)" : "הצג בדיקות (למתכנן)"}
      </button>
      {open && (
        <div className="mt-3 grid sm:grid-cols-2 gap-2">
          {examples.map((ex, i) => (
            <div key={i} className="p-2 rounded-lg bg-white border">
              <div className="font-medium">{ex.title}</div>
              <div className="text-slate-600">קלט: {String(ex.input)}</div>
              <div className="text-slate-900">פלט: {String(ex.output)}</div>
            </div>
          ))}
          <div className="p-2 rounded-lg bg-white border">
            <div className="font-medium">יעד ברירת מחדל לפי מטרה</div>
            <div className="text-slate-600">"קניית דירה" ⇒ 400,000 | "הגדלת ההון הזוגי" ⇒ 100,000 | "אחר" ⇒ 10,000</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- App ----------
export default function SavingsPlannerApp() {
  const [user, setUser] = useState<any>(null);
  const [goals, setGoals] = useState<any[]>([]);
  const [editGoal, setEditGoal] = useState<any>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) setUser(u);
      else signInAnonymously(auth).catch((err) => console.error("Anon sign-in failed", err));
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const goalsCol = collection(db, "users", user.uid, "goals");
    const q = query(goalsCol, orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const rows:any[] = snap.docs.map((d:any) => ({ id: d.id, ...d.data() }));
      setGoals(rows);
    });
    return () => unsub();
  }, [user]);

  const handleAddGoal = async (g:any) => {
    if (!user) return;
    const goalsCol = collection(db, "users", user.uid, "goals");
    await addDoc(goalsCol, g);
  };

  const handleRemoveGoal = async (id:string) => {
    if (!user || !id) return;
    await deleteDoc(doc(db, "users", user.uid, "goals", id));
  };

  const handleEditGoal = (g:any) => setEditGoal(g);

  const handleUpdateGoal = async (id:string, updated:any) => {
    if (!user || !id) return;
    const ref = doc(db, "users", user.uid, "goals", id);
    const { id: _omit, createdAt: _omit2, ...rest } = updated || {};
    await updateDoc(ref, rest);
  };

  const clearEdit = () => setEditGoal(null);

  return (
    <div dir="rtl" className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <header className="mb-8">
          <img src="/logo.svg" alt="חוסכים יחד" className="h-12 w-auto mb-3" />
          <h1 className="text-2xl md:text-3xl font-bold">מתכנן חיסכון אישי לזוג צעיר</h1>
          <p className="text-slate-600 mt-2 max-w-3xl">הגדירו מטרות, קבלו כמה צריך לחסוך בכל חודש, ובחרו מסלול השקעה פשוט בלחיצה אחת.</p>
          <div className="mt-2 text-xs text-slate-500">מצב שמירה: ענן אנונימי {user ? `• uid: ${user.uid.slice(0,6)}…` : "(מתחבר…)"}</div>
        </header>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <GoalForm onAdd={handleAddGoal} onUpdate={handleUpdateGoal} goalToEdit={editGoal} clearEdit={clearEdit} />
            <GoalsList goals={goals} onRemove={handleRemoveGoal} onEdit={handleEditGoal} />
            <QuickTests />
          </div>
          <div className="space-y-6">
            <FundHints />
          </div>
        </div>
      </div>
    </div>
  );
}
