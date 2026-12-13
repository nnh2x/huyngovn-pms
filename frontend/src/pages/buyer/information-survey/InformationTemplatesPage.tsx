import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { CopyOutlined, EyeOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useInformationSurveyApi } from '../../../api/information-survey';
import { PageHeader } from '../../../components/ui/PageHeader';
import { useI18n } from '../../../i18n/LocaleProvider';
import { requestTypeLabel } from './shared';
import type { InformationTemplate } from '../../../types/information-survey';
import { InformationStatusTag, REQUEST_TYPE_LABELS } from './shared';
import { formatDate } from '../../../utils/format';

export function InformationTemplatesPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InformationTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [templateType, setTemplateType] = useState('');
  const [loading, setLoading] = useState(false);
  const [cloneTarget, setCloneTarget] = useState<InformationTemplate | null>(null);
  const [cloneCode, setCloneCode] = useState('');
  const [cloneName, setCloneName] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listTemplates({
        page, limit: pageSize,
        search: search.trim() || undefined,
        status: status || undefined,
        templateType: templateType || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search, status, templateType]);

  useEffect(() => { void load(); }, [load]);

  const doClone = async () => {
    if (!cloneTarget) return;
    try {
      const created = await api.cloneTemplate({ id: cloneTarget.id, code: cloneCode || undefined, name: cloneName || undefined });
      message.success(t('infoSurvey.templates.cloneSuccess'));
      setCloneTarget(null);
      navigate(`/buyer/information-survey/templates/${created.id}/builder`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('infoSurvey.templates.cloneTitle'));
    }
  };

  return (
    <div>
      <PageHeader
        title={t('infoSurvey.templates.title')}
        description={t('infoSurvey.templates.desc')}
        actions={(
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => void load()}>{t('common.refresh')}</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/buyer/information-survey/templates/new/builder')}>
              {t('infoSurvey.templates.new')}
            </Button>
          </Space>
        )}
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search
          placeholder={t('infoSurvey.templates.searchPh')} style={{ width: 260 }} allowClear
          onSearch={(v) => { setSearch(v); setPage(1); }}
        />
        <Select
          style={{ width: 180 }} allowClear placeholder={t('infoSurvey.templates.allStatuses')} value={status || undefined}
          onChange={(v) => { setStatus(v ?? ''); setPage(1); }}
          options={['draft', 'published', 'archived'].map((v) => ({ value: v, label: t(`status.${v}` as never) }))}
        />
        <Select
          style={{ width: 220 }} allowClear placeholder={t('infoSurvey.templates.allTypes')} value={templateType || undefined}
          onChange={(v) => { setTemplateType(v ?? ''); setPage(1); }}
          options={Object.entries(REQUEST_TYPE_LABELS).map(([value, label]) => ({ value, label: t(label) }))}
        />
      </Space>
      <Table<InformationTemplate>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{
          current: page, pageSize, total,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          showSizeChanger: true,
        }}
        columns={[
          { title: t('infoSurvey.templates.code'), dataIndex: 'code', key: 'code', width: 160 },
          { title: t('infoSurvey.templates.name'), dataIndex: 'name', key: 'name', render: (v: string, r) => <a onClick={() => navigate(`/buyer/information-survey/templates/${r.id}/builder`)}>{v}</a> },
          { title: t('infoSurvey.templates.type'), dataIndex: 'templateType', key: 'templateType', width: 180, render: (v: string) => requestTypeLabel(t, v) },
          { title: t('infoSurvey.templates.version'), key: 'version', width: 90, render: (_v, r) => (r.versionNumber != null ? `v${r.versionNumber}` : '—') },
          { title: t('infoSurvey.templates.fields'), dataIndex: 'fieldCount', key: 'fieldCount', width: 80 },
          { title: t('infoSurvey.templates.requests'), dataIndex: 'requestCount', key: 'requestCount', width: 90 },
          { title: t('infoSurvey.templates.status'), dataIndex: 'status', key: 'status', width: 120, render: (v: string) => <InformationStatusTag status={v} /> },
          { title: t('infoSurvey.templates.lastUpdated'), dataIndex: 'updatedAt', key: 'updatedAt', width: 140, render: (v: string) => formatDate(v) },
          {
            title: 'Actions', key: 'actions', width: 200, fixed: 'right',
            render: (_v, r) => (
              <Space size={4}>
                <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/buyer/information-survey/templates/${r.id}/builder`)}>{t('infoSurvey.templates.builder')}</Button>
                <Button
                  size="small" icon={<CopyOutlined />}
                  onClick={() => { setCloneTarget(r); setCloneCode(`${r.code}-COPY`); setCloneName(`${r.name} (copy)`); }}
                >
                  {t('infoSurvey.templates.clone')}
                </Button>
              </Space>
            ),
          },
        ]}
        locale={{ emptyText: t('infoSurvey.templates.empty') }}
      />
      <Modal
        title={t('infoSurvey.templates.cloneTitle')} open={Boolean(cloneTarget)} onOk={() => void doClone()}
        onCancel={() => setCloneTarget(null)} okText={t('infoSurvey.templates.cloneAsDraft')}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Text>{t('infoSurvey.templates.cloneDesc')}</Typography.Text>
          <Input value={cloneCode} onChange={(e) => setCloneCode(e.target.value)} placeholder={t('infoSurvey.templates.cloneCodePh')} />
          <Input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder={t('infoSurvey.templates.cloneNamePh')} />
        </Space>
      </Modal>
    </div>
  );
}
