sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/m/MessageToast",
  "sap/ui/model/json/JSONModel"
], function (Controller, Filter, FilterOperator, MessageToast, JSONModel) {
  "use strict";

  return Controller.extend("com.employeeperformance.app.controller.Main", {

    _ratingTextMap: {
      1: "Below",
      2: "Occasionally meets",
      3: "Meets",
      4: "Exceeds",
      5: "Above"
    },

    _aggregateTextMap: {
      2: "Below",
      4: "Occasionally meets",
      6: "Meets",
      8: "Exceeds",
      10: "Above"
    },

    onInit: function () {
      this._loadWbsCodes();

      // Create JSON models for chart data
      var oChartModel = new JSONModel([]);
      this.getView().setModel(oChartModel, "chartModel");
      var oAggregateChartModel = new JSONModel([]);
      this.getView().setModel(oAggregateChartModel, "aggregateChartModel");

      // Register custom numeric formatter for VizFrame Y-axis
      var that = this;
      sap.viz.api.env.Format.numericFormatter({
        format: function (value, pattern) {
          if (pattern === "ratingLabel") {
            var rounded = Math.round(value);
            return that._ratingTextMap[rounded] || "";
          }
          if (pattern === "aggregateLabel") {
            var roundedEven = Math.round(value / 2) * 2;
            return that._aggregateTextMap[roundedEven] || "";
          }
          // Default number formatting
          if (typeof value === "number") {
            return value.toFixed(pattern === "#,##0.0" ? 1 : 0);
          }
          return value;
        }
      });

      // Attach a single persistent dataReceived listener for the form count
      var oView = this.getView();
      oView.addEventDelegate({
        onAfterRendering: function () {
          var oTable = oView.byId("performanceTable");
          if (oTable && !this._dataReceivedAttached) {
            var oBinding = oTable.getBinding("items");
            if (oBinding) {
              oBinding.attachDataReceived(this._onDataReceived, this);
              this._dataReceivedAttached = true;
            }
          }
        }.bind(this)
      });
    },

    _onDataReceived: function () {
      var oView = this.getView();
      var oTable = oView.byId("performanceTable");
      var oBinding = oTable.getBinding("items");
      if (oBinding) {
        var iCount = oBinding.getLength();
        oView.byId("formCount").setText(iCount + " form(s)");
      }
    },

    /**
     * Fetch all PerformanceForms, extract unique wbsCode values
     * and populate the MultiComboBox.
     */
    _loadWbsCodes: function () {
      var oModel = this.getView().getModel();
      var oComboBox = this.byId("wbsCodeFilter");

      oModel.bindList("/PerformanceForms").requestContexts(0, 500).then(function (aContexts) {

        // Collect unique WBS codes
        var oSeen = {};
        var aUniqueCodes = [];
        aContexts.forEach(function (oCtx) {
          var sCode = oCtx.getObject().wbsCode;
          if (sCode && !oSeen[sCode]) {
            oSeen[sCode] = true;
            aUniqueCodes.push(sCode);
          }
        });

        aUniqueCodes.sort();

        // Populate MultiComboBox items
        aUniqueCodes.forEach(function (sCode) {
          var oItem = new sap.ui.core.Item({
            key: sCode,
            text: sCode
          });
          oComboBox.addItem(oItem);
        });

      }).catch(function (oError) {
        MessageToast.show("Failed to load WBS codes: " + oError.message);
      });
    },

    /**
     * Fires when the user closes the MultiComboBox dropdown (selection finished).
     * Always explicitly applies the current selection as a filter.
     */
    onWbsSelectionFinish: function () {
      var oComboBox = this.byId("wbsCodeFilter");
      var aSelectedKeys = oComboBox.getSelectedKeys();

      var oView = this.getView();
      var oTable = oView.byId("performanceTable");
      var oBinding = oTable.getBinding("items");

      if (!oBinding) {
        return;
      }

      if (!aSelectedKeys || aSelectedKeys.length === 0) {
        // Clear filter and hide results
        oBinding.filter([]);
        oView.byId("formCount").setText("");
        oView.byId("pendingValue").setValue("--");
        oView.byId("highRaterValue").setValue("--");
        oView.byId("checkInValue").setText("--");
        oView.byId("resultsBox").setVisible(false);
        oView.byId("emptyStateBox").setVisible(true);
        return;
      }

      // Build one EQ filter per selected WBS code, combined with OR
      var aFilters = aSelectedKeys.map(function (sKey) {
        return new Filter("wbsCode", FilterOperator.EQ, sKey);
      });

      var oCombinedFilter = aFilters.length === 1
        ? aFilters[0]
        : new Filter({ filters: aFilters, and: false });

      oBinding.filter([oCombinedFilter]);

      // Show results area
      oView.byId("resultsBox").setVisible(true);
      oView.byId("emptyStateBox").setVisible(false);

      // Call function imports to get metric values
      this._loadPendingPercentage(aSelectedKeys);
      this._loadHighRaterPercentage(aSelectedKeys);
      this._loadAverageCheckInFrequency(aSelectedKeys);
      var sPmExperience = this.byId("pmExperienceFilter").getSelectedKey();
      this._loadRatingsByLevel(aSelectedKeys, sPmExperience);
      this._loadAggregateScoreByLevel(aSelectedKeys);
    },

    /**
     * Called when the PM Experience SegmentedButton changes.
     */
    onPmExperienceChange: function () {
      var oComboBox = this.byId("wbsCodeFilter");
      var aSelectedKeys = oComboBox.getSelectedKeys();
      if (aSelectedKeys && aSelectedKeys.length > 0) {
        var sPmExperience = this.byId("pmExperienceFilter").getSelectedKey();
        this._loadRatingsByLevel(aSelectedKeys, sPmExperience);
      }
    },

    /**
     * Calls the getPendingPercentage function import on the CAP service
     * and updates the metric tile.
     */
    _loadPendingPercentage: function (aWbsCodes) {
      var oView = this.getView();
      var sWbsCodes = aWbsCodes.join(",");

      var oModel = oView.getModel();
      var oContext = oModel.bindContext(
        "/getPendingPercentage(wbsCodes='" + encodeURIComponent(sWbsCodes) + "')"
      );

      oContext.requestObject().then(function (oResult) {
        var sValue = oResult.value || "0%";
        // Strip the % sign for the NumericContent value
        var sNumeric = sValue.replace("%", "");
        var oNumericContent = oView.byId("pendingValue");
        oNumericContent.setValue(sNumeric);
        oNumericContent.setScale("%");

        // Set color based on percentage
        var iVal = parseInt(sNumeric, 10);
        if (iVal >= 50) {
          oNumericContent.setValueColor("Error");
        } else if (iVal > 0) {
          oNumericContent.setValueColor("Critical");
        } else {
          oNumericContent.setValueColor("Good");
        }

      }).catch(function (oError) {
        MessageToast.show("Failed to load pending percentage: " + oError.message);
        oView.byId("pendingValue").setValue("--");
      });
    },

    /**
     * Calls the getHighRaterPercentage function import on the CAP service
     * and updates the high rater metric tile.
     */
    _loadHighRaterPercentage: function (aWbsCodes) {
      var oView = this.getView();
      var sWbsCodes = aWbsCodes.join(",");

      var oModel = oView.getModel();
      var oContext = oModel.bindContext(
        "/getHighRaterPercentage(wbsCodes='" + encodeURIComponent(sWbsCodes) + "')"
      );

      oContext.requestObject().then(function (oResult) {
        var sValue = oResult.value || "0%";
        var sNumeric = sValue.replace("%", "");
        var oNumericContent = oView.byId("highRaterValue");
        oNumericContent.setValue(sNumeric);
        oNumericContent.setScale("%");

        var iVal = parseInt(sNumeric, 10);
        if (iVal >= 50) {
          oNumericContent.setValueColor("Error");
        } else if (iVal > 0) {
          oNumericContent.setValueColor("Critical");
        } else {
          oNumericContent.setValueColor("Good");
        }

      }).catch(function (oError) {
        MessageToast.show("Failed to load high rater percentage: " + oError.message);
        oView.byId("highRaterValue").setValue("--");
      });
    },

    /**
     * Calls the getAverageCheckInFrequency function import on the CAP service
     * and updates the check-in frequency metric tile.
     */
    _loadAverageCheckInFrequency: function (aWbsCodes) {
      var oView = this.getView();
      var sWbsCodes = aWbsCodes.join(",");

      var oModel = oView.getModel();
      var oContext = oModel.bindContext(
        "/getAverageCheckInFrequency(wbsCodes='" + encodeURIComponent(sWbsCodes) + "')"
      );

      oContext.requestObject().then(function (oResult) {
        var sValue = oResult.value || "No check in";
        oView.byId("checkInValue").setText(sValue);
      }).catch(function (oError) {
        MessageToast.show("Failed to load check-in frequency: " + oError.message);
        oView.byId("checkInValue").setText("--");
      });
    },

    /**
     * Calls getRatingsByLevel and updates the chart.
     */
    _loadRatingsByLevel: function (aWbsCodes, sPmExperience) {
      var oView = this.getView();
      var sWbsCodes = aWbsCodes.join(",");
      var sPmExp = sPmExperience || "";

      var oModel = oView.getModel();
      var oContext = oModel.bindContext(
        "/getRatingsByLevel(wbsCodes='" + encodeURIComponent(sWbsCodes) + "',pmExperience='" + encodeURIComponent(sPmExp) + "')"
      );

      oContext.requestObject().then(function (oResult) {
        var aData = [];
        try {
          aData = JSON.parse(oResult.value || "[]");
        } catch (e) {
          aData = [];
        }
        oView.getModel("chartModel").setData(aData);

        // Configure chart colors and properties
        var oVizFrame = oView.byId("ratingsChart");
        if (oVizFrame) {
          oVizFrame.setVizProperties({
            plotArea: {
              colorPalette: ["#2B7D2B", "#1B6DC1"],
              dataLabel: { visible: false }
            },
            valueAxis: {
              title: { text: "Average Rating" },
              scale: { fixedRange: true, minValue: 0, maxValue: 5 },
              label: {
                formatString: "ratingLabel"
              }
            },
            categoryAxis: {
              title: { text: "Job Level Range" }
            },
            title: { visible: false },
            legend: { visible: true },
            tooltip: { visible: true }
          });
        }
      }).catch(function (oError) {
        MessageToast.show("Failed to load ratings chart: " + oError.message);
        oView.getModel("chartModel").setData([]);
      });
    },

    /**
     * Calls getAggregateScoreByLevel and updates the aggregate chart.
     */
    _loadAggregateScoreByLevel: function (aWbsCodes) {
      var oView = this.getView();
      var sWbsCodes = aWbsCodes.join(",");

      var oModel = oView.getModel();
      var oContext = oModel.bindContext(
        "/getAggregateScoreByLevel(wbsCodes='" + encodeURIComponent(sWbsCodes) + "')"
      );

      oContext.requestObject().then(function (oResult) {
        var aData = [];
        try {
          aData = JSON.parse(oResult.value || "[]");
        } catch (e) {
          aData = [];
        }
        oView.getModel("aggregateChartModel").setData(aData);

        var oVizFrame = oView.byId("aggregateChart");
        if (oVizFrame) {
          oVizFrame.setVizProperties({
            plotArea: {
              colorPalette: ["#E76500"],
              dataLabel: { visible: false }
            },
            valueAxis: {
              title: { text: "Avg Aggregate Score" },
              scale: { fixedRange: true, minValue: 0, maxValue: 10 },
              label: {
                formatString: "aggregateLabel"
              }
            },
            categoryAxis: {
              title: { text: "Job Level Range" }
            },
            title: { visible: false },
            legend: { visible: false },
            tooltip: { visible: true }
          });
        }
      }).catch(function (oError) {
        MessageToast.show("Failed to load aggregate score chart: " + oError.message);
        oView.getModel("aggregateChartModel").setData([]);
      });
    },

    /**
     * Formats the checkInFrequency numeric value to its text label.
     */
    formatCheckInFrequency: function (iValue) {
      var oMap = {
        1: "No check in",
        2: "Every month",
        3: "Every two weeks",
        4: "Every week",
        5: "Every day"
      };
      return oMap[iValue] || "";
    },

    /**
     * Exports all visible data to an Excel file with two tabs:
     * 1. "Aggregations" — filter selections, metric tiles, chart data
     * 2. "Performance Forms" — the actual table data
     */
    onExportData: function () {
      if (typeof XLSX === "undefined") {
        MessageToast.show("XLSX library not loaded.");
        return;
      }

      var oView = this.getView();
      var oComboBox = this.byId("wbsCodeFilter");
      var aSelectedKeys = oComboBox.getSelectedKeys();

      if (!aSelectedKeys || aSelectedKeys.length === 0) {
        MessageToast.show("Please select WBS code(s) first.");
        return;
      }

      var wb = XLSX.utils.book_new();

      // --- Tab 1: Aggregations ---
      var aggRows = [];

      // Filter info
      aggRows.push(["Filter Selection"]);
      aggRows.push(["WBS Code(s)", aSelectedKeys.join(", ")]);
      var sPmExp = this.byId("pmExperienceFilter").getSelectedKey();
      aggRows.push(["PM Experience Filter", sPmExp]);
      aggRows.push([]);

      // Metric tiles
      aggRows.push(["Metric Tiles"]);
      var sPending = oView.byId("pendingValue").getValue();
      var sPendingScale = oView.byId("pendingValue").getScale() || "";
      aggRows.push(["Percent of Assessments Pending", sPending + sPendingScale]);

      var sHighRater = oView.byId("highRaterValue").getValue();
      var sHighRaterScale = oView.byId("highRaterValue").getScale() || "";
      aggRows.push(["% of TLs Who Are Consistent High Raters", sHighRater + sHighRaterScale]);

      var sCheckIn = oView.byId("checkInValue").getText();
      aggRows.push(["Average Check-In Frequency", sCheckIn]);
      aggRows.push([]);

      // Ratings by Level chart data
      var aChartData = oView.getModel("chartModel").getData() || [];
      aggRows.push(["Average Ratings by Job Level Range (PM Experience: " + sPmExp + ")"]);
      aggRows.push(["Level Range", "Avg Technical Expertise", "Avg Leadership"]);
      aChartData.forEach(function (row) {
        aggRows.push([row.levelRange, row.avgTechnicalExpertise, row.avgLeadership]);
      });
      aggRows.push([]);

      // Aggregate Score by Level chart data
      var aAggData = oView.getModel("aggregateChartModel").getData() || [];
      aggRows.push(["Avg Performance Aggregate Score by Job Level Range"]);
      aggRows.push(["Level Range", "Avg Aggregate Score"]);
      aAggData.forEach(function (row) {
        aggRows.push([row.levelRange, row.avgAggregateScore]);
      });

      var wsAgg = XLSX.utils.aoa_to_sheet(aggRows);
      // Set column widths
      wsAgg["!cols"] = [{ wch: 45 }, { wch: 25 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsAgg, "Aggregations");

      // --- Tab 2: Performance Forms ---
      var oTable = oView.byId("performanceTable");
      var oBinding = oTable.getBinding("items");
      var aContexts = oBinding ? oBinding.getCurrentContexts() : [];

      var formRows = [];
      formRows.push(["Filter: WBS Code(s) = " + aSelectedKeys.join(", ")]);
      formRows.push([]);
      formRows.push([
        "Form ID", "Employee", "Team Leader", "Role",
        "WBS Code", "Status", "Technical Expertise Rating",
        "Leadership", "Check-In Frequency"
      ]);

      aContexts.forEach(function (oCtx) {
        var d = oCtx.getObject();
        formRows.push([
          d.performanceFormID || "",
          (d.employee && d.employee.name) || "",
          (d.teamLeader && d.teamLeader.name) || "",
          d.role || "",
          d.wbsCode || "",
          d.status || "",
          d.technicalExpertiseRating || "",
          d.leadership || "",
          d.checkInFrequency || ""
        ]);
      });

      var wsForms = XLSX.utils.aoa_to_sheet(formRows);
      wsForms["!cols"] = [
        { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 25 },
        { wch: 12 }, { wch: 15 }, { wch: 25 }, { wch: 12 }, { wch: 20 }
      ];
      XLSX.utils.book_append_sheet(wb, wsForms, "Performance Forms");

      // Generate and download
      XLSX.writeFile(wb, "performance-report.xlsx");
      MessageToast.show("Excel file downloaded!");
    },

    formatRatingState: function (iRating) {
      if (iRating >= 4) {
        return "Success";
      } else if (iRating >= 3) {
        return "Warning";
      } else {
        return "Error";
      }
    }

  });
});