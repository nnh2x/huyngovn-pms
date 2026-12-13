import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Progress, Select, Space, Table, Typography } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useInformationSurveyApi } from '../../../api/information-survey';
import { PageHeader } from '../../../components/ui/PageHeader';
import { useI18n } from '../../../i18n/LocaleProvider';
import { requestTypeLabel } from './shared';
import type { InformationRequest } from '../../../types/information-survey';
import { formatDate } from '../../../utils/format';
import { InformationStatusTag, REQUEST_TYPE_LABELS } from './shared';

const SURVEY_TYPES = ['demand_survey', 'market_survey', 'supplier_assessment', 'general_survey'];

export function InformationRequestsPage({ kind }: { kind: 'requests' | 'surveys' }) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InformationRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requestType = type || (kind === 'requests' ? 'information_request' : SURVEY_TYPES.join(','));
      const res = await api.listRequests({
        page, limit: pageSize,
        search: search.trim() || undefined,
        status: status || undefined,
        priority: priority || undefined,
        requestType,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search, status, priority, type, kind]);

  useEffect(() => { void load(); }, [load]);

  const title = kind === 'requests' ? t('infoSurvey.requests.title') : t('infoSurvey.surveys.title');
  const createPath = kind === 'requests'
    ? '/buyer/information-survey/requests/new'
    : '/buyer/information-survey/surveys/new';

  return (
    <div>
      <PageHeader
        title={title}
        description={kind === 'requests' ? t('infoSurvey.requests.desc') : t('infoSurvey.surveys.desc')}
        actions={(
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => void load()}>{t('common.refresh')}</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(createPath)}>
              {kind === 'requests' ? t('infoSurvey.requests.new') : t('infoSurvey.surveys.new')}
            </Button>
          </Space>
        )}
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search style={{ width: 260 }} placeholder={t('infoSurvey.requests.searchPh')} allowClear onSearch={(v) => { setSearch(v); setPage(1); }} />
        <Select style={{ width: 190 }} allowClear placeholder={t('infoSurvey.requests.allStatuses')} value={status || undefined}
          onChange={(v) => { setStatus(v ?? ''); setPage(1); }}
          options={['draft', 'open', 'in_progress', 'under_review', 'completed', 'closed', 'cancelled'].map((v) => ({ value: v, label: t(`status.${v}` as never) }))} />
        <Select style={{ width: 160 }} allowClear placeholder={t('infoSurvey.requests.allPriorities')} value={priority || undefined}
          onChange={(v) => { setPriority(v ?? ''); setPage(1); }}
          options={['low', 'normal', 'high', 'urgent'].map((v) => ({ value: v, label: t(`infoSurvey.priority.${v}` as never) }))} />
        {kind === 'surveys' ? (
          <Select style={{ width: 220 }} allowClear placeholder={t('infoSurvey.requests.allSurveyTypes')} value={type || undefined}
            onChange={(v) => { setType(v ?? ''); setPage(1); }}
            options={SURVEY_TYPES.map((v) => ({ value: v, label: t(REQUEST_TYPE_LABELS[v]) }))} />
        ) : null}
      </Space>
      <Table<InformationRequest>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ current: page, pageSize, total, showSizeChanger: true, onChange: (p, ps) => { setPage(p); setPageSize(ps); } }}
        columns={[
          { title: t('infoSurvey.requests.code'), dataIndex: 'requestCode', key: 'code', width: 120 },
          {
            title: t('infoSurvey.requests.titleCol'), dataIndex: 'title', key: 'title',
            render: (v: string, r) => <a onClick={() => navigate(`/buyer/information-survey/requests/${r.id}`)}>{v}</a>,
          },
          { title: t('infoSurvey.requests.typeCol'), dataIndex: 'requestType', key: 'type', width: 170, render: (v: string) => requestTypeLabel(t, v) },
          {
            title: t('infoSurvey.requests.responses'), key: 'progress', width: 180,
            render: (_v, r) => (
              <Space>
                <Progress percent={r.responseRate ?? 0} size="small" style={{ width: 90 }} />
                <Typography.Text type="secondary">{r.submittedCount ?? 0}/{r.assignmentCount ?? 0}</Typography.Text>
              </Space>
            ),
          },
          { title: t('infoSurvey.requests.allPriorities'), dataIndex: 'priority', key: 'priority', width: 90, render: (v: string) => t(`infoSurvey.priority.${v}` as never) },
          {
            title: t('infoSurvey.requests.dueDate'), dataIndex: 'dueDate', key: 'due', width: 130,
            render: (v: string | null, r) => (
              <Space>
                <span>{v ? formatDate(v) : '—'}</span>
                {r.isOverdue ? <Typography.Text type="danger">{t('infoSurvey.requests.overdueWord')}</Typography.Text> : null}
              </Space>
            ),
          },
          { title: t('infoSurvey.requests.allStatuses'), dataIndex: 'status', key: 'status', width: 140, render: (v: string) => <InformationStatusTag status={v} /> },
          { title: t('infoSurvey.requests.updated'), dataIndex: 'updatedAt', key: 'updated', width: 120, render: (v: string) => formatDate(v) },
        ]}
        locale={{ emptyText: kind === 'requests' ? t('infoSurvey.requests.empty') : t('infoSurvey.surveys.empty') }}
      />
      <Typography.Text type="secondary">
        {t('infoSurvey.requests.tip')}
      </Typography.Text>
    </div>
  );
}
