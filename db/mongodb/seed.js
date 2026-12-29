// db/mongodb/seed.js
const targetDb = db.getSiblingDB("innovation");

function pad(n, width) {
  return String(n).padStart(width, "0");
}

function projectId(i) {
  return `00000000-0000-4000-8000-${pad(i, 12)}`;
}

const techPool = [
  ["Python", "TensorFlow"],
  ["Java", "Spring Boot", "PostgreSQL"],
  ["Node.js", "React", "MongoDB"],
  ["C++", "OpenCV"],
  ["MATLAB", "Simulink"],
  ["Arduino", "C"],
  ["PHP", "MySQL"],
  ["R", "Shiny"],
  ["Flutter", "Firebase"],
  ["Python", "FastAPI", "Docker"]
];

const stages = ["IDEA", "PROTOTYPE", "TESTING", "MARKET"];
const details = [];
const reports = [];

for (let i = 1; i <= 50; i++) {
  const pid = projectId(i);
  const tech = techPool[(i - 1) % techPool.length];

  details.push({
    projectId: pid,
    technologies: tech,
    specifications: [
      { name: "Prototype weight", value: (1.5 + (i % 7) * 0.4).toFixed(1), unit: "kg" },
      { name: "Operating temperature", value: 25 + (i % 10), unit: "C" },
      { name: "Efficiency", value: 60 + (i % 30), unit: "%" }
    ],
    resources: {
      hardware: ["Microcontroller", "Sensor kit", "Power supply"],
      software: tech
    },
    updatedAt: new Date("2026-01-10T08:00:00Z")
  });

  const numReports = 2 + (i % 2);
  for (let r = 1; r <= numReports; r++) {
    const stage = stages[(i + r) % stages.length];
    const pct = Math.min(100, 15 + ((i * 7 + r * 13) % 80));
    const createdAt = new Date(Date.UTC(2024, (i + r) % 12, 1 + ((i * 3 + r) % 27), 10, 0, 0));

    reports.push({
      projectId: pid,
      authorId: ((i + r) % 100) + 1,
      title: `Progress report ${r} - Project ${i}`,
      content: `Milestone update for project ${i} at stage ${stage}.`,
      percentage: pct,
      stage: stage,
      milestones: [
        { label: "Design validated", done: pct >= 30, date: new Date("2024-03-01T00:00:00Z") },
        { label: "Prototype built", done: pct >= 60, date: new Date("2024-06-01T00:00:00Z") },
        { label: "Field test", done: pct >= 85, date: new Date("2024-09-01T00:00:00Z") }
      ],
      createdAt: createdAt
    });
  }
}

targetDb.project_details.insertMany(details);
targetDb.progress_reports.insertMany(reports);

print(`SEED OK: project_details=${details.length}, progress_reports=${reports.length}`);
