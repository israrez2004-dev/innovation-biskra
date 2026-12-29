// db/mongodb/indexes.js
const targetDb = db.getSiblingDB("innovation");

targetDb.project_details.createIndex(
  { projectId: 1 },
  { unique: true, name: "ux_project_details_projectId" }
);

targetDb.progress_reports.createIndex(
  { projectId: 1, createdAt: -1 },
  { name: "ix_progress_project_createdAt" }
);

targetDb.progress_reports.createIndex(
  { stage: 1 },
  { name: "ix_progress_stage" }
);

targetDb.progress_reports.createIndex(
  { title: "text", content: "text" },
  { name: "ix_progress_text", default_language: "none" }
);

targetDb.sync_errors.createIndex(
  { projectId: 1, createdAt: -1 },
  { name: "ix_sync_errors_project" }
);

targetDb.sync_errors.createIndex(
  { resolved: 1 },
  { name: "ix_sync_errors_resolved" }
);

print("INDEXES OK: created");
