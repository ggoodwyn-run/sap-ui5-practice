using com.employeeperformance as db from '../db/schema';

service EmployeePerformanceService {

  entity Employees      as projection on db.Employees;
  entity PerformanceForms as projection on db.PerformanceForms;

}