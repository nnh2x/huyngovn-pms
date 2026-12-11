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

const mdmImportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMdmImportJobs: build.query<Page<ImportJob>, ListParams>({
      query: (params) => ({ url: "/mdm/import-jobs", params }),
      providesTags: ["MdmImportJob"],
    }),
    getMdmImportJob: build.query<ImportJob, string>({
      query: (id) => ({ url: `/mdm/import-jobs/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "MdmImportJob", id }],
    }),
    getMdmImportPreview: build.query<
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
        url: `/mdm/import-jobs/${id}/preview`,
        params: { page },
      }),
    }),
    getMdmImportEvents: build.query<ImportJobEvent[], string>({
      query: (id) => ({ url: `/mdm/import-jobs/${id}/events` }),
    }),
    getMdmImportFiles: build.query<ImportJobFile[], string>({
      query: (id) => ({ url: `/mdm/import-jobs/${id}/files` }),
    }),
    uploadMdmImport: build.mutation<ImportJob, { entity: string; file: File }>({
      query: ({ entity, file }) => {
        const body = new FormData();
        body.append("file", file);
        return {
          url: `/mdm/${entity}/import/jobs`,
          method: "POST",
          body,
          headers: { "Idempotency-Key": crypto.randomUUID() },
        };
      },
      invalidatesTags: ["MdmImportJob"],
    }),
    confirmMdmImport: build.mutation<
      ImportJob,
      { id: string; previewVersion: number }
    >({
      query: ({ id, previewVersion }) => ({
        url: `/mdm/import-jobs/${id}/confirm`,
        method: "POST",
        body: { previewVersion },
      }),
      invalidatesTags: ["MdmImportJob"],
    }),
    cancelMdmImport: build.mutation<ImportJob, string>({
      query: (id) => ({ url: `/mdm/import-jobs/${id}/cancel`, method: "POST" }),
      invalidatesTags: ["MdmImportJob"],
    }),
    retryMdmImport: build.mutation<ImportJob, string>({
      query: (id) => ({ url: `/mdm/import-jobs/${id}/retry`, method: "POST" }),
      invalidatesTags: ["MdmImportJob"],
    }),
  }),
});

export const {
  useListMdmImportJobsQuery,
  useGetMdmImportJobQuery,
  useGetMdmImportPreviewQuery,
  useGetMdmImportEventsQuery,
  useGetMdmImportFilesQuery,
  useUploadMdmImportMutation,
  useConfirmMdmImportMutation,
  useCancelMdmImportMutation,
  useRetryMdmImportMutation,
} = mdmImportsApi;

export async function downloadMdmImportFile(
  jobId: string,
  fileId: string,
  fileName: string,
) {
  const response = await http.get(
    `/mdm/import-jobs/${jobId}/files/${fileId}/download`,
    { responseType: "blob" },
  );
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
