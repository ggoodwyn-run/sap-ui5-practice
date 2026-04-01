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

  // Level range mapping: L10-L19 → "L10s", L20-L29 → "L20s", etc.
  function getLevelRange(jobLevel) {
    if (!jobLevel) return null;
    const num = parseInt(jobLevel.replace("L", ""), 10);
    if (isNaN(num)) return null;
    const decade = Math.floor(num / 10) * 10;
    return "L" + decade + "s";
  }

  const LEVEL_RANGES = ["L10s", "L20s", "L30s", "L50s", "L60s"];

  this.on("getRatingsByLevel", async (req) => {
    const { wbsCodes, pmExperience } = req.data;
    if (!wbsCodes) return JSON.stringify([]);

    const codes = wbsCodes.split(",").map((s) => s.trim()).filter(Boolean);
    if (codes.length === 0) return JSON.stringify([]);

    const { PerformanceForms, Employees } = this.entities;

    // Get all forms for the selected WBS codes with employee info
    const forms = await SELECT.from(PerformanceForms)
      .columns("employee_employeeID", "technicalExpertiseRating", "leadership")
      .where({ wbsCode: { in: codes } });

    if (forms.length === 0) return JSON.stringify([]);

    // Get all employees to look up their jobLevel, optionally filtered by pmExperience
    const empIds = [...new Set(forms.map((f) => f.employee_employeeID).filter(Boolean))];
    const empQuery = SELECT.from(Employees)
      .columns("employeeID", "jobLevel")
      .where({ employeeID: { in: empIds } });

    if (pmExperience) {
      empQuery.and({ pmExperience: pmExperience });
    }

    const employees = await empQuery;

    const empMap = {};
    for (const emp of employees) {
      empMap[emp.employeeID] = emp.jobLevel;
    }

    // Group ratings by level range
    const rangeData = {};
    for (const range of LEVEL_RANGES) {
      rangeData[range] = { techSum: 0, leadSum: 0, count: 0 };
    }

    for (const form of forms) {
      const jobLevel = empMap[form.employee_employeeID];
      const range = getLevelRange(jobLevel);
      if (range && rangeData[range]) {
        rangeData[range].techSum += form.technicalExpertiseRating || 0;
        rangeData[range].leadSum += form.leadership || 0;
        rangeData[range].count++;
      }
    }

    // Build result array
    const result = LEVEL_RANGES.map((range) => {
      const d = rangeData[range];
      return {
        levelRange: range,
        avgTechnicalExpertise: d.count > 0 ? Math.round((d.techSum / d.count) * 10) / 10 : 0,
        avgLeadership: d.count > 0 ? Math.round((d.leadSum / d.count) * 10) / 10 : 0
      };
    });

    return JSON.stringify(result);
  });

  this.on("getAggregateScoreByLevel", async (req) => {
    const { wbsCodes } = req.data;
    if (!wbsCodes) return JSON.stringify([]);

    const codes = wbsCodes.split(",").map((s) => s.trim()).filter(Boolean);
    if (codes.length === 0) return JSON.stringify([]);

    const { PerformanceForms, Employees } = this.entities;

    const forms = await SELECT.from(PerformanceForms)
      .columns("employee_employeeID", "performanceAggregateScore")
      .where({ wbsCode: { in: codes } });

    if (forms.length === 0) return JSON.stringify([]);

    const empIds = [...new Set(forms.map((f) => f.employee_employeeID).filter(Boolean))];
    const employees = await SELECT.from(Employees)
      .columns("employeeID", "jobLevel")
      .where({ employeeID: { in: empIds } });

    const empMap = {};
    for (const emp of employees) {
      empMap[emp.employeeID] = emp.jobLevel;
    }

    const rangeData = {};
    for (const range of LEVEL_RANGES) {
      rangeData[range] = { sum: 0, count: 0 };
    }

    for (const form of forms) {
      const jobLevel = empMap[form.employee_employeeID];
      const range = getLevelRange(jobLevel);
      if (range && rangeData[range]) {
        rangeData[range].sum += form.performanceAggregateScore || 0;
        rangeData[range].count++;
      }
    }

    const result = LEVEL_RANGES.map((range) => {
      const d = rangeData[range];
      return {
        levelRange: range,
        avgAggregateScore: d.count > 0 ? Math.round((d.sum / d.count) * 10) / 10 : 0
      };
    });

    return JSON.stringify(result);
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
