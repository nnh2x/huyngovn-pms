import { useEffect, useMemo, useState } from "react";
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from "../api/buyer-suppliers";
import { useAuth } from "../context/AuthContext";
import { formatSupplierName } from "../utils/format";

export function useSupplierLookup() {
  const { session } = useAuth();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const [links, setLinks] = useState<BuyerSupplierLink[]>([]);

  useEffect(() => {
    if (!session?.token || session.portal !== "buyer") return;
    let active = true;
    void listBuyerSuppliers()
      .then((rows) => {
        if (active) setLinks(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session?.token, session?.portal, listBuyerSuppliers]);

  const byTenantId = useMemo(() => {
    const map = new Map<string, BuyerSupplierLink>();
    for (const link of links) {
      map.set(link.supplierTenantId, link);
    }
    return map;
  }, [links]);

  const getSupplierLabel = (supplierTenantId: string | null | undefined) => {
    if (!supplierTenantId) return "—";
    return formatSupplierName(
      byTenantId.get(supplierTenantId),
      supplierTenantId,
    );
  };

  return { links, byTenantId, getSupplierLabel };
}
