const API_BASE = 'http://localhost:5000/api';

// Global variables for payment flow
let currentBookingId = null;
let currentPaymentId = null;

// Utility functions
function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function clearToken() {
  localStorage.removeItem('token');
}

function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(url, {
    ...options,
    headers,
  }).then(res => res.json());
}

function showMessage(elementId, message, isError = true) {
  const el = document.getElementById(elementId);
  el.textContent = message;
  el.style.color = isError ? '#dc2626' : '#059669';
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleString();
}

// Auth functions
async function login(email, password) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (res.token) {
    setToken(res.token);
    window.location.href = 'dashboard.html';
  } else {
    throw new Error(res.message || 'Login failed');
  }
}

async function register(name, email, password) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  if (res.token) {
    setToken(res.token);
    window.location.href = 'dashboard.html';
  } else {
    throw new Error(res.message || 'Registration failed');
  }
}

async function logout() {
  clearToken();
  window.location.href = 'login.html';
}

async function getCurrentUser() {
  const res = await apiRequest('/auth/me');
  if (res.id) {
    return res;
  } else {
    throw new Error('Not authenticated');
  }
}

// Flight functions
async function searchFlights(origin, destination, date) {
  const params = new URLSearchParams();
  if (origin) params.append('origin', origin);
  if (destination) params.append('destination', destination);
  if (date) params.append('date', date);
  return apiRequest(`/passenger/flights/search?${params}`);
}

async function getAllFlights() {
  return apiRequest('/passenger/flights');
}

// Booking functions
async function bookFlight(flightId, seatNumber) {
  return apiRequest('/passenger/bookings', {
    method: 'POST',
    body: JSON.stringify({ flightId, seatNumber }),
  });
}

async function payBooking(bookingId) {
  return apiRequest(`/passenger/bookings/${bookingId}/pay`, {
    method: 'POST',
  });
}

// Payment functions
async function createPayment(bookingId, method, paymentDetails = {}) {
  const body = { bookingId, method, ...paymentDetails };
  return apiRequest('/passenger/payments', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

async function processPayment(paymentId) {
  return apiRequest(`/passenger/payments/${paymentId}/process`, {
    method: 'POST',
  });
}

async function getPayment(paymentId) {
  return apiRequest(`/passenger/payments/${paymentId}`);
}

async function getPayments() {
  return apiRequest('/passenger/payments');
}

async function getUPIQR(paymentId) {
  return apiRequest(`/passenger/payments/${paymentId}/upi-qr`);
}

async function getBookings() {
  return apiRequest('/passenger/bookings');
}

async function cancelBookingAPI(bookingId) {
  return apiRequest(`/passenger/bookings/${bookingId}/cancel`, {
    method: 'PUT',
  });
}

// Profile functions
async function updateProfile(name, email) {
  return apiRequest('/passenger/profile', {
    method: 'PUT',
    body: JSON.stringify({ name, email }),
  });
}

// History functions
async function getTravelHistory() {
  return apiRequest('/passenger/travel-history');
}

async function getUpcomingTrips() {
  return apiRequest('/passenger/upcoming-trips');
}

// Feedback functions
async function submitFeedback(subject, message, rating) {
  return apiRequest('/passenger/feedback', {
    method: 'POST',
    body: JSON.stringify({ subject, message, rating }),
  });
}

async function getFeedback() {
  return apiRequest('/passenger/feedback');
}

async function getFAQs() {
  return apiRequest('/passenger/faqs');
}

// UI functions
function renderFlights(flights) {
  const container = document.getElementById('flightsList');
  if (!flights || flights.length === 0) {
    container.innerHTML = '<p>No flights found.</p>';
    return;
  }
  container.innerHTML = flights.map(flight => `
    <div class="flight-card">
      <h3>${flight.flightNumber} - ${flight.origin} to ${flight.destination}</h3>
      <p>Departure: ${formatDate(flight.departureTime)}</p>
      <p>Arrival: ${formatDate(flight.arrivalTime)}</p>
      <p>Price: $${flight.price}</p>
      <p>Available Seats: ${flight.seats - flight.bookedSeats}</p>
      <p>Status: ${flight.status}</p>
      <button class="btn-primary" onclick="openBookingModal('${flight.id}')">Book Now</button>
    </div>
  `).join('');
}

function renderBookings(bookings) {
  const container = document.getElementById('bookingsList');

  if (!bookings || bookings.length === 0) {
    container.innerHTML = '<p>No bookings found.</p>';
    return;
  }

  container.innerHTML = bookings.map(booking => {
    const flight = booking.flight || {}; // ✅ SAFE

    return `
      <div class="booking-card">
        <h3>${flight.flightNumber || 'N/A'} - ${flight.origin || ''} to ${flight.destination || ''}</h3>
        <p>Seat: ${booking.seatNumber || 'Not assigned'}</p>
        <p>Status: ${booking.status}</p>
        <p>Amount: $${booking.amount}</p>
        <p>Booked: ${formatDate(booking.createdAt)}</p>

        ${booking.status === 'pending'
          ? `<button class="btn-primary" onclick="openPaymentModal('${booking.id}', ${booking.amount})">Pay Now</button>`
          : ''}

        ${booking.status === 'approved'
          ? `<button class="btn-secondary" onclick="downloadTicket('${booking.id}')">Download</button>
             <button class="btn-secondary" onclick="cancelBooking('${booking.id}')">Cancel</button>`
          : ''}
      </div>
    `;
  }).join('');
}

function renderHistory(history) {
  const container = document.getElementById('historyList');
  if (!history || history.length === 0) {
    container.innerHTML = '<p>No travel history.</p>';
    return;
  }
  container.innerHTML = history.map(booking => `
    <div class="booking-card">
      <h3>${booking.flight.flightNumber} - ${booking.flight.origin} to ${booking.flight.destination}</h3>
      <p>Seat: ${booking.seatNumber || 'Not assigned'}</p>
      <p>Amount: $${booking.amount}</p>
      <p>Travelled: ${formatDate(booking.flight.arrivalTime)}</p>
    </div>
  `).join('');
}

function renderFeedback(feedbacks) {
  const container = document.getElementById('feedbackList');
  if (!feedbacks || feedbacks.length === 0) {
    container.innerHTML = '<p>No feedback submitted.</p>';
    return;
  }
  container.innerHTML = feedbacks.map(fb => `
    <div class="card">
      <h4>${fb.subject}</h4>
      <p>${fb.message}</p>
      <p>Rating: ${fb.rating || 'N/A'}</p>
      <small>${formatDate(fb.createdAt)}</small>
    </div>
  `).join('');
}

function renderFAQs(faqs) {
  const container = document.getElementById('faqsList');
  if (!faqs || faqs.length === 0) {
    container.innerHTML = '<p>No FAQs available.</p>';
    return;
  }
  container.innerHTML = faqs.map(faq => `
    <div class="card">
      <h4>${faq.question}</h4>
      <p>${faq.answer}</p>
    </div>
  `).join('');
}

function renderPayments(payments) {
  const container = document.getElementById('paymentsList');
  if (!payments || payments.length === 0) {
    container.innerHTML = '<p>No payment history.</p>';
    return;
  }
  container.innerHTML = payments.map(payment => `
    <div class="card">
      <h4>Transaction: ${payment.transactionId}</h4>
      <p>Method: ${payment.method.toUpperCase()}</p>
      <p>Amount: $${payment.amount}</p>
      <p>Status: <span style="color: ${payment.status === 'completed' ? 'green' : payment.status === 'failed' ? 'red' : 'orange'}">${payment.status}</span></p>
      <p>Created: ${formatDate(payment.createdAt)}</p>
      ${payment.completedAt ? `<p>Completed: ${formatDate(payment.completedAt)}</p>` : ''}
    </div>
  `).join('');
}

function openBookingModal(flightId) {
  document.getElementById('bookingForm').flightId.value = flightId;
  document.getElementById('bookingModal').style.display = 'block';
}

function openPaymentModal(bookingId, amount) {
  currentBookingId = bookingId;
  document.getElementById('paymentAmount').textContent = `$${amount}`;
  document.getElementById('paymentModal').style.display = 'block';
  // Reset to UPI by default
  switchPaymentMethod('upi');
}

function closeBookingModal() {
  document.getElementById('bookingModal').style.display = 'none';
  document.getElementById('bookingForm').reset();
}

function closePaymentModal() {
  document.getElementById('paymentModal').style.display = 'none';
  currentPaymentId = null;
  currentBookingId = null;
}

// Payment handling functions
function switchPaymentMethod(method) {
  // Update active method button
  document.querySelectorAll('.payment-method').forEach(btn => {
    btn.classList.remove('active');
  });
  document.querySelector(`.payment-method[data-method="${method}"]`).classList.add('active');

  // Show corresponding form
  document.querySelectorAll('.payment-form').forEach(form => {
    form.classList.remove('active');
  });
  document.querySelector(`.payment-form[data-method="${method}"]`).classList.add('active');

  // Reset UPI display - always show UPI ID input for UPI method
  if (method === 'upi') {
    document.getElementById('upiQRContainer').style.display = 'none';
    document.getElementById('upiIdContainer').style.display = 'block';
    // Clear and reset UPI ID input
    document.getElementById('upiId').value = '';
    document.getElementById('upiId').placeholder = 'yourname@upi';
  }
}

function selectUPIApp(appType) {
  // Show UPI ID input for all options - will be used when Pay Now is clicked
  document.getElementById('upiIdContainer').style.display = 'block';
  document.getElementById('upiQRContainer').style.display = 'none';
  
  // Set a placeholder to indicate the selected app
  const upiIdInput = document.getElementById('upiId');
  if (appType === 'gpay') {
    upiIdInput.placeholder = 'yourname@googleplay';
  } else if (appType === 'phonepe') {
    upiIdInput.placeholder = 'yourname@ybl';
  } else if (appType === 'paytm') {
    upiIdInput.placeholder = 'yourname@paytm';
  } else {
    upiIdInput.placeholder = 'yourname@upi';
  }
}

async function generateUPIQR() {
  if (!currentPaymentId) return;

  try {
    const qrData = await getUPIQR(currentPaymentId);
    document.getElementById('upiAmount').textContent = `Amount: ₹${qrData.amount}`;
    // In a real app, you'd use a QR code library to generate the QR
    document.getElementById('upiQRCode').innerHTML = `
      <div style="padding: 20px;">
        <i class="fa-solid fa-qrcode" style="font-size: 60px; color: #2563eb;"></i>
        <p style="margin-top: 10px; font-size: 12px;">QR Code would be generated here</p>
        <p style="font-size: 10px; color: #6b7280;">UPI ID: skywings@upi</p>
      </div>
    `;
    document.getElementById('upiQRContainer').style.display = 'block';
    document.getElementById('upiIdContainer').style.display = 'none';
  } catch (err) {
    showMessage('paymentMessage', err.message);
  }
}

async function handlePayment() {
  if (!currentBookingId) {
    showMessage('paymentMessage', 'No booking selected. Please try again.');
    return;
  }

  const activeMethod = document.querySelector('.payment-method.active').dataset.method;
  let paymentDetails = {};

  try {
    // Validate and collect payment details based on method
    if (activeMethod === 'upi') {
      const upiId = document.getElementById('upiId').value.trim();
      if (!upiId) {
        showMessage('paymentMessage', 'Please enter your UPI ID (e.g., yourname@upi)');
        return;
      }
      paymentDetails.upiId = upiId;
    } else if (activeMethod === 'card') {
      const cardNumber = document.getElementById('cardNumber').value.replace(/\s/g, '');
      const cardExpiry = document.getElementById('cardExpiry').value;
      const cardCvv = document.getElementById('cardCvv').value;

      if (!cardNumber || !cardExpiry || !cardCvv) {
        showMessage('paymentMessage', 'Please fill all card details');
        return;
      }

      paymentDetails.cardNumber = cardNumber;
      paymentDetails.cardExpiry = cardExpiry;
      paymentDetails.cardCvv = cardCvv;
    } else if (activeMethod === 'netbanking') {
      const bank = document.getElementById('bankSelect').value;
      if (!bank) {
        showMessage('paymentMessage', 'Please select a bank');
        return;
      }
      paymentDetails.bank = bank;
    } else if (activeMethod === 'wallet') {
      const wallet = document.getElementById('walletSelect').value;
      if (!wallet) {
        showMessage('paymentMessage', 'Please select a wallet');
        return;
      }
      paymentDetails.wallet = wallet;
    }

    showMessage('paymentMessage', 'Processing payment...', false);

    const payment = await createPayment(currentBookingId, activeMethod, paymentDetails);
    currentPaymentId = payment.id;

    showMessage('paymentMessage', 'Payment initiated. Processing...', false);

    // Process payment
    await processPayment(currentPaymentId);

    // Poll for payment status
    pollPaymentStatus(currentPaymentId);

  } catch (err) {
    console.error('Payment error:', err);
    showMessage('paymentMessage', err.message || 'Payment failed. Please try again.');
  }
}

async function pollPaymentStatus(paymentId) {
  const checkStatus = async () => {
    try {
      const payment = await getPayment(paymentId);
      if (payment.status === 'completed') {
        showMessage('paymentMessage', 'Payment successful! Booking confirmed.', false);
        setTimeout(() => {
          closePaymentModal();
          getBookings().then(renderBookings);
          getAllFlights().then(renderFlights);
        }, 2000);
      } else if (payment.status === 'failed') {
        showMessage('paymentMessage', 'Payment failed. Please try again.');
      } else {
        // Still processing, check again
        setTimeout(checkStatus, 1000);
      }
    } catch (err) {
      showMessage('paymentMessage', err.message);
    }
  };

  setTimeout(checkStatus, 1000);
}

// Event listeners
// Login page
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(loginForm);
    const email = formData.get('email');
    const password = formData.get('password');
    try {
      await login(email, password);
    } catch (err) {
      showMessage('loginMessage', err.message);
    }
  });
}

  // Register page
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(registerForm);
      const name = formData.get('name');
      const email = formData.get('email');
      const password = formData.get('password');
      try {
        await register(name, email, password);
      } catch (err) {
        showMessage('registerMessage', err.message);
      }
    });
  }

  // Dashboard
  const userNameEl = document.getElementById('userName');
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }

  if (userNameEl) {
    getCurrentUser().then(user => {
      userNameEl.textContent = user.name;
    }).catch(() => {
      window.location.href = 'login.html';
    });
  }

  // Search form
  const searchForm = document.getElementById('searchForm');
  if (searchForm) {
    searchForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(searchForm);
      const origin = formData.get('origin');
      const destination = formData.get('destination');
      const date = formData.get('date');
      try {
        const flights = await searchFlights(origin, destination, date);
        renderFlights(flights);
      } catch (err) {
        showMessage('flightsList', err.message);
      }
    });
    // Load all flights initially
    getAllFlights().then(renderFlights);
  }

  // Bookings
  const bookingsList = document.getElementById('bookingsList');
  if (bookingsList) {
    getBookings().then(renderBookings);
  }

  // Payments
  const paymentsList = document.getElementById('paymentsList');
  if (paymentsList) {
    getPayments().then(renderPayments);
  }

  // Profile form
  const profileForm = document.getElementById('profileForm');
  if (profileForm) {
    getCurrentUser().then(user => {
      profileForm.name.value = user.name;
      profileForm.email.value = user.email;
    });
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(profileForm);
      const name = formData.get('name');
      const email = formData.get('email');
      try {
        await updateProfile(name, email);
        showMessage('profileMessage', 'Profile updated successfully', false);
      } catch (err) {
        showMessage('profileMessage', err.message);
      }
    });
  }

  // History
  const historyList = document.getElementById('historyList');
  if (historyList) {
    getTravelHistory().then(renderHistory);
  }

  // Feedback
  const feedbackForm = document.getElementById('feedbackForm');
  if (feedbackForm) {
    feedbackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(feedbackForm);
      const subject = formData.get('subject');
      const message = formData.get('message');
      const rating = formData.get('rating');
      try {
        await submitFeedback(subject, message, rating);
        showMessage('feedbackMessage', 'Feedback submitted successfully', false);
        feedbackForm.reset();
        getFeedback().then(renderFeedback);
      } catch (err) {
        showMessage('feedbackMessage', err.message);
      }
    });
    getFeedback().then(renderFeedback);
  }

  // FAQs
  const faqsList = document.getElementById('faqsList');
  if (faqsList) {
    getFAQs().then(renderFAQs);
  }

  // Booking modal
  const bookingModal = document.getElementById('bookingModal');
  if (bookingModal) {
    const closeBtn = bookingModal.querySelector('.close');
    closeBtn.addEventListener('click', closeBookingModal);
    window.addEventListener('click', (e) => {
      if (e.target === bookingModal) closeBookingModal();
    });
    const bookingForm = document.getElementById('bookingForm');
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(bookingForm);
      const flightId = formData.get('flightId');
      const seatNumber = formData.get('seatNumber');
      try {
        const booking = await bookFlight(flightId, seatNumber);
        showMessage('bookingMessage', 'Booking created! Proceeding to payment...', false);
        closeBookingModal();
        setTimeout(() => {
          openPaymentModal(booking.id, booking.amount);
        }, 1000);
      } catch (err) {
        showMessage('bookingMessage', err.message);
      }
    });
  }

  // Payment modal
  const paymentModal = document.getElementById('paymentModal');
  if (paymentModal) {
    const closeBtn = paymentModal.querySelector('.close');
    closeBtn.addEventListener('click', closePaymentModal);
    window.addEventListener('click', (e) => {
      if (e.target === paymentModal) closePaymentModal();
    });

    // Payment method switching
    const paymentMethods = document.querySelectorAll('.payment-method');
    paymentMethods.forEach(method => {
      method.addEventListener('click', () => {
        const methodType = method.dataset.method;
        switchPaymentMethod(methodType);
      });
    });

    // UPI app selection
    const upiApps = document.querySelectorAll('.upi-app');
    upiApps.forEach(app => {
      app.addEventListener('click', () => {
        const appType = app.dataset.app;
        selectUPIApp(appType);
      });
    });

    // Pay button
    const payButton = document.getElementById('payButton');
    payButton.addEventListener('click', handlePayment);

    // Card number formatting
    const cardNumberInput = document.getElementById('cardNumber');
    if (cardNumberInput) {
      cardNumberInput.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\s/g, '');
        value = value.replace(/\D/g, '');
        value = value.replace(/(\d{4})(?=\d)/g, '$1 ');
        e.target.value = value;
      });
    }

    // Expiry date formatting
    const cardExpiryInput = document.getElementById('cardExpiry');
    if (cardExpiryInput) {
      cardExpiryInput.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length >= 2) {
          value = value.slice(0, 2) + '/' + value.slice(2, 4);
        }
        e.target.value = value;
      });
    }
  }

  // Sidebar navigation
  const sidebarLinks = document.querySelectorAll('.sidebar a');
  sidebarLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.getAttribute('href').substring(1);
      document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
      document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
      document.getElementById(target).classList.add('active');
      link.classList.add('active');
    });
  });


// Global functions for onclick
window.openBookingModal = openBookingModal;
window.cancelBooking = async (id) => {
  if (confirm('Are you sure you want to cancel this booking?')) {
    try {
      await cancelBookingAPI(id); // ✅ FIXED
      getBookings().then(renderBookings);
    } catch (err) {
      alert(err.message);
    }
  }
};
window.payBooking = async (id) => {
  if (confirm('Simulate payment?')) {
    try {
      await payBooking(id);
      getBookings().then(renderBookings);
    } catch (err) {
      alert(err.message);
    }
  }
};
window.downloadTicket = (bookingId) => {
  // Simple e-ticket generation
  const ticketHTML = `
    <html>
    <head><title>E-Ticket</title></head>
    <body>
    <h1>SkyWings Airlines E-Ticket</h1>
    <p>Booking ID: ${bookingId}</p>
    <p>Thank you for flying with us!</p>
    </body>
    </html>
  `;
  const blob = new Blob([ticketHTML], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `e-ticket-${bookingId}.html`;
  a.click();
  URL.revokeObjectURL(url);
};