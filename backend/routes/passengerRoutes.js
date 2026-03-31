const express = require('express');
const Flight = require('../models/flight');
const Booking = require('../models/booking');
const User = require('../models/user');
const Feedback = require('../models/feedback');
const Payment = require('../models/payment');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRole } = require('../middleware/roleMiddleware');

const router = express.Router();

// All passenger routes require authentication and passenger role
router.use(authenticate);
router.use(authorizeRole('passenger'));

// Search flights
router.get('/flights/search', async (req, res) => {
  const { origin, destination, date } = req.query;
  let query = {};
  if (origin) query.origin = new RegExp(origin, 'i');
  if (destination) query.destination = new RegExp(destination, 'i');
  if (date) {
    const start = new Date(date);
    const end = new Date(date);
    end.setDate(end.getDate() + 1);
    query.departureTime = { $gte: start, $lt: end };
  }
  const flights = await Flight.find(query).populate('aircraft').exec();
  res.json(flights);
});

// Get all flights (for browsing)
router.get('/flights', async (req, res) => {
  const flights = await Flight.find().populate('aircraft').exec();
  res.json(flights);
});

// Book flight
router.post('/bookings', async (req, res) => {
  const { flightId, seatNumber } = req.body;
  if (!flightId) {
    return res.status(400).json({ message: 'Flight ID is required' });
  }
  const flight = await Flight.findById(flightId).exec();
  if (!flight) {
    return res.status(404).json({ message: 'Flight not found' });
  }
  if (flight.bookedSeats >= flight.seats) {
    return res.status(400).json({ message: 'No seats available' });
  }
  // Check if seat is taken
  if (seatNumber) {
    const existing = await Booking.findOne({ flight: flightId, seatNumber, status: { $ne: 'cancelled' } }).exec();
    if (existing) {
      return res.status(400).json({ message: 'Seat already booked' });
    }
  }
  const booking = await Booking.create({
    user: req.user.id,
    flight: flightId,
    seatNumber: seatNumber || null,
    amount: flight.price,
    status: 'pending' // Start as pending for payment
  });
  res.status(201).json(await booking.populate('flight'));
});

// Confirm payment (simulate)
router.post('/bookings/:id/pay', async (req, res) => {
  const booking = await Booking.findById(req.params.id).exec();
  if (!booking || booking.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Booking not found' });
  }
  if (booking.status !== 'pending') {
    return res.status(400).json({ message: 'Booking not pending payment' });
  }
  booking.status = 'approved';
  await booking.save();
  // Update flight booked seats
  const flight = await Flight.findById(booking.flight).exec();
  if (flight) {
    flight.bookedSeats += 1;
    await flight.save();
  }
  res.json(booking);
});

// Create payment for booking
router.post('/payments', async (req, res) => {
  const { bookingId, method, upiId, cardNumber, cardExpiry, cardCvv } = req.body;
  if (!bookingId || !method) {
    return res.status(400).json({ message: 'Booking ID and payment method are required' });
  }

  const booking = await Booking.findById(bookingId).exec();
  if (!booking || booking.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Booking not found' });
  }

  if (booking.status !== 'pending') {
    return res.status(400).json({ message: 'Booking is not in pending status' });
  }

  // Check if payment already exists
  const existingPayment = await Payment.findOne({ booking: bookingId }).exec();
  if (existingPayment) {
    return res.status(409).json({ message: 'Payment already initiated for this booking' });
  }

  const transactionId = 'TXN' + Date.now() + Math.random().toString(36).substr(2, 9).toUpperCase();

  let paymentData = {
    booking: bookingId,
    user: req.user.id,
    amount: booking.amount,
    method,
    transactionId,
    status: 'pending'
  };

  if (method === 'upi' && upiId) {
    paymentData.upiId = upiId;
  }

  if (method === 'card' && cardNumber) {
    paymentData.cardDetails = {
      last4: cardNumber.slice(-4),
      brand: getCardBrand(cardNumber)
    };
  }

  const payment = await Payment.create(paymentData);
  res.status(201).json(payment);
});

// Process payment (simulate payment gateway)
router.post('/payments/:id/process', async (req, res) => {
  const payment = await Payment.findById(req.params.id).exec();
  if (!payment || payment.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Payment not found' });
  }

  if (payment.status !== 'pending') {
    return res.status(400).json({ message: 'Payment is not in pending status' });
  }

  // Simulate payment processing
  payment.status = 'processing';
  await payment.save();

  // Simulate async payment completion (in real app, this would be webhook/callback)
  setTimeout(async () => {
    try {
      payment.status = 'completed';
      payment.completedAt = new Date();
      await payment.save();

      // Update booking status
      const booking = await Booking.findById(payment.booking).exec();
      if (booking) {
        booking.status = 'approved';
        await booking.save();

        // Update flight booked seats
        const flight = await Flight.findById(booking.flight).exec();
        if (flight) {
          flight.bookedSeats += 1;
          await flight.save();
        }
      }
    } catch (error) {
      console.error('Payment completion error:', error);
    }
  }, 2000); // 2 second delay to simulate processing

  res.json({ message: 'Payment processing initiated', payment });
});

