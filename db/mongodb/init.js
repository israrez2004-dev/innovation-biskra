// db/mongodb/init.js
const targetDb = db.getSiblingDB("innovation");

["project_details", "progress_reports", "sync_errors"].forEach((c) => {
  if (targetDb.getCollectionNames().includes(c)) {
    targetDb.getCollection(c).drop();
  }
});

targetDb.createCollection("project_details");
targetDb.createCollection("progress_reports");
targetDb.createCollection("sync_errors");

print("INIT OK: collections created -> project_details, progress_reports, sync_errors");
