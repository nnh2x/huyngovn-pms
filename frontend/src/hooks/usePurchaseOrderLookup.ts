import { useEffect, useMemo, useState } from 'react';
import { usePurchaseOrdersApi } from '../api/purchase-orders';
import { useAuth } from '../context/AuthContext';
import type { PurchaseOrderListItem } from '../types/purchase-order';

export function usePurchaseOrderLookup() {
  const { session } = useAuth();
  const { listPurchaseOrders } = usePurchaseOrdersApi();
  const [orders, setOrders] = useState<PurchaseOrderListItem[]>([]);

  useEffect(() => {
    if (!session?.token || session.portal !== 'buyer') return;
    let active = true;
    void listPurchaseOrders({ page: 1, limit: 100 })
      .then((res) => {
        if (active) setOrders(res.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session?.token, session?.portal, listPurchaseOrders]);

  const byId = useMemo(() => {
    const map = new Map<string, PurchaseOrderListItem>();
    for (const po of orders) {
      map.set(po.id, po);
    }
    return map;
  }, [orders]);

  const getPoNumber = (poId: string | null | undefined) => {
    if (!poId) return '—';
    return byId.get(poId)?.documentNumber ?? `#${poId.slice(0, 8)}`;
  };

  return { orders, byId, getPoNumber };
}
