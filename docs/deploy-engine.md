# 3D on the Vercel copy: host the engine online

Vercel runs the web app only. The 3D engine and the embeddings are a separate Python service
(`backend/`), which on your own computer runs at `http://127.0.0.1:8787`. Vercel cannot reach your
computer, so on Vercel the Prototype page says "The 3D engine is not answering" and novelty falls
back to a word-based measure.

The fix is to run the engine online as a free **Hugging Face Space** (Docker) and tell Vercel where
it is. The engine keeps no data. It receives idea text (for embeddings) and shape programs (for 3D),
and only answers calls that carry the app's token.

## Once: put the engine online (about 10 minutes)

1. **Sign in to Hugging Face with a token that can write.**
   - Create the token at <https://huggingface.co/settings/tokens>: New token → type **Write**.
   - This is not the inference token the app uses as `HF_TOKEN`.
   - Then run:

   ```bash
   npm run engine:login
   ```

   Paste the token when asked. You can answer "n" to adding it as a git credential.

2. **Create the Space and upload the engine:**

   ```bash
   npm run engine:deploy -- <your-hf-username>/deep-tank-engine
   ```

   It creates a public Docker Space, uploads `backend/`, and sets the Space secret `TANK_BACKEND_TOKEN`
   to a new random value. At the end it prints two values for Vercel. **Copy both.**

3. **Wait for the build.**
   - Open `https://huggingface.co/spaces/<your-hf-username>/deep-tank-engine` and wait until it says
     **Running**. The first build takes about 5 minutes.
   - Check it: `https://<your-hf-username>-deep-tank-engine.hf.space/health` answers `{"ok":true,...}`.
     (Opening the Space in a browser only ever shows that the engine is running: only the app can use it.)

4. **Tell Vercel where the engine is.**
   - Go to Vercel → your project → Settings → Environment Variables.
   - Add the two printed values for Production (and Preview, if you use preview links):

   | Name | Value |
   |---|---|
   | `TANK_BACKEND_URL` | `https://<your-hf-username>-deep-tank-engine.hf.space` |
   | `TANK_BACKEND_TOKEN` | the token the deploy printed |

   Then **redeploy**: Deployments → the latest one → ⋯ → Redeploy. Variables only take effect in a new deployment.

5. **Check it.** Open a session's Prototype page on the Vercel link. The red banner is gone and
   models build.

## Before a demo

A free Space goes to sleep after about two days without visits and takes about a minute to wake.
Open the `/health` address above a few minutes before you present. The Prototype page also checks
again every few seconds and builds the models once the engine answers.

## Updating the engine later

After a change in `backend/`, upload it again. The password (`TANK_BACKEND_TOKEN`) is kept, so
Vercel needs no change:

```bash
npm run engine:deploy -- <your-hf-username>/deep-tank-engine
```

To make a new password, add `--new-token`. Then paste the new value into Vercel and redeploy.

## "TANK_BACKEND_TOKEN is missing or different" in the browser

You only see this if you open one of the engine's working addresses, such as `/cad/build`, in a
browser. That is expected: a browser never has the password. The engine's main address and `/health`
are open and say it is running. Whether Vercel has the right password shows on the Prototype page of
the Vercel link:
- models build: it is right;
- "error 401": the value in Vercel differs from the Space secret.

## Other hosts

`backend/Dockerfile` also runs on Render, Railway or Fly:
- Point the host at the `backend/` folder of the GitHub repo.
- Set the secret `TANK_BACKEND_TOKEN` there.
- Put the service's address in `TANK_BACKEND_URL` on Vercel.

The container listens on `$PORT` (7860 by default). The engine needs about 1 GB of memory with
embeddings, so a 512 MB free tier may not be enough.

## Your own computer

Nothing changes: `npm run dev:all` runs the engine locally with no token, and `TANK_BACKEND_URL`
stays unset in `.env.local`.
