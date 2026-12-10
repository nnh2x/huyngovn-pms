import { useCallback, useEffect, useState } from 'react';
import { Card, Flex, Tag, Typography } from 'antd';
import { useApprovalInstancesApi } from '../api/approval-instances';
import { useEmployeesApi } from '../api/employees';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleProvider';
import type { ApprovalInstance } from '../types/approval';
import { StatusTag } from './layout/StatusTag';
import { ErrorState } from './ui/ErrorState';

export function ApprovalProgress({ documentType, documentId }: { documentType: string; documentId: string }) {
  const { listApprovalInstancesForDocument, getApprovalInstance } = useApprovalInstancesApi();
  const { listEmployeeDirectoryUsers } = useEmployeesApi();
  const { session } = useAuth();
  const { t } = useI18n();
  const [detail, setDetail] = useState<ApprovalInstance | null>(null);
  const [approverEmails, setApproverEmails] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    try {
      const [instances, users] = await Promise.all([
        listApprovalInstancesForDocument(documentType, documentId),
        listEmployeeDirectoryUsers(),
      ]);
      setApproverEmails(new Map(users.map((user) => [user.id, user.email])));
      setDetail(instances[0] ? await getApprovalInstance(instances[0].id) : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load approval progress');
    }
  }, [session?.token, documentType, documentId, listApprovalInstancesForDocument, listEmployeeDirectoryUsers, getApprovalInstance]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!detail) return null;

  const levels = [...new Set(detail.tasks.map((task) => task.stepIndex))].sort((a, b) => a - b);
  return (
    <Card title={t('approvals.progressTitle')} variant="borderless">
      <Flex vertical gap="small">
        {levels.map((level) => (
          <Card
            key={level}
            size="small"
            title={`${t('workflows.level')} ${level}`}
            extra={level === detail.currentStepIndex && detail.status === 'in_progress' ? <Tag color="processing">{t('approvals.currentLevel')}</Tag> : null}
          >
            <Flex vertical gap="small">
              {detail.tasks.filter((task) => task.stepIndex === level).map((task) => (
                <Flex key={task.id} justify="space-between" align="center" gap="small" wrap="wrap">
                  <Typography.Text>{approverEmails.get(task.approverUserId ?? '') ?? task.approverRole}</Typography.Text>
                  <StatusTag status={task.status} />
                </Flex>
              ))}
            </Flex>
          </Card>
        ))}
      </Flex>
    </Card>
  );
}
