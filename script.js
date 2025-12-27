/**
 * Nourish App Logic
 */

const app = {
    // State
    state: {
        currentView: 'landing',
        userLocation: null, // {lat, lng}
        donations: []
    },

    // Navigation
    setView(viewName) {
        // 1. Handle Active View Class (Fade)
        const current = document.querySelector('.view.active');
        if (current && current.id === `view-${viewName}`) return; // Same view

        if (current) {
            current.classList.remove('active');
        }

        const target = document.getElementById(`view-${viewName}`);
        target.classList.add('active');

        this.state.currentView = viewName;

        // 2. Handle Bottom Nav State
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.target === viewName) {
                item.classList.add('active');
            }
        });

        // 3. Specific Logic
        if (viewName === 'feed') {
            this.renderFeedWithSkeleton();
        }
        if (viewName === 'profile') {
            this.updateProfileStats();
        }

        window.scrollTo(0, 0);
    },

    toggleTheme() {
        const body = document.body;
        if (body.getAttribute('data-theme') === 'dark') {
            body.removeAttribute('data-theme');
        } else {
            body.setAttribute('data-theme', 'dark');
        }
    },

    init() {
        // Try getting location immediately
        this.getUserLocation();
        this.setupObserver();
        this.addAnimationClasses();
        this.initFloatingEmojis();
    },

    initFloatingEmojis() {
        const emojis = ['🍎', '🍞', '🥕', '🍕', '🥦', '🍓', '🥪', '🥗', '🍩', '🥑'];
        const container = document.getElementById('floating-container');

        if (!container) return;

        // Create a new emoji every 2 seconds
        setInterval(() => {
            const el = document.createElement('div');
            el.className = 'float-emoji';
            el.innerText = emojis[Math.floor(Math.random() * emojis.length)];

            // Randomize position and size
            el.style.left = Math.random() * 95 + '%';
            el.style.fontSize = (Math.random() * 1.5 + 1) + 'rem';
            el.style.animationDuration = (Math.random() * 10 + 10) + 's'; // 10-20s duration

            container.appendChild(el);

            // Cleanup
            setTimeout(() => el.remove(), 20000);
        }, 2000);
    },

    // Data Fetching
    async fetchDonations() {
        if (!this.state.userLocation) return;

        try {
            const { lat, lng } = this.state.userLocation;
            // Fetch from our new backend
            const response = await fetch(`/api/donations?lat=${lat}&lng=${lng}`);
            const data = await response.json();

            this.state.donations = data;
        } catch (error) {
            console.error("Failed to fetch donations:", error);
            // Fallback empty if fail
            this.state.donations = [];
        }
    },

    // Geolocation
    getUserLocation() {
        const statusEl = document.getElementById('user-location-display');
        const inputEl = document.getElementById('location-text');

        if (!navigator.geolocation) {
            if (statusEl) statusEl.innerText = "Location not supported";
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                this.state.userLocation = { lat: latitude, lng: longitude };

                if (statusEl) statusEl.innerText = "Location detected";
                if (inputEl) inputEl.value = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

                await this.fetchDonations();
                if (this.state.currentView === 'feed') this.renderFeed();
            },
            async (error) => {
                console.warn("Location access denied or failed", error);
                if (statusEl) statusEl.innerText = "Using default location (NYC)";
                this.state.userLocation = { lat: 40.7128, lng: -74.0060 };
                await this.fetchDonations();
                if (this.state.currentView === 'feed') this.renderFeed();
            }
        );
    },

    refreshLocation() {
        document.getElementById('location-text').value = "Locating...";
        this.getUserLocation();
    },

    async submitDonation(e) {
        e.preventDefault();
        const foodName = document.getElementById('food-name').value;
        const foodDesc = document.getElementById('food-desc').value;

        // Collect Tags
        const checkedTags = Array.from(document.querySelectorAll('input[name="tags"]:checked')).map(cb => cb.value);

        let type = 'all';
        if (checkedTags.includes('veg')) type = 'veg';
        else if (checkedTags.includes('hot')) type = 'hot';
        else if (checkedTags.includes('meats')) type = 'meats';
        else if (checkedTags.includes('fruits')) type = 'fruits';

        // Append tags to description for visibility
        const finalDesc = foodDesc + (checkedTags.length ? ` (Tags: ${checkedTags.join(', ')})` : '');

        const lat = this.state.userLocation ? this.state.userLocation.lat : 0;
        const lng = this.state.userLocation ? this.state.userLocation.lng : 0;

        const newDonation = {
            food: foodName,
            desc: finalDesc || 'No description',
            lat: lat,
            lng: lng,
            donor: 'You',
            time: 'Just now',
            icon: 'fa-heart',
            type: type
        };

        try {
            const res = await fetch('/api/donate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newDonation)
            });

            if (res.ok) {
                await this.fetchDonations();
                const modal = document.getElementById('success-modal');
                modal.classList.add('show');
                e.target.reset();

                // Update profile stats locally for instant feedback
                const pMeals = document.getElementById('p-meals');
                if (pMeals) pMeals.innerText = parseInt(pMeals.innerText) + 1;

            } else {
                alert("Error posting donation");
            }
        } catch (err) {
            console.error(err);
            alert("Network error");
        }
    },

    closeModal() {
        document.getElementById('success-modal').classList.remove('show');
        this.setView('feed'); // Go to feed to see it
    },

    // Chat Feature
    openChat(donorName) {
        const modal = document.getElementById('chat-modal');
        modal.classList.add('show');
        const msgs = document.getElementById('chat-messages');
        msgs.innerHTML = `<div class="msg received">Hi! I'm interested in the food posted by ${donorName}. Is it still available?</div>`;
    },

    closeChat() {
        document.getElementById('chat-modal').classList.remove('show');
    },

    sendTestMessage() {
        const input = document.getElementById('chat-input');
        const txt = input.value;
        if (!txt) return;

        const msgs = document.getElementById('chat-messages');
        msgs.innerHTML += `<div class="msg sent">${txt}</div>`;
        input.value = '';

        // Fake reply
        setTimeout(() => {
            msgs.innerHTML += `<div class="msg received">Great! Let's meet at the location.</div>`;
            msgs.scrollTop = msgs.scrollHeight; // Auto scroll
        }, 1500);
    },

    // Profile Logic
    updateProfileStats() {
        // In a real app, fetch from API. Here we just count 'You' donations
        const myCount = this.state.donations.filter(d => d.donor === 'You').length;
        const el = document.getElementById('p-meals');
        if (el) el.innerText = myCount;
    },

    // UI Animations
    setupObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });

        this.observeElements(observer);
        this.observer = observer;
    },

    observeElements(observer) {
        document.querySelectorAll('.reveal-on-scroll').forEach(el => observer.observe(el));
    },

    addAnimationClasses() {
        const hero = document.querySelector('.hero');
        if (hero) {
            hero.querySelector('h1')?.classList.add('animate-enter', 'stagger-1');
            hero.querySelector('p')?.classList.add('animate-enter', 'stagger-2');
            hero.querySelector('.hero-actions')?.classList.add('animate-enter', 'stagger-3');
        }
        const stats = document.querySelector('.stats-preview');
        stats?.classList.add('reveal-on-scroll');
    },

    filterFeed(type) {
        document.querySelectorAll('.pill').forEach(btn => btn.classList.remove('active'));
        const buttons = document.querySelectorAll('.pill');
        for (let btn of buttons) {
            if (btn.innerText.toLowerCase().includes(type) || (type === 'all' && btn.innerText === 'All')) {
                btn.classList.add('active');
            }
        }
        this.renderFeedWithSkeleton(type);
    },

    renderFeedWithSkeleton(filterType = 'all') {
        const container = document.getElementById('donations-list');
        container.innerHTML = '';
        for (let i = 0; i < 3; i++) container.innerHTML += this.getSkeletonHTML();

        this.fetchDonations().then(() => {
            setTimeout(() => {
                this.renderFeed(filterType);
            }, 500);
        });
    },

    getSkeletonHTML() {
        return `
            <div class="skeleton-card glass">
                <div class="skeleton-box sk-img"></div>
                <div class="sk-content">
                    <div class="skeleton-box sk-line-2"></div>
                    <div class="skeleton-box sk-line-1"></div>
                    <div class="skeleton-box sk-line-3"></div>
                </div>
            </div>
        `;
    },

    renderFeed(filterType = 'all') {
        const container = document.getElementById('donations-list');
        container.innerHTML = '';

        const data = this.state.donations.filter(item => {
            if (filterType === 'all') return true;
            return item.type === filterType || item.type === 'all';
        });

        data.sort((a, b) => a.distance - b.distance);

        if (data.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:2rem; color:var(--text-muted);">No donations found nearby.<br><br><small>Be the first to donate!</small></p>';
            return;
        }

        data.forEach((item, index) => {
            const card = document.createElement('div');
            card.className = `donation-card glass animate-enter`;
            card.style.animationDelay = `${index * 0.1}s`;

            const icon = item.icon || 'fa-utensils';
            const distDisplay = item.distance ? `${item.distance.toFixed(1)} km` : 'Nearby';

            card.innerHTML = `
                <div class="card-img-placeholder">
                    <i class="fa-solid ${icon}"></i>
                </div>
                <div class="card-content">
                    <div class="card-meta">
                        <span class="card-dist"><i class="fa-solid fa-location-arrow"></i> ${distDisplay}</span>
                        <span>${item.time || 'Recently'}</span>
                    </div>
                    <h3 class="card-title">${item.food}</h3>
                    <p style="font-size: 0.9rem; color: var(--text-muted); margin-bottom: 8px;">${item.desc}</p>
                    <p style="font-size: 0.85rem; color: var(--text-muted);">By ${item.donor}</p>
                    
                    ${item.donor !== 'You' ? `
                    <div class="action-row">
                        <button class="btn-small" onclick="app.openChat('${item.donor}')">Request</button>
                    </div>` : '<div class="action-row"><span style="color:var(--primary); font-size:0.8rem; font-weight:bold;">Your Post</span></div>'}
                </div>
            `;
            container.appendChild(card);
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
