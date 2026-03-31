sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast) {
  "use strict";

  return Controller.extend("com.employeeperformance.app.controller.Main", {

    onInit: function () {
      // Employee detail model (local JSON)
      var oEmpModel = new JSONModel({
        employeeID: "",
        name: "",
        business: ""
      });
      this.getView().setModel(oEmpModel, "empModel");

      // Load employees into the Select control
      this._loadEmployees();
    },

    _loadEmployees: function () {
      var oModel = this.getView().getModel();
      var oSelect = this.byId("employeeSelect");

      oModel.bindList("/Employees").requestContexts(0, 100).then(function (aContexts) {
        // Remove existing dynamic items (keep the placeholder at index 0)
        var aItems = oSelect.getItems();
        // Remove all items except the placeholder
        for (var i = aItems.length - 1; i >= 1; i--) {
          oSelect.removeItem(aItems[i]);
        }

        aContexts.forEach(function (oContext) {
          var oData = oContext.getObject();
          var oItem = new sap.ui.core.Item({
            key: oData.employeeID,
            text: oData.name + " (" + oData.employeeID + ") — " + oData.business
          });
          oSelect.addItem(oItem);
        });
      }).catch(function (oError) {
        MessageToast.show("Failed to load employees: " + oError.message);
      });
    },

    onEmployeeSelected: function (oEvent) {
      var oSelectedItem = oEvent.getParameter("selectedItem");
      var sEmployeeID = oSelectedItem ? oSelectedItem.getKey() : "";

      if (!sEmployeeID) {
        this._showEmptyState();
        return;
      }

      this._showEmployeeData(sEmployeeID);
    },

    _showEmptyState: function () {
      this.byId("employeeDetailsBox").setVisible(false);
      this.byId("emptyStateBox").setVisible(true);
    },

    _showEmployeeData: function (sEmployeeID) {
      var oView = this.getView();
      var oModel = oView.getModel();

      // Load employee details
      oModel.bindContext("/Employees('" + sEmployeeID + "')").requestObject().then(function (oEmployee) {
        oView.getModel("empModel").setData({
          employeeID: oEmployee.employeeID,
          name: oEmployee.name,
          business: oEmployee.business
        });

        // Filter performance forms table
        var oTable = oView.byId("performanceTable");
        var oBinding = oTable.getBinding("items");

        if (!oBinding) {
          // Re-bind with filter
          oTable.bindItems({
            path: "/PerformanceForms",
            filters: [new Filter("employee_employeeID", FilterOperator.EQ, sEmployeeID)],
            template: oTable.getBindingInfo("items") ? oTable.getBindingInfo("items").template : undefined
          });
        } else {
          oBinding.filter([new Filter("employee_employeeID", FilterOperator.EQ, sEmployeeID)]);
        }

        // Show employee details
        oView.byId("employeeDetailsBox").setVisible(true);
        oView.byId("emptyStateBox").setVisible(false);

        // Update form count after binding
        oBinding = oTable.getBinding("items");
        if (oBinding) {
          oBinding.attachEventOnce("dataReceived", function () {
            var iCount = oBinding.getLength();
            oView.byId("formCount").setText(iCount + " form(s)");
          });
        }

      }.bind(this)).catch(function (oError) {
        MessageToast.show("Failed to load employee data: " + oError.message);
      });
    },

    formatRatingState: function (iRating) {
      if (iRating >= 8) {
        return "Success";
      } else if (iRating >= 5) {
        return "Warning";
      } else {
        return "Error";
      }
    }

  });
});