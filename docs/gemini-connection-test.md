# Gemini connection test for Nastor AI Studio

Run this check from the server environment, never in browser code. It sends one small request to Gemini, which may count toward usage or billing.

## Steps

1. Create a fresh API key in Google AI Studio. Revoke previously exposed keys.
2. Set `GEMINI_API_KEY` in your hosting provider's secret manager or local environment. Do not commit your `.env` file or share the key.
3. From the repository root, install dependencies using `npm install` if needed.
4. Run `node scripts/test-gemini.mjs`.

The test defaults to `gemini-2.5-flash`. To test a different supported model, set the optional `GEMINI_TEST_MODEL` environment variable.

- `PASS`: API authentication, model access, and a text response were successful.
- `FAIL: GEMINI_API_KEY is missing`: Configure your server-side key.
- `FAIL: Invalid API key or insufficient permission`: Check key and project authorization.
- `FAIL: Quota or rate limit exceeded`: Review limits and billing.
- `FAIL: Model unavailable`: Select another model your project can access.

For safety, the test never prints the key, model output, or raw SDK error. It does not validate the application's other APIs or models and does not deploy anything.
