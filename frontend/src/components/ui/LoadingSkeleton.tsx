import { Skeleton } from 'antd';

export function LoadingSkeleton({ rows = 6 }: { rows?: number }) {
  return <Skeleton active paragraph={{ rows }} />;
}
