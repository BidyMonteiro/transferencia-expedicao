sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("transferenciaexpedicao.controller.Main", {

        // ── Init ──────────────────────────────────────────────────────────────
        onInit: function () {
            this.getView().setModel(new JSONModel({ SSCCs: [] }), "sscc");
            this._loadCentro();
        },

        // ── Carrega centro do backend ─────────────────────────────────────────
        _loadCentro: function () {
            this.getOwnerComponent().getModel().read("/PlantSet", {
                success: (oData) => {
                    if (oData.results && oData.results.length > 0) {
                        const sWerks = oData.results[0].Werks;
                        this.byId("inputCentro").setValue(sWerks);
                        this._loadDeposito(sWerks);
                    }
                },
                error: () => MessageToast.show("Erro ao carregar centro.")
            });
        },

        // ── Carrega depósito filtrado pelo centro ─────────────────────────────
        _loadDeposito: function (sWerks) {
            //const aFilters = sWerks ? [new Filter("Werks", FilterOperator.EQ, sWerks)] : [];
            this.getOwnerComponent().getModel().read("/StorageLocationSet", {
                //filters: aFilters,
                success: (oData) => {
                    if (oData.results && oData.results.length > 0) {
                        this.byId("inputDeposito").setValue(oData.results[0].Lgort);
                    }
                },
                error: () => MessageToast.show("Erro ao carregar depósito.")
            });
        },

        // ── Depósito changed ──────────────────────────────────────────────────
        onDepositoChange: function (oEvent) {
            const sValue = oEvent.getParameter("value").toUpperCase();
            oEvent.getSource().setValue(sValue);
        },

        // ── Scan SSCC via câmara ──────────────────────────────────────────────
        onScan: function () {
            if (!sap.ndc || !sap.ndc.BarcodeScanner) {
                MessageToast.show("Scanner não disponível. Introduza o código manualmente.");
                this.byId("inputSSCC").focus();
                return;
            }
            sap.ndc.BarcodeScanner.scan(
                (mResult) => {
                    if (mResult.cancelled) return;
                    const oInput = this.byId("inputSSCC");
                    oInput.setValue(mResult.text.trim());
                    oInput.setValueState("None");
                    this.onAddSSCC();
                },
                () => MessageToast.show("Erro ao acionar o scanner.")
            );
        },

        // ── Adicionar SSCC ────────────────────────────────────────────────────
        onAddSSCC: function () {
            const oInput = this.byId("inputSSCC");
            const sExidv = oInput.getValue().trim();

            if (!sExidv) {
                oInput.setValueState("Error");
                oInput.setValueStateText("Introduza um código SSCC.");
                return;
            }

            const oModel = this.getView().getModel("sscc");
            const aSSCCs = oModel.getProperty("/SSCCs");

            if (aSSCCs.find(x => x.Exidv === sExidv)) {
                oInput.setValueState("Warning");
                oInput.setValueStateText("SSCC já adicionado.");
                return;
            }

            aSSCCs.push({
                Exidv       : sExidv,
                Quantidade  : "-",
                StatusText  : "A validar",
                StatusState : "Warning",
                Meta        : "A aguardar validação..."
            });

            oModel.setProperty("/SSCCs", aSSCCs);
            this._updateCounter();

            oInput.setValue("");
            oInput.setValueState("None");

            MessageToast.show("SSCC adicionado — a validar.");
            this._validateSSCC(aSSCCs.length - 1);
        },

        // ── Validação real via OData SSCCSet ──────────────────────────────────
        _validateSSCC: function (iIndex) {
            const oModel  = this.getView().getModel("sscc");
            const aSSCCs  = oModel.getProperty("/SSCCs");
            const sExidv  = aSSCCs[iIndex].Exidv.replace(/\s+/g, "");

            this.getOwnerComponent().getModel().read("/SSCCSet('" + sExidv + "')", {
                success: (oData) => {
                    const aList = oModel.getProperty("/SSCCs");
                    if (!aList[iIndex]) return;
                    aList[iIndex].StatusText  = "Em stock";
                    aList[iIndex].StatusState = "Success";
                    aList[iIndex].Quantidade  = oData.Menge ? String(oData.Menge) : "-";
                    aList[iIndex].Meta        = "Validado pelo sistema";
                    oModel.setProperty("/SSCCs", aList);
                    MessageToast.show("SSCC validado com sucesso.");
                },
                error: () => {
                    const aList = oModel.getProperty("/SSCCs");
                    if (!aList[iIndex]) return;
                    aList[iIndex].StatusText  = "Sem stock";
                    aList[iIndex].StatusState = "Error";
                    aList[iIndex].Quantidade  = "0";
                    aList[iIndex].Meta        = "SSCC não encontrado no depósito";
                    oModel.setProperty("/SSCCs", aList);
                    MessageToast.show("SSCC sem stock disponível.");
                }
            });
        },

        // ── Atualiza contador no header ───────────────────────────────────────
        _updateCounter: function () {
            const aSSCCs = this.getView().getModel("sscc").getProperty("/SSCCs");
            const n      = aSSCCs.length;
            this.byId("ssccCounter").setText(n + (n === 1 ? " item" : " itens"));
        },

        // ── Limpar lista ──────────────────────────────────────────────────────
        onLimpar: function () {
            if (!this.getView().getModel("sscc").getProperty("/SSCCs").length) return;

            MessageBox.confirm("Deseja limpar todos os SSCCs da lista?", {
                title   : "Confirmar",
                onClose : (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        this.getView().getModel("sscc").setProperty("/SSCCs", []);
                        this._updateCounter();
                        MessageToast.show("Lista limpa.");
                    }
                }
            });
        },

        // ── SAVE ──────────────────────────────────────────────────────────────
        onSave: function () {
            const sDeposito  = this.byId("inputDeposito").getValue().trim();
            const aSSCCs     = this.getView().getModel("sscc").getProperty("/SSCCs");
            const aValidos   = aSSCCs.filter(x => x.StatusState === "Success");
            const aPendentes = aSSCCs.filter(x => x.StatusState === "Warning");

            if (!sDeposito) {
                this.byId("inputDeposito").setValueState("Error");
                this.byId("inputDeposito").setValueStateText("Campo obrigatório.");
                MessageBox.error("Indique o Depósito destino.");
                return;
            }
            if (!aSSCCs.length) {
                MessageBox.error("Adicione pelo menos um SSCC.");
                return;
            }
            if (aPendentes.length) {
                MessageBox.warning("Aguarde a validação de todos os SSCCs antes de guardar.");
                return;
            }
            if (!aValidos.length) {
                MessageBox.error("Nenhum SSCC válido para transferir.\nTodos os SSCCs estão sem stock.");
                return;
            }

            MessageBox.confirm(
                `Transferir ${aValidos.length} SSCC(s) para o depósito ${sDeposito}?\nSerá executado VLI MOVE de 311.`,
                {
                    title   : "Confirmar Transferência",
                    onClose : (sAction) => {
                        if (sAction === MessageBox.Action.OK) {
                            this._processarTransferencia(aValidos, sDeposito);
                        }
                    }
                }
            );
        },

        // ── Processa transferência via OData ──────────────────────────────────
        _processarTransferencia: function (aValidos, sDeposito) {
            MessageToast.show("A processar transferência...");

            const oPayload = {
                Werks          : this.byId("inputCentro").getValue(),
                Lgort          : sDeposito,
                DocNr          : "",
                DocumentToSSCC : aValidos.map(x => ({ Exidv: x.Exidv.replace(/\s+/g, "") }))
            };

            this.getOwnerComponent().getModel().create("/DocumentSet", oPayload, {
                success: (oData) => {
                    this.getView().getModel("sscc").setProperty("/SSCCs", []);
                    this._updateCounter();
                    this.getOwnerComponent().getRouter().navTo("RouteResult", {
                        docNumber: oData.DocNr
                    });
                },
                error: (oError) => {
                    let sMsg = "Erro ao criar documento de transferência.";
                    try {
                        sMsg = JSON.parse(oError.responseText).error.message.value || sMsg;
                    } catch (e) { /* resposta não é JSON */ }
                    MessageBox.error(sMsg);
                }
            });
        }

    });
});
