const API_BASE = 'http://localhost:5000/api';
const STORAGE_KEY = 'skywings_admin_token';

function getToken() {
  return localStorage.getItem(STORAGE_KEY);
}

function setToken(token) {
  if (token) localStorage.setItem(STORAGE_KEY, token);
  else localStorage.removeItem(STORAGE_KEY);
}

async function apiFetch(path, options = {}) {
  const headers = options.headers || {};
  headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body.message || res.statusText;
    throw new Error(message);
  }
  return res.json();
}

function showMessage(el, message, isError = true) {
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? '#dc2626' : '#16a34a';
  setTimeout(() => {
    el.textContent = '';
  }, 4000);
}

// --- Login ---
export function initLogin() {
  const form = document.getElementById('loginForm');
  const messageEl = document.getElementById('loginMessage');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const email = formData.get('email');
    const password = formData.get('password');

    try {
      const { token } = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(token);
      window.location.href = 'dashboard.html';
    } catch (err) {
      showMessage(messageEl, err.message || 'Login failed');
    }
  });
}

// --- Dashboard ---
export function initDashboard() {
  const logoutButton = document.getElementById('logoutButton');
  const adminName = document.getElementById('adminName');

  async function requireAuth() {
    try {
      const me = await apiFetch('/auth/me');
      adminName.textContent = me.name;
    } catch (err) {
      setToken(null);
      window.location.href = 'login.html';
    }
  }

  requireAuth();

  logoutButton.addEventListener('click', () => {
    setToken(null);
    window.location.href = 'login.html';
  });

  const tabs = Array.from(document.querySelectorAll('.tab-btn'));
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab').forEach((section) => {
        section.hidden = section.id !== btn.dataset.tab;
      });
      // load data for tab
      if (btn.dataset.tab === 'flights') loadFlights();
      if (btn.dataset.tab === 'aircraft') loadAircraft();
      if (btn.dataset.tab === 'users') loadUsers();
      if (btn.dataset.tab === 'bookings') loadBookings();
      if (btn.dataset.tab === 'crew') loadCrew();
      if (btn.dataset.tab === 'reports') loadReports();
    });
  });

  // Load flights by default
  loadFlights();
  setupFlightForm();
  setupAircraftForm();
  setupCrewForm();
}

