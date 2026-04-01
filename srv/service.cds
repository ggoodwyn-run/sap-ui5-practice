using com.employeeperformance as db from '../db/schema';

service EmployeePerformanceService {

  entity Employees        as projection on db.Employees;
  entity PerformanceForms as projection on db.PerformanceForms;

  // Returns the percentage of forms with status "Not Completed" for the given WBS codes
  function getPendingPercentage(wbsCodes : String) returns String;

  // Returns the percentage of TLs who are consistent high raters for the given WBS codes
  function getHighRaterPercentage(wbsCodes : String) returns String;

  // Returns the average check-in frequency (as mapped text) for the given WBS codes
  function getAverageCheckInFrequency(wbsCodes : String) returns String;

  // Returns average ratings grouped by employee level range for the given WBS codes
  function getRatingsByLevel(wbsCodes : String, pmExperience : String) returns String;

  // Returns average performance aggregate score grouped by employee level range for the given WBS codes
  function getAggregateScoreByLevel(wbsCodes : String) returns String;

}