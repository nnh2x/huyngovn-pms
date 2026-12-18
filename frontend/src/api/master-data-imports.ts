import { baseApi } from "./baseApi";
import { http } from "./client";

export type ImportStatus =
  | "QUEUED"
  | "VALIDATING"
  | "AWAITING_CONFIRMATION"
  | "PROCESSING"
  | "GENERATING_RESULT"
  | "COMPLETED"
  | "PARTIALLY_COMPLETED"
  | "FAILED"
  | "RETRYING"
  | "CANCELLED"
  | "EXPIRED";
export type ImportJob = {
  id: string;
  tenantId: string;
  entityType: string;
  importMode: string;
  fileName: string;
  status: ImportStatus;
  stage: string;
  progress: number;
  totalRows: number;
  processedRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  createdBy: string;
  createdByName?: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  previewVersion: number;
};
export type ImportJobFile = {
  id: string;
  fileType: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  expiresAt: string | null;
};
export type ImportFilePreviewData = {
  fileName: string;
  sheetName: string;
  sheets: string[];
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
};
export type ImportJobRow = {
  rowNumber: number;
  sourceData: Record<string, unknown>;
  plannedData: Record<string, unknown> | null;
  beforeData: Record<string, unknown> | null;
  action: string | null;
  status: string;
  errorCode: string | null;
  errorMessage: string | null;
  changedFields: string[];
};
export type ImportJobEvent = {
  id: number;
  status: string;
  stage: string;
  message: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};
type Page<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
type ListParams = {
  page?: number;
  limit?: number;
  entityType?: string;
  status?: string;
  importMode?: string;
  userId?: string;
  search?: string;
  from?: string;
  to?: string;
};

const masterDataImportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMasterDataImportJobs: build.query<Page<ImportJob>, ListParams>({
      query: (params) => ({ url: "/master-data/import-jobs", params }),
      providesTags: ["MasterDataImportJob"],
    }),
    getMasterDataImportJob: build.query<ImportJob, string>({
      query: (id) => ({ url: `/master-data/import-jobs/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "MasterDataImportJob", id }],
    }),
    getMasterDataImportPreview: build.query<
      {
        rows: ImportJobRow[];
        page: number;
        limit: number;
        total: number;
        previewVersion: number;
      },
      { id: string; page?: number }
    >({
      query: ({ id, page = 1 }) => ({
        url: `/master-data/import-jobs/${id}/preview`,
        params: { page },
      }),
    }),
    getMasterDataImportEvents: build.query<ImportJobEvent[], string>({
      query: (id) => ({ url: `/master-data/import-jobs/${id}/events` }),
    }),
    getMasterDataImportFiles: build.query<ImportJobFile[], string>({
      query: (id) => ({ url: `/master-data/import-jobs/${id}/files` }),
    }),
    getMasterDataImportFilePreview: build.query<
      ImportFilePreviewData,
      { jobId: string; fileId: string; sheet?: number }
    >({
      query: ({ jobId, fileId, sheet }) => ({
        url: `/master-data/import-jobs/${jobId}/files/${fileId}/preview`,
        params: sheet ? { sheet } : undefined,
      }),
      providesTags: (_r, _e, { jobId }) => [
        { type: "MasterDataImportJob", id: jobId },
      ],
    }),
    uploadMasterDataImport: build.mutation<
      ImportJob,
      { entity: string; file: File }
    >({
      query: ({ entity, file }) => {
        const body = new FormData();
        body.append("file", file);
        return {
          url: `/master-data/${entity}/import/jobs`,
          method: "POST",
          body,
          headers: { "Idempotency-Key": crypto.randomUUID() },
        };
      },
      invalidatesTags: ["MasterDataImportJob"],
    }),
    confirmMasterDataImport: build.mutation<
      ImportJob,
      { id: string; previewVersion: number }
    >({
      query: ({ id, previewVersion }) => ({
        url: `/master-data/import-jobs/${id}/confirm`,
        method: "POST",
        body: { previewVersion },
      }),
      invalidatesTags: ["MasterDataImportJob"],
    }),
    cancelMasterDataImport: build.mutation<ImportJob, string>({
      query: (id) => ({
        url: `/master-data/import-jobs/${id}/cancel`,
        method: "POST",
      }),
      invalidatesTags: ["MasterDataImportJob"],
    }),
    retryMasterDataImport: build.mutation<ImportJob, string>({
      query: (id) => ({
        url: `/master-data/import-jobs/${id}/retry`,
        method: "POST",
      }),
      invalidatesTags: ["MasterDataImportJob"],
    }),
  }),
});

export const {
  useListMasterDataImportJobsQuery,
  useGetMasterDataImportJobQuery,
  useGetMasterDataImportPreviewQuery,
  useGetMasterDataImportEventsQuery,
  useGetMasterDataImportFilesQuery,
  useGetMasterDataImportFilePreviewQuery,
  useUploadMasterDataImportMutation,
  useConfirmMasterDataImportMutation,
  useCancelMasterDataImportMutation,
  useRetryMasterDataImportMutation,
} = masterDataImportsApi;

export async function downloadMasterDataImportFile(
  jobId: string,
  fileId: string,
  fileName: string,
) {
  const response = await http.get(
    `/master-data/import-jobs/${jobId}/files/${fileId}/download`,
    { responseType: "blob" },
  );
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function downloadMasterDataImportTemplate(entity: string) {
  const response = await http.get(`/master-data/${entity}/import/template`, {
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${entity}-import-template.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}
