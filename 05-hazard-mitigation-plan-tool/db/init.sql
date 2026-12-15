-- North Carolina Hazard Risk Explorer — SQL Server 2022 Schema
-- Target: SQL Server 2022 (Compatibility Level 160)

IF DB_ID(N'HazardRiskExplorer') IS NULL
BEGIN
    CREATE DATABASE [HazardRiskExplorer];
END
GO

USE [HazardRiskExplorer];
GO

IF OBJECT_ID(N'dbo.Counties', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[Counties] (
        [Fips]                  CHAR(5)         NOT NULL PRIMARY KEY,
        [Name]                  NVARCHAR(100)   NOT NULL,
        [Region]                NVARCHAR(40)    NOT NULL, -- Coastal Plain | Piedmont | Mountains
        [Population]            INT             NOT NULL,
        [BuildingValueUsd]      DECIMAL(18, 2)  NOT NULL,
        [AreaSqMiles]           DECIMAL(10, 2)  NOT NULL,
        [CentroidLat]           DECIMAL(9, 6)   NOT NULL,
        [CentroidLng]           DECIMAL(9, 6)   NOT NULL,
        [RiskScore]             DECIMAL(6, 2)   NOT NULL, -- 0 - 100 FEMA NRI Composite
        [RiskRating]            NVARCHAR(32)    NOT NULL, -- Very High | Relatively High | Relatively Moderate | Relatively Low | Very Low
        [ExpectedAnnualLossUsd] DECIMAL(18, 2)  NOT NULL,
        [SocialVulnerability]   DECIMAL(6, 2)   NOT NULL, -- 0 - 100
        [CommunityResilience]   DECIMAL(6, 2)   NOT NULL, -- 0 - 100
        [PrimaryHazard]         NVARCHAR(64)    NOT NULL,
        [UpdatedAtUtc]          DATETIME2(3)    NOT NULL CONSTRAINT [DF_Counties_UpdatedAt] DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX [IX_Counties_RiskScore] ON [dbo].[Counties] ([RiskScore] DESC);
    CREATE INDEX [IX_Counties_Region] ON [dbo].[Counties] ([Region]);
END
GO

IF OBJECT_ID(N'dbo.CountyHazards', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[CountyHazards] (
        [Id]                    INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [CountyFips]            CHAR(5)           NOT NULL,
        [HazardType]            NVARCHAR(64)      NOT NULL,
        [RiskScore]             DECIMAL(6, 2)     NOT NULL,
        [RiskRating]            NVARCHAR(32)      NOT NULL,
        [ExpectedAnnualLossUsd] DECIMAL(18, 2)    NOT NULL,
        [AnnualizedFrequency]   DECIMAL(8, 4)     NOT NULL,
        CONSTRAINT [FK_CountyHazards_Counties] FOREIGN KEY ([CountyFips])
            REFERENCES [dbo].[Counties] ([Fips]) ON DELETE CASCADE,
        CONSTRAINT [UQ_CountyHazards_County_Hazard] UNIQUE ([CountyFips], [HazardType])
    );
END
GO

IF OBJECT_ID(N'dbo.DisasterDeclarations', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[DisasterDeclarations] (
        [Id]                   INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [CountyFips]           CHAR(5)           NOT NULL,
        [DisasterNumber]       INT               NOT NULL,
        [DeclarationType]      NVARCHAR(16)      NOT NULL, -- DR | EM | FM
        [IncidentType]         NVARCHAR(64)      NOT NULL,
        [Title]                NVARCHAR(200)     NOT NULL,
        [DeclarationDateUtc]   DATETIME2(3)      NOT NULL,
        [IncidentBeginDateUtc] DATETIME2(3)      NULL,
        [IncidentEndDateUtc]   DATETIME2(3)      NULL,
        [IhProgramDeclared]    BIT               NOT NULL DEFAULT 0,
        [IaProgramDeclared]    BIT               NOT NULL DEFAULT 0,
        [PaProgramDeclared]    BIT               NOT NULL DEFAULT 0,
        [HmProgramDeclared]    BIT               NOT NULL DEFAULT 0,
        [FemaObligatedUsd]     DECIMAL(18, 2)    NOT NULL DEFAULT 0,
        CONSTRAINT [FK_DisasterDeclarations_Counties] FOREIGN KEY ([CountyFips])
            REFERENCES [dbo].[Counties] ([Fips]) ON DELETE CASCADE
    );
    CREATE INDEX [IX_DisasterDeclarations_County_Date]
        ON [dbo].[DisasterDeclarations] ([CountyFips], [DeclarationDateUtc] DESC);
END
GO

IF OBJECT_ID(N'dbo.MitigationProjects', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[MitigationProjects] (
        [Id]                      UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWID(),
        [ProjectCode]             NVARCHAR(32)     NOT NULL UNIQUE,
        [CountyFips]              CHAR(5)          NOT NULL,
        [Title]                   NVARCHAR(180)    NOT NULL,
        [Description]             NVARCHAR(1000)   NOT NULL,
        [HazardType]              NVARCHAR(64)     NOT NULL,
        [FundingProgram]          NVARCHAR(40)     NOT NULL, -- HMGP | BRIC | FMA | State Grant
        [Status]                  NVARCHAR(32)     NOT NULL, -- Proposed | Under Review | Approved | In Progress | Completed | On Hold
        [EstimatedCostUsd]        DECIMAL(18, 2)   NOT NULL,
        [FederalShareUsd]         DECIMAL(18, 2)   NOT NULL,
        [BenefitCostRatio]        DECIMAL(6, 2)    NOT NULL,
        [PercentComplete]         INT              NOT NULL,
        [LeadAgency]              NVARCHAR(120)    NOT NULL,
        [TargetCompletionDateUtc] DATETIME2(3)     NULL,
        [CreatedByEmail]          NVARCHAR(200)    NOT NULL,
        [CreatedAtUtc]            DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedAtUtc]            DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [FK_MitigationProjects_Counties] FOREIGN KEY ([CountyFips])
            REFERENCES [dbo].[Counties] ([Fips])
    );
    CREATE INDEX [IX_MitigationProjects_County] ON [dbo].[MitigationProjects] ([CountyFips]);
    CREATE INDEX [IX_MitigationProjects_Status] ON [dbo].[MitigationProjects] ([Status]);
END
GO

IF OBJECT_ID(N'dbo.CountyPlans', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[CountyPlans] (
        [Id]                UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWID(),
        [CountyFips]        CHAR(5)          NOT NULL UNIQUE,
        [PlanTitle]         NVARCHAR(180)    NOT NULL,
        [Status]            NVARCHAR(32)     NOT NULL, -- Draft | Under Review | Approved
        [AdoptionDateUtc]   DATETIME2(3)     NULL,
        [ExpirationDateUtc] DATETIME2(3)     NULL,
        [PlanCoordinator]   NVARCHAR(140)    NOT NULL,
        [ExecutiveSummary]  NVARCHAR(2000)   NOT NULL,
        [UpdatedByEmail]    NVARCHAR(200)    NOT NULL,
        [UpdatedAtUtc]      DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [FK_CountyPlans_Counties] FOREIGN KEY ([CountyFips])
            REFERENCES [dbo].[Counties] ([Fips]) ON DELETE CASCADE
    );
    CREATE INDEX [IX_CountyPlans_Status] ON [dbo].[CountyPlans] ([Status]);
END
GO

IF OBJECT_ID(N'dbo.UserRoleAssignments', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[UserRoleAssignments] (
        [Id]           UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWID(),
        [Email]        NVARCHAR(200)    NOT NULL UNIQUE,
        [DisplayName]  NVARCHAR(140)    NOT NULL,
        [EntraObjectId] NVARCHAR(64)    NULL,
        [Role]         NVARCHAR(24)     NOT NULL, -- Viewer | Analyst | Admin
        [Department]   NVARCHAR(120)    NOT NULL DEFAULT N'NC Emergency Management',
        [IsActive]     BIT              NOT NULL DEFAULT 1,
        [UpdatedAtUtc] DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[AuditLogs] (
        [Id]          BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [TimestampUtc] DATETIME2(3)        NOT NULL DEFAULT SYSUTCDATETIME(),
        [ActorEmail]  NVARCHAR(200)        NOT NULL,
        [ActorName]   NVARCHAR(140)        NOT NULL,
        [ActorRole]   NVARCHAR(24)         NOT NULL,
        [Action]      NVARCHAR(64)         NOT NULL,
        [EntityType]  NVARCHAR(64)         NOT NULL,
        [EntityId]    NVARCHAR(100)        NOT NULL,
        [Summary]     NVARCHAR(500)        NOT NULL,
        [DetailsJson] NVARCHAR(MAX)        NULL,
        [IpAddress]   NVARCHAR(64)         NULL
    );
    CREATE INDEX [IX_AuditLogs_Timestamp] ON [dbo].[AuditLogs] ([TimestampUtc] DESC);
    CREATE INDEX [IX_AuditLogs_Action] ON [dbo].[AuditLogs] ([Action]);
END
GO
