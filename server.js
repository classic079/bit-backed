const express = require('express');
const axios = require('axios');
const admin = require('firebase-admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.FIREBASE_DATABASE_URL,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID
};

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: firebaseConfig.projectId,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  }),
  databaseURL: firebaseConfig.databaseURL
});

const db = admin.database();

console.log('🔥 Firebase initialized');
console.log('📊 Starting BTC data service...');

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ 
    status: 'running',
    service: 'BTC Data Service',
    uptime: process.uptime(),
    lastUpdate: new Date().toISOString()
  });
});

// Fetch real BTC data from Binance
async function fetchBinanceData() {
  try {
    // Get 24hr ticker data (includes price, volume, etc.)
    const tickerResponse = await axios.get('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT');
    const ticker = tickerResponse.data;

    // Get recent trades for volume calculation
    const tradesResponse = await axios.get('https://api.binance.com/api/v3/trades?symbol=BTCUSDT&limit=100');
    const trades = tradesResponse.data;

    // Calculate volume from recent trades (in BTC)
    const recentVolume = trades.reduce((sum, trade) => sum + parseFloat(trade.qty), 0);

    const price = parseFloat(ticker.lastPrice);
    const volume24h = parseFloat(ticker.volume); // 24h volume in BTC
    
    console.log(`💰 BTC Price: $${price.toFixed(2)} | Vol: ${recentVolume.toFixed(4)} BTC`);

    return {
      price: price,
      vol: recentVolume,
      volume24h: volume24h,
      priceChange24h: parseFloat(ticker.priceChangePercent),
      high24h: parseFloat(ticker.highPrice),
      low24h: parseFloat(ticker.lowPrice),
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('❌ Error fetching Binance data:', error.message);
    return null;
  }
}

// Update Firebase with real data
async function updateFirebase(data) {
  if (!data) return;

  try {
    // Update current price
    await db.ref('currentPrice').set(data);

    // Update price history
    const historyRef = db.ref('priceHistory/points');
    const snapshot = await historyRef.once('value');
    let points = snapshot.val() || [];

    // Add new point
    points.push({
      t: data.timestamp,
      price: data.price,
      vol: data.vol
    });

    // Keep only last 2000 points (about 33 hours at 1-minute intervals)
    if (points.length > 2000) {
      points = points.slice(-2000);
    }

    // Update history
    await db.ref('priceHistory').update({
      points: points,
      lastUpdate: data.timestamp,
      basePrice: data.price
    });

    console.log('✅ Firebase updated successfully');
  } catch (error) {
    console.error('❌ Error updating Firebase:', error.message);
  }
}

// Main update loop
async function updateLoop() {
  const data = await fetchBinanceData();
  await updateFirebase(data);
}

// Start the service
let updateInterval;

function startService() {
  console.log('🚀 Service started - fetching real BTC data every 1 second');
  
  // Initial update
  updateLoop();
  
  // Update every 1 second for faster dashboard updates
  updateInterval = setInterval(updateLoop, 1000);
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully...');
  clearInterval(updateInterval);
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received, shutting down gracefully...');
  clearInterval(updateInterval);
  process.exit(0);
});

// Start Express server
app.listen(PORT, () => {
  console.log(`🌐 Server running on port ${PORT}`);
  startService();
});
