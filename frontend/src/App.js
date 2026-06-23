import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "@/App.css";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import { installClientErrorReporter } from "@/lib/errorReporter";

installClientErrorReporter();

import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import RoleChoose from "@/pages/RoleChoose";
import TeacherDashboard from "@/pages/TeacherDashboard";
import TeacherExamStart from "@/pages/TeacherExamStart";
import TeacherLive from "@/pages/TeacherLive";
import TeacherReport from "@/pages/TeacherReport";
import StudentDashboard from "@/pages/StudentDashboard";
import StudentExamStart from "@/pages/StudentExamStart";
import StudentExam from "@/pages/StudentExam";

function Protected({ children, role }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div className="min-h-screen flex items-center justify-center mono text-xs uppercase tracking-widest text-slate-500">
        Loading…
      </div>
    );
  }
  if (user === false) return <Navigate to="/login" replace />;
  if (role && user.role !== role)
    return <Navigate to={user.role === "teacher" ? "/teacher" : "/student"} replace />;
  return children;
}

function RootRedirect() {
  const { user } = useAuth();
  if (user === null) return null;
  if (!user) return <Landing />;
  return <Navigate to={user.role === "teacher" ? "/teacher" : "/student"} replace />;
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />

            {/* Role chooser pages */}
            <Route path="/login" element={<RoleChoose />} />
            <Route path="/register" element={<Register />} />
            <Route path="/choose-role" element={<RoleChoose />} />

            {/* Role-specific auth pages */}
            <Route path="/login/:role" element={<Login />} />
            <Route path="/register/:role" element={<Register />} />

            {/* Teacher */}
            <Route path="/teacher" element={<Protected role="teacher"><TeacherDashboard /></Protected>} />
            <Route path="/teacher/new" element={<Protected role="teacher"><TeacherExamStart /></Protected>} />
            <Route path="/teacher/live/:examId" element={<Protected role="teacher"><TeacherLive /></Protected>} />
            <Route path="/teacher/report/:sessionId" element={<Protected role="teacher"><TeacherReport /></Protected>} />

            {/* Student */}
            <Route path="/student" element={<Protected role="student"><StudentDashboard /></Protected>} />
            <Route path="/student/start/:code" element={<Protected role="student"><StudentExamStart /></Protected>} />
            <Route path="/student/exam/:sessionId" element={<Protected role="student"><StudentExam /></Protected>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" />
      </AuthProvider>
    </div>
  );
}

export default App;