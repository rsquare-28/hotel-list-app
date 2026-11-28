import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { fetchHotels } from './store';
import { api, imageSrc } from './api';

const blank = { title: '', description: '', latitude: '', longitude: '', price: '' };

function HotelForm({ initial = blank, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState({ ...blank, ...initial });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(initial.image_url ? imageSrc(initial.image_url) : '');
  const [error, setError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const chooseImage = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked); setPreview(URL.createObjectURL(picked));
  };
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!form.title.trim() || !form.description.trim()) return setError('Title and description are required.');
    if (Number(form.latitude) < -90 || Number(form.latitude) > 90 || form.latitude === '') return setError('Latitude must be between -90 and 90.');
    if (Number(form.longitude) < -180 || Number(form.longitude) > 180 || form.longitude === '') return setError('Longitude must be between -180 and 180.');
    if (form.price === '' || Number(form.price) < 0 || !Number.isFinite(Number(form.price))) return setError('Price must be zero or greater.');
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (file) data.append('image', file);
    try { await onSubmit(data); } catch (err) { setError(err.response?.data?.message || 'Could not save hotel.'); }
  };
  return <form className="hotel-form" onSubmit={submit}>
    <label>Hotel title<input name="title" value={form.title} onChange={change} maxLength="150" required /></label>
    <label>Description<textarea name="description" value={form.description} onChange={change} rows="4" required /></label>
    <div className="form-grid">
      <label>Latitude<input type="number" step="any" name="latitude" value={form.latitude} onChange={change} required /></label>
      <label>Longitude<input type="number" step="any" name="longitude" value={form.longitude} onChange={change} required /></label>
      <label>Price per night ($)<input type="number" min="0" step="0.01" name="price" value={form.price} onChange={change} required /></label>
    </div>
    <label>Hotel image<input type="file" accept="image/*" onChange={chooseImage} /></label>
    {preview && <img className="preview" src={preview} alt="Selected hotel preview" />}
    {error && <p className="error">{error}</p>}
    <div className="actions"><button disabled={busy}>{busy ? 'Saving…' : 'Save hotel'}</button><button type="button" className="secondary" onClick={onCancel}>Cancel</button></div>
  </form>;
}

function Home() {
  const dispatch = useDispatch();
  const { items, total, loading, error } = useSelector((s) => s.hotels);
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const limit = 6;
  const refresh = () => dispatch(fetchHotels({ search, minPrice, maxPrice, page, limit }));
  useEffect(() => { refresh(); }, [search, minPrice, maxPrice, page]);
  const save = async (data) => {
    setBusy(true);
    try { await api.post('/hotels', data); setShowForm(false); setNotice('Hotel added successfully!'); setPage(1); refresh(); }
    finally { setBusy(false); }
  };
  const remove = async (id) => {
    if (!confirm('Delete this hotel listing?')) return;
    await api.delete(`/hotels/${id}`); setNotice('Hotel deleted.'); refresh();
  };
  return <main className="container">
    <Helmet><title>Hotel Listings | StayFinder</title><meta name="description" content="Browse and manage hotel listings." /></Helmet>
    <header className="topbar"><div><p className="eyebrow">STAYFINDER</p><h1>Find your next stay</h1></div><button onClick={() => setShowForm(!showForm)}>{showForm ? 'Close form' : '+ Add hotel'}</button></header>
    {notice && <div className="notice" role="status">{notice}<button className="close" onClick={() => setNotice('')}>×</button></div>}
    {showForm && <section className="panel"><h2>Add a hotel</h2><HotelForm onSubmit={save} onCancel={() => setShowForm(false)} busy={busy} /></section>}
    <section className="filters">
      <input placeholder="Search hotel title…" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} aria-label="Search hotel title" />
      <input type="number" min="0" placeholder="Min price" value={minPrice} onChange={(e) => { setPage(1); setMinPrice(e.target.value); }} aria-label="Minimum price" />
      <input type="number" min="0" placeholder="Max price" value={maxPrice} onChange={(e) => { setPage(1); setMaxPrice(e.target.value); }} aria-label="Maximum price" />
    </section>
    {loading && <p>Loading hotels…</p>}{error && <p className="error">{error}</p>}
    {!loading && !items.length && <p className="empty">No hotels found. Add your first listing!</p>}
    <section className="cards">{items.map((hotel) => <article className="hotel-card" key={hotel.id}>
      {hotel.image_url ? <img src={imageSrc(hotel.image_url)} alt={`${hotel.title} hotel`} /> : <div className="image-placeholder">STAY</div>}
      <div className="card-body"><h2>{hotel.title}</h2><p>{hotel.description}</p><strong>${Number(hotel.price).toFixed(2)} <small>/ night</small></strong>
        <div className="actions"><Link className="button-link" to={`/hotels/${hotel.id}`}>Details</Link><Link className="button-link secondary" to={`/hotels/${hotel.id}/edit`}>Edit</Link><button className="danger" onClick={() => remove(hotel.id)}>Delete</button></div>
      </div></article>)}</section>
    <div className="pagination"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} · {total} listings</span><button disabled={page * limit >= total} onClick={() => setPage(page + 1)}>Next</button></div>
  </main>;
}

function EditHotel() {
  const { id } = useParams(); const navigate = useNavigate(); const [hotel, setHotel] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/hotels/${id}`).then(({ data }) => setHotel(data)).catch(() => alert('Hotel not found')); }, [id]);
  const save = async (form) => { setBusy(true); try { await api.put(`/hotels/${id}`, form); alert('Hotel updated successfully!'); navigate('/'); } finally { setBusy(false); } };
  if (!hotel) return <main className="container">Loading hotel…</main>;
  return <main className="container"><Helmet><title>Edit {hotel.title} | StayFinder</title></Helmet><Link to="/">← Back to listings</Link><section className="panel"><h1>Edit hotel</h1><HotelForm initial={hotel} onSubmit={save} onCancel={() => navigate('/')} busy={busy} /></section></main>;
}

function HotelDetail() {
  const { id } = useParams(); const [hotel, setHotel] = useState(null);
  useEffect(() => { api.get(`/hotels/${id}`).then(({ data }) => setHotel(data)); }, [id]);
  if (!hotel) return <main className="container">Loading hotel…</main>;
  const map = `https://www.google.com/maps?q=${hotel.latitude},${hotel.longitude}&output=embed`;
  return <main className="container"><Helmet><title>{hotel.title} | StayFinder</title><meta name="description" content={hotel.description} /></Helmet><Link to="/">← Back to listings</Link><article className="detail panel"><h1>{hotel.title}</h1><p>{hotel.description}</p><h2>${Number(hotel.price).toFixed(2)} / night</h2><p>Coordinates: {hotel.latitude}, {hotel.longitude}</p><iframe title={`Map showing ${hotel.title}`} src={map} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></article></main>;
}

export default function App() {
  return <Routes><Route path="/" element={<Home />} /><Route path="/hotels/:id" element={<HotelDetail />} /><Route path="/hotels/:id/edit" element={<EditHotel />} /></Routes>;
}
