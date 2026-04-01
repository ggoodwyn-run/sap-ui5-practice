namespace com.employeeperformance;

entity Employees {
  key employeeID : String(10);
      name       : String(100);
      business   : String(100);
      jobLevel   : String(5);
      targetPromotionYear : Integer;
      pmExperience        : String(30);
      performanceForms : Composition of many PerformanceForms on performanceForms.employee = $self;
}

entity PerformanceForms {
  key performanceFormID       : String(10);
      employee                : Association to Employees;
      teamLeader              : Association to Employees;
      role                    : String(100);
      wbsCode                 : String(20);
      status                  : String(20);
      checkInFrequency        : Integer;
      technicalExpertiseRating: Integer;
      leadership              : Integer;
      performanceAggregateScore : Integer;
      onlFlag                 : Integer;
}