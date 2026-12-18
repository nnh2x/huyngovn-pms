import type { ReactNode } from "react";
import { Button, Space, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

export type PageHeaderCrumb = { title: string; href?: string };

/**
 * Page heading — port of react-antd-admin's PageContainer header:
 * [back] Title + secondary description on the left, actions (extra)
 * on the right, wrap on small screens, no divider/kicker bar.
 * PMS extensions kept: `breadcrumb`, `status` (next to title) and
 * `meta` (under description). The legacy `kicker` prop is accepted for
 * API compatibility but no longer rendered — the template heading
 * carries its own weight and portal context lives in the app header
 * breadcrumb.
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  status,
  meta,
  back = false,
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
  /** Show a back button (template PageContainer `back` prop). */
  back?: boolean | (() => void);
}) {
  const navigate = useNavigate();
  return (
    <div className="page-header flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        {back ? (
          <Button
            type="text"
            aria-label="Go back"
            icon={<ArrowLeftOutlined />}
            onClick={() => (typeof back === "function" ? back() : navigate(-1))}
          />
        ) : null}
        <div className="min-w-0">
          {breadcrumb && breadcrumb.length > 0 ? (
            <Typography.Text type="secondary" className="page-header__crumb">
              {breadcrumb.map((item, index) => (
                <span key={index}>
                  {index > 0 ? (
                    <span className="page-header__crumb-sep"> / </span>
                  ) : null}
                  {item.href ? (
                    <a href={item.href}>{item.title}</a>
                  ) : (
                    item.title
                  )}
                </span>
              ))}
            </Typography.Text>
          ) : null}
          <div className="page-header__title-row">
            <Typography.Title level={1} className="page-header__title">
              {title}
            </Typography.Title>
            {status}
          </div>
          {description ? (
            <Typography.Text type="secondary" className="page-header__desc">
              {description}
            </Typography.Text>
          ) : null}
          {meta ? <div className="page-header__meta">{meta}</div> : null}
        </div>
      </div>
      {actions ? <Space wrap>{actions}</Space> : null}
    </div>
  );
}
