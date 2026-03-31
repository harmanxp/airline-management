require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const passengerRoutes = require('./routes/passengerRoutes');
const publicRoutes = require('./routes/publicRoutes');
const User = require('./models/user');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from frontend directory
app.use(express.static('../frontend'));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/passenger', passengerRoutes);
app.use('/api/public', publicRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'SkyWings Airlines API is running' });
});

// Fallback for unhandled routes
app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint not found' });
});

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/skywings';

async function seedAdminUser() {
  const adminEmail = 'admin@skywings.com';
  const existing = await User.findOne({ email: adminEmail }).exec();
  if (existing) return;

  const password = 'Admin@123';
  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name: 'SkyWings Admin',
    email: adminEmail,
    passwordHash,
    role: 'admin',
    blocked: false,
  });
  console.log('Seeded admin user:', adminEmail);
}

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    await seedAdminUser();

    app.listen(PORT, () => {
      console.log(`SkyWings backend running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();