// --- Flights ---
function setupFlightForm() {
  const form = document.getElementById('flightForm');
  const messageEl = document.getElementById('flightMessage');
  const resetBtn = document.getElementById('resetFlight');

  resetBtn.addEventListener('click', () => {
    form.reset();
    form.querySelector('[name=id]').value = '';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const id = data.id;
    const payload = {
      flightNumber: data.flightNumber,
      origin: data.origin,
      destination: data.destination,
      departureTime: data.departureTime || null,
      arrivalTime: data.arrivalTime || null,
      price: data.price || 0,
      seats: data.seats || 0,
    };

    try {
      if (id) {
        await apiFetch(`/admin/flights/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showMessage(messageEl, 'Flight updated', false);
      } else {
        await apiFetch('/admin/flights', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showMessage(messageEl, 'Flight created', false);
      }
      form.reset();
      loadFlights();
    } catch (err) {
      showMessage(messageEl, err.message);
    }
  });
}

async function loadFlights() {
  const tableBody = document.querySelector('#flightsTable tbody');
  tableBody.innerHTML = '<tr><td colspan="5">Loading…</td></tr>';
  try {
    const flights = await apiFetch('/admin/flights');
    if (!flights.length) {
      tableBody.innerHTML = '<tr><td colspan="5">No flights available</td></tr>';
      return;
    }

    tableBody.innerHTML = '';
    flights.forEach((flight) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${flight.flightNumber}</td>
        <td>${flight.origin} → ${flight.destination}</td>
        <td>${flight.departureTime || '-'}<br><small>${flight.arrivalTime || ''}</small></td>
        <td>${flight.status || '-'}</td>
        <td>
          <button data-action="edit" data-id="${flight.id}" class="btn-secondary">Edit</button>
          <button data-action="delete" data-id="${flight.id}" class="btn-secondary">Delete</button>
          <button data-action="status" data-id="${flight.id}" class="btn-secondary">Toggle Status</button>
        </td>
      `;

      row.querySelector('[data-action="edit"]').addEventListener('click', () => {
        const form = document.getElementById('flightForm');
        form.querySelector('[name=id]').value = flight.id;
        form.querySelector('[name=flightNumber]').value = flight.flightNumber;
        form.querySelector('[name=origin]').value = flight.origin;
        form.querySelector('[name=destination]').value = flight.destination;
        form.querySelector('[name=departureTime]').value = flight.departureTime || '';
        form.querySelector('[name=arrivalTime]').value = flight.arrivalTime || '';
        form.querySelector('[name=price]').value = flight.price || '';
        form.querySelector('[name=seats]').value = flight.seats || '';
      });

      row.querySelector('[data-action="delete"]').addEventListener('click', async () => {
        if (!confirm('Delete this flight?')) return;
        await apiFetch(`/admin/flights/${flight.id}`, { method: 'DELETE' });
        loadFlights();
      });

      row.querySelector('[data-action="status"]').addEventListener('click', async () => {
        const next = flight.status === 'delayed' ? 'on-time' : 'delayed';
        await apiFetch(`/admin/flights/${flight.id}/status`, {
          method: 'POST',
          body: JSON.stringify({ status: next }),
        });
        loadFlights();
      });

      tableBody.appendChild(row);
    });
  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="5">${err.message}</td></tr>`;
  }
}

// --- Aircraft ---
function setupAircraftForm() {
  const form = document.getElementById('aircraftForm');
  const messageEl = document.getElementById('aircraftMessage');
  const resetBtn = document.getElementById('resetAircraft');

  resetBtn.addEventListener('click', () => {
    form.reset();
    form.querySelector('[name=id]').value = '';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const id = data.id;
    const payload = {
      model: data.model,
      registration: data.registration,
      capacity: data.capacity || 0,
    };

    try {
      if (id) {
        await apiFetch(`/admin/aircraft/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showMessage(messageEl, 'Aircraft updated', false);
      } else {
        await apiFetch('/admin/aircraft', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showMessage(messageEl, 'Aircraft created', false);
      }
      form.reset();
      loadAircraft();
    } catch (err) {
      showMessage(messageEl, err.message);
    }
  });
}