// Get payment status
router.get('/payments/:id', async (req, res) => {
  const payment = await Payment.findById(req.params.id).exec();
  if (!payment || payment.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Payment not found' });
  }
  res.json(payment);
});

// Get my payments
router.get('/payments', async (req, res) => {
  const payments = await Payment.find({ user: req.user.id }).populate('booking').exec();
  res.json(payments);
});

// Generate UPI QR Code data
router.get('/payments/:id/upi-qr', async (req, res) => {
  const payment = await Payment.findById(req.params.id).exec();
  if (!payment || payment.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Payment not found' });
  }

  if (payment.method !== 'upi') {
    return res.status(400).json({ message: 'Not a UPI payment' });
  }

  // Generate UPI QR string (simplified)
  const upiString = `upi://pay?pa=skywings@upi&pn=SkyWings Airlines&am=${payment.amount}&cu=INR&tn=Flight Booking ${payment.transactionId}`;

  res.json({ qrData: upiString, amount: payment.amount, transactionId: payment.transactionId });
});

// Get my bookings
router.get('/bookings', async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id }).populate('flight').exec();
  res.json(bookings.map(b => ({
  ...b.toJSON(),
  id: b._id
})));
});

// Cancel booking
router.put('/bookings/:id/cancel', async (req, res) => {
  const booking = await Booking.findById(req.params.id).exec();
  if (!booking || booking.user.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Booking not found' });
  }
  if (booking.status === 'cancelled') {
    return res.status(400).json({ message: 'Booking already cancelled' });
  }
  booking.status = 'cancelled';
  booking.refundedAt = new Date();
  await booking.save();
  // Decrease booked seats
  const flight = await Flight.findById(booking.flight).exec();
  if (flight) {
    flight.bookedSeats = Math.max(0, flight.bookedSeats - 1);
    await flight.save();
  }
  res.json(booking);
});

// Update profile
router.put('/profile', async (req, res) => {
  const user = await User.findById(req.user.id).exec();
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  const { name, email } = req.body;
  if (name) user.name = name;
  if (email) {
    const existing = await User.findOne({ email: email.toLowerCase().trim(), _id: { $ne: user._id } }).exec();
    if (existing) {
      return res.status(409).json({ message: 'Email already in use' });
    }
    user.email = email.toLowerCase().trim();
  }
  await user.save();
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// Travel history (completed trips)
router.get('/travel-history', async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id, status: 'approved' }).populate({
    path: 'flight',
    match: { arrivalTime: { $lt: new Date() } }
  }).exec();
  res.json(bookings.filter(b => b.flight)); // Only completed
});

// Upcoming trips
router.get('/upcoming-trips', async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id, status: 'approved' }).populate({
    path: 'flight',
    match: { departureTime: { $gte: new Date() } }
  }).exec();
  res.json(bookings.filter(b => b.flight));
});

// Submit feedback
router.post('/feedback', async (req, res) => {
  const { subject, message, rating } = req.body;
  if (!subject || !message) {
    return res.status(400).json({ message: 'Subject and message are required' });
  }
  const feedback = await Feedback.create({
    user: req.user.id,
    subject,
    message,
    rating: rating ? Number(rating) : null
  });
  res.status(201).json(feedback);
});

// Get my feedback
router.get('/feedback', async (req, res) => {
  const feedbacks = await Feedback.find({ user: req.user.id }).exec();
  res.json(feedbacks);
});

// FAQs (static for now)
router.get('/faqs', async (req, res) => {
  const faqs = [
    { question: 'How to book a flight?', answer: 'Search for flights, select one, choose seat, and confirm booking.' },
    { question: 'How to cancel booking?', answer: 'Go to your bookings and click cancel.' },
    { question: 'Refund policy?', answer: 'Cancellations are refunded automatically.' }
  ];
  res.json(faqs);
});

// Helper function to detect card brand
function getCardBrand(cardNumber) {
  const number = cardNumber.replace(/\D/g, '');
  if (number.startsWith('4')) return 'Visa';
  if (number.startsWith('5') || number.startsWith('2')) return 'Mastercard';
  if (number.startsWith('3')) return 'American Express';
  if (number.startsWith('6')) return 'Discover';
  return 'Unknown';
}

module.exports = router;
