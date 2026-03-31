const API_BASE = 'http://localhost:5000/api';

// Utility function to fetch data
async function fetchData(endpoint) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`);
    if (!response.ok) throw new Error('Network response was not ok');
    return await response.json();
  } catch (error) {
    console.error('Error fetching data:', error);
    return [];
  }
}

// Function to render popular destinations
function renderDestinations(destinations) {
  const container = document.querySelector('.dest-container');
  if (!container) return;

  container.innerHTML = ''; // Clear existing

  destinations.forEach(city => {
    const card = document.createElement('div');
    card.className = 'dest-card';

    // Assume image name is lowercase city name + .jpg
    const imageName = city.toLowerCase().replace(/\s+/g, '') + '.jpg';
    const imagePath = `images/${imageName}`;

    card.innerHTML = `
      <img src="${imagePath}" alt="${city}" onerror="this.src='images/placeholder.jpg'">
      <h3>${city}</h3>
      <p>Popular Destination</p>
    `;

    container.appendChild(card);
  });
}

// Function to render testimonials
function renderTestimonials(testimonials) {
  const container = document.querySelector('.test-container');
  if (!container) return;

  container.innerHTML = ''; // Clear existing

  testimonials.forEach(testimonial => {
    const card = document.createElement('div');
    card.className = 'test-card';

    // Generate stars based on rating
    const stars = '⭐'.repeat(testimonial.rating || 5);

    card.innerHTML = `
      <p>${stars}</p>
      <p>"${testimonial.message}"</p>
      <h4>${testimonial.userName}</h4>
      <span>Passenger</span>
    `;

    container.appendChild(card);
  });
}

// Load dynamic content when page loads
document.addEventListener('DOMContentLoaded', async () => {
  console.log("SkyWings Airlines Loaded");

  // Load popular destinations
  const destinations = await fetchData('/public/popular-destinations');
  renderDestinations(destinations);

  // Load testimonials
  const testimonials = await fetchData('/public/testimonials');
  renderTestimonials(testimonials);
});