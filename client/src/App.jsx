import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProjectProvider, useProjects } from './context/ProjectContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { DemoAccessGate } from './components/auth/DemoAccessGate.jsx';
import { AppShell } from './layouts/AppShell.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { ProjectOverviewPage } from './pages/ProjectOverviewPage.jsx';
import { ServiceCatalogPage } from './pages/ServiceCatalogPage.jsx';
import { DependencyGraphPage } from './pages/DependencyGraphPage.jsx';
import { ChangeRequestsPage } from './pages/ChangeRequestsPage.jsx';
import { ChangeRequestDetailsPage } from './pages/ChangeRequestDetailsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { LoadingState } from './components/ui/index.jsx';

function RootRedirect() {
  const { projects, loading, activeProjectId } = useProjects();

  if (loading) {
    return <LoadingState label="Initializing workspace..." />;
  }

  const preferred = projects.find((p) => p._id === activeProjectId) || projects[0];
  if (preferred) {
    return <Navigate to={`/projects/${preferred._id}/overview`} replace />;
  }

  return <Navigate to="/projects" replace />;
}

export function App() {
  return (
    <ToastProvider>
      <DemoAccessGate>
        <ProjectProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<RootRedirect />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:projectId/overview" element={<ProjectOverviewPage />} />
                <Route path="projects/:projectId/services" element={<ServiceCatalogPage />} />
                <Route path="projects/:projectId/dependencies" element={<DependencyGraphPage />} />
                <Route path="projects/:projectId/changes" element={<ChangeRequestsPage />} />
                <Route
                  path="projects/:projectId/changes/:changeId"
                  element={<ChangeRequestDetailsPage />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ProjectProvider>
      </DemoAccessGate>
    </ToastProvider>
  );
}

export default App;
