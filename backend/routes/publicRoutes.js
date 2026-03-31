const express = require('express');
const Flight = require('../models/flight');
const Booking = require('../models/booking');
const Feedback = require('../models/feedback');

const router = express.Router();

// Public routes - no authentication required

// Get popular destinations based on booking data
router.get('/popular-destinations', async (req, res) => {
  try {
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
      { $limit: 4 }, // Limit to 4 popular destinations
    ]);

    const destinations = popularRoutesAgg.map((item) => item._id.destination);
    res.json(destinations);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching popular destinations' });
  }
});

// Get testimonials from passenger feedback
router.get('/testimonials', async (req, res) => {
  try {
    const feedbacks = await Feedback.find()
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(3) // Limit to 3 testimonials
      .exec();

    const testimonials = feedbacks.map((f) => ({
      message: f.message,
      rating: f.rating,
      userName: f.user ? f.user.name : 'Anonymous',
    }));

    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching testimonials' });
  }
});

module.exports = router;