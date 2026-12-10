import type { ReactNode } from 'react';
import { Breadcrumb, Flex, Typography } from 'antd';

export type PageHeaderCrumb = { title: string; href?: string };

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  breadcrumb,
  status,
  meta,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Optional breadcrumb trail rendered above the kicker. */
  breadcrumb?: PageHeaderCrumb[];
  /** Optional status indicator rendered next to the title. */
  status?: ReactNode;
  /** Optional compact contextual metadata rendered under the description. */
  meta?: ReactNode;
}) {
  return (
    <Flex
      className="page-header"
      justify="space-between"
      align="flex-start"
      gap={16}
      wrap="wrap"
    >
      <div className="page-header__identity">
        {breadcrumb && breadcrumb.length > 0 ? (
          <Breadcrumb
            className="page-header__crumb"
            items={breadcrumb.map((item) =>
              item.href ? { title: <a href={item.href}>{item.title}</a> } : { title: item.title },
            )}
          />
        ) : null}
        {kicker ? <span className="page-header__kicker">{kicker}</span> : null}
        <div className="page-header__title-row">
          <Typography.Title level={3} className="page-header__title">
            {title}
          </Typography.Title>
          {status}
        </div>
        {description ? (
          <Typography.Paragraph type="secondary" className="page-header__desc">
            {description}
          </Typography.Paragraph>
        ) : null}
        {meta ? <div className="page-header__meta">{meta}</div> : null}
      </div>
      {actions ? (
        <Flex gap={8} wrap="wrap" align="center">
          {actions}
        </Flex>
      ) : null}
    </Flex>
  );
}
