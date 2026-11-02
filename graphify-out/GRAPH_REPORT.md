# Graph Report - clearalignershub  (2026-10-20)

## Corpus Check
- 391 files · ~363,541 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 19 file(s) not represented in the graph (top: .css 7, (none) 4, .lock 2)

## Summary
- 2613 nodes · 5082 edges · 134 communities (112 shown, 22 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Layout and Contact Components
- System Blueprint and Specifications
- Frontend Package Metadata
- Landing Sheet Component
- Landing Menubar Component
- Backend Package Configuration
- Landing Development Tools
- Crud List Pages + Dashboard API Client
- Frontend Prompt QA Rationale
- Landing UI Library Dependencies
- Landing Sidebar and Input
- Data Model Spec
- Frontend Menubar Component
- API Client and Models
- Landing Project Configuration
- Portal Routes and Middleware
- User Data and Serialization
- Cases API Routes
- Frontend Dialogs and Buttons
- User Data and Serialization #19
- Authentication Routes & Upload Handlers
- Landing Build Tools
- Frontend Development Tools
- Frontend Prompt Spec
- Landing UI Components
- Cases Test Suite
- Backend Core and Routing
- User and Role Management
- Backend NPM Dependencies
- Frontend Dropdown Menus
- Marketing and Brand Identity
- Landing TypeScript Configuration
- Landing Page Sections
- Frontend UI Library Dependencies
- Frontend Toast Notifications
- Portal API Reference
- Frontend Core Dependencies
- Frontend Command and Dialog
- Graphify Shrink & Cache Regressions
- Backend Core Dependencies
- Landing Table Component
- CRUD Router and Utilities
- Caseplans API Routes
- Landing Command and Dialog
- Landing Toast Hook
- Frontend Navigation and Accordion
- Landing Component Metadata
- Case Management UI
- About and Owner Sections
- Status Mapping Bug Fixes
- Approvals & Case Access Routes
- Dashboard Rebuild Steps S4-S8 + Case Detail Regression
- Landing Node Configuration
- Landing Carousel Component
- Frontend Sidebar and Input
- Backend TypeScript Configuration
- Phase 4 CRUD Infra + Auth Regressions
- Frontend TypeScript Configuration
- Frontend App Entry Point
- Frontend Component Metadata
- Dashboard TypeScript Configuration
- Dashboard TypeScript Configuration #61
- Phase 4B Test Suite
- Demo Seed Coverage Expansion
- Frontend Sidebar and Input #64
- Landing Chart Components
- Frontend Tabs Component
- System Architecture Spec
- QA Parity Checklist
- Frontend Navigation and Accordion #69
- Portal TypeScript Configuration
- Frontend Breadcrumbs and Drawers
- Frontend Chart Components
- Backend Type Definitions
- UI Review Verify Scripts
- Landing Toast Components
- Backend Script Commands
- E2E History Suite
- E2E Users Suite
- Portal Package Configuration
- Frontend Context Menus
- Dashboard Package Configuration
- E2E Layout Suite
- Frontend Node Configuration
- Fixture Prefix Collision Regression
- Database Seeding
- Case Status Machine
- Rate Limiting and Auth
- E2E Notifications Suite
- Frontend Navigation and Accordion #89
- Landing Breadcrumb Component
- Frontend Navigation Menu
- Frontend Select Component
- Query Filters Library
- Marketing and Brand Identity #94
- E2E Approvals Suite
- E2E Footer Order Suite
- Landing Toggle Components
- Landing TypeScript Configuration #98
- Landing Navigation Menu
- Frontend Toggle Components
- Marketing and Brand Identity #102
- Vitest Testing Configuration
- Frontend Dropdown Menus #104
- Dashboard TypeScript Configuration #105
- History Toolbar Regression Fixes
- Cache and Environment Fixes
- How It Works Imagery
- Phase 4 Step 4 Routes + File Serving
- Dashboard Rebuild Steps S1-S3 Shell
- Landing Sidebar and Input #112
- Landing Sidebar and Input #113
- Landing Build Tools #114
- Section 10 Search Sort + Seed Drift
- Landing Sheet Component #116
- Fixture Prefix Collision Regression #117
- Vitest Testing Framework (frontend)
- Data Fetching Library
- Graphify Update + Doc Shrink Regression

## God Nodes (most connected - your core abstractions)
1. `cn()` - 228 edges
2. `cn()` - 228 edges
3. `CasesPortal live recon — read-only application documentation` - 56 edges
4. `ScrollReveal()` - 41 edges
5. `App()` - 36 edges
6. `SectionEyebrow()` - 33 edges
7. `CasesPortal Blueprint — Canonical Rebuild Specification` - 32 edges
8. `useToast()` - 31 edges
9. `useAuth()` - 26 edges
10. `Footer()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `Route map of 63 paths: auth and white-label entries, core admin, case and approval screens` --semantically_similar_to--> `63 client-side route paths / screen inventory`  [EXTRACTED] [semantically similar]
  /mnt/data/Projects/clearalignershub/docs/CASESPORTAL-BLUEPRINT.md → docs/recon/CASESPORTAL-APP.md
- `Permission catalog of 80 slugs (9 CRUD groups of 5 + case/team/sub-client + workflow + file/misc + stray)` --semantically_similar_to--> `RBAC model: 7 roles × 80 permission slugs, server-side enforcement`  [EXTRACTED] [semantically similar]
  docs/recon/CASESPORTAL-APP.md → /mnt/data/Projects/clearalignershub/docs/CASESPORTAL-BLUEPRINT.md
- `Workflow slugs gating target statuses (ready-for-qa to 3 … case-container-files-modification to 14) plus file/misc slugs` --semantically_similar_to--> `Workflow / state-transition permissions (9) gating individual case transitions`  [EXTRACTED] [semantically similar]
  /mnt/data/Projects/clearalignershub/docs/CASESPORTAL-BLUEPRINT.md → docs/recon/CASESPORTAL-APP.md
- `19-state case status machine — canonical enum, per-surface label maps, guards, history, flow, tiles` --semantically_similar_to--> `Case status enum — 19 values from the /history filter (19th added session 3)`  [EXTRACTED] [semantically similar]
  /mnt/data/Projects/clearalignershub/docs/CASESPORTAL-BLUEPRINT.md → docs/recon/CASESPORTAL-APP.md
- `Dashboard tiles: status id → /cases/N route → per-role visibility guards` --semantically_similar_to--> `Dashboard tile board: 16 status tiles plus All cases, counts and percentages of 31795`  [EXTRACTED] [semantically similar]
  /mnt/data/Projects/clearalignershub/docs/CASESPORTAL-BLUEPRINT.md → docs/recon/CASESPORTAL-APP.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **CasesPortal status machine specification** — docs_casesportal_blueprint_case_status_machine, docs_casesportal_blueprint_canonical_status_table, docs_casesportal_blueprint_surface_label_maps, docs_casesportal_blueprint_transition_guard_matrix, docs_casesportal_blueprint_state_flow, docs_casesportal_blueprint_history_events, docs_casesportal_blueprint_dashboard_tiles, docs_casesportal_blueprint_g3_resolution [INFERRED 1.00]
- **ClearAlignersHub rebuild documentation set** — docs_casesportal_blueprint_doc, docs_recon_casesportal_app_doc [INFERRED 1.00]
- **Countdown threshold regression: cause, fix, and E2E detection** — docs_regression_countdown_threshold_doc, docs_regression_countdown_threshold_symptom, docs_regression_countdown_threshold_root_cause, docs_regression_countdown_threshold_fix, docs_regression_countdown_threshold_e2e_detection, docs_regression_countdown_threshold_lesson [EXTRACTED 1.00]
- **graphify dated-backup clobber incident and prevention** — docs_regression_backup_clobber_doc, docs_regression_backup_clobber_symptom, docs_regression_backup_clobber_root_cause, docs_regression_backup_clobber_fix, docs_regression_backup_clobber_prevention [EXTRACTED 1.00]
- **Stub cache replay incident causes and repairs** — docs_regression_graphify_stub_cache_replay_doc, docs_regression_graphify_stub_cache_replay_symptom, docs_regression_graphify_stub_cache_replay_global_guard_blindspot, docs_regression_graphify_stub_cache_replay_poisoned_cache, docs_regression_graphify_stub_cache_replay_save_completeness_gap, docs_regression_graphify_stub_cache_replay_manifest_stamps, docs_regression_graphify_stub_cache_replay_baseline_reseed, docs_regression_graphify_stub_cache_replay_manifest_clear, docs_regression_graphify_stub_cache_replay_cache_hit_rerun, docs_regression_graphify_stub_cache_replay_cache_census, docs_regression_graphify_stub_cache_replay_verification, docs_regression_graphify_stub_cache_replay_graph_repair_not_cache_repair, docs_regression_graphify_stub_cache_replay_stub_census_rule, docs_regression_graphify_stub_cache_replay_baseline_diff_rule [EXTRACTED 1.00]
- **VPS deployment stack** — portal_deployment_nginx_topology, portal_deployment_pm2_process_manager, portal_deployment_postgres_setup, portal_deployment_ssl_certbot, portal_deployment_env_config [INFERRED 0.90]
- **ClearAlignersHub rebuild architecture** — arch_doc, arch_stack, arch_endpoints, arch_auth_flow, arch_status_machine, arch_permissions, arch_phases, arch_storage, arch_deviations [EXTRACTED 1.00]
- **ClearAlignersHub data model** — dm_doc, dm_user_model, dm_role_permission, dm_case_model, dm_case_status_user, dm_seed_permissions, dm_seed_roles, dm_seed_cases, dm_status_labels [EXTRACTED 1.00]
- **Seven discovered cases-suite bugs** — docs_regression_cases_suite_fixes_suite_failure, docs_regression_cases_suite_fixes_prisma_wipe_fk_field, docs_regression_cases_suite_fixes_zod_required_error, docs_regression_cases_suite_fixes_assertunique_discarded, docs_regression_cases_suite_fixes_double_json_read, docs_regression_cases_suite_fixes_role_bindings_ready_for_qa, docs_regression_cases_suite_fixes_missing_firstname_fixture, docs_regression_cases_suite_fixes_snake_case_file_lookup, docs_regression_cases_suite_fixes_relative_sendfile_path [EXTRACTED 1.00]
- **Graphify shrink root causes and symptom** — docs_regression_graphify_doc_shrink_doc, docs_regression_graphify_doc_shrink_stub_shrink_symptom, docs_regression_graphify_doc_shrink_sparse_semantic_cache, docs_regression_graphify_doc_shrink_gemini_stub_omission, docs_regression_graphify_doc_shrink_global_only_shrink_guard [EXTRACTED 1.00]
- **JWT sign-verify mismatch** — jwtsub_sign_sub_number_bug, jwtsub_verify_string_typecheck, jwtsub_get_user_from_token_401, jwtsub_requireauth_cascade_8_failures [EXTRACTED 1.00]
- **Fix and test loop** — jwtsub_fix_sign_string_userid, jwtsub_tests_auth_19_pass, jwtsub_sign_verify_symmetry_lesson [EXTRACTED 1.00]
- **Parity doc repair pass** — parityb_fix_rewrite_fp_chip_block, parityb_fix_rewrite_qa_section4, parityb_python_reextract_test, parityb_grep_sweep_test [EXTRACTED 1.00]
- **Chain B mislabel origin** — parityb_table_vs_chip_conflation, parityb_fp_section8_claim, parityb_qa_section4_claim, parityb_chain_b_1_18_mislabel [EXTRACTED 1.00]
- **Fixture prefix collision root cause and fix** — docs_regression_test_fixture_prefix_collision_doc, docs_regression_test_fixture_prefix_collision_p4_prefix_collision, docs_regression_test_fixture_prefix_collision_crud_broad_wipe_predicate, docs_regression_test_fixture_prefix_collision_q4b_rename_fix, docs_regression_test_fixture_prefix_collision_fixture_namespace_map [EXTRACTED 1.00]
- **New Step-4 routers documented in API.md** — portal_api_doc, portal_api_dashboard_endpoint, portal_api_case_plan_endpoints, portal_api_pending_approval_endpoints, portal_api_notification_endpoints [EXTRACTED 1.00]
- **Status parity contract — maps, transitions, sic strings, and byte-for-byte QA checks** — docs_frontend_prompt_status_module, docs_frontend_prompt_label_maps, docs_frontend_prompt_transitions_guard, docs_frontend_prompt_sic_strings, docs_qa_parity_checklist_label_map_byte_checks, docs_qa_parity_checklist_status_machine_audit [EXTRACTED 1.00]
- **Seed-dependent e2e workflow — S5 matrix, PendingApproval FK wipe, reseed-before-color-checks, countdown buckets** — docs_regression_s5_seed_clobbered_by_reseed_s5_seed_matrix, docs_regression_s5_seed_pendingapproval_fk_pending_approval_restrict, docs_regression_s5_seed_clobbered_by_reseed_reseed_before_e2e, docs_regression_s5_seed_pendingapproval_fk_delete_approvals_first, docs_frontend_prompt_remaining_time_countdown [EXTRACTED 1.00]
- **Frontend API path and auth discipline — /api base, request() prefix ownership, fetch-blob files, bearer tokens, vite proxy bind** — docs_frontend_prompt_api_base, docs_regression_dashboard_crud_double_api_prefix_request_owns_api_prefix, docs_frontend_prompt_fetch_blob_file_handling, docs_frontend_prompt_bearer_auth, docs_regression_vite_localhost_ipv6_bind_strict_port_and_host_true [INFERRED 0.85]
- **Phase 6 Dashboard Rebuild Steps S1-S8** — portal_implementation_log_s1_api_auth_routes, portal_implementation_log_s2_s3_app_shell, portal_implementation_log_s4_dashboard_tiles, portal_implementation_log_s5_cases_list, portal_implementation_log_s6_case_detail, portal_implementation_log_s7_history_screens, portal_implementation_log_s8_notifications_reset_password, portal_implementation_log_frontend_prompt_doc [EXTRACTED 1.00]
- **Portal E2E Suite Family** — portal_implementation_log_e2e_shell, portal_dashboard_scripts_e2e_dashboard, portal_dashboard_scripts_e2e_cases, portal_implementation_log_e2e_history, portal_implementation_log_e2e_notifications, portal_dashboard_scripts_e2e_approvals, portal_implementation_log_e2e_users, portal_implementation_log_e2e_layout, portal_implementation_log_e2e_footer_order [EXTRACTED 1.00]
- **Seed Lifecycle (demo seed, S5 restore, e2e green gates)** — portal_backend_prisma_seed_demo, portal_backend_prisma_seed_cases_s5, portal_implementation_log_demo_seed_full_coverage, portal_implementation_log_demo_seed_padding, portal_implementation_log_tsc_cleanup_s5_seed_fk_fix, portal_dashboard_scripts_e2e_cases, portal_implementation_log_e2e_history, portal_implementation_log_e2e_shell, portal_dashboard_scripts_e2e_dashboard, portal_dashboard_scripts_e2e_approvals, portal_implementation_log_e2e_notifications [INFERRED 0.85]
- **e2e History Toolbar Fix Set** — dashboard_docs_regression_e2e_history_toast_api, dashboard_docs_regression_e2e_history_useauth_orphan, dashboard_docs_regression_e2e_history_add_more_plan, dashboard_docs_regression_e2e_history_status_filter [EXTRACTED]

## Communities (134 total, 22 thin omitted)

### Community 0 - "Layout and Contact Components"
Cohesion: 0.07
Nodes (56): App(), queryClient, Footer(), Navbar(), navLinks, ScrollToTop(), CaseGalleryTeaser(), CTABanner() (+48 more)

### Community 1 - "System Blueprint and Specifications"
Cohesion: 0.06
Nodes (88): API contract: endpoint inventory, status-change payloads, GET filters, other write notes, Auth and session: POST /login token to localStorage, GET /user/get_user_from_token bootstrap, duplicate password endpoints, CAaligner@cco hardcoded superuser gate on status 15/19 transitions and tiles, Rebuild rule: one canonical id→label table; per-surface label maps are display-only, Case create / update form — recon §8 field table authoritative; store, update and check_case_id endpoints, 19-state case status machine — canonical enum, per-surface label maps, guards, history, flow, tiles, Dashboard tiles: status id → /cases/N route → per-role visibility guards, CasesPortal Blueprint — Canonical Rebuild Specification (+80 more)

### Community 2 - "Frontend Package Metadata"
Cohesion: 0.03
Nodes (78): autoprefixer, class-variance-authority, clsx, cmdk, date-fns, embla-carousel-react, eslint, @eslint/js (+70 more)

### Community 3 - "Landing Sheet Component"
Cohesion: 0.03
Nodes (78): autoprefixer, class-variance-authority, clsx, cmdk, date-fns, embla-carousel-react, eslint, @eslint/js (+70 more)

### Community 4 - "Landing Menubar Component"
Cohesion: 0.05
Nodes (60): AccordionContent, AccordionItem, AccordionTrigger, Avatar, AvatarFallback, AvatarImage, Breadcrumb, BreadcrumbEllipsis() (+52 more)

### Community 5 - "Backend Package Configuration"
Cohesion: 0.07
Nodes (55): AuthContext, Express, extractBearer(), Request, requireAuth(), verifyAccessToken(), activeMatch(), assertUnique() (+47 more)

### Community 6 - "Landing Development Tools"
Cohesion: 0.06
Nodes (55): AccordionContent, AccordionItem, AccordionTrigger, Avatar, AvatarFallback, AvatarImage, Card, CardContent (+47 more)

### Community 7 - "Crud List Pages + Dashboard API Client"
Cohesion: 0.08
Nodes (41): CrudRow, PermissionRow, permissionsApi, RoleCrudRow, rolesCrudApi, SubClientRow, subClientsApi, TeamRow (+33 more)

### Community 8 - "Frontend Prompt QA Rationale"
Cohesion: 0.06
Nodes (44): FRONTEND-PROMPT.md — ClearAlignersHub frontend build contract, Admin CRUD shared list/create/edit/detail pattern + SortHeader 3-state cycle, API base /api relative paths via Vite proxy → :4000, Approvals CRUD (/approvals pending-approvals routes), Assign widget — case_assign_to auto-advances status 1→2, AuthContext bootstrap from GET /user/get_user_from_token (permissions[], has()), Bearer token auth via localStorage.token + 401 redirect, CaseDetailPage /case-detail/:id — most complex screen (+36 more)

### Community 9 - "Landing UI Library Dependencies"
Cohesion: 0.04
Nodes (55): dependencies, class-variance-authority, clsx, cmdk, date-fns, embla-carousel-react, framer-motion, @hookform/resolvers (+47 more)

### Community 10 - "Landing Sidebar and Input"
Cohesion: 0.04
Nodes (28): NavLink, NavLinkCompatProps, Alert, AlertDescription, AlertTitle, alertVariants, Badge(), BadgeProps (+20 more)

### Community 11 - "Data Model Spec"
Cohesion: 0.04
Nodes (55): dependencies, class-variance-authority, clsx, cmdk, date-fns, embla-carousel-react, framer-motion, @hookform/resolvers (+47 more)

### Community 12 - "Frontend Menubar Component"
Cohesion: 0.07
Nodes (26): Toaster(), ToasterProps, App(), queryClient, ContactSection(), CustomCursor(), Footer(), HeroSection() (+18 more)

### Community 13 - "API Client and Models"
Cohesion: 0.06
Nodes (22): createApp(), INACTIVE_USER, RL_USER, USER, ADMIN, call(), CLIENT_A, CLIENT_B (+14 more)

### Community 14 - "Landing Project Configuration"
Cohesion: 0.08
Nodes (34): ApiError, authApi, LaravelPaginator, NotificationRow, notificationsApi, PatientCaseListRow, PendingApprovalRow, pendingApprovalsApi (+26 more)

### Community 15 - "Portal Routes and Middleware"
Cohesion: 0.07
Nodes (34): AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter(), AlertDialogHeader(), AlertDialogOverlay, AlertDialogTitle (+26 more)

### Community 16 - "User Data and Serialization"
Cohesion: 0.08
Nodes (38): completedCasesApi, historyApi, HistoryListRow, nextSort(), SortHeader(), SortState, timeColorClass(), AllCasesPage() (+30 more)

### Community 17 - "Cases API Routes"
Cohesion: 0.07
Nodes (30): Input, Separator, SidebarContent, SidebarContext, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent (+22 more)

### Community 18 - "Frontend Dialogs and Buttons"
Cohesion: 0.07
Nodes (30): Input, Separator, SidebarContent, SidebarContext, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent (+22 more)

### Community 19 - "User Data and Serialization #19"
Cohesion: 0.12
Nodes (33): CaseDetail, CaseStatusUserRow, UserBrief, DAYS, fmtCountdown(), fmtKarachi(), MONTHS, parseLoose() (+25 more)

### Community 20 - "Authentication Routes & Upload Handlers"
Cohesion: 0.09
Nodes (31): iso(), ALLOWED_EXT, applyUploads(), CASE_SORT, caseDetailJson(), caseScope(), caseUpload, detailInclude (+23 more)

### Community 21 - "Landing Build Tools"
Cohesion: 0.06
Nodes (34): autoprefixer, class-variance-authority, clsx, date-fns, framer-motion, @hookform/resolvers, lucide-react, postcss (+26 more)

### Community 22 - "Frontend Development Tools"
Cohesion: 0.07
Nodes (31): Case, CaseFile, CaseImageRow, CaseListQuery, CasePdfRow, CasePlanBrief, casePlansApi, CaseScalarBody (+23 more)

### Community 23 - "Frontend Prompt Spec"
Cohesion: 0.06
Nodes (4): CasePlanRoute(), queryClient, CasePlanEditor(), emptyRow()

### Community 24 - "Landing UI Components"
Cohesion: 0.06
Nodes (19): Props, NavLink, NavLinkCompatProps, Checkbox, HoverCardContent, InputOTP, InputOTPGroup, InputOTPSeparator (+11 more)

### Community 25 - "Cases Test Suite"
Cohesion: 0.10
Nodes (26): adminApi, casesApi, dashboardApi, rolesApi, SessionUser, statusCount(), userCount(), usersApi (+18 more)

### Community 26 - "Backend Core and Routing"
Cohesion: 0.12
Nodes (24): Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps, ToastTitle, toastVariants (+16 more)

### Community 27 - "User and Role Management"
Cohesion: 0.13
Nodes (24): Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps, ToastTitle, toastVariants (+16 more)

### Community 28 - "Backend NPM Dependencies"
Cohesion: 0.07
Nodes (26): bcryptjs, cookie-parser, cors, dotenv, express, jsonwebtoken, multer, nodemailer (+18 more)

### Community 29 - "Frontend Dropdown Menus"
Cohesion: 0.07
Nodes (26): bcryptjs, cookie-parser, cors, dotenv, express, jsonwebtoken, multer, nodemailer (+18 more)

### Community 30 - "Marketing and Brand Identity"
Cohesion: 0.13
Nodes (23): Actor, applyStatusChange(), availableTransitions(), branchPasses(), canTransition(), isSuperAdmin(), Q6_ROUTING, resolveStatusUserId() (+15 more)

### Community 31 - "Landing TypeScript Configuration"
Cohesion: 0.13
Nodes (20): AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter(), AlertDialogHeader(), AlertDialogOverlay, AlertDialogTitle (+12 more)

### Community 32 - "Landing Page Sections"
Cohesion: 0.15
Nodes (24): Rules to prevent blind extracts, Graphify incremental extract stub damage, Gemini returned stubs and dropped fields, Guard only compared total node count, Cluster, label, export, theme applied, Semantic cache held only ten entries, Three docs shrank to single stubs, Subagent extracted missing regression docs (+16 more)

### Community 33 - "Frontend UI Library Dependencies"
Cohesion: 0.12
Nodes (17): prisma, caseMiscRouter, casesRouter, completedCasesRouter, userCaseExtrasRouter, notificationsMiscRouter, notificationsRouter, pendingApprovalsMiscRouter (+9 more)

### Community 34 - "Frontend Toast Notifications"
Cohesion: 0.14
Nodes (20): computeUserCounts(), involved(), iso(), UserCounts, userJson(), UserRow, bootstrapPayload(), dashboardRouter (+12 more)

### Community 35 - "Portal API Reference"
Cohesion: 0.09
Nodes (22): devDependencies, autoprefixer, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+14 more)

### Community 36 - "Frontend Core Dependencies"
Cohesion: 0.14
Nodes (21): Admin endpoints /api/admin/* (users, invite, role/status toggles, stats), Auth endpoints /api/auth/* (register, login, refresh, logout, me), Case CRUD endpoints /api/cases (admin sees all, users see own), Case plan multipart endpoints, Case-scoped chat endpoints /api/chat/conversations and messages, Dashboard endpoint with tile counters, ClearAlignersHub API documentation, File endpoints /api/files/* (upload, per-case list, download, delete) (+13 more)

### Community 37 - "Frontend Command and Dialog"
Cohesion: 0.09
Nodes (22): dependencies, class-variance-authority, clsx, date-fns, framer-motion, @hookform/resolvers, lucide-react, @radix-ui/react-dialog (+14 more)

### Community 38 - "Graphify Shrink & Cache Regressions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 39 - "Backend Core Dependencies"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+12 more)

### Community 40 - "Landing Table Component"
Cohesion: 0.10
Nodes (21): devDependencies, autoprefixer, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+13 more)

### Community 41 - "CRUD Router and Utilities"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 42 - "Caseplans API Routes"
Cohesion: 0.13
Nodes (16): Command, CommandDialog(), CommandDialogProps, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList (+8 more)

### Community 43 - "Landing Command and Dialog"
Cohesion: 0.12
Nodes (16): Command, CommandDialog(), CommandDialogProps, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList (+8 more)

### Community 44 - "Landing Toast Hook"
Cohesion: 0.14
Nodes (14): signAccessToken(), buckets, clearLoginFailures(), Entry, isLoginBlocked(), key(), recordLoginFailure(), resetLoginRateLimiter() (+6 more)

### Community 45 - "Frontend Navigation and Accordion"
Cohesion: 0.18
Nodes (18): cells(), check(), { chromium }, COLOR_ROWS, expectRows(), failures, HEADERS, login() (+10 more)

### Community 46 - "Landing Component Metadata"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 47 - "Case Management UI"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 48 - "About and Owner Sections"
Cohesion: 0.16
Nodes (12): Alert, AlertDescription, AlertTitle, alertVariants, Badge(), BadgeProps, badgeVariants, ToggleGroup (+4 more)

### Community 49 - "Status Mapping Bug Fixes"
Cohesion: 0.19
Nodes (12): FormControl, FormDescription, FormFieldContext, FormFieldContextValue, FormItem, FormItemContext, FormItemContextValue, FormLabel (+4 more)

### Community 50 - "Approvals & Case Access Routes"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 51 - "Dashboard Rebuild Steps S4-S8 + Case Detail Regression"
Cohesion: 0.21
Nodes (14): CasePlanEditor.tsx (global mode), caseSentences.ts Verbatim Sentence Builders, e2e-history.mjs (41 checks), e2e-notifications.mjs (17 checks), docs/FRONTEND-PROMPT.md (source of truth), Regression: Case Detail Create Plan Permission Slug, Dashboard Rebuild Step S4: Dashboard Tile Board, Dashboard Rebuild Step S5: Cases List (+6 more)

### Community 52 - "Landing Node Configuration"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 53 - "Landing Carousel Component"
Cohesion: 0.17
Nodes (15): closeAllConnections before server close in after hook, crud.test.ts passes 15 of 15 with timeout, Six do-not-repeat rules recorded for future work, Rerun hit unique constraint on fixture users, FK RESTRICT crashed test after cleanup hook, Full npm test passes 50 of 50 exit zero, Store and update responses omitted role_name and teams, Three assertion failures on undefined role_name (+7 more)

### Community 54 - "Frontend Sidebar and Input"
Cohesion: 0.16
Nodes (15): Clear Aligners Hub brand promise: precision 3D planning, 150+ orthodontists in 20+ countries, Clear Aligners Hub marketing site entry HTML, schema.org MedicalBusiness JSON-LD (Orthodontics, worldwide, $$), SEO, Open Graph and Twitter card metadata for clearalignershub.com, robots.txt for clearalignershub.com, Sitemap directive → https://clearalignershub.com/sitemap.xml, Dashboard app title 'ClearAlignersHub Portal' with /favicon.svg icon, Portal dashboard SPA entry HTML (+7 more)

### Community 55 - "Backend TypeScript Configuration"
Cohesion: 0.13
Nodes (14): compilerOptions, allowSyntheticDefaultImports, declaration, esModuleInterop, module, moduleResolution, outDir, resolveJsonModule (+6 more)

### Community 56 - "Phase 4 CRUD Infra + Auth Regressions"
Cohesion: 0.18
Nodes (13): ARCHITECTURE.md, Backend node:test Suite (103→109 tests), DATA-MODEL.md, Initial RBAC + Cases Management Approved Plan, Phase 1: Prisma Schema + RBAC Seed, Phase 2: Auth + Session, Phase 3: Status Machine Module, Phase 4 Steps 1-2: Resource-CRUD Infra + Generic Verbs (+5 more)

### Community 57 - "Frontend TypeScript Configuration"
Cohesion: 0.19
Nodes (14): Button, Carousel, CarouselApi, CarouselContent, CarouselContext, CarouselContextProps, CarouselItem, CarouselNext (+6 more)

### Community 58 - "Frontend App Entry Point"
Cohesion: 0.20
Nodes (12): FormControl, FormDescription, FormFieldContext, FormFieldContextValue, FormItem, FormItemContext, FormItemContextValue, FormLabel (+4 more)

### Community 59 - "Frontend Component Metadata"
Cohesion: 0.13
Nodes (14): compilerOptions, allowSyntheticDefaultImports, declaration, esModuleInterop, module, moduleResolution, outDir, resolveJsonModule (+6 more)

### Community 60 - "Dashboard TypeScript Configuration"
Cohesion: 0.20
Nodes (6): app, prisma, errorHandler(), router, router, router

### Community 61 - "Dashboard TypeScript Configuration #61"
Cohesion: 0.26
Nodes (10): createCaseSchema, router, adminMiddleware(), authMiddleware(), AuthRequest, AuthUser, generateAccessToken(), generateRefreshToken() (+2 more)

### Community 62 - "Phase 4B Test Suite"
Cohesion: 0.19
Nodes (13): Chain B parity doc mislabel regression doc, CASESPORTAL-BLUEPRINT line 180 was correct, Chain B chip wrongly labeled full 1 to 18, Chip window dumps show jump from 15 to 18, Rewrote FP section 8 chip block to 1-15 plus 18, Rewrote QA section 4 checkbox to match, FRONTEND-PROMPT section 8 stated Chain B 1 to 18, Frontend would render unsupported statuses 16 and 17 (+5 more)

### Community 63 - "Demo Seed Coverage Expansion"
Cohesion: 0.17
Nodes (10): byCaseId(), DemoRow, DemoUser, main(), prisma, ROWS, STORAGE_DIR, USERS (+2 more)

### Community 64 - "Frontend Sidebar and Input #64"
Cohesion: 0.38
Nodes (12): Discarded assertUnique result caused 500s, Do-not-repeat rules for suite bugs, Regression fixes for cases test suite, Response JSON body read twice, Fixture missing required firstName field, Prisma wipe used wrong FK field, Relative STORAGE_DIR broke sendFile, Planner lacks ready-for-qa permission (+4 more)

### Community 65 - "Landing Chart Components"
Cohesion: 0.24
Nodes (10): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartStyle(), ChartTooltipContent, getPayloadConfigFromPayload() (+2 more)

### Community 67 - "System Architecture Spec"
Cohesion: 0.17
Nodes (12): dependencies, bcryptjs, cookie-parser, cors, dotenv, express, jsonwebtoken, multer (+4 more)

### Community 68 - "QA Parity Checklist"
Cohesion: 0.17
Nodes (12): devDependencies, prisma, tsx, @types/bcryptjs, @types/cookie-parser, @types/cors, @types/express, @types/jsonwebtoken (+4 more)

### Community 69 - "Frontend Navigation and Accordion #69"
Cohesion: 0.24
Nodes (11): check(), { chromium }, CLIENT_HIDDEN, CLIENT_VISIBLE, failures, login(), require, scenarioA() (+3 more)

### Community 70 - "Portal TypeScript Configuration"
Cohesion: 0.17
Nodes (12): dependencies, bcryptjs, cookie-parser, cors, dotenv, express, jsonwebtoken, multer (+4 more)

### Community 71 - "Frontend Breadcrumbs and Drawers"
Cohesion: 0.17
Nodes (12): devDependencies, prisma, tsx, @types/bcryptjs, @types/cookie-parser, @types/cors, @types/express, @types/jsonwebtoken (+4 more)

### Community 72 - "Frontend Chart Components"
Cohesion: 0.18
Nodes (11): Login bearer token, session bootstrap via get_user_from_token, CLI layer for provisioning and seed, Intentional deviations D1-D7 from original casesportal, ClearAlignersHub build architecture (Laravel-style API + React SPA parity), 55 API templates, GET/POST/DELETE only, no PUT/PATCH, Env contract: DATABASE_URL, JWT_SECRET, GEMINI_API_KEY etc., 80 permission slugs, 7 roles, server-enforced, 11-phase build plan with gates (+3 more)

### Community 73 - "Backend Type Definitions"
Cohesion: 0.18
Nodes (11): PatientCase with 19-status case_status, planner_id, client_id, post_processing_id, CaseStatusUser timeline with cases_status_users_comments, D7: old demo models (Case/CaseFile/Conversation/Message) deleted, ClearAlignersHub Prisma schema and seed spec, ER diagram: User-Role-Permission many-to-many, Case-CaseStatusUser 1:N, Role, Permission, UserRole, RolePermission join tables, Demo cases cover statuses 1-16,18,19; none in 17, 80 permission slugs seeded verbatim (recon §7) (+3 more)

### Community 74 - "UI Review Verify Scripts"
Cohesion: 0.20
Nodes (6): { chromium }, require, { chromium }, failures, PAGES, require

### Community 75 - "Landing Toast Components"
Cohesion: 0.18
Nodes (10): compilerOptions, allowJs, noImplicitAny, noUnusedLocals, noUnusedParameters, paths, skipLibCheck, strictNullChecks (+2 more)

### Community 76 - "Backend Script Commands"
Cohesion: 0.18
Nodes (7): prisma, ROWS, SeedRow, 2026-10-18 CRUD Lists 404 Fix (Double /api Prefix), Regression: Dashboard CRUD Double /api Prefix, Regression: S5 Seed PendingApproval FK Block, 2026-10-18 Dashboard tsc Cleanup + S5 Seed FK Fix

### Community 77 - "E2E History Suite"
Cohesion: 0.40
Nodes (10): check(), { chromium }, failures, login(), require, scenarioA(), scenarioB(), scenarioC() (+2 more)

### Community 78 - "E2E Users Suite"
Cohesion: 0.27
Nodes (9): check(), { chromium }, expectRows(), failures, firstNames(), login(), require, scenarioA() (+1 more)

### Community 79 - "Portal Package Configuration"
Cohesion: 0.27
Nodes (10): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartStyle(), ChartTooltipContent, getPayloadConfigFromPayload() (+2 more)

### Community 80 - "Frontend Context Menus"
Cohesion: 0.18
Nodes (10): compilerOptions, allowJs, noImplicitAny, noUnusedLocals, noUnusedParameters, paths, skipLibCheck, strictNullChecks (+2 more)

### Community 81 - "Dashboard Package Configuration"
Cohesion: 0.24
Nodes (9): SheetContent, SheetContentProps, SheetDescription, SheetFooter(), SheetHeader(), SheetOverlay, SheetTitle, sheetVariants (+1 more)

### Community 82 - "E2E Layout Suite"
Cohesion: 0.24
Nodes (8): check(), { chromium }, failures, login(), require, ROUTES, run(), WIDTHS

### Community 83 - "Frontend Node Configuration"
Cohesion: 0.20
Nodes (10): devDependencies, autoprefixer, postcss, tailwindcss, @types/node, @types/react, @types/react-dom, typescript (+2 more)

### Community 84 - "Fixture Prefix Collision Regression"
Cohesion: 0.24
Nodes (9): SheetContent, SheetContentProps, SheetDescription, SheetFooter(), SheetHeader(), SheetOverlay, SheetTitle, sheetVariants (+1 more)

### Community 85 - "Database Seeding"
Cohesion: 0.31
Nodes (9): JWT sub claim type mismatch regression doc, src/lib/auth.ts signs sub as String userId, Valid login token rejected with 401, JWT spec mandates string sub claim, Cascaded into 8 failing auth tests, signAccessToken signed sub claim as number, Check claim types on both sign and verify, tests/auth.test.ts suite passes 19 of 19 (+1 more)

### Community 86 - "Case Status Machine"
Cohesion: 0.25
Nodes (6): DrawerContent, DrawerDescription, DrawerFooter(), DrawerHeader(), DrawerOverlay, DrawerTitle

### Community 87 - "Rate Limiting and Auth"
Cohesion: 0.28
Nodes (7): SelectContent, SelectItem, SelectLabel, SelectScrollDownButton, SelectScrollUpButton, SelectSeparator, SelectTrigger

### Community 88 - "E2E Notifications Suite"
Cohesion: 0.39
Nodes (8): check(), { chromium }, failures, login(), require, reseedBadge(), scenarioA(), scenarioB()

### Community 89 - "Frontend Navigation and Accordion #89"
Cohesion: 0.39
Nodes (8): asideText(), check(), { chromium }, failures, login(), require, scenarioA(), scenarioB()

### Community 90 - "Landing Breadcrumb Component"
Cohesion: 0.28
Nodes (7): NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle, NavigationMenuViewport

### Community 91 - "Frontend Navigation Menu"
Cohesion: 0.39
Nodes (8): Audited lookups needing no action, crud wipe deletes usernames starting p4, Fixture prefix collision regression, Fixture namespace prefix map, p4 wipe matched p4b usernames, Renamed phase4b fixtures to q4b, Twenty-five phase4b tests failed, Full suite verified 99 of 99

### Community 92 - "Frontend Select Component"
Cohesion: 0.25
Nodes (8): scripts, build, build:dev, dev, lint, preview, test, test:watch

### Community 93 - "Query Filters Library"
Cohesion: 0.32
Nodes (7): NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle, NavigationMenuViewport

### Community 94 - "Marketing and Brand Identity #94"
Cohesion: 0.50
Nodes (7): caseFilters(), clinicWhere(), dateRange(), historyFilters(), ins(), intOrNull(), userFilters()

### Community 95 - "E2E Approvals Suite"
Cohesion: 0.39
Nodes (7): check(), { chromium }, failures, login(), require, scenarioA(), scenarioB()

### Community 96 - "E2E Footer Order Suite"
Cohesion: 0.32
Nodes (7): check(), { chromium }, failures, login(), PAGES, require, run()

### Community 97 - "Landing Toggle Components"
Cohesion: 0.25
Nodes (7): Breadcrumb, BreadcrumbEllipsis(), BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator()

### Community 98 - "Landing TypeScript Configuration #98"
Cohesion: 0.29
Nodes (6): DrawerContent, DrawerDescription, DrawerFooter(), DrawerHeader(), DrawerOverlay, DrawerTitle

### Community 99 - "Landing Navigation Menu"
Cohesion: 0.32
Nodes (7): SelectContent, SelectItem, SelectLabel, SelectScrollDownButton, SelectScrollUpButton, SelectSeparator, SelectTrigger

### Community 101 - "Frontend Toggle Components"
Cohesion: 0.29
Nodes (7): scripts, build, db:push, db:seed, dev, start, test

### Community 102 - "Marketing and Brand Identity #102"
Cohesion: 0.29
Nodes (5): EXPECTED_ROLE_PERM_COUNTS, PERMISSIONS, PermSlug, prisma, ROLE_BINDINGS

### Community 103 - "Vitest Testing Configuration"
Cohesion: 0.53
Nodes (6): Regression: remaining-time countdown color thresholds were 10× off, E2E e2e-cases.mjs caught it: S5-002/009/012 expected yellow-time, S5-004 green-time, got red-time, Fix: timeColorClass uses contract literals verbatim — 288e5 red, 576e5 yellow, else green, Lesson: write hour thresholds as 288e5 contract literals — underscore digit strings invite extra-zero typos no type checker catches, caseDisplay.timeColorClass hardcoded 288_000_000/576_000_000 ms (80h/160h) — 10× the §6 contract literals 288e5/576e5, Every case ≤80h remaining rendered red instead of the §6 yellow/green bands

### Community 104 - "Frontend Dropdown Menus #104"
Cohesion: 0.33
Nodes (6): scripts, build, db:push, db:seed, dev, start

### Community 105 - "Dashboard TypeScript Configuration #105"
Cohesion: 0.33
Nodes (3): router, storage, upload

### Community 106 - "History Toolbar Regression Fixes"
Cohesion: 0.40
Nodes (5): CasePlanEditor Create Plan tab uses plan-add-more (Add More Plan), not Add Row, /history status filter aliases status as case_completed; Map F-B = 19 options, ToastApi is (message)=>void only — no 2nd arg; auto-dismisses 4500ms, Regression: /history toolbar + CasePlanEditor e2e, HistoryDetailPage orphaned useAuth/permissions; toast lives in useToast

### Community 107 - "Cache and Environment Fixes"
Cohesion: 0.70
Nodes (5): Regression: graphify dated auto-backup clobbered a manual baseline copy, Recovery: baseline restored from graphify-out/2026-10-14/graph.json, re-verified 2184/3163, Prevention: never store manual baselines in today's date dir — use graphify-out/backups/ or a non-today dir, Manual baselines and graphify auto-backup both target today's graphify-out/YYYY-MM-DD/ with identical file names, Manual 2184-node baseline at graphify-out/2026-10-15/graph.json overwritten by cluster-only dated backup

### Community 108 - "How It Works Imagery"
Cohesion: 0.50
Nodes (5): Regression log: graphify semantic cache written to wrong path (cache_root contract), Env constraints: no real LLM key (GEMINI_API_KEY=dummy for cache-hit runs); ollama label backend needs --model=qwen2.5-coder:3b, False verification trap: writer and checker sharing the same wrong cache_root agree with each other but both disagree with the CLI, Fix: save/check_semantic_cache with root=cache_root=project root; re-queue semantic_hash=''; verify by diffing graph.json node ids, not hit messages, Root cause: cache_root passed as graphify-out nests entries one level deep; CLI reads <project>/graphify-out/cache (cache_root must be project root)

### Community 109 - "Phase 4 Step 4 Routes + File Serving"
Cohesion: 0.40
Nodes (3): portal/API.md, Phase 4 Step 3: Patient Cases API, Phase 4 Step 4: Dashboard, Case Plans, Pending Approvals, Notifications (docs-first)

### Community 110 - "Dashboard Rebuild Steps S1-S3 Shell"
Cohesion: 0.40
Nodes (4): DashboardLayout.tsx Sidebar Shell, e2e-shell.mjs (38 checks), Dashboard Rebuild Step S1: API + Auth + Route Table, Dashboard Rebuild Steps S2/S3: App Shell

### Community 114 - "Landing Build Tools #114"
Cohesion: 0.50
Nodes (4): scripts, build, dev, preview

### Community 115 - "Section 10 Search Sort + Seed Drift"
Cohesion: 0.50
Nodes (4): e2e-users.mjs (19 checks), 2026-10-19 §10 Search Gap-Pin Flip + New Users E2E, Regression: S5 Seed Clobbered by Reseed (Countdown Drift), 2026-10-19 §10 Sortable Headers Full Scope

### Community 116 - "Landing Sheet Component #116"
Cohesion: 0.50
Nodes (4): scripts, build, dev, preview

## Knowledge Gaps
- **1037 isolated node(s):** `$schema`, `style`, `rsc`, `tsx`, `config` (+1032 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1169 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lovable-tagger` connect `Frontend Tabs Component` to `Frontend Package Metadata`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **What connects `$schema`, `style`, `rsc` to the rest of the system?**
  _1037 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Layout and Contact Components` be split into smaller, more focused modules?**
  _Cohesion score 0.06572068707991038 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `Landing UI Library Dependencies` to `Frontend Package Metadata`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `System Blueprint and Specifications` be split into smaller, more focused modules?**
  _Cohesion score 0.05929989550679206 - nodes in this community are weakly interconnected._
- **Why does `Dashboard Rebuild Step S5: Cases List` connect `Dashboard Rebuild Steps S4-S8 + Case Detail Regression` to `User Data and Serialization`, `Backend Script Commands`, `Frontend Navigation and Accordion`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Frontend Package Metadata` be split into smaller, more focused modules?**
  _Cohesion score 0.02531645569620253 - nodes in this community are weakly interconnected._