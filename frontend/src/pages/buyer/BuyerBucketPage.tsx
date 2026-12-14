import { useCallback, useEffect, useState } from 'react';
import { Breadcrumb, Button, List, Space, Table, Typography } from 'antd';
import { FolderOutlined } from '@ant-design/icons';
import { useStorageApi, type BucketObject } from '../../api/storage';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { useI18n } from '../../i18n/LocaleProvider';
import { formatDate } from '../../utils/format';

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function folderName(prefix: string): string {
  const parts = prefix.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? prefix;
}

export function BuyerBucketPage() {
  const { listBucket, loadObject } = useStorageApi();
  const { t, locale } = useI18n();
  const [bucket, setBucket] = useState('');
  const [folders, setFolders] = useState<string[]>([]);
  const [rows, setRows] = useState<BucketObject[]>([]);
  const [prefix, setPrefix] = useState('');
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextPrefix: string, token?: string) => {
      const more = Boolean(token);
      if (more) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const page = await listBucket(nextPrefix || undefined, token);
        setBucket(page.bucket);
        setFolders((current) => (more ? [...current, ...page.folders] : page.folders));
        setRows((current) => (more ? [...current, ...page.objects] : page.objects));
        setNextToken(page.nextToken);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('bucket.unavailable'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [listBucket, t],
  );

  useEffect(() => {
    void load(prefix);
  }, [load, prefix]);

  const crumbs = prefix.split('/').filter(Boolean);

  function enter(nextPrefix: string) {
    setPrefix(nextPrefix);
  }

  async function openFile(row: BucketObject) {
    setOpening(row.key);
    try {
      const url = await loadObject(row.key);
      window.open(url, '_blank', 'noopener');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('bucket.unavailable'));
    } finally {
      setOpening(null);
    }
  }

  return (
    <>
      <PageHeader
        title={t('bucket.title')}
        description={bucket ? `${t('bucket.description')} ${bucket}` : t('bucket.description')}
        actions={<Button onClick={() => void load(prefix)}>{t('bucket.refresh')}</Button>}
      />
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          {
            title: (
              <button type="button" onClick={() => enter('')}>
                {t('bucket.root')}
              </button>
            ),
          },
          ...crumbs.map((part, index) => ({
            title: (
              <button type="button" onClick={() => enter(`${crumbs.slice(0, index + 1).join('/')}/`)}>
                {part}
              </button>
            ),
          })),
        ]}
      />
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(prefix)} />
      ) : (
        <>
          <Typography.Title level={5}>{t('bucket.folders')}</Typography.Title>
          {folders.length === 0 ? (
            <Typography.Text type="secondary">{t('bucket.empty')}</Typography.Text>
          ) : (
            <List
              dataSource={folders}
              renderItem={(folder) => (
                <List.Item>
                  <Button type="link" icon={<FolderOutlined />} onClick={() => enter(folder)}>
                    {folderName(folder)}
                  </Button>
                </List.Item>
              )}
            />
          )}
          <Typography.Title level={5} style={{ marginTop: 24 }}>
            {t('bucket.files')}
          </Typography.Title>
          <Table<BucketObject>
            rowKey="key"
            size="small"
            pagination={false}
            dataSource={rows}
            locale={{ emptyText: t('bucket.empty') }}
            columns={[
              {
                title: t('bucket.name'),
                dataIndex: 'key',
                render: (key: string) => key.split('/').pop(),
              },
              {
                title: t('bucket.size'),
                dataIndex: 'size',
                width: 120,
                render: (size: number) => formatBytes(size),
              },
              {
                title: t('bucket.modified'),
                dataIndex: 'lastModified',
                width: 200,
                render: (value: string | null) => (value ? formatDate(value, locale, true) : ''),
              },
              {
                title: t('bucket.open'),
                key: 'open',
                width: 100,
                render: (_value, row) => (
                  <Button size="small" loading={opening === row.key} onClick={() => void openFile(row)}>
                    {t('bucket.open')}
                  </Button>
                ),
              },
            ]}
          />
          {nextToken ? (
            <Space style={{ marginTop: 16 }}>
              <Button loading={loadingMore} onClick={() => void load(prefix, nextToken)}>
                {t('bucket.more')}
              </Button>
            </Space>
          ) : null}
        </>
      )}
    </>
  );
}
