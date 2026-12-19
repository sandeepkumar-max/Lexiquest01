# LexiQuest secure AI deployment

The mobile/web bundle contains no AI or dictionary provider key. Deploy the Functions backend before releasing this build.

1. Install the backend dependencies:

   ```powershell
   cd functions
   npm install
   cd ..
   ```

2. Set the server-only AI key. This must be a newly rotated key, never the previous exposed key:

   ```powershell
   firebase functions:secrets:set GEMINI_API_KEY
   firebase deploy --only functions,firestore:rules
   ```

   Before deployment, create a local `functions/.env` file (it is ignored by Git):

   ```env
   GEMINI_MODEL=gemini-3.5-flash-lite
   ADMIN_EMAIL=YOUR_ADMIN_EMAIL
   ```

3. Copy the Functions base URL to the release environment:

   ```env
   VITE_LEXI_API_BASE_URL=https://asia-south1-YOUR_FIREBASE_PROJECT.cloudfunctions.net
   ```

4. Create an Android **Rewarded** ad unit in AdMob, then set its (non-secret) unit ID:

   ```env
   VITE_ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY
   ```

5. In that AdMob ad unit, configure server-side verification (SSV) callback URL:

   ```text
   https://asia-south1-YOUR_FIREBASE_PROJECT.cloudfunctions.net/admobRewardCallback
   ```

The callback cryptographically checks AdMob's signed reward and grants exactly ten dictionary searches once per transaction. Test ads do not invoke SSV, so use AdMob's SSV test tool and then a production test device before release.

Premium/custom admin access is controlled by Firebase custom claims (`premium: true` or `admin: true`) and not by client local storage. Set those claims only from a trusted RevenueCat webhook/admin job.
