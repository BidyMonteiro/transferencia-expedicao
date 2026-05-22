sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel"
], function (Controller, JSONModel) {
    "use strict";

    return Controller.extend("transferenciaexpedicao.controller.Result", {

        onInit: function () {
            const oModel = new JSONModel({ docNumber: "" });
            this.getView().setModel(oModel, "result");

            this.getOwnerComponent().getRouter()
                .getRoute("RouteResult")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            const sDoc = oEvent.getParameter("arguments").docNumber || "";
            this.getView().getModel("result").setProperty("/docNumber", sDoc);
        },

        onSAIRButtonPress: function () {
            this.getOwnerComponent().getRouter().navTo("RouteMain");
        }

    });
});
