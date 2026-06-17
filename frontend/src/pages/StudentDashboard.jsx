import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import { LogIn } from "lucide-react";

export default function StudentDashboard() {
  const [code, setCode] = useState("");
  const [exam, setExam] = useState(null);
  const nav = useNavigate();

  const lookup = async () => {
    if (!code.trim()) return;
    try {
      const { data } = await api.get(`/exams/by-code/${code.trim().toUpperCase()}`);
      setExam(data);
    } catch (e) { toast.error(formatApiError(e)); setExam(null); }
  };

  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto p-6 pt-12">
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-2">Student console</div>
        <h1 className="text-4xl font-bold tracking-tight">Join an exam</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-2 mb-8">
          Enter the 6-character code your teacher shared. You'll verify your ID photo before starting.
        </p>

        <div className="border border-[var(--border-1)] bg-white p-6">
          <Label className="text-xs uppercase tracking-wider">Exam code</Label>
          <div className="flex gap-2 mt-1">
            <Input data-testid={TID.sJoinCode} value={code}
              onChange={(e)=>setCode(e.target.value.toUpperCase())}
              maxLength={8} placeholder="ABC123"
              className="rounded-none mono tracking-[0.4em] text-lg uppercase" />
            <Button data-testid={TID.sJoinBtn} onClick={lookup}
              className="rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white h-11 px-5">
              <LogIn size={16} className="mr-2" /> Look up
            </Button>
          </div>
          {exam && (
            <div className="mt-6 border border-[var(--border-1)] p-4 fade-in">
              <div className="mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">Exam found</div>
              <div className="mt-1 text-lg font-semibold">{exam.title}</div>
              <div className="text-sm text-[var(--text-secondary)] mt-1">
                {exam.duration_minutes} minutes · {exam.questions?.length || 0} questions · by {exam.teacher_name}
              </div>
              {exam.instructions && (
                <div className="text-sm mt-3 text-[var(--text-primary)] border-l-2 border-[var(--bg-dark)] pl-3 whitespace-pre-wrap">
                  {exam.instructions}
                </div>
              )}
              <Button onClick={() => nav(`/student/start/${exam.code}`)}
                className="mt-5 rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white">
                Proceed to verification →
              </Button>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
