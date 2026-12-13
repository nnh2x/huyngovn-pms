import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Progress, Space, Table, Tabs, Tag, Typography } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { useInformationSurveyApi } from '../../../api/information-survey';
import { PageHeader } from '../../../components/ui/PageHeader';
import { useI18n } from '../../../i18n/LocaleProvider';
import { requestTypeLabel } from './shared';
import type { InformationAssignment } from '../../../types/information-survey';
import { formatDate } from '../../../utils/format';
import { InformationStatusTag } from './shared';

const GROUPS = [
  { key: 'all', labelKey: 'infoSurvey.my.tabAll' },
  { key: 'pending', labelKey: 'infoSurvey.my.tabPending' },
  { key: 'in_progress', labelKey: 'infoSurvey.my.tabInProgress' },
  { key: 'submitted', labelKey: 'infoSurvey.my.tabSubmitted' },
  { key: 'revision_required', labelKey: 'infoSurvey.my.tabRevision' },
  { key: 'completed', labelKey: 'infoSurvey.my.tabCompleted' },
  { key: 'overdue', labelKey: 'infoSurvey.my.tabOverdue' },
] as const;

export function InformationMyAssignmentsPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const location = useLocation();
  const isSupplier = location.pathname.startsWith('/supplier');
  const [group, setGroup] = useState<string>('all');
  const [rows, setRows] = useState<InformationAssignment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, c] = await Promise.all([
        api.listMyAssignments({ page, limit: pageSize, group, search: search.trim() || undefined }),
        api.getMyAssignmentCounts(),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setCounts(c);
    } catch {
      setRows([]);
      setTotal(0);
    } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, group, search]);

  useEffect(() => { void load(); }, [load]);

  const respondPath = (id: string) => (isSupplier
    ? `/supplier/information-survey/${id}/respond`
    : `/buyer/information-survey/my-assignments/${id}/respond`);

  const groupCount = (key: string) => {
    switch (key) {
      case 'pending': return counts.pending ?? 0;
      case 'in_progress': return counts.inProgress ?? 0;
      case 'submitted': return counts.submitted ?? 0;
      case 'revision_required': return counts.revisionRequired ?? 0;
      case 'completed': return counts.completed ?? 0;
      case 'overdue': return counts.overdue ?? 0;
      default: return undefined;
    }
  };

  return (
    <div>
      <PageHeader
        title={t('infoSurvey.my.title')}
        description={isSupplier ? t('infoSurvey.my.supplierDesc') : t('infoSurvey.my.buyerDesc')}
      />
      <Tabs
        activeKey={group}
        onChange={(k) => { setGroup(k); setPage(1); }}
        items={GROUPS.map((g) => ({
          key: g.key,
          label: (
            <span>
              {t(g.labelKey)}
              {groupCount(g.key) ? <Tag color="blue" style={{ marginLeft: 6 }}>{groupCount(g.key)}</Tag> : null}
            </span>
          ),
        }))}
      />
      <Space style={{ marginBottom: 12 }}>
        <Input.Search style={{ width: 280 }} placeholder={t('infoSurvey.my.searchPh')} allowClear
          onSearch={(v) => { setSearch(v); setPage(1); }} />
      </Space>
      <Table<InformationAssignment>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ current: page, pageSize, total, showSizeChanger: true, onChange: (p, ps) => { setPage(p); setPageSize(ps); } }}
        columns={[
          { title: t('infoSurvey.my.code'), dataIndex: 'requestCode', key: 'code', width: 130, render: (v: string | null) => v ?? '—' },
          { title: t('infoSurvey.my.titleCol'), dataIndex: 'requestTitle', key: 'title', render: (v: string | null, r) => <a onClick={() => navigate(respondPath(r.id))}>{v ?? '—'}</a> },
          { title: t('infoSurvey.my.typeCol'), dataIndex: 'requestType', key: 'type', width: 170, render: (v: string | null) => requestTypeLabel(t, v) },
          { title: t('infoSurvey.my.relatedItem'), dataIndex: 'itemLabel', key: 'item', width: 180, render: (v: string | null) => v ?? '—' },
          { title: t('infoSurvey.my.relatedSupplier'), dataIndex: 'supplierLabel', key: 'supplier', width: 170, render: (v: string | null) => v ?? '—' },
          { title: t('infoSurvey.my.dueDate'), dataIndex: 'dueDate', key: 'due', width: 120, render: (v: string | null, r) => (<Space>{v ? formatDate(v) : '—'}{r.isOverdue ? <Tag color="red">overdue</Tag> : null}</Space>) },
          {
            title: t('infoSurvey.my.progress'), dataIndex: 'progress', key: 'progress', width: 140,
            render: (v: number, r) => <Progress percent={r.responseStatus === 'submitted' || r.status === 'accepted' || r.status === 'rejected' ? 100 : (v ?? 0)} size="small" />,
          },
          {
            title: t('infoSurvey.my.statusCol'), key: 'status', width: 150,
            render: (_x, r) => <InformationStatusTag status={r.isOverdue ? 'overdue' : r.status} />,
          },
          {
            title: t('infoSurvey.my.actionCol'), key: 'action', width: 150, fixed: 'right',
            render: (_x, r) => {
              const editable = ['pending', 'draft', 'revision_required'].includes(r.status);
              return (
                <Button type="primary" size="small" onClick={() => navigate(respondPath(r.id))}>
                  {r.status === 'draft' ? t('infoSurvey.my.resume') : editable ? (r.status === 'revision_required' ? t('infoSurvey.my.revise') : t('infoSurvey.my.respond')) : t('infoSurvey.my.view')}
                </Button>
              );
            },
          },
        ]}
        locale={{ emptyText: t('infoSurvey.my.empty') }}
      />
      <Typography.Text type="secondary">{t('infoSurvey.my.hint')}</Typography.Text>
    </div>
  );
}
