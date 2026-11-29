-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "mobileNumber" TEXT,
    "phone" TEXT,
    "countryName" TEXT,
    "type" TEXT,
    "is_active" INTEGER NOT NULL DEFAULT 1,
    "status" INTEGER NOT NULL DEFAULT 1,
    "companyId" INTEGER,
    "teamId" INTEGER,
    "clientId" INTEGER,
    "subClientId" INTEGER,
    "is_account_owner" INTEGER NOT NULL DEFAULT 0,
    "clinicName" TEXT,
    "extraCases" INTEGER NOT NULL DEFAULT 0,
    "monthlyTargetCases" INTEGER NOT NULL DEFAULT 0,
    "monthlyTotalCases" INTEGER NOT NULL DEFAULT 0,
    "is8HoursEnabled" INTEGER NOT NULL DEFAULT 0,
    "notificationType" TEXT,
    "profilePic" TEXT,
    "clientLoginUri" TEXT,
    "addedBy" INTEGER,
    "createdBy" INTEGER,
    "lastLogin" TIMESTAMP(3),
    "emailVerifiedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "guardName" TEXT NOT NULL DEFAULT 'api',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "guardName" TEXT NOT NULL DEFAULT 'api',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" INTEGER NOT NULL,
    "roleId" INTEGER NOT NULL,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" INTEGER NOT NULL,
    "permissionId" INTEGER NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "UserPermission" (
    "userId" INTEGER NOT NULL,
    "permissionId" INTEGER NOT NULL,

    CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("userId","permissionId")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logo" TEXT,
    "createdBy" INTEGER,
    "status" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserTeam" (
    "userId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,

    CONSTRAINT "UserTeam_pkey" PRIMARY KEY ("userId","teamId")
);

-- CreateTable
CREATE TABLE "SubClient" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clientId" INTEGER NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatientCase" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "clientId" INTEGER,
    "subClientId" INTEGER,
    "caseId" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "caseCategory" TEXT,
    "caseCategoryType" TEXT,
    "casePriority" TEXT,
    "expectedTime" TEXT,
    "startDateDateTime" TEXT,
    "caseDoctor" TEXT,
    "caseVersion" INTEGER,
    "scanVersion" INTEGER,
    "arch" TEXT,
    "caseType" TEXT,
    "toothLabelFormat" TEXT,
    "setupType" TEXT,
    "attachments" TEXT,
    "extraction" TEXT,
    "ipr" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "age" INTEGER,
    "gender" TEXT,
    "patientLocation" TEXT,
    "treatmentPlan" TEXT,
    "treatmentPlanImage" TEXT,
    "treatmentPlanPdf" TEXT,
    "treatmentPlanZip" TEXT,
    "chiefComplaint" TEXT,
    "chiefComplaintImage" TEXT,
    "chiefComplaintPdf" TEXT,
    "chiefComplaintZip" TEXT,
    "stlFilesStorageLocation" TEXT,
    "stlUpperFile" TEXT,
    "stlLowerFile" TEXT,
    "stlBiteScanFile" TEXT,
    "stlBiteScanFile2" TEXT,
    "plannerId" INTEGER,
    "assignTo" INTEGER,
    "qaId" INTEGER,
    "postProcessingId" INTEGER,
    "stlFileByPostProcessing" TEXT,
    "containerFileByPostProcessing" TEXT,
    "stlFileByPostProcessingWeTransferLink" TEXT,
    "verifiedByClient" INTEGER NOT NULL DEFAULT 0,
    "createdByAdmin" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PatientCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Image" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "pCaseId" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "type" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Xray" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "pCaseId" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "type" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Xray_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pdf" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "caseId" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pdf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseStatusUser" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "pCaseId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdBy" INTEGER,
    "caseStatus" INTEGER NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseStatusUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseStatusComment" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "caseStatusUserId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseStatusComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CasePlan" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "pCaseId" INTEGER NOT NULL,
    "upperAlignerCount" INTEGER,
    "lowerAlignerCount" INTEGER,
    "status" INTEGER NOT NULL DEFAULT 1,
    "textNotes" TEXT,
    "simulationLinkUrl" TEXT,
    "iprChart" TEXT,
    "containerFile" TEXT,
    "zipFile" TEXT,
    "createdBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CasePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Simulation" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "casePlanId" INTEGER NOT NULL,
    "url" TEXT,
    "fileName" TEXT,
    "status" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Simulation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingApproval" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "caseId" INTEGER NOT NULL,
    "userId" INTEGER,
    "status" TEXT,
    "simulationLinkUrl" TEXT,
    "iprChart" TEXT,
    "comments" TEXT,
    "createdBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "guid" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "urlAction" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "isRead" INTEGER NOT NULL DEFAULT 0,
    "isReadAdmin" INTEGER NOT NULL DEFAULT 0,
    "isReadCaseSubmission" INTEGER NOT NULL DEFAULT 0,
    "createdBy" INTEGER,
    "isAdminId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_guid_key" ON "User"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_username_idx" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Role_guid_key" ON "Role"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_guid_key" ON "Permission"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_name_key" ON "Permission"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Team_guid_key" ON "Team"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "SubClient_guid_key" ON "SubClient"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "PatientCase_guid_key" ON "PatientCase"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "PatientCase_caseId_key" ON "PatientCase"("caseId");

