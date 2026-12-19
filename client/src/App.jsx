import { Suspense, lazy } from "react";
import { AppLoading } from "./components/ui/Skeleton";
import NotFound from "./features/site/pages/NotFound";
import Profile from "./features/account/pages/Profile";
import Analytics from "./features/results/pages/Analytics";
import Welcome from "./features/dashboard/pages/Welcome";
import { ExamProvider } from "./context/ExamContext";
import Landing from "./features/site/pages/Landing";
const Privacy = lazy(() => import("./features/site/pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./features/site/pages/Legal").then((m) => ({ default: m.Terms })));
const DeleteAccount = lazy(() => import("./features/account/pages/DeleteAccount"));
const AppErrors = lazy(() => import("./features/app-errors/pages/AppErrors"));
const QuestionCounts = lazy(() => import("./features/questions/pages/QuestionCounts"));
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import AdminRoute from "./components/layout/AdminRoute";
import LecturerRoute from "./components/layout/LecturerRoute";
import StudentLayout from "./components/layout/StudentLayout";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import ForgotPassword from "./features/auth/pages/ForgotPassword";
import Dashboard from "./features/dashboard/pages/StudentDashboard";
import PracticeSetup from "./features/practice/pages/PracticeSetup";
import TestScreen from "./features/practice/pages/TestScreen";
import Result from "./features/results/pages/Result";
import Revise from "./features/practice/pages/Revise";
import MockTests from "./features/practice/pages/MockTests";

// Admin pages load only when an admin opens them (keeps the student app fast)
const BulkUpload = lazy(() => import("./features/questions/pages/BulkUpload"));
const AdminDashboard = lazy(() => import("./features/dashboard/pages/AdminDashboard"));
const ManageSyllabus = lazy(() => import("./features/syllabus/pages/ManageSyllabus"));
const ManageQuestions = lazy(() => import("./features/questions/pages/ManageQuestions"));
const DraftQuestions = lazy(() => import("./features/questions/pages/DraftQuestions"));
const ReportedQuestions = lazy(() => import("./features/questions/pages/ReportedQuestions"));
const QuestionForm = lazy(() => import("./features/questions/pages/QuestionForm"));
const ManageTests = lazy(() => import("./features/mock-tests/pages/ManageTests"));
const PreviousYearPapers = lazy(() => import("./features/practice/pages/PreviousYearPapers"));
const MockTestForm = lazy(() => import("./features/mock-tests/pages/MockTestForm"));
const MockTestReview = lazy(() => import("./features/mock-tests/pages/MockTestReview"));
const ManageStudents = lazy(() => import("./features/students/pages/ManageStudents"));
const StudentDetail = lazy(() => import("./features/students/pages/StudentDetail"));
const AttemptDetail = lazy(() => import("./features/results/pages/AttemptDetail"));
const Results = lazy(() => import("./features/results/pages/AdminResults"));
const Lecturers = lazy(() => import("./features/lecturers/pages/Lecturers"));
const LiveTestsAdmin = lazy(() => import("./features/live-tests/pages/AdminLiveTests"));
const LiveTestForm = lazy(() => import("./features/live-tests/pages/LiveTestForm"));
const LiveTestReview = lazy(() => import("./features/live-tests/pages/LiveTestReview"));
const LiveResults = lazy(() => import("./features/results/pages/LiveResults"));
const LecturerHome = lazy(() => import("./features/dashboard/pages/LecturerHome"));
const PickQuestions = lazy(() => import("./features/live-tests/pages/PickQuestions"));
const LecturerAssignments = lazy(() => import("./features/assignments/pages/LecturerAssignments"));
const AssignmentForm = lazy(() => import("./features/assignments/pages/AssignmentForm"));
const AssignmentReview = lazy(() => import("./features/assignments/pages/AssignmentReview"));
const StudentAssignments = lazy(() => import("./features/assignments/pages/StudentAssignments"));
const GuidePage = lazy(() => import("./features/help/pages/GuidePage"));
const AdminLayoutL = lazy(() => import("./components/layout/AdminLayout"));
const LecturerLayoutL = lazy(() => import("./components/layout/LecturerLayout"));
const LiveTests = lazy(() => import("./features/live-tests/pages/StudentLiveTests"));
const LiveReport = lazy(() => import("./features/results/pages/LiveReport"));
const MyResults = lazy(() => import("./features/results/pages/MyResults"));

const protect = (page) => <ProtectedRoute>{page}</ProtectedRoute>;
const adminOnly = (page) => <AdminRoute>{page}</AdminRoute>;
const lecturerOnly = (page) => <LecturerRoute>{page}</LecturerRoute>;

// Sends admins to the admin area and students to their dashboard
function Home() {
  const { user } = useAuth();
  const home = user?.role === "admin" ? "/admin" : user?.role === "lecturer" ? "/lecturer" : "/dashboard";
  return <Navigate to={home} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<AppLoading />}>
    <Routes>
      <Route path="/" element={<Landing loggedIn={protect(<Home />)} />} />

      {/* Public pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/delete-account" element={<DeleteAccount />} />

      {/* Student pages share one navigation bar */}
      <Route element={protect(<StudentLayout />)}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/practice" element={<PracticeSetup />} />
        <Route path="/mock-tests" element={<MockTests />} />
        <Route path="/pyqs" element={<PreviousYearPapers />} />
        <Route path="/previous-year-papers" element={<Navigate to="/pyqs" replace />} />
        <Route path="/live-tests" element={<LiveTests />} />
        <Route path="/live-tests/:id/report" element={<LiveReport />} />
        <Route path="/live-tests/:id/leaderboard" element={<Navigate to="/results" replace />} />
        <Route path="/results" element={<MyResults />} />
        <Route path="/assignments" element={<StudentAssignments />} />
        <Route path="/guide" element={<GuidePage role="student" />} />
        <Route path="/revise" element={<Revise />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/result/:id" element={<Result />} />
      </Route>

      {/* The test screen is full-screen, without the menu */}
      <Route path="/attempt/:id" element={protect(<TestScreen />)} />
      <Route path="/welcome" element={protect(<ExamProvider><Welcome /></ExamProvider>)} />

      {/* Admin pages */}
      <Route path="/admin" element={adminOnly(<AdminDashboard />)} />
      <Route path="/admin/syllabus" element={adminOnly(<ManageSyllabus />)} />
      <Route path="/admin/questions" element={adminOnly(<ManageQuestions />)} />
      <Route path="/admin/drafts" element={adminOnly(<DraftQuestions />)} />
      <Route path="/admin/reported" element={adminOnly(<ReportedQuestions />)} />
      <Route path="/admin/errors" element={adminOnly(<AppErrors />)} />
      <Route path="/admin/question-counts" element={adminOnly(<QuestionCounts />)} />
      <Route path="/admin/questions/bulk" element={adminOnly(<BulkUpload />)} />
      <Route path="/admin/questions/:id" element={adminOnly(<QuestionForm />)} />
      <Route path="/admin/tests" element={adminOnly(<ManageTests />)} />
      <Route path="/admin/tests/new" element={adminOnly(<MockTestForm />)} />
      <Route path="/admin/tests/:id" element={adminOnly(<MockTestReview />)} />
      <Route path="/admin/students" element={adminOnly(<ManageStudents />)} />
      <Route path="/admin/students/:id" element={adminOnly(<StudentDetail />)} />
      <Route path="/admin/attempts/:id" element={adminOnly(<AttemptDetail />)} />
      <Route path="/admin/results" element={adminOnly(<Results />)} />
      <Route path="/admin/lecturers" element={adminOnly(<Lecturers />)} />
      <Route path="/admin/guide" element={adminOnly(<AdminLayoutL><GuidePage role="admin" /></AdminLayoutL>)} />
      <Route path="/admin/live-tests" element={adminOnly(<LiveTestsAdmin />)} />
      <Route path="/admin/live-tests/new" element={adminOnly(<LiveTestForm />)} />
      <Route path="/admin/live-tests/:id" element={adminOnly(<LiveTestReview />)} />
      <Route path="/admin/live-tests/:id/edit" element={adminOnly(<LiveTestForm />)} />
      <Route path="/admin/live-tests/:id/results" element={adminOnly(<LiveResults />)} />

      {/* Lecturers (and head lecturers) pick questions for live tests */}
      <Route path="/lecturer" element={lecturerOnly(<LecturerHome />)} />
      <Route path="/lecturer/tests/:id/:key" element={lecturerOnly(<PickQuestions />)} />
      <Route path="/lecturer/assignments" element={lecturerOnly(<LecturerAssignments />)} />
      <Route path="/lecturer/guide" element={lecturerOnly(<LecturerLayoutL><GuidePage role="lecturer" /></LecturerLayoutL>)} />
      <Route path="/lecturer/assignments/new" element={lecturerOnly(<AssignmentForm />)} />
      <Route path="/lecturer/assignments/:id" element={lecturerOnly(<AssignmentReview />)} />

      {/* Any unknown URL goes back to the start */}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}