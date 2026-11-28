import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from './api';

export const fetchHotels = createAsyncThunk('hotels/fetch', async (params) => {
  const { data } = await api.get('/hotels', { params });
  return data;
});
const hotelsSlice = createSlice({
  name: 'hotels',
  initialState: { items: [], total: 0, loading: false, error: '' },
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(fetchHotels.pending, (state) => { state.loading = true; state.error = ''; });
    builder.addCase(fetchHotels.fulfilled, (state, action) => { state.loading = false; state.items = action.payload.hotels; state.total = action.payload.total; });
    builder.addCase(fetchHotels.rejected, (state, action) => { state.loading = false; state.error = action.error.message || 'Unable to load hotels'; });
  }
});
export const store = configureStore({ reducer: { hotels: hotelsSlice.reducer } });
