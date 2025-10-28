# BTC Data Service for Firebase

This service fetches real Bitcoin price and volume data from Binance and pushes it to your Firebase Realtime Database.

## Features
- ✅ Real BTC price from Binance
- ✅ Real trading volume (in BTC)
- ✅ Updates every 3 seconds
- ✅ Stores last 2000 data points (~33 hours)
- ✅ Free to run on Render.com

## Deployment Steps

### 1. Get Firebase Service Account Key

1. Go to Firebase Console: https://console.firebase.google.com
2. Select your project (btc-dashboard-53e09)
3. Click Settings (gear icon) → Project Settings
4. Go to "Service Accounts" tab
5. Click "Generate New Private Key"
6. Download the JSON file

### 2. Deploy to Render

1. Go to https://render.com
2. Click "New +" → "Web Service"
3. Connect your GitHub account
4. Create a new GitHub repository with these files
5. Select the repository
6. Configure:
   - **Name**: btc-data-service
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

### 3. Set Environment Variables

In Render dashboard, add these environment variables:

```
FIREBASE_PROJECT_ID=btc-dashboard-53e09
FIREBASE_DATABASE_URL=https://btc-dashboard-53e09-default-rtdb.firebaseio.com
FIREBASE_API_KEY=AIzaSyDMq4I4AXQ1dIE5P16fP-BhYCesh_6KvJ4
FIREBASE_AUTH_DOMAIN=btc-dashboard-53e09.firebaseapp.com
FIREBASE_STORAGE_BUCKET=btc-dashboard-53e09.firebasestorage.app
FIREBASE_MESSAGING_SENDER_ID=848378804701
FIREBASE_APP_ID=1:848378804701:web:7c342ae86b7e5927f74834

# From the service account JSON file:
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@btc-dashboard-53e09.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nYour private key here\n-----END PRIVATE KEY-----
```

### 4. Deploy!

Click "Create Web Service" and wait for deployment.

The service will:
- Start automatically
- Fetch real BTC data from Binance
- Push to your Firebase every 3 seconds
- Run 24/7 for free

### 5. Update Your Dashboard

Your dashboard (v3.0 Firebase) will automatically receive real data!

## Monitoring

Visit your Render service URL to see status:
```
https://your-service.onrender.com/
```

Returns:
```json
{
  "status": "running",
  "service": "BTC Data Service",
  "uptime": 12345,
  "lastUpdate": "2025-10-27T..."
}
```

## Free Tier Limits

Render free tier includes:
- 750 hours/month (plenty for 24/7 service)
- Auto-sleeps after 15min inactivity
- Wakes up on request

The service will stay awake as long as it's making Firebase updates.
