import type { ReactNode } from 'react';
import { Flex, Typography } from 'antd';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <Flex
      justify="space-between"
      align="flex-start"
      gap={16}
      wrap="wrap"
      style={{ marginBottom: 20 }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        {kicker ? (
          <Typography.Text
            type="secondary"
            style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em' }}
          >
            {kicker}
          </Typography.Text>
        ) : null}
        <Typography.Title level={3} style={{ margin: kicker ? '4px 0 0' : 0 }}>
          {title}
        </Typography.Title>
        {description ? (
          <Typography.Paragraph
            type="secondary"
            style={{ marginBottom: 0, maxWidth: 640 }}
          >
            {description}
          </Typography.Paragraph>
        ) : null}
      </div>
      {actions ? (
        <Flex gap={8} wrap="wrap" align="center">
          {actions}
        </Flex>
      ) : null}
    </Flex>
  );
}