/** When true, list/detail pages fall back to mock data instead of API. */
export const useMocks =
  import.meta.env.VITE_USE_MOCKS === "true" ||
  import.meta.env.VITE_USE_MOCKS === "1";
