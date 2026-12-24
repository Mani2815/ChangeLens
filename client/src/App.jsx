import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProjectProvider } from './context/ProjectContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { DemoAccessGate } from './components/auth/DemoAccessGate.jsx';
import { AppShell } from './layouts/AppShell.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { ProjectOverviewPage } from './pages/ProjectOverviewPage.jsx';
import { ServiceCatalogPage } from './pages/ServiceCatalogPage.jsx';
import { DependencyGraphPage } from './pages/DependencyGraphPage.jsx';
import { ChangeRequestsPage } from './pages/ChangeRequestsPage.jsx';
import { ChangeRequestDetailsPage } from './pages/ChangeRequestDetailsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

function WorkspaceLayout() {
  return (
    <DemoAccessGate>
      <ProjectProvider>
        <AppShell />
      </ProjectProvider>
    </DemoAccessGate>
  );
}

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route index element={<LandingPage />} />
          <Route path="demo" element={<Navigate to="/projects" replace />} />
          <Route element={<WorkspaceLayout />}>
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId/overview" element={<ProjectOverviewPage />} />
            <Route path="projects/:projectId/services" element={<ServiceCatalogPage />} />
            <Route path="projects/:projectId/dependencies" element={<DependencyGraphPage />} />
            <Route path="projects/:projectId/changes" element={<ChangeRequestsPage />} />
            <Route
              path="projects/:projectId/changes/:changeId"
              element={<ChangeRequestDetailsPage />}
            />
          </Route>
          <Route
            path="*"
            element={
              <div className="min-h-screen bg-[#FAFAFA] px-4">
                <NotFoundPage />
              </div>
            }
          />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
