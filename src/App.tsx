import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth";
import { RequireStudent, RequireTeacher } from "@/components/RouteGuards";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";

const Auth = lazy(() => import("./pages/Auth"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const StudentMessages = lazy(() => import("./pages/StudentMessages"));
const TeacherDashboard = lazy(() => import("./pages/TeacherDashboard"));
const TeacherMessages = lazy(() => import("./pages/TeacherMessages"));
const TeacherStudents = lazy(() => import("./pages/TeacherStudents"));
const Book = lazy(() => import("./pages/Book"));
const About = lazy(() => import("./pages/About"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const PrivacyPolicy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import("./pages/Legal").then((m) => ({ default: m.TermsOfService })));
const RefundPolicy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.RefundPolicy })));
const PreviewBank = lazy(() => import("./pages/_PreviewBank")); // TEMP preview

const queryClient = new QueryClient();

function RouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center text-muted-foreground">
      <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
    </div>
  );
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/about" element={<About />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                <Route path="/refunds" element={<RefundPolicy />} />
                <Route
                  path="/student"
                  element={
                    <RequireStudent>
                      <StudentDashboard />
                    </RequireStudent>
                  }
                />
                <Route
                  path="/student/messages"
                  element={
                    <RequireStudent>
                      <StudentMessages />
                    </RequireStudent>
                  }
                />
                <Route
                  path="/book"
                  element={
                    <RequireStudent>
                      <Book />
                    </RequireStudent>
                  }
                />
                <Route
                  path="/teacher"
                  element={
                    <RequireTeacher>
                      <TeacherDashboard />
                    </RequireTeacher>
                  }
                />
                <Route
                  path="/teacher/messages"
                  element={
                    <RequireTeacher>
                      <TeacherMessages />
                    </RequireTeacher>
                  }
                />
                <Route
                  path="/teacher/students"
                  element={
                    <RequireTeacher>
                      <TeacherStudents />
                    </RequireTeacher>
                  }
                />
                {import.meta.env.DEV && <Route path="/preview-bank" element={<PreviewBank />} />}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
