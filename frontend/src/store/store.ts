import { configureStore } from "@reduxjs/toolkit";
import { baseApi } from "../api/baseApi";
import { preferencesReducer } from "./preferencesSlice";
import { sessionReducer } from "./sessionSlice";
import { tabsReducer } from "./tabsSlice";

export const store = configureStore({
  reducer: {
    session: sessionReducer,
    preferences: preferencesReducer,
    tabs: tabsReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
