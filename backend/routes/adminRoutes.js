const express = require('express');
const Flight = require('../models/flight');
const Aircraft = require('../models/aircraft');
const User = require('../models/user');
const Booking = require('../models/booking');
const CrewAssignment = require('../models/CrewAssignment');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRole } = require('../middleware/roleMiddleware');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authenticate);
router.use(authorizeRole('admin'));

// --- Flights ---
router.get('/flights', async (req, res) => {
  const flights = await Flight.find().populate('aircraft').exec();
  res.json(flights);
});

router.post('/flights', async (req, res) => {
  const { flightNumber, origin, destination, departureTime, arrivalTime, price, seats } = req.body;
  if (!flightNumber || !origin || !destination) {
    return res.status(400).json({ message: 'flightNumber, origin and destination are required' });
  }

  const flight = await Flight.create({
    flightNumber,
    origin,
    destination,
    departureTime: departureTime || null,
    arrivalTime: arrivalTime || null,
    price: Number(price) || 0,
    seats: Number(seats) || 0,
  });
  res.status(201).json(flight);
});

router.put('/flights/:id', async (req, res) => {
  const flight = await Flight.findById(req.params.id).exec();
  if (!flight) return res.status(404).json({ message: 'Flight not found' });

  const updatable = ['flightNumber', 'origin', 'destination', 'departureTime', 'arrivalTime', 'price', 'seats'];
  updatable.forEach((field) => {
    if (req.body[field] !== undefined) {
      flight[field] = req.body[field];
    }
  });
  await flight.save();
  res.json(flight);
});

router.delete('/flights/:id', async (req, res) => {
  const flight = await Flight.findByIdAndDelete(req.params.id).exec();
  if (!flight) return res.status(404).json({ message: 'Flight not found' });
  res.json({ removed: flight });
});

router.post('/flights/:id/assign-aircraft', async (req, res) => {
  const flight = await Flight.findById(req.params.id).exec();
  if (!flight) return res.status(404).json({ message: 'Flight not found' });
  const { aircraftId } = req.body;
  const aircraft = await Aircraft.findById(aircraftId).exec();
  if (!aircraft) return res.status(404).json({ message: 'Aircraft not found' });
  flight.aircraft = aircraft._id;
  await flight.save();
  res.json(await flight.populate('aircraft'));
});

router.post('/flights/:id/status', async (req, res) => {
  const flight = await Flight.findById(req.params.id).exec();
  if (!flight) return res.status(404).json({ message: 'Flight not found' });
  const { status } = req.body;
  if (!status) return res.status(400).json({ message: 'Status is required' });
  flight.status = status;
  await flight.save();
  res.json(flight);
});

// --- Aircraft ---
router.get('/aircraft', async (req, res) => {
  const aircraft = await Aircraft.find().exec();
  res.json(aircraft);
});

router.post('/aircraft', async (req, res) => {
  const { model, registration, capacity } = req.body;
  if (!model || !registration) {
    return res.status(400).json({ message: 'model and registration are required' });
  }

  const aircraft = await Aircraft.create({
    model,
    registration,
    capacity: Number(capacity) || 0,
  });
  res.status(201).json(aircraft);
});

router.put('/aircraft/:id', async (req, res) => {
  const aircraft = await Aircraft.findById(req.params.id).exec();
  if (!aircraft) return res.status(404).json({ message: 'Aircraft not found' });

  const fields = ['model', 'registration', 'capacity', 'available'];
  fields.forEach((field) => {
    if (req.body[field] !== undefined) aircraft[field] = req.body[field];
  });
  await aircraft.save();
  res.json(aircraft);
});

// --- Users ---
router.get('/users', async (req, res) => {
  const users = await User.find().exec();
  res.json(users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, blocked: u.blocked })));
});

