// db/mongodb/validation.js
const targetDb = db.getSiblingDB("innovation");

targetDb.runCommand({
  collMod: "project_details",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["projectId", "technologies", "specifications", "resources", "updatedAt"],
      properties: {
        projectId: {
          bsonType: "string",
          pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
        },
        technologies: { bsonType: "array", items: { bsonType: "string" } },
        specifications: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["name", "value"],
            properties: {
              name: { bsonType: "string" },
              value: { bsonType: ["string", "double", "int", "bool"] },
              unit: { bsonType: "string" }
            }
          }
        },
        resources: {
          bsonType: "object",
          required: ["hardware", "software"],
          properties: {
            hardware: { bsonType: "array", items: { bsonType: "string" } },
            software: { bsonType: "array", items: { bsonType: "string" } }
          }
        },
        updatedAt: { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

targetDb.runCommand({
  collMod: "progress_reports",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["projectId", "authorId", "title", "content", "percentage", "stage", "createdAt"],
      properties: {
        projectId: {
          bsonType: "string",
          pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
        },
        authorId: { bsonType: ["int", "long"] },
        title: { bsonType: "string" },
        content: { bsonType: "string" },
        percentage: { bsonType: ["int", "long"], minimum: 0, maximum: 100 },
        stage: { enum: ["IDEA", "PROTOTYPE", "TESTING", "MARKET"] },
        milestones: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["label", "done"],
            properties: {
              label: { bsonType: "string" },
              done: { bsonType: "bool" },
              date: { bsonType: "date" }
            }
          }
        },
        createdAt: { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

print("VALIDATION OK: JSON schemas applied");
