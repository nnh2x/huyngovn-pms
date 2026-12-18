import { useState } from "react";
import { Button, Table, Tag, Typography } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";

export type DeliveryPointRow = {
  key: string;
  label: string;
  address: string;
  quantity: string;
};

/** Quantity display: whole numbers as integers ("50"), otherwise trimmed decimal ("2.5"). */
export function formatQtyDisplay(
  value: string | number | null | undefined,
): string {
  if (value == null || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return String(n);
}

/**
 * Delivery points for a line: collapsed by default (summary row with a
 * count tag), expands to a compact table of every point + quantity.
 */
export function DeliveryPointsDropdown({
  points,
  pointTitle,
  qtyTitle,
}: {
  points: DeliveryPointRow[];
  pointTitle: string;
  qtyTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const first = points[0];
  const pointCell = (label: string, address: string) => (
    <span>
      <Typography.Text strong style={{ fontSize: 12 }}>
        {label}
      </Typography.Text>
      {address ? (
        <>
          <br />
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            {address}
          </Typography.Text>
        </>
      ) : null}
    </span>
  );
  return (
    <div>
      <Button
        type="text"
        size="small"
        icon={open ? <DownOutlined /> : <RightOutlined />}
        onClick={() => setOpen((v) => !v)}
        style={{ paddingInline: 4, maxWidth: "100%" }}
      >
        <span style={{ fontWeight: 600, fontSize: 12 }}>
          {first?.label ?? "—"}
        </span>
        <Tag color="processing" style={{ marginLeft: 4 }}>
          {points.length}
        </Tag>
      </Button>
      {open ? (
        <Table
          className="pr-delivery-mini-table"
          size="small"
          bordered
          tableLayout="fixed"
          style={{ width: "100%", marginTop: 6 }}
          pagination={false}
          rowKey="key"
          columns={[
            {
              title: pointTitle,
              key: "point",
              width: 200,
              render: (_: unknown, row: DeliveryPointRow) =>
                pointCell(row.label, row.address),
            },
            {
              title: qtyTitle,
              key: "quantity",
              align: "right",
              width: 70,
              render: (_: unknown, row: DeliveryPointRow) =>
                formatQtyDisplay(row.quantity),
            },
          ]}
          dataSource={points}
        />
      ) : null}
    </div>
  );
}
