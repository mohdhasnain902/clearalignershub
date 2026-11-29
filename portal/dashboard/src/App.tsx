import type { ReactElement } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context'
import { ToastProvider } from './components/Toast'
import { ConfirmProvider } from './components/ConfirmDialog'
import ProtectedRoute from './components/ProtectedRoute'
import CasePlanEditor from './components/CasePlanEditor'
import {
  AllCasesPage,
  ApprovalDetailPage,
  ApprovalFormPage,
  ApprovalsListPage,
  CaseDetailPage,
  CasesFormPage,
  CompletedCasesPage,
  DashboardLayout,
  HistoryDetailPage,
  HistoryListPage,
  LoginPage,
  NotificationsPage,
  PermissionsDetailPage,
  PermissionsFormPage,
  PermissionsListPage,
  ResetPasswordPage,
  RolesDetailPage,
  RolesFormPage,
  RolesListPage,
  SubClientsDetailPage,
  SubClientsFormPage,
  SubClientsListPage,
  TeamsDetailPage,
  TeamsFormPage,
  TeamsListPage,
  UserDashboard,
  UsersDetailPage,
  UsersFormPage,
  UsersListPage,
} from './pages'
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: 1 },
  },
})

/** One §2 route behind its permission gate (nested ProtectedRoute layout route). */
function gated(slug: string, path: string, element: ReactElement): ReactElement {
  return (
    <Route key={path} element={<ProtectedRoute permission={slug} />}>
      <Route path={path} element={element} />
    </Route>
  )
}

/**
 * /case-detail/plan/:guid — §2 case-plans-detail. Standalone plan screen.
 * Wraps the same CasePlanEditor as /history-detail (original ships this form
 * twice; we share one component).
 */
function CasePlanRoute(): ReactElement {
  const { guid } = useParams<{ guid: string }>()
  return (
    <div className="users-wrapper">
      <CasePlanEditor caseId={guid ?? ''} />
    </div>
  )
}

// Route table = FRONTEND-PROMPT §2 verbatim (gates from the §2 Gate column;
// URL params named :guid per §1 "IDs in URLs"). ConfirmProvider hosts the
// shared delete-confirm modal (ConfirmDialog.tsx) used by all 4 sites.
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                {/* Auth gate wraps the §3 shell for every signed-in route. */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<DashboardLayout />}>
                    <Route path="/dashboard" element={<UserDashboard />} />
                    <Route path="/history" element={<HistoryListPage />} />
                    <Route path="/history-detail/:guid" element={<HistoryDetailPage />} />
                    {gated('patient-cases-list', '/completed-cases', <CompletedCasesPage />)}
                    <Route path="/notifications" element={<NotificationsPage />} />

                    {gated('reset-password', '/reset-password', <ResetPasswordPage />)}

                    {/* Users CRUD — §2 users-* */}
                    {gated('users-list', '/users', <UsersListPage />)}
                    {gated('users-store', '/create-user', <UsersFormPage mode="create" />)}
                    {gated('users-update', '/edit-user/:guid', <UsersFormPage mode="update" />)}
                    {gated('users-detail', '/user-detail/:guid', <UsersDetailPage />)}

                    {/* Roles CRUD — §2 roles-* */}
                    {gated('roles-list', '/roles', <RolesListPage />)}
                    {gated('roles-store', '/add-role', <RolesFormPage mode="create" />)}
                    {gated('roles-update', '/update-role/:guid', <RolesFormPage mode="update" />)}
                    {gated('roles-detail', '/role-detail/:guid', <RolesDetailPage />)}

                    {/* Permissions CRUD — §2 permissions-* */}
                    {gated('permissions-list', '/permissions', <PermissionsListPage />)}
                    {gated('permissions-store', '/add-permission', <PermissionsFormPage mode="create" />)}
                    {gated('permissions-update', '/update-permission/:guid', <PermissionsFormPage mode="update" />)}
                    {gated('permissions-detail', '/permission-detail/:guid', <PermissionsDetailPage />)}

                    {/* Teams CRUD — §2 teams-* */}
                    {gated('teams-list', '/teams', <TeamsListPage />)}
                    {gated('teams-store', '/create-team', <TeamsFormPage mode="create" />)}
                    {gated('teams-update', '/update-team/:guid', <TeamsFormPage mode="update" />)}
                    {gated('teams-detail', '/team-detail/:guid', <TeamsDetailPage />)}

                    {/* Sub-clients CRUD — §2 sub-client-* (singular slugs, seed) */}
                    {gated('sub-client-list', '/sub-clients', <SubClientsListPage />)}
                    {gated('sub-client-store', '/create-sub-client', <SubClientsFormPage mode="create" />)}
                    {gated('sub-client-update', '/update-sub-client/:guid', <SubClientsFormPage mode="update" />)}
                    {gated('sub-client-detail', '/sub-client-detail/:guid', <SubClientsDetailPage />)}

                    {/* Cases — §2 patient-cases-* (param named :casestatus per §2) */}
                    {gated('patient-cases-list', '/cases/:casestatus?', <AllCasesPage />)}
                    {gated('patient-cases-store', '/create-case', <CasesFormPage mode="create" />)}
                    {gated('patient-cases-update', '/update-case/:guid', <CasesFormPage mode="update" />)}
                    {gated('patient-cases-detail', '/case-detail/:guid', <CaseDetailPage />)}

                    {/* Case plan — §2 case-plans-detail (D10: gated properly, no comma-bug parity).
                        Standalone plan screen: shared CasePlanEditor (multi-row create +
                        zip dropzone + View blob + edit/delete). */}
                    {gated('case-plans-detail', '/case-detail/plan/:guid', <CasePlanRoute />)}

                    {/* Approvals — §2 pending-approvals-* (§8B CRUD) */}
                    {gated('pending-approvals-list', '/approvals', <ApprovalsListPage />)}
                    {gated('pending-approvals-store', '/create-approval', <ApprovalFormPage mode="create" />)}
                    {gated('pending-approvals-update', '/update-approval/:guid', <ApprovalFormPage mode="update" />)}
                    {gated('pending-approvals-detail', '/approval-detail/:guid', <ApprovalDetailPage />)}
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
