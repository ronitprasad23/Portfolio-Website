# Deploying Your Portfolio (Free Options)

The best free platforms to deploy a React/Vite application are **Vercel** and **Netlify**. Both are excellent, but **Vercel** is highly recommended for its speed and ease of use.

## Option 1: Vercel (Recommended) &mdash; via GitHub

This is the professional way to deploy. Every time you push code to GitHub, your site updates automatically.

1.  **Push your code to GitHub**:
    *   Create a new repository on [GitHub](https://github.com/new).
    *   Run these commands in your project terminal:
        ```bash
        git init
        git add .
        git commit -m "Initial commit"
        git branch -M main
        git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
        git push -u origin main
        ```

2.  **Connect to Vercel**:
    *   Go to [Vercel.com](https://vercel.com/signup) and sign up with GitHub.
    *   Click **"Add New..."** -> **"Project"**.
    *   Find your `Ronit_portfolio` repository and click **"Import"**.

3.  **Configure Project**:
    *   **Framework Preset**: It should auto-detect "Vite".
    *   **Environment Variables** (IMPORTANT):
        *   Expand the "Environment Variables" section.
        *   Copy-paste your frontend variables:
            *   `VITE_API_URL` (your deployed backend `/api` URL, e.g. `https://your-backend.onrender.com/api`)
            *   `VITE_EMAILJS_SERVICE_ID`
            *   `VITE_EMAILJS_TEMPLATE_ID`
            *   `VITE_EMAILJS_PUBLIC_KEY`
        *   Set `GEMINI_API_KEY` on your **backend** host (`backend/.env` locally), never as a `VITE_` frontend variable.
    *   Click **"Deploy"**.

4.  **Done!**
    *   Vercel will give you a live URL (e.g., `https://ronit-portfolio.vercel.app`).

---

## Option 2: Netlify &mdash; Drag & Drop (Easiest)

If you don't want to use GitHub, you can just drag and drop your build folder.

1.  **Build your project**:
    *   Run this command in your terminal:
        ```bash
        npm run build
        ```
    *   This creates a `dist` folder in your project directory.

2.  **Upload to Netlify**:
    *   Go to [Netlify Drop](https://app.netlify.com/drop).
    *   Drag and drop the **`dist`** folder onto the page.
    *   Your site will be online instantly!

3.  **Note**:
    *   For the contact form and AI chatbot to work, you might need to manually set "Environment Variables" in the "Site Settings" -> "Build & Deploy" -> "Environment" section on Netlify after uploading.

---

## Option 3: Netlify &mdash; via GitHub (Recommended for Netlify)

1.  **Connect to Netlify**:
    *   Log in to Netlify.
    *   Click **"Add new site"** -> **"Import an existing project"**.
    *   Select **GitHub** and choose your `Ronit_portfolio` repository.

2.  **Configure Build & Environment Variables**:
    *   **Build Command**: `npm run build`
    *   **Publish Directory**: `dist`
    *   **Environment Variables**:
        *   Click **"Add environment variable"**.
        *   Add `VITE_API_URL` (pointing to your deployed backend `/api` URL).
        *   Add other frontend keys (`VITE_EMAILJS_SERVICE_ID`, etc.) if needed.
        *   Keep `GEMINI_API_KEY` only in your backend service environment variables (never in Netlify/frontend `VITE_*` variables).

3.  **Deploy**:
    *   Click **"Deploy site"**.

---

## Important Note on Environment Variables
NEVER commit your `.env` file to GitHub. It contains secret keys.
*   **Vercel/Netlify**: You must enter these keys in the "Settings" dashboard of the platform you choose.

## How to Redeploy (After Changing Settings)

If you change Environment Variables, you must redeploy for them to take effect.

### On Netlify:
1.  Go to the **"Deploys"** tab in your site dashboard.
2.  Click the **"Trigger deploy"** button (usually on the right).
3.  Select **"Deploy project without cache"** (recommended to ensure changes apply) or **"Deploy project"**.

### On Vercel:
1.  Go to your **"Deployments"** tab.
2.  Click the three dots **(...)** next to your latest deployment.
3.  Select **"Redeploy"**.

---

## Troubleshooting: API Key Issues (Google Gemini)

If you see `403 Your API key was reported as leaked` or chatbot configuration errors:

1.  **Never put `GEMINI_API_KEY` in frontend `VITE_*` variables or commit it to Git**:
    *   `VITE_*` variables are bundled into public browser JavaScript, which exposes the key to anyone visiting your site and causes Google to revoke it as leaked.
    *   Always store `GEMINI_API_KEY` only in `backend/.env` (gitignored) and in your backend host's environment variables.

2.  **Rotate a Leaked Key**:
    *   Once Google flags a key as leaked, it is permanently disabled.
    *   Generate a new API key in [Google AI Studio](https://aistudio.google.com/app/apikey), update `GEMINI_API_KEY` on your backend, and restart/redeploy the backend.

3.  **Check `VITE_API_URL`**:
    *   Ensure your frontend `VITE_API_URL` points to your running backend `/api` URL (e.g., `http://localhost:5000/api` locally or `https://your-backend-domain/api` in production).

4.  **"Page Not Found" (404) on Refresh**:
    *   This happens because Netlify looks for `projects.html` instead of handling it via React.
    *   **Fix**: Create a file named `_redirects` inside your `public/` folder with this content:
        ```
        /* /index.html 200
        ```

