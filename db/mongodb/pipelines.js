// db/mongodb/pipelines.js
const targetDb = db.getSiblingDB("innovation");

print("\n=== PIPELINE 1: Average progress per stage ===");
printjson(
  targetDb.progress_reports.aggregate([
    { $match: { percentage: { $gte: 20 } } },
    {
      $group: {
        _id: "$stage",
        totalReports: { $sum: 1 },
        avgProgress: { $avg: "$percentage" },
        maxProgress: { $max: "$percentage" }
      }
    },
    { $sort: { avgProgress: -1 } },
    {
      $project: {
        _id: 0,
        stage: "$_id",
        totalReports: 1,
        avgProgress: { $round: ["$avgProgress", 1] },
        maxProgress: 1
      }
    }
  ]).toArray()
);

print("\n=== PIPELINE 2: Top 5 projects by percentage ===");
printjson(
  targetDb.progress_reports.aggregate([
    { $sort: { percentage: -1, createdAt: -1 } },
    {
      $group: {
        _id: "$projectId",
        latestPercentage: { $first: "$percentage" },
        stage: { $first: "$stage" }
      }
    },
    { $sort: { latestPercentage: -1 } },
    { $limit: 5 },
    { $project: { _id: 0, projectId: "$_id", latestPercentage: 1, stage: 1 } }
  ]).toArray()
);

print("\n=== PIPELINE 3: Technology frequency ===");
printjson(
  targetDb.project_details.aggregate([
    { $unwind: "$technologies" },
    { $group: { _id: "$technologies", projectsUsing: { $sum: 1 } } },
    { $sort: { projectsUsing: -1, _id: 1 } },
    { $project: { _id: 0, technology: "$_id", projectsUsing: 1 } }
  ]).toArray()
);

print("\n=== PIPELINE 4: Milestone completion rate ===");
printjson(
  targetDb.progress_reports.aggregate([
    { $match: { percentage: { $gte: 30 } } },
    { $unwind: "$milestones" },
    {
      $group: {
        _id: "$projectId",
        totalMilestones: { $sum: 1 },
        doneMilestones: { $sum: { $cond: ["$milestones.done", 1, 0] } }
      }
    },
    {
      $addFields: {
        completionRate: {
          $round: [
            { $multiply: [{ $divide: ["$doneMilestones", "$totalMilestones"] }, 100] },
            1
          ]
        }
      }
    },
    { $sort: { completionRate: -1, totalMilestones: -1 } },
    { $limit: 5 },
    {
      $project: {
        _id: 0,
        projectId: "$_id",
        doneMilestones: 1,
        totalMilestones: 1,
        completionRate: 1
      }
    }
  ]).toArray()
);

print("\nPIPELINES OK: all 4 aggregation pipelines executed");
