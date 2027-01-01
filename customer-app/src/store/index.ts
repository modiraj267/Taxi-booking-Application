import { configureStore, type Middleware } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import { baseApi } from '../services/api/baseApi';
import authReducer, { setUnauthenticated } from './slices/authSlice';
import bookingDraftReducer, { resetBookingDraft } from './slices/bookingDraftSlice';

const resetOnSignOut: Middleware = api => next => action => {
  const result = next(action);
  if (setUnauthenticated.match(action)) {
    api.dispatch(baseApi.util.resetApiState());
    api.dispatch(resetBookingDraft());
  }
  return result;
};

export const store = configureStore({
  reducer: {
    auth: authReducer,
    bookingDraft: bookingDraftReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware, resetOnSignOut),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