async function loadAircraft() {
  const tbody = document.querySelector('#aircraftTable tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading…</td></tr>';
  try {
    const aircraft = await apiFetch('/admin/aircraft');
    if (!aircraft.length) {
      tbody.innerHTML = '<tr><td colspan="5">No aircraft added yet</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    aircraft.forEach((item) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${item.model}</td>
        <td>${item.registration}</td>
        <td>${item.capacity}</td>
        <td>${item.available ? 'Yes' : 'No'}</td>
        <td>
          <button data-action="edit" data-id="${item.id}" class="btn-secondary">Edit</button>
        </td>
      `;

      row.querySelector('[data-action="edit"]').addEventListener('click', () => {
        const form = document.getElementById('aircraftForm');
        form.querySelector('[name=id]').value = item.id;
        form.querySelector('[name=model]').value = item.model;
        form.querySelector('[name=registration]').value = item.registration;
        form.querySelector('[name=capacity]').value = item.capacity;
      });

      tbody.appendChild(row);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5">${err.message}</td></tr>`;
  }
}

// --- Users ---
async function loadUsers() {
  const tbody = document.querySelector('#usersTable tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading…</td></tr>';
  try {
    const users = await apiFetch('/admin/users');
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="5">No users found</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    users.forEach((user) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${user.name}</td>
        <td>${user.email}</td>
        <td>${user.role}</td>
        <td>${user.blocked ? 'Yes' : 'No'}</td>
        <td>
          <button data-action="toggle" data-id="${user.id}" class="btn-secondary">
            ${user.blocked ? 'Unblock' : 'Block'}
          </button>
          <button data-action="role" data-id="${user.id}" class="btn-secondary">Change Role</button>
        </td>
      `;

      row.querySelector('[data-action="toggle"]').addEventListener('click', async () => {
        const blocked = !user.blocked;
        await apiFetch(`/admin/users/${user.id}`, {
          method: 'PUT',
          body: JSON.stringify({ blocked }),
        });
        loadUsers();
      });

      row.querySelector('[data-action="role"]').addEventListener('click', async () => {
        const role = prompt('Enter role (admin / pilot / crew / passenger):', user.role);
        if (!role) return;
        await apiFetch(`/admin/users/${user.id}`, {
          method: 'PUT',
          body: JSON.stringify({ role }),
        });
        loadUsers();
      });

      tbody.appendChild(row);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5">${err.message}</td></tr>`;
  }
}

// --- Bookings ---
async function loadBookings() {
  const tbody = document.querySelector('#bookingsTable tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading…</td></tr>';
  try {
    const bookings = await apiFetch('/admin/bookings');
    if (!bookings.length) {
      tbody.innerHTML = '<tr><td colspan="5">No bookings yet</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    bookings.forEach((b) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${b.userName || b.userId}</td>
        <td>${b.flightNumber || b.flightId}</td>
        <td>${b.status}</td>
        <td>${b.amount || 0}</td>
        <td>
          <button data-action="approve" data-id="${b.id}" class="btn-secondary">Approve</button>
          <button data-action="cancel" data-id="${b.id}" class="btn-secondary">Cancel</button>
          <button data-action="refund" data-id="${b.id}" class="btn-secondary">Refund</button>
        </td>
      `;

      row.querySelector('[data-action="approve"]').addEventListener('click', async () => {
        await apiFetch(`/admin/bookings/${b.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'approved' }),
        });
        loadBookings();
      });
      row.querySelector('[data-action="cancel"]').addEventListener('click', async () => {
        await apiFetch(`/admin/bookings/${b.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'cancelled' }),
        });
        loadBookings();
      });
      row.querySelector('[data-action="refund"]').addEventListener('click', async () => {
        await apiFetch(`/admin/bookings/${b.id}/refund`, { method: 'POST' });
        loadBookings();
      });

      tbody.appendChild(row);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5">${err.message}</td></tr>`;
  }
}

// --- Crew ---
function setupCrewForm() {
  const form = document.getElementById('crewForm');
  const messageEl = document.getElementById('crewMessage');
  const resetBtn = document.getElementById('resetCrew');

  resetBtn.addEventListener('click', () => {
    form.reset();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const crewIds = data.crewIds ? data.crewIds.split(',').map((s) => s.trim()).filter(Boolean) : [];

    try {
      await apiFetch('/admin/crew/assign', {
        method: 'POST',
        body: JSON.stringify({
          flightId: data.flightId,
          pilotId: data.pilotId,
          crewIds,
        }),
      });
      showMessage(messageEl, 'Crew assigned', false);
      form.reset();
      loadCrew();
    } catch (err) {
      showMessage(messageEl, err.message);
    }
  });
}

async function loadCrew() {
  const tbody = document.querySelector('#crewTable tbody');
  tbody.innerHTML = '<tr><td colspan="4">Loading…</td></tr>';
  try {
    const items = await apiFetch('/admin/crew');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="4">No assignments yet</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    items.forEach((item) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${item.flightNumber || item.flightId}</td>
        <td>${item.pilotName || item.pilotId}</td>
        <td>${(item.crewNames || []).join(', ')}</td>
        <td>${new Date(item.assignedAt).toLocaleString()}</td>
      `;
      tbody.appendChild(row);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4">${err.message}</td></tr>`;
  }
}

// --- Reports ---
async function loadReports() {
  try {
    const rep = await apiFetch('/admin/reports');
    document.getElementById('reportFlights').textContent = rep.totalFlights;
    document.getElementById('reportBookings').textContent = rep.totalBookings;
    document.getElementById('reportRevenue').textContent = `$${rep.totalRevenue.toFixed(2)}`;
    document.getElementById('reportOccupancy').textContent = `${rep.occupancyRate}%`;

    const list = document.getElementById('reportRoutes');
    list.innerHTML = '';
    rep.popularRoutes.forEach((r) => {
      const li = document.createElement('li');
      li.textContent = `${r.route} — ${r.bookings} bookings`;
      list.appendChild(li);
    });
  } catch (err) {
    console.error('Failed to load reports', err);
  }
}

// Auto-init
if (window.location.pathname.endsWith('login.html')) {
  initLogin();
} else if (window.location.pathname.endsWith('dashboard.html')) {
  initDashboard();
}
