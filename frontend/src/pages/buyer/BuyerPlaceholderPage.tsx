import { Card, Empty, Typography } from "antd";
import { PageHeader } from "../../components/ui/PageHeader";

export function BuyerPlaceholderPage({
  title,
  description,
  ticket,
}: {
  title: string;
  description: string;
  ticket: string;
}) {
  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Buyer"
        title={title}
        description={description}
      />
      <Card variant="borderless">
        <Empty
          description={
            <>
              <Typography.Paragraph>
                Màn hình placeholder theo Figma file.
              </Typography.Paragraph>
              <Typography.Text type="secondary">
                Theo dõi Jira {ticket} để hoàn thiện & ghép BE.
              </Typography.Text>
            </>
          }
        />
      </Card>
    </div>
  );
}
