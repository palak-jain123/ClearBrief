import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { NewAnalysisPage } from './pages/NewAnalysisPage.jsx';
import { AnalysisResultsPage } from './pages/AnalysisResultsPage.jsx';
import { BriefEditorPage } from './pages/BriefEditorPage.jsx';
import { SavedProjectsPage } from './pages/SavedProjectsPage.jsx';
import { ClientClarificationPage } from './pages/ClientClarificationPage.jsx';

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/analyze" element={<NewAnalysisPage />} />
            <Route path="/results" element={<AnalysisResultsPage />} />
            <Route path="/projects" element={<SavedProjectsPage />} />
            <Route path="/projects/:id" element={<BriefEditorPage />} />
            <Route path="/clarify/:token" element={<ClientClarificationPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
