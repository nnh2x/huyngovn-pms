import request from 'supertest';
import type { App } from 'supertest/types';
import type { INestApplication } from '@nestjs/common';

export type DocumentChainStep = {
  step: string;
  resourceType: string;
  resourceId?: string;
  status?: string;
};

export type FmcgFulfillmentInput = {
  app: INestApplication<App>;
  token: string;
  supplierToken: string;
  supplierTenantId: string;
  warehouseId: string;
  sourcingEventId: string;
  partialMode: boolean;
  chain: DocumentChainStep[];
  checks: string[];
};

export type FmcgFulfillmentResult = {
  purchaseOrderId: string;
  goodsReceiptId: string;
  supplierInvoiceId: string;
};

export async function runFmcgProcurementFulfillment(
  input: FmcgFulfillmentInput,
): Promise<FmcgFulfillmentResult> {
  const server = input.app.getHttpServer();
  const { token, supplierToken, warehouseId, sourcingEventId } = input;
  const partial = input.partialMode;
  const keyPrefix = partial ? 'fmcg-partial' : 'fmcg-full';

  const links = await request(server)
    .get('/api/v1/buyer-suppliers/me/buyer')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  const relationship = links.body.find(
    (row: { supplierTenantId?: string; status?: string }) =>
      row.supplierTenantId === input.supplierTenantId &&
      row.status === 'active',
  );
  if (!relationship?.id) {
    throw new Error('active buyer-supplier relationship missing');
  }

  const sourcing = await request(server)
    .get(`/api/v1/sourcing-events/${sourcingEventId}`)
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  if (sourcing.body.lines?.length < 2) {
    throw new Error('sourcing event needs ≥2 lines');
  }
  const sel1 = sourcing.body.lines[0].id as string;
  const sel2 = sourcing.body.lines[1].id as string;

  const supplierInvites = await request(server)
    .post(`/api/v1/sourcing-events/${sourcingEventId}/supplier-invitations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      buyerSupplierRelationshipIds: [relationship.id],
      idempotencyKey: `${keyPrefix}-supplier-invite-v1`,
    })
    .expect(201);
  const inviteId = supplierInvites.body[0]?.id as string;
  if (!inviteId) throw new Error('supplier invite missing');

  await request(server)
    .post(`/api/v1/sourcing-event-invitations/${inviteId}/accept`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .expect(201);
  input.checks.push('sourcing-invite-accepted');

  const lineTotal1 = '2850000.00';
  const lineTotal2 = '3120000.00';
  const quoteRes = await request(server)
    .post('/api/v1/supplier-quotations')
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({
      sourcingEventSupplierInvitationId: inviteId,
      currency: 'VND',
      validityDate: '2030-12-31',
      leadTimeDays: 7,
      lines: [
        {
          sourcingEventLineId: sel1,
          unitPrice: lineTotal1,
          lineTotal: lineTotal1,
        },
        {
          sourcingEventLineId: sel2,
          unitPrice: lineTotal2,
          lineTotal: lineTotal2,
        },
      ],
    });
  if (quoteRes.status !== 201) {
    throw new Error(
      `supplier quotation create failed (${quoteRes.status}): ${JSON.stringify(quoteRes.body)}`,
    );
  }
  const quote = quoteRes;

  const submittedQuote = await request(server)
    .post(`/api/v1/supplier-quotations/${quote.body.id}/submit`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({ idempotencyKey: `${keyPrefix}-quote-submit-v1` })
    .expect(201);
  if (submittedQuote.body.status !== 'submitted') {
    throw new Error('FMCG quotation submit failed');
  }
  input.chain.push({
    step: 'supplier_quotation',
    resourceType: 'supplier_quotation',
    resourceId: quote.body.id,
    status: 'submitted',
  });
  input.checks.push('quotation-submitted');

  await request(server)
    .put(`/api/v1/sourcing-events/${sourcingEventId}/evaluation-criteria`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      criteria: [
        {
          criterionKey: 'price',
          label: 'Giá',
          weightPercent: '100.00',
        },
      ],
    })
    .expect(200);

  await request(server)
    .put(
      `/api/v1/sourcing-events/${sourcingEventId}/quotations/${quote.body.id}/evaluation-scores`,
    )
    .set('Authorization', `Bearer ${token}`)
    .send({
      scores: [{ criterionKey: 'price', score: '90.00' }],
    })
    .expect(200);

  await request(server)
    .post(`/api/v1/sourcing-events/${sourcingEventId}/open-quotations`)
    .set('Authorization', `Bearer ${token}`)
    .expect(201);

  const buyerQuoteView = await request(server)
    .get(`/api/v1/supplier-quotations/${quote.body.id}`)
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  const quoteLineByEventLine = new Map<
    string,
    { id: string; lineTotal: string }
  >(
    buyerQuoteView.body.lines.map(
      (row: { id: string; sourcingEventLineId: string; lineTotal: string }) => [
        row.sourcingEventLineId,
        row,
      ],
    ),
  );
  const ql1 = quoteLineByEventLine.get(sel1);
  const ql2 = quoteLineByEventLine.get(sel2);
  if (!ql1?.id || !ql2?.id)
    throw new Error('quotation lines missing for award');

  await request(server)
    .put(`/api/v1/sourcing-events/${sourcingEventId}/award`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      allocations: [
        {
          sourcingEventLineId: sel1,
          supplierQuotationId: quote.body.id,
          supplierQuotationLineId: ql1.id,
          awardedAmount: ql1.lineTotal,
        },
        {
          sourcingEventLineId: sel2,
          supplierQuotationId: quote.body.id,
          supplierQuotationLineId: ql2.id,
          awardedAmount: ql2.lineTotal,
        },
      ],
    })
    .expect(200);

  const approvedAward = await request(server)
    .post(`/api/v1/sourcing-events/${sourcingEventId}/award/approve`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-award-approve-v1` })
    .expect(201);
  if (approvedAward.body.status !== 'approved') {
    throw new Error('FMCG award approval failed');
  }
  input.checks.push('award-approved');

  const poBatch = await request(server)
    .post(`/api/v1/sourcing-events/${sourcingEventId}/purchase-orders`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-po-gen-v1`, paymentTerms: 'Net 30' })
    .expect(201);
  const poId = poBatch.body.purchaseOrders?.[0]?.id as string;
  if (!poId) throw new Error('PO from award missing');
  input.chain.push({
    step: 'purchase_order',
    resourceType: 'purchase_order',
    resourceId: poId,
    status: poBatch.body.purchaseOrders[0].status,
  });

  await request(server)
    .post(`/api/v1/purchase-orders/${poId}/commit-budget`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-po-budget` })
    .expect(201);

  const wfList = await request(server)
    .get('/api/v1/approval-workflows')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  let poWf = wfList.body.find(
    (w: { name: string; documentType: string }) =>
      w.documentType === 'purchase_order' && w.name === 'FMCG PO self-approve',
  );
  if (!poWf) {
    poWf = (
      await request(server)
        .post('/api/v1/approval-workflows')
        .set('Authorization', `Bearer ${token}`)
        .send({
          documentType: 'purchase_order',
          name: 'FMCG PO self-approve',
          steps: [{ stepIndex: 1, approverRole: 'buyer' }],
        })
        .expect(201)
    ).body;
    await request(server)
      .post(`/api/v1/approval-workflows/${poWf.id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
  }

  const submittedPo = await request(server)
    .post(`/api/v1/purchase-orders/${poId}/submit`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-po-submit-v1` })
    .expect(201);

  const poInbox = await request(server)
    .get('/api/v1/approval-instances/tasks/inbox')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  const poApproveTask = poInbox.body.find(
    (t: { instanceId?: string }) =>
      t.instanceId === submittedPo.body.approvalInstanceId,
  );
  if (!poApproveTask?.id) throw new Error('PO approval task missing');
  await request(server)
    .post(`/api/v1/approval-instances/tasks/${poApproveTask.id}/approve`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-po-approve-v1` })
    .expect(201);

  const issued = await request(server)
    .post(`/api/v1/purchase-orders/${poId}/issue`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-po-issue-v1` })
    .expect(201);
  if (!issued.body.pdfSource?.lines?.length) {
    throw new Error('PO issue snapshot missing');
  }
  input.chain.push({
    step: 'purchase_order',
    resourceType: 'purchase_order',
    resourceId: poId,
    status: 'issued',
  });
  input.checks.push('po-issued');

  await request(server)
    .post(`/api/v1/purchase-orders/${poId}/supplier-confirmation`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({ action: 'acknowledge', idempotencyKey: `${keyPrefix}-po-ack-v1` })
    .expect(201);

  const poDetail = await request(server)
    .get(`/api/v1/purchase-orders/${poId}`)
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  const poLineA = poDetail.body.lines[0];
  const poLineB = poDetail.body.lines[1];
  if (!poLineA?.id || !poLineB?.id) {
    throw new Error('PO lines missing for fulfillment');
  }

  const qtyFullA = String(poLineA.quantity ?? '10.0000');
  const qtyFullB = String(poLineB.quantity ?? '10.0000');
  const shipQtyB = partial ? (Number(qtyFullB) * 0.6).toFixed(4) : qtyFullB;

  const shipRes = await request(server)
    .post(`/api/v1/purchase-orders/${poId}/delivery-shipments`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({
      idempotencyKey: `${keyPrefix}-ship-v1`,
      carrier: 'Viettel Post FMCG',
      waybillNumber: partial ? 'VP-FMCG-PARTIAL-001' : 'VP-FMCG-2026-001',
      lines: [
        { purchaseOrderLineId: poLineA.id, quantity: qtyFullA },
        { purchaseOrderLineId: poLineB.id, quantity: shipQtyB },
      ],
    });
  if (shipRes.status !== 201) {
    throw new Error(
      `delivery shipment failed (${shipRes.status}): ${JSON.stringify(shipRes.body)}`,
    );
  }
  const shipment = shipRes;
  input.chain.push({
    step: 'delivery_shipment',
    resourceType: 'delivery_shipment',
    resourceId: shipment.body.id,
  });
  input.checks.push(partial ? 'shipment-partial' : 'shipment-full');

  const grnDraft = await request(server)
    .post(`/api/v1/purchase-orders/${poId}/goods-receipts`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      idempotencyKey: `${keyPrefix}-grn-create-v1`,
      deliveryLocationId: warehouseId,
      deliveryShipmentId: shipment.body.id,
      lines: [
        {
          purchaseOrderLineId: poLineA.id,
          quantityAccepted: qtyFullA,
        },
        {
          purchaseOrderLineId: poLineB.id,
          quantityAccepted: shipQtyB,
        },
      ],
    })
    .expect(201);

  const grnPosted = await request(server)
    .post(`/api/v1/goods-receipts/${grnDraft.body.id}/post`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-grn-post-v1` })
    .expect(201);
  if (grnPosted.body.status !== 'posted') {
    throw new Error('GRN post failed');
  }
  input.chain.push({
    step: 'goods_receipt',
    resourceType: 'goods_receipt',
    resourceId: grnDraft.body.id,
    status: 'posted',
  });
  input.checks.push('grn-posted');

  if (partial) {
    const grnLineA = grnPosted.body.lines?.[0];
    if (!grnLineA?.id) throw new Error('GRN line missing for partial return');
    const rtnDraft = await request(server)
      .post(`/api/v1/goods-receipts/${grnDraft.body.id}/goods-returns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `${keyPrefix}-rtn-create-v1`,
        reason: 'Hàng lỗi bao bì — trả một phần',
        lines: [
          {
            goodsReceiptLineId: grnLineA.id,
            quantityReturned: (Number(qtyFullA) * 0.1).toFixed(4),
          },
        ],
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/goods-returns/${rtnDraft.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `${keyPrefix}-rtn-submit-v1` })
      .expect(201);
    await request(server)
      .post(`/api/v1/goods-returns/${rtnDraft.body.id}/supplier-response`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        idempotencyKey: `${keyPrefix}-rtn-sup-v1`,
        action: 'accept',
        creditNoteReference: 'CN-FMCG-2026-001',
      })
      .expect(201);
    input.chain.push({
      step: 'goods_return',
      resourceType: 'goods_return',
      resourceId: rtnDraft.body.id,
      status: 'supplier_accepted',
    });
    input.checks.push('partial-return');
  }

  const priceA = String(poLineA.unitPrice);
  const priceB = String(poLineB.unitPrice);
  const lineTotalA = (Number(qtyFullA) * Number(priceA)).toFixed(2);
  const lineTotalB = (Number(shipQtyB) * Number(priceB)).toFixed(2);

  const supplierInvoice = await request(server)
    .post(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({
      idempotencyKey: `${keyPrefix}-inv-create-v1`,
      supplierInvoiceNumber: partial
        ? 'HD-FMCG-PARTIAL-001'
        : 'HD-FMCG-2026-001',
      invoiceDate: '2026-11-15',
      lines: [
        {
          purchaseOrderLineId: poLineA.id,
          quantity: qtyFullA,
          unitPrice: priceA,
          taxAmount: '0.00',
          lineTotal: lineTotalA,
        },
        {
          purchaseOrderLineId: poLineB.id,
          quantity: shipQtyB,
          unitPrice: priceB,
          taxAmount: '0.00',
          lineTotal: lineTotalB,
        },
      ],
    })
    .expect(201);

  await request(server)
    .post(`/api/v1/supplier-invoices/${supplierInvoice.body.id}/submit`)
    .set('Authorization', `Bearer ${supplierToken}`)
    .send({ idempotencyKey: `${keyPrefix}-inv-submit-v1` })
    .expect(201);

  const matchRun = await request(server)
    .post(`/api/v1/supplier-invoices/${supplierInvoice.body.id}/match-runs`)
    .set('Authorization', `Bearer ${token}`)
    .send({ idempotencyKey: `${keyPrefix}-inv-match-v1` })
    .expect(201);
  if (matchRun.body.status !== 'matched') {
    throw new Error('supplier invoice match failed');
  }
  input.chain.push({
    step: 'supplier_invoice',
    resourceType: 'supplier_invoice',
    resourceId: supplierInvoice.body.id,
    status: 'matched',
  });
  input.checks.push('invoice-matched');

  if (partial) {
    const payPartial = await request(server)
      .post(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `${keyPrefix}-pay-partial-v1`,
        paymentAmount: '2000000.00',
        paymentReference: 'BANK-FMCG-PARTIAL',
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/payment-requests/${payPartial.body.id}/post`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `${keyPrefix}-pay-partial-post-v1` })
      .expect(201);
    input.checks.push('partial-payment');
  }

  return {
    purchaseOrderId: poId,
    goodsReceiptId: grnDraft.body.id,
    supplierInvoiceId: supplierInvoice.body.id,
  };
}