router.put('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id).exec();
  if (!user) return res.status(404).json({ message: 'User not found' });

  const { blocked, role } = req.body;
  if (blocked !== undefined) user.blocked = Boolean(blocked);
  if (role) user.role = role;
  await user.save();
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, blocked: user.blocked });
});

router.get('/users/:id/travel-history', async (req, res) => {
  const user = await User.findById(req.params.id).exec();
  if (!user) return res.status(404).json({ message: 'User not found' });
  const bookings = await Booking.find({ user: user._id }).populate('flight').exec();
  res.json(bookings);
});

// --- Bookings ---
router.get('/bookings', async (req, res) => {
  const bookings = await Booking.find().populate('user').populate('flight').exec();
  res.json(bookings.map((b) => ({
    ...b.toJSON(),
    userName: b.user?.name,
    flightNumber: b.flight?.flightNumber,
    origin: b.flight?.origin,
    destination: b.flight?.destination,
  })));
});

router.put('/bookings/:id', async (req, res) => {
  const booking = await Booking.findById(req.params.id).exec();
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  const { status } = req.body;
  if (!status) return res.status(400).json({ message: 'Status is required' });
  booking.status = status;
  await booking.save();
  res.json(booking);
});

router.post('/bookings/:id/refund', async (req, res) => {
  const booking = await Booking.findById(req.params.id).exec();
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  booking.status = 'refunded';
  booking.refundedAt = new Date();
  await booking.save();
  res.json(booking);
});

// --- Crew & Pilot ---
router.get('/crew', async (req, res) => {
  const assignments = await CrewAssignment.find()
    .populate('flight')
    .populate('pilot')
    .populate('crew')
    .exec();

  res.json(assignments.map((a) => ({
    ...a.toJSON(),
    flightNumber: a.flight?.flightNumber,
    pilotName: a.pilot?.name,
    crewNames: a.crew?.map((c) => c.name) || [],
  })));
});

router.post('/crew/assign', async (req, res) => {
  const { flightId, pilotId, crewIds = [] } = req.body;
  const flight = await Flight.findById(flightId).exec();
  if (!flight) return res.status(404).json({ message: 'Flight not found' });
  const pilot = await User.findById(pilotId).exec();
  if (!pilot) return res.status(404).json({ message: 'Pilot not found' });

  const assignment = await CrewAssignment.create({
    flight: flight._id,
    pilot: pilot._id,
    crew: crewIds.filter(Boolean),
  });

  res.status(201).json(assignment);
});

// --- Reports ---
router.get('/reports', async (req, res) => {
  const totalFlights = await Flight.countDocuments();
  const totalBookings = await Booking.countDocuments();
  const totalRevenueAgg = await Booking.aggregate([
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  const totalRevenue = totalRevenueAgg[0]?.total || 0;

  const popularRoutesAgg = await Booking.aggregate([
    {
      $lookup: {
        from: 'flights',
        localField: 'flight',
        foreignField: '_id',
        as: 'flight',
      },
    },
    { $unwind: '$flight' },
    {
      $group: {
        _id: { origin: '$flight.origin', destination: '$flight.destination' },
        bookings: { $sum: 1 },
      },
    },
    { $sort: { bookings: -1 } },
    { $limit: 5 },
  ]);

  const popularRoutes = popularRoutesAgg.map((item) => ({
    route: `${item._id.origin}-${item._id.destination}`,
    bookings: item.bookings,
  }));

  const flights = await Flight.find().exec();
  const totalCapacity = flights.reduce((sum, f) => sum + (f.seats || 0), 0);
  const totalBooked = flights.reduce((sum, f) => sum + (f.bookedSeats || 0), 0);
  const occupancyRate = totalCapacity === 0 ? 0 : (totalBooked / totalCapacity) * 100;

  res.json({
    totalFlights,
    totalBookings,
    totalRevenue,
    popularRoutes,
    occupancyRate: Number.isFinite(occupancyRate) ? +occupancyRate.toFixed(1) : 0,
  });
});

module.exports = router;
