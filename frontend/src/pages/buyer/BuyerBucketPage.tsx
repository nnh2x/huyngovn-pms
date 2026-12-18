import { useCallback, useEffect, useState } from "react";
import { Breadcrumb, Button, List, Space, Typography } from "antd";
import {
  DeleteOutlined,
  FileOutlined,
  FolderOutlined,
} from "@ant-design/icons";
import { useStorageApi, type BucketObject } from "../../api/storage";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useI18n } from "../../i18n/LocaleProvider";
import { formatDate } from "../../utils/format";

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function parentPrefix(prefix: string): string {
  const parts = prefix.split("/").filter(Boolean);
  parts.pop();
  return parts.length === 0 ? "" : `${parts.join("/")}/`;
}

export function BuyerBucketPage() {
  const { listBucket, loadObject, deleteObject, deleteFolder } =
    useStorageApi();
  const { t, locale } = useI18n();
  const [bucket, setBucket] = useState("");
  const [folders, setFolders] = useState<string[]>([]);
  const [rows, setRows] = useState<BucketObject[]>([]);
  const [prefix, setPrefix] = useState("");
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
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
        setFolders((current) =>
          more ? [...current, ...page.folders] : page.folders,
        );
        setRows((current) =>
          more ? [...current, ...page.objects] : page.objects,
        );
        setNextToken(page.nextToken);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("bucket.unavailable"));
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

  const crumbs = prefix.split("/").filter(Boolean);

  function enter(nextPrefix: string) {
    setPrefix(nextPrefix);
  }

  function askDelete(target: string, folder: boolean) {
    confirmDialog({
      title: folder ? t("bucket.deleteFolder") : t("bucket.deleteFile"),
      content: target,
      okText: t("bucket.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        setDeleting(target);
        try {
          if (folder) await deleteFolder(target);
          else await deleteObject(target);
          await load(prefix);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : t("bucket.unavailable"),
          );
        } finally {
          setDeleting(null);
        }
      },
    });
  }

  async function openFile(row: BucketObject) {
    setOpening(row.key);
    try {
      const url = await loadObject(row.key);
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("bucket.unavailable"));
    } finally {
      setOpening(null);
    }
  }

  return (
    <>
      <PageHeader
        title={t("bucket.title")}
        description={
          bucket
            ? `${t("bucket.description")} ${bucket}`
            : t("bucket.description")
        }
        actions={
          <Button onClick={() => void load(prefix)}>
            {t("bucket.refresh")}
          </Button>
        }
      />
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          {
            title: (
              <button type="button" onClick={() => enter("")}>
                {t("bucket.root")}
              </button>
            ),
          },
          ...crumbs.map((part, index) => ({
            title: (
              <button
                type="button"
                onClick={() =>
                  enter(`${crumbs.slice(0, index + 1).join("/")}/`)
                }
              >
                {part}
              </button>
            ),
          })),
        ]}
      />
      <Typography.Paragraph
        type="secondary"
        style={{ marginTop: 0 }}
        copyable={prefix ? { text: prefix } : false}
      >
        {prefix || "/"}
      </Typography.Paragraph>
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(prefix)} />
      ) : (
        <>
          <List
            bordered
            dataSource={[
              ...(prefix ? [{ kind: "up" as const, key: ".." }] : []),
              ...folders.map((folder) => ({
                kind: "folder" as const,
                key: folder,
                folder,
              })),
              ...rows.map((row) => ({
                kind: "file" as const,
                key: row.key,
                row,
              })),
            ]}
            locale={{ emptyText: t("bucket.empty") }}
            renderItem={(item) => {
              if (item.kind === "up") {
                return (
                  <List.Item
                    style={{ cursor: "pointer" }}
                    onClick={() => enter(parentPrefix(prefix))}
                  >
                    <Typography.Text>{t("bucket.up")}</Typography.Text>
                  </List.Item>
                );
              }
              if (item.kind === "folder") {
                return (
                  <List.Item
                    style={{ cursor: "pointer" }}
                    onClick={() => enter(item.folder)}
                  >
                    <Space
                      style={{ width: "100%", justifyContent: "space-between" }}
                    >
                      <Space>
                        <FolderOutlined />
                        <Typography.Text style={{ wordBreak: "break-all" }}>
                          {item.folder}
                        </Typography.Text>
                      </Space>
                      <Button
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        loading={deleting === item.folder}
                        onClick={(event) => {
                          event.stopPropagation();
                          askDelete(item.folder, true);
                        }}
                      >
                        {t("bucket.delete")}
                      </Button>
                    </Space>
                  </List.Item>
                );
              }
              return (
                <List.Item
                  style={{ cursor: "pointer" }}
                  onClick={() => void openFile(item.row)}
                >
                  <Space
                    style={{ width: "100%", justifyContent: "space-between" }}
                  >
                    <Space>
                      <FileOutlined />
                      <Typography.Text style={{ wordBreak: "break-all" }}>
                        {opening === item.row.key
                          ? `${item.row.key}…`
                          : item.row.key}
                      </Typography.Text>
                    </Space>
                    <Space>
                      <Typography.Text type="secondary">
                        {formatBytes(item.row.size)}
                        {item.row.lastModified
                          ? ` · ${formatDate(item.row.lastModified, locale, true)}`
                          : ""}
                      </Typography.Text>
                      <Button
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        loading={deleting === item.row.key}
                        onClick={(event) => {
                          event.stopPropagation();
                          askDelete(item.row.key, false);
                        }}
                      >
                        {t("bucket.delete")}
                      </Button>
                    </Space>
                  </Space>
                </List.Item>
              );
            }}
          />
          {nextToken ? (
            <Space style={{ marginTop: 16 }}>
              <Button
                loading={loadingMore}
                onClick={() => void load(prefix, nextToken)}
              >
                {t("bucket.more")}
              </Button>
            </Space>
          ) : null}
        </>
      )}
    </>
  );
}
