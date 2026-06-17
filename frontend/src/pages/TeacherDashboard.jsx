import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { TID } from "@/constants/testIds";
import { Plus, X, Radio } from "lucide-react";
import { toast } from "sonner";

export default function TeacherDashboard() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", duration_minutes: 60, instructions: "" });
  const [questions, setQuestions] = useState([{ q: "", options: ["", "", "", ""] }]);
  const nav = useNavigate();

  const load = async () => {
    try {
      const { data } = await api.get("/exams");
      setExams(data);
    } catch (e) { toast.error(formatApiError(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      const body = {
        ...form,
        duration_minutes: parseInt(form.duration_minutes, 10),
        questions: questions.filter(q => q.q.trim()),
      };
      const { data } = await api.post("/exams", body);
      toast.success(`Exam created. Code: ${data.code}`);
      setOpen(false);
      setForm({ title: "", duration_minutes: 60, instructions: "" });
      setQuestions([{ q: "", options: ["", "", "", ""] }]);
      load();
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const addQ = () => setQuestions((qs) => [...qs, { q: "", options: ["", "", "", ""] }]);
  const updateQ = (i, q) => setQuestions(qs => qs.map((x, idx) => idx === i ? { ...x, q } : x));
  const updateOpt = (i, oi, v) => setQuestions(qs => qs.map((x, idx) => idx === i ? { ...x, options: x.options.map((o, oj) => oj === oi ? v : o) } : x));

  return (
    <>
      <Header />
      <main className="max-w-7xl mx-auto p-6">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-2">Teacher console</div>
            <h1 className="text-4xl font-bold tracking-tight">Your exams</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-2">Create an exam, share the 6-letter code, and watch the live grid.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid={TID.tCreateExamBtn}
                className="rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white h-11 px-5">
                <Plus size={16} className="mr-2" /> Create exam
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-none max-w-2xl border-[var(--border-1)]">
              <DialogHeader>
                <DialogTitle className="text-2xl tracking-tight">New exam</DialogTitle>
              </DialogHeader>
              <form onSubmit={submit} className="space-y-4 max-h-[70vh] overflow-y-auto">
                <div>
                  <Label className="text-xs uppercase tracking-wider">Title</Label>
                  <Input data-testid={TID.tExamTitle} value={form.title}
                    onChange={(e)=>setForm({...form, title: e.target.value})}
                    required className="rounded-none" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs uppercase tracking-wider">Duration (minutes)</Label>
                    <Input data-testid={TID.tExamDuration} type="number" min={1} value={form.duration_minutes}
                      onChange={(e)=>setForm({...form, duration_minutes: e.target.value})}
                      className="rounded-none" />
                  </div>
                </div>
                <div>
                  <Label className="text-xs uppercase tracking-wider">Instructions</Label>
                  <Textarea data-testid={TID.tExamInstructions} value={form.instructions}
                    onChange={(e)=>setForm({...form, instructions: e.target.value})}
                    rows={3} className="rounded-none" />
                </div>

                <div className="border-t border-[var(--border-1)] pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <Label className="text-xs uppercase tracking-wider">Questions</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addQ}
                      data-testid={TID.tAddQuestion}
                      className="rounded-none border-[var(--border-1)]">
                      <Plus size={14} className="mr-1" /> Add question
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {questions.map((q, i) => (
                      <div key={i} className="border border-[var(--border-1)] p-3">
                        <div className="mono text-[10px] text-[var(--text-secondary)] uppercase tracking-widest mb-1">Q{i+1}</div>
                        <Input value={q.q} onChange={(e)=>updateQ(i, e.target.value)}
                          placeholder="Question text" className="rounded-none mb-2" />
                        <div className="grid grid-cols-2 gap-2">
                          {q.options.map((opt, oi) => (
                            <Input key={oi} value={opt}
                              onChange={(e)=>updateOpt(i, oi, e.target.value)}
                              placeholder={`Option ${oi+1}`} className="rounded-none text-sm" />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <DialogFooter>
                  <Button data-testid={TID.tCreateSubmit} type="submit"
                    className="rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white">
                    Create exam
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? <div className="mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">Loading…</div> :
         exams.length === 0 ? (
          <div className="border border-dashed border-[var(--border-1)] p-12 text-center bg-white">
            <div className="mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">No exams yet</div>
            <div className="mt-2 text-[var(--text-primary)]">Create your first exam to get a join code.</div>
          </div>
        ) : (
          <div className="border border-[var(--border-1)] bg-white stagger">
            <div className="grid grid-cols-12 px-4 py-3 border-b border-[var(--border-1)] mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">
              <div className="col-span-5">Title</div>
              <div className="col-span-2">Code</div>
              <div className="col-span-2">Duration</div>
              <div className="col-span-3 text-right">Action</div>
            </div>
            {exams.map((ex) => (
              <div key={ex.id} data-testid={TID.tExamRow}
                className="grid grid-cols-12 px-4 py-4 border-b border-[var(--border-1)] last:border-b-0 items-center hover:bg-slate-50 fade-in">
                <div className="col-span-5">
                  <div className="font-semibold">{ex.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">{ex.questions?.length || 0} questions · {new Date(ex.created_at).toLocaleDateString()}</div>
                </div>
                <div className="col-span-2">
                  <span className="mono font-semibold tracking-widest text-[var(--bg-dark)] bg-slate-100 px-2 py-1">{ex.code}</span>
                </div>
                <div className="col-span-2 mono text-sm">{ex.duration_minutes} min</div>
                <div className="col-span-3 text-right">
                  <Button data-testid={TID.tOpenLive} onClick={() => nav(`/teacher/live/${ex.id}`)}
                    variant="outline" size="sm"
                    className="rounded-none border-[var(--border-1)] hover:bg-[var(--bg-dark)] hover:text-white">
                    <Radio size={14} className="mr-1" /> Live monitor
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
