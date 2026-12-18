export type ProcurementDashboard = {
  generatedAt: string;
  purchaseRequisitions: {
    countsByStatus: Record<string, number>;
    total: number;
  };
  purchaseOrders: {
    countsByStatus: Record<string, number>;
    total: number;
    issuedTotalAmount: string;
  };
  sourcingEvents: {
    countsByStatus: Record<string, number>;
    countsByType: Record<string, number>;
  };
  spend: {
    bySupplier: {
      supplierTenantId: string;
      orderCount: number;
      totalAmount: string;
    }[];
    byOrgUnit: {
      orgUnitId: string;
      requisitionCount: number;
      totalAmount: string;
    }[];
    issuedPurchaseOrdersTotal: string;
  };
  delivery: {
    openShipments: number;
    lateByPlannedShipDate: number;
    staleOpenShipments: number;
    overdueSourcingDeadlines: number;
  };
};
