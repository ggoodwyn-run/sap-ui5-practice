namespace com.employeeperformance;

entity Employees {
  key employeeID : String(10);
      name       : String(100);
      business   : String(100);
      performanceForms : Composition of many PerformanceForms on performanceForms.employee = $self;
}

entity PerformanceForms {
  key performanceFormID       : String(10);
      employee                : Association to Employees;
      role                    : String(100);
      technicalExpertiseRating: Integer;
}