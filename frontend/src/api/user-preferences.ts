import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type UserPreferenceResponse = {
  id: string;
  key: string;
  value: Record<string, unknown>;
  version: number;
  updatedAt: string;
};

const userPreferencesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getUserPreference: build.query<UserPreferenceResponse | null, string>({
      query: (key) => ({ url: `/user-preferences/${key}` }),
    }),
    putUserPreference: build.mutation<
      UserPreferenceResponse,
      { key: string; value: Record<string, unknown> }
    >({
      query: ({ key, value }) => ({
        url: `/user-preferences/${key}`,
        method: "PUT",
        body: { value },
      }),
    }),
    deleteUserPreference: build.mutation<
      { key: string; deleted: boolean },
      string
    >({
      query: (key) => ({ url: `/user-preferences/${key}`, method: "DELETE" }),
    }),
  }),
});

export function useUserPreferencesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getUserPreference: (key: string) =>
        settle(
          dispatch(
            userPreferencesApi.endpoints.getUserPreference.initiate(key),
          ),
        ),
      putUserPreference: (key: string, value: Record<string, unknown>) =>
        settle(
          dispatch(
            userPreferencesApi.endpoints.putUserPreference.initiate({
              key,
              value,
            }),
          ),
        ),
      deleteUserPreference: (key: string) =>
        settle(
          dispatch(
            userPreferencesApi.endpoints.deleteUserPreference.initiate(key),
          ),
        ),
    }),
    [dispatch],
  );
}
