const API_KEY = ADD_YOUR_OWN_API_KEY_HERE;
const API_BASE = 'https://newsdata.io/api/1';

// DOM Elements
const newsContainer = document.getElementById('newsContainer');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const categoryButtons = document.querySelectorAll('.category-btn');

// State
let currentCategory = 'general';
let currentPage = 1;
const pageSize = 20;
const FAVORITES_KEY = 'news_favorites';

// Favorites Management
function getFavorites() {
    const stored = localStorage.getItem(FAVORITES_KEY);
    return stored ? JSON.parse(stored) : [];
}

function saveFavorites(favorites) {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

function addFavorite(article) {
    const favorites = getFavorites();
    const exists = favorites.some(fav => fav.link === article.link);
    if (!exists) {
        favorites.push(article);
        saveFavorites(favorites);
        updateFavoriteButtons();
    }
}

function removeFavorite(articleLink) {
    const favorites = getFavorites();
    const updated = favorites.filter(fav => fav.link !== articleLink);
    saveFavorites(updated);
    updateFavoriteButtons();
}

function isFavorite(articleLink) {
    const favorites = getFavorites();
    return favorites.some(fav => fav.link === articleLink);
}

function updateFavoriteButtons() {
    document.querySelectorAll('.favorite-btn').forEach(btn => {
        const link = btn.dataset.link;
        if (isFavorite(link)) {
            btn.classList.add('active');
            btn.textContent = '❤️';
        } else {
            btn.classList.remove('active');
            btn.textContent = '🤍';
        }
    });
}

// Event Listeners
searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});

categoryButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        categoryButtons.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentCategory = e.target.dataset.category;
        currentPage = 1;
        fetchNews();
    });
});

// Fetch News
async function fetchNews(query = '') {
    try {
        showLoading(true);
        hideError();

        // Map categories to Newsdata.io format
        const categoryMap = {
            'general': 'top',
            'business': 'business',
            'technology': 'technology',
            'sports': 'sports',
            'health': 'health',
            'entertainment': 'entertainment'
        };

        let url;
        if (query) {
            url = `${API_BASE}/news?q=${encodeURIComponent(query)}&country=us&language=en&apikey=${API_KEY}`;
        } else {
            const category = categoryMap[currentCategory] || 'top';
            url = `${API_BASE}/news?category=${category}&country=us&language=en&apikey=${API_KEY}`;
        }

        const response = await fetch(url);
        
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Invalid API key. Please add your NEWSDATA_API_KEY to the environment variables.');
            }
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();

        if (data.status === 'error') {
            throw new Error(data.message || 'Failed to fetch news');
        }

        if (data.results && data.results.length > 0) {
            displayNews(data.results);
        } else {
            showError('No articles found. Try a different search or category.');
            newsContainer.innerHTML = '';
        }

        showLoading(false);
    } catch (error) {
        console.error('Error fetching news:', error);
        showLoading(false);
        showError(error.message);
    }
}

// Display News
function displayNews(articles) {
    newsContainer.innerHTML = '';

    articles.forEach(article => {
        const card = createNewsCard(article);
        newsContainer.appendChild(card);
    });
}

// Create News Card
function createNewsCard(article) {
    const card = document.createElement('div');
    card.className = 'news-card';

    const imageUrl = article.image_url || null;
    const source = article.source_id || 'News Source';
    const title = article.title || 'No title';
    const description = article.description || 'No description available';
    const url = article.link;
    const publishedDate = formatDate(article.pubDate);
    const isFav = isFavorite(url);

    const imageHTML = imageUrl 
        ? `<img src="${imageUrl}" alt="${title}" class="news-image" onerror="this.replaceWith(document.createElement('div')).className='news-image placeholder'; this.textContent='📷';">`
        : `<div class="news-image placeholder">📷</div>`;

    card.innerHTML = `
        ${imageHTML}
        <div class="news-content">
            <div class="news-source">${source}</div>
            <h2 class="news-title">${title}</h2>
            <p class="news-description">${description}</p>
            <div class="news-footer">
                <span class="news-date">${publishedDate}</span>
                <div style="display: flex; gap: 0.5rem; align-items: center;">
                    <a href="${url}" target="_blank" rel="noopener noreferrer" class="read-more">Read More</a>
                    <button class="favorite-btn ${isFav ? 'active' : ''}" data-link="${url}" onclick="handleFavoriteClick(this)">
                        ${isFav ? '❤️' : '🤍'}
                    </button>
                </div>
            </div>
        </div>
    `;

    return card;
}

// Handle Favorite Button Click
function handleFavoriteClick(btn) {
    const link = btn.dataset.link;
    if (isFavorite(link)) {
        removeFavorite(link);
    } else {
        // Find the article data from the displayed articles
        const articles = document.querySelectorAll('.news-card');
        for (let article of articles) {
            const readMoreLink = article.querySelector('.read-more');
            if (readMoreLink && readMoreLink.href.includes(link)) {
                const source = article.querySelector('.news-source').textContent;
                const title = article.querySelector('.news-title').textContent;
                const description = article.querySelector('.news-description').textContent;
                const image = article.querySelector('.news-image');
                const imageUrl = image.tagName === 'IMG' ? image.src : null;

                addFavorite({
                    link,
                    source_id: source,
                    title,
                    description,
                    image_url: imageUrl,
                    pubDate: new Date().toISOString()
                });
                break;
            }
        }
    }
}

// Format Date
function formatDate(dateString) {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
    } else {
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
}

// Handle Search
function handleSearch() {
    const query = searchInput.value.trim();
    if (query.length > 0) {
        currentPage = 1;
        categoryButtons.forEach(b => b.classList.remove('active'));
        fetchNews(query);
    }
}

// UI Helpers
function showLoading(show) {
    loadingEl.style.display = show ? 'block' : 'none';
}

function showError(message) {
    errorEl.textContent = message;
    errorEl.classList.add('show');
}

function hideError() {
    errorEl.classList.remove('show');
}

// Initialize
window.addEventListener('load', () => {
    if (API_KEY === 'demo') {
        showError('⚠️ Newsdata.io API key not configured. Please add NEWSDATA_API_KEY environment variable. Get a free key at https://newsdata.io');
    } else {
        fetchNews();
    }
});
