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
      className="page-header"
      justify="space-between"
      align="flex-start"
      gap={16}
      wrap="wrap"
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        {kicker ? <span className="page-header__kicker">{kicker}</span> : null}
        <Typography.Title level={3} className="page-header__title">
          {title}
        </Typography.Title>
        {description ? (
          <Typography.Paragraph type="secondary" className="page-header__desc">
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
