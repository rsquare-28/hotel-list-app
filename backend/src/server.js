import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 5000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase().slice(0, 10);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${safeExt}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  }
});

function validateHotel(body) {
  const { title, description, latitude, longitude, price } = body;
  if (!String(title || '').trim()) return 'Title is required.';
  if (!String(description || '').trim()) return 'Description is required.';
  if (latitude === '' || !Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90) return 'Latitude must be between -90 and 90.';
  if (longitude === '' || !Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180) return 'Longitude must be between -180 and 180.';
  if (price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) return 'Price must be zero or greater.';
  return null;
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/hotels', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const minPrice = req.query.minPrice;
    const maxPrice = req.query.maxPrice;
    const limit = Math.min(Math.max(parseInt(req.query.limit || '8', 10) || 8, 1), 100);
    const page = Math.max(parseInt(req.query.page || '1', 10) || 1, 1);
    const offset = (page - 1) * limit;
    const conditions = [];
    const values = [];
    if (search) { values.push(`%${search}%`); conditions.push(`title ILIKE $${values.length}`); }
    if (minPrice !== undefined && minPrice !== '') { values.push(Number(minPrice)); conditions.push(`price >= $${values.length}`); }
    if (maxPrice !== undefined && maxPrice !== '') { values.push(Number(maxPrice)); conditions.push(`price <= $${values.length}`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await pool.query(`SELECT COUNT(*) FROM hotels ${where}`, values);
    const listValues = [...values, limit, offset];
    const result = await pool.query(
      `SELECT * FROM hotels ${where} ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      listValues
    );
    res.json({ hotels: result.rows, total: Number(countResult.rows[0].count), page, limit });
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch hotels.', detail: error.message });
  }
});

app.get('/api/hotels/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM hotels WHERE id = $1', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Hotel not found.' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch hotel.', detail: error.message });
  }
});

app.post('/api/hotels', upload.single('image'), async (req, res) => {
  const invalid = validateHotel(req.body);
  if (invalid) return res.status(400).json({ message: invalid });
  try {
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const result = await pool.query(
      `INSERT INTO hotels (title, description, latitude, longitude, price, image_url)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.body.title.trim(), req.body.description.trim(), Number(req.body.latitude), Number(req.body.longitude), Number(req.body.price), imageUrl]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Could not create hotel.', detail: error.message });
  }
});

app.put('/api/hotels/:id', upload.single('image'), async (req, res) => {
  const invalid = validateHotel(req.body);
  if (invalid) return res.status(400).json({ message: invalid });
  try {
    const current = await pool.query('SELECT image_url FROM hotels WHERE id = $1', [req.params.id]);
    if (!current.rowCount) return res.status(404).json({ message: 'Hotel not found.' });
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : current.rows[0].image_url;
    const result = await pool.query(
      `UPDATE hotels SET title=$1, description=$2, latitude=$3, longitude=$4, price=$5, image_url=$6
       WHERE id=$7 RETURNING *`,
      [req.body.title.trim(), req.body.description.trim(), Number(req.body.latitude), Number(req.body.longitude), Number(req.body.price), imageUrl, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Could not update hotel.', detail: error.message });
  }
});

app.delete('/api/hotels/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM hotels WHERE id=$1 RETURNING id', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Hotel not found.' });
    res.json({ message: 'Hotel deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not delete hotel.', detail: error.message });
  }
});

app.use((error, _req, res, _next) => {
  res.status(400).json({ message: error.message || 'Request error.' });
});

app.listen(port, () => console.log(`API running at http://localhost:${port}`));
