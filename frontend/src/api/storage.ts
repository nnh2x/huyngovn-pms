import { useCallback } from "react";
import { http } from "./client";

export type BucketObject = {
  key: string;
  size: number;
  lastModified: string | null;
  image: boolean;
};

export type BucketListing = {
  bucket: string;
  prefix: string;
  folders: string[];
  objects: BucketObject[];
  nextToken: string | null;
};

export function useStorageApi() {
  const listBucket = useCallback(
    (prefix?: string, token?: string) =>
      http
        .get<BucketListing>("/storage/bucket", {
          params: {
            ...(prefix ? { prefix } : {}),
            ...(token ? { token } : {}),
          },
        })
        .then((response) => response.data),
    [],
  );

  const loadObject = useCallback(
    (key: string) =>
      http
        .get<Blob>("/storage/bucket/object", {
          params: { key },
          responseType: "blob",
        })
        .then((response) => URL.createObjectURL(response.data)),
    [],
  );

  const deleteObject = useCallback(
    (key: string) =>
      http
        .delete<{ deleted: number }>("/storage/bucket/object", {
          params: { key },
        })
        .then((response) => response.data),
    [],
  );

  const deleteFolder = useCallback(
    (prefix: string) =>
      http
        .delete<{ deleted: number }>("/storage/bucket/folder", {
          params: { prefix },
        })
        .then((response) => response.data),
    [],
  );

  return { listBucket, loadObject, deleteObject, deleteFolder };
}
