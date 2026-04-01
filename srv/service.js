const cds = require("@sap/cds");

module.exports = cds.service.impl(async function () {

  this.on("getPendingPercentage", async (req) => {
    const { wbsCodes } = req.data;
    if (!wbsCodes) return "0%";

    const codes = wbsCodes.split(",").map((s) => s.trim()).filter(Boolean);
    if (codes.length === 0) return "0%";

    const { PerformanceForms } = this.entities;

    // Count total forms matching the selected WBS codes
    const totalResult = await SELECT.from(PerformanceForms)
      .columns("count(*) as cnt")
      .where({ wbsCode: { in: codes } });

    const total = totalResult[0]?.cnt || 0;
    if (total === 0) return "0%";

    // Count forms that are "Not Completed"
    const pendingResult = await SELECT.from(PerformanceForms)
      .columns("count(*) as cnt")
      .where({ wbsCode: { in: codes }, status: "Not Completed" });

    const pending = pendingResult[0]?.cnt || 0;

    const percentage = Math.round((pending / total) * 100);
    return percentage + "%";
  });

  this.on("getHighRaterPercentage", async (req) => {
    const { wbsCodes } = req.data;
    if (!wbsCodes) return "0%";

    const codes = wbsCodes.split(",").map((s) => s.trim()).filter(Boolean);
    if (codes.length === 0) return "0%";

    const { PerformanceForms } = this.entities;

    // Get all forms for the selected WBS codes
    const forms = await SELECT.from(PerformanceForms)
      .columns("teamLeader_employeeID", "technicalExpertiseRating", "leadership")
      .where({ wbsCode: { in: codes } });

    if (forms.length === 0) return "0%";

    // Group by team leader
    const tlMap = {};
    for (const form of forms) {
      const tlId = form.teamLeader_employeeID;
      if (!tlId) continue;
      if (!tlMap[tlId]) tlMap[tlId] = [];
      tlMap[tlId].push(form);
    }

    const tlIds = Object.keys(tlMap);
    if (tlIds.length === 0) return "0%";

    // A TL is a "consistent high rater" if they have at least 2 forms
    // where BOTH technicalExpertiseRating = 5 AND leadership = 5
    let highRaterCount = 0;
    for (const tlId of tlIds) {
      const perfectForms = tlMap[tlId].filter(
        (f) => f.technicalExpertiseRating === 5 && f.leadership === 5
      );
      if (perfectForms.length >= 2) {
        highRaterCount++;
      }
    }

    const percentage = Math.round((highRaterCount / tlIds.length) * 100);
    return percentage + "%";
  });

  const CHECKIN_MAP = {
    1: "No check in",
    2: "Every month",
    3: "Every two weeks",
    4: "Every week",
    5: "Every day"
  };

  this.on("getAverageCheckInFrequency", async (req) => {
    const { wbsCodes } = req.data;
    if (!wbsCodes) return "No check in";

    const codes = wbsCodes.split(",").map((s) => s.trim()).filter(Boolean);
    if (codes.length === 0) return "No check in";

    const { PerformanceForms } = this.entities;

    const result = await SELECT.from(PerformanceForms)
      .columns("avg(checkInFrequency) as avg")
      .where({ wbsCode: { in: codes } });

    const avg = result[0]?.avg;
    if (avg === null || avg === undefined) return "No check in";

    const rounded = Math.round(avg);
    const clamped = Math.max(1, Math.min(5, rounded));
    return CHECKIN_MAP[clamped] || "No check in";
  });

});
