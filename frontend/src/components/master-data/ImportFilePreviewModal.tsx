import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Modal, Select, Spin, Typography, message } from "antd";
import { DownloadOutlined, SaveOutlined } from "@ant-design/icons";
import type { WorkbookInstance } from "@fortune-sheet/react";

// FortuneSheet is ~900KB gzipped — load it only when a preview is
// actually opened instead of bundling it into the import pages.
const Workbook = lazy(() =>
  import("@fortune-sheet/react").then((m) => ({ default: m.Workbook })),
);
import { http } from "../../api/client";
import "@fortune-sheet/react/dist/index.css";
import {
  downloadMasterDataImportFile,
  useGetMasterDataImportFilePreviewQuery,
  type ImportJobFile,
} from "../../api/master-data-imports";

/** Full-screen spreadsheet preview of an import job artifact (xlsx) via FortuneSheet viewer. */
export function ImportFilePreviewModal({
  jobId,
  file,
  onClose,
}: {
  jobId: string;
  file: ImportJobFile | null;
  onClose: () => void;
}) {
  const [sheet, setSheet] = useState(0);
  useEffect(() => {
    setSheet(0);
  }, [file?.id]);
  const workbookRef = useRef<WorkbookInstance | null>(null);
  const [saving, setSaving] = useState(false);
  const { data, isLoading, isError, refetch } =
    useGetMasterDataImportFilePreviewQuery(
      { jobId, fileId: file?.id ?? "", sheet },
      { skip: !file },
    );
  const sheets = useMemo(() => {
    if (!data) return [];
    const celldata: Array<{
      r: number;
      c: number;
      v: { v: string; bl?: number; bg?: string; fc?: string };
    }> = [];
    data.headers.forEach((header, c) => {
      celldata.push({
        r: 0,
        c,
        v: { v: header, bl: 1, bg: "#1f4e79", fc: "#ffffff" },
      });
    });
    data.rows.forEach((values, rowIndex) => {
      values.forEach((value, c) => {
        if (value !== "")
          celldata.push({ r: rowIndex + 1, c, v: { v: value } });
      });
    });
    return [
      {
        id: `preview-${sheet}`,
        name: data.sheetName,
        celldata,
        row: data.rows.length + 1,
        column: data.headers.length,
      },
    ];
  }, [data, sheet]);
  const onSave = async () => {
    if (!file || !data || !workbookRef.current) return;
    const all = workbookRef.current.getAllSheets();
    const active = all.find((s) => s.id === `preview-${sheet}`) ?? all[0];
    const values = new Map<string, string>();
    for (const cell of active?.celldata ?? []) {
      const raw = (cell.v as { v?: unknown } | null)?.v;
      values.set(`${cell.r},${cell.c}`, raw == null ? "" : String(raw));
    }
    const cells: Array<{ r: number; c: number; value: string }> = [];
    for (let r = 0; r <= data.rows.length; r++) {
      for (let c = 0; c < data.headers.length; c++) {
        cells.push({ r, c, value: values.get(`${r},${c}`) ?? "" });
      }
    }
    setSaving(true);
    try {
      await http.put(
        `/master-data/import-jobs/${jobId}/files/${file.id}/preview`,
        { sheet, cells },
      );
      message.success("File saved. Validation will rerun.");
      void refetch();
    } catch (e) {
      message.error(e instanceof Error ? e.message : "Could not save file");
    } finally {
      setSaving(false);
    }
  };
  const download = () => {
    if (!file) return;
    void downloadMasterDataImportFile(
      jobId,
      file.id,
      file.originalFileName,
    ).catch((e) => message.error(String(e)));
  };
  return (
    <Modal
      title={file?.originalFileName ?? "File preview"}
      open={file !== null}
      onCancel={onClose}
      width="90vw"
      centered
      destroyOnHidden
      footer={null}
      styles={{
        content: {
          height: "90vh",
          display: "flex",
          flexDirection: "column",
        },
        header: {
          padding: "10px 16px",
          margin: 0,
          borderBottom: "1px solid #f0f0f0",
        },
        body: {
          flex: 1,
          minHeight: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        },
      }}
    >
      {isError ? (
        <div style={{ padding: 24 }}>
          <Alert
            type="error"
            showIcon
            message="Could not preview this file"
            description="The file may not be a readable spreadsheet. Try downloading it instead."
          />
        </div>
      ) : isLoading && !data ? (
        <Typography.Text style={{ padding: 24 }} type="secondary">
          Loading preview…
        </Typography.Text>
      ) : data ? (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "8px 16px",
              borderBottom: "1px solid #f0f0f0",
            }}
          >
            {data.sheets.length > 1 ? (
              <Select
                size="small"
                value={sheet}
                onChange={setSheet}
                options={data.sheets.map((name, index) => ({
                  value: index,
                  label: name,
                }))}
              />
            ) : null}
            <span style={{ flex: 1 }} />
            {file?.fileType === "ORIGINAL" ? (
              <Button
                icon={<SaveOutlined />}
                loading={saving}
                disabled={data.truncated}
                title={
                  data.truncated
                    ? "Preview is truncated — download the file to edit all rows"
                    : undefined
                }
                onClick={() => void onSave()}
              >
                Save changes
              </Button>
            ) : null}
            <Button icon={<DownloadOutlined />} onClick={download}>
              Download file
            </Button>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <Suspense
              fallback={
                <div
                  style={{
                    display: "grid",
                    placeItems: "center",
                    height: "100%",
                  }}
                >
                  <Spin />
                </div>
              }
            >
              <Workbook
                key={`${file?.id}-${sheet}`}
                ref={workbookRef}
                data={sheets}
                showToolbar
                showFormulaBar
                lang="en"
                defaultColWidth={160}
              />
            </Suspense>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