-- CreateIndex
CREATE INDEX "PatientCase_status_idx" ON "PatientCase"("status");

-- CreateIndex
CREATE INDEX "PatientCase_casePriority_idx" ON "PatientCase"("casePriority");

-- CreateIndex
CREATE INDEX "PatientCase_createdBy_idx" ON "PatientCase"("createdBy");

-- CreateIndex
CREATE INDEX "PatientCase_subClientId_idx" ON "PatientCase"("subClientId");

-- CreateIndex
CREATE UNIQUE INDEX "Image_guid_key" ON "Image"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Xray_guid_key" ON "Xray"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Pdf_guid_key" ON "Pdf"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "CaseStatusUser_guid_key" ON "CaseStatusUser"("guid");

-- CreateIndex
CREATE INDEX "CaseStatusUser_pCaseId_createdAt_idx" ON "CaseStatusUser"("pCaseId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CaseStatusComment_guid_key" ON "CaseStatusComment"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "CasePlan_guid_key" ON "CasePlan"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Simulation_guid_key" ON "Simulation"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "PendingApproval_guid_key" ON "PendingApproval"("guid");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_guid_key" ON "Notification"("guid");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPermission" ADD CONSTRAINT "UserPermission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPermission" ADD CONSTRAINT "UserPermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserTeam" ADD CONSTRAINT "UserTeam_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserTeam" ADD CONSTRAINT "UserTeam_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubClient" ADD CONSTRAINT "SubClient_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_subClientId_fkey" FOREIGN KEY ("subClientId") REFERENCES "SubClient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_plannerId_fkey" FOREIGN KEY ("plannerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_qaId_fkey" FOREIGN KEY ("qaId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientCase" ADD CONSTRAINT "PatientCase_postProcessingId_fkey" FOREIGN KEY ("postProcessingId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Image" ADD CONSTRAINT "Image_pCaseId_fkey" FOREIGN KEY ("pCaseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Xray" ADD CONSTRAINT "Xray_pCaseId_fkey" FOREIGN KEY ("pCaseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pdf" ADD CONSTRAINT "Pdf_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseStatusUser" ADD CONSTRAINT "CaseStatusUser_pCaseId_fkey" FOREIGN KEY ("pCaseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseStatusUser" ADD CONSTRAINT "CaseStatusUser_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseStatusComment" ADD CONSTRAINT "CaseStatusComment_caseStatusUserId_fkey" FOREIGN KEY ("caseStatusUserId") REFERENCES "CaseStatusUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasePlan" ADD CONSTRAINT "CasePlan_pCaseId_fkey" FOREIGN KEY ("pCaseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_casePlanId_fkey" FOREIGN KEY ("casePlanId") REFERENCES "CasePlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingApproval" ADD CONSTRAINT "PendingApproval_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

