// db/mongodb/verify_lot2.js
const targetDb = db.getSiblingDB("innovation");
let passed = true;

function check(cond, msg) {
  if (cond) {
    print("OK: " + msg);
  } else {
    print("FAIL: " + msg);
    passed = false;
  }
}

const detailsCount = targetDb.project_details.countDocuments();
const reportsCount = targetDb.progress_reports.countDocuments();
check(detailsCount === 50, "project_details count = 50 (got " + detailsCount + ")");
check(reportsCount >= 100, "progress_reports count >= 100 (got " + reportsCount + ")");

const uniqueIdx = targetDb.project_details.getIndexes().some(
  (i) => i.name === "ux_project_details_projectId" && i.unique === true
);
check(uniqueIdx, "unique index on project_details.projectId exists");

let rejected = false;
try {
  targetDb.progress_reports.insertOne({
    projectId: "00000000-0000-4000-8000-000000000001",
    authorId: 1,
    title: "Invalid test",
    content: "Percentage > 100 must be rejected",
    percentage: 150,
    stage: "IDEA",
    createdAt: new Date()
  });
} catch (e) {
  rejected = true;
}
check(rejected, "schema validation rejects percentage > 100");

const tempId = "00000000-0000-4000-8000-999999999999";
targetDb.project_details.insertOne({
  projectId: tempId,
  technologies: ["TestTech"],
  specifications: [{ name: "Test", value: "1", unit: "unit" }],
  resources: { hardware: ["PC"], software: ["OS"] },
  updatedAt: new Date()
});
const found = targetDb.project_details.findOne({ projectId: tempId });
check(found !== null && found.technologies[0] === "TestTech", "CRUD insert/read works");

targetDb.project_details.updateOne(
  { projectId: tempId },
  { $push: { technologies: "AddedTech" }, $set: { updatedAt: new Date() } }
);
const updated = targetDb.project_details.findOne({ projectId: tempId });
check(updated.technologies.includes("AddedTech"), "CRUD update with $push works");

targetDb.project_details.deleteOne({ projectId: tempId });
check(targetDb.project_details.findOne({ projectId: tempId }) === null, "CRUD delete works");

const agg = targetDb.project_details.aggregate([
  { $unwind: "$technologies" },
  { $group: { _id: "$technologies", count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $project: { _id: 0, technology: "$_id", count: 1 } },
  { $limit: 1 }
]).toArray();
check(agg.length === 1 && agg[0].count > 0, "aggregation pipeline returns results");

if (passed) {
  print("\nLOT 2 : ALL TESTS PASSED");
} else {
  print("\nLOT 2 : SOME TESTS FAILED");
}
