<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/47c75fe1-79ea-4dfa-958c-348d7fc152b0

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Configure the public `VITE_LEXI_API_BASE_URL` in `.env.local`. Provider AI keys belong only in Firebase Functions secrets, never in the app.
3. Run the app:
   `npm run dev`
