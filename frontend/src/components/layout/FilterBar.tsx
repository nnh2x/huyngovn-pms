import type { ReactNode } from 'react';
import { Flex } from 'antd';

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <Flex
      wrap="wrap"
      gap={8}
      align="center"
      style={{ marginBottom: 16 }}
    >
      {children}
    </Flex>
  );
}