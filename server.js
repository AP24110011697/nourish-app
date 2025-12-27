const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '.'))); // Serve static files from current dir

// Database Setup
const db = new sqlite3.Database('./nourish.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to SQLite database.');
        // Create table if not exists, storing generic 'icon' and 'type' for now
        db.run(`CREATE TABLE IF NOT EXISTS donations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            food TEXT NOT NULL,
            desc TEXT,
            lat REAL,
            lng REAL,
            donor TEXT,
            time TEXT,
            icon TEXT,
            type TEXT
        )`);
    }
});

// Helper: Calculate Haversine Distance
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
}

function deg2rad(deg) {
    return deg * (Math.PI / 180);
}

// Routes

// GET /api/donations
// Params: lat, lng (optional, for sorting/distance)
app.get('/api/donations', (req, res) => {
    const userLat = parseFloat(req.query.lat);
    const userLng = parseFloat(req.query.lng);

    db.all("SELECT * FROM donations ORDER BY id DESC", [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }

        // Add calculated distance to each row if user location is provided
        let results = rows.map(row => {
            let distance = 0;
            if (!isNaN(userLat) && !isNaN(userLng) && row.lat && row.lng) {
                distance = getDistance(userLat, userLng, row.lat, row.lng);
            }
            return { ...row, distance };
        });

        // Sort by distance if location provided
        if (!isNaN(userLat) && !isNaN(userLng)) {
            results.sort((a, b) => a.distance - b.distance);
        }

        res.json(results);
    });
});

// POST /api/donate
app.post('/api/donate', (req, res) => {
    const { food, desc, lat, lng, donor, time, icon, type } = req.body;

    // Simple validation
    if (!food) {
        return res.status(400).json({ error: "Food name is required" });
    }

    const query = `INSERT INTO donations (food, desc, lat, lng, donor, time, icon, type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    const params = [food, desc, lat, lng, donor, time, icon, type];

    db.run(query, params, function (err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({
            message: "Donation added successfully",
            id: this.lastID,
            data: { id: this.lastID, food, desc, distance: 0 } // Return minimal data
        });
    });
});

// Seed Route (Optional, for demo)
app.get('/api/seed', (req, res) => {
    // Basic seed data roughly around NYC just for fallback
    const seedData = [
        { food: 'Homemade Lasagna', desc: 'Vegetarian. Made today.', lat: 40.715, lng: -74.008, donor: 'Alice M.', time: '2 hrs ago', icon: 'fa-bowl-food', type: 'veg' },
        { food: 'Sourdough Bread', desc: 'Fresh from bakery.', lat: 40.710, lng: -74.004, donor: 'Baker Tom', time: '4 hrs ago', icon: 'fa-bread-slice', type: 'veg' },
        { food: 'Chicken Curry', desc: 'Hot meal.', lat: 40.720, lng: -74.010, donor: 'Sarah J.', time: '30 mins ago', icon: 'fa-utensils', type: 'hot' }
    ];

    seedData.forEach(item => {
        db.run(`INSERT INTO donations (food, desc, lat, lng, donor, time, icon, type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [item.food, item.desc, item.lat, item.lng, item.donor, item.time, item.icon, item.type]);
    });

    res.json({ message: "Database seeded!" });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
