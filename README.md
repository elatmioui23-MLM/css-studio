# CSS Studio

An HTML and CSS workspace for email marketing templates.

## Static workspace

Open index.html in a browser, or publish it with GitHub Pages. The property editor, random tags, head variations, preview, presets and CSS Email Builder work locally in the browser.

## AI Builder

### Google Gemini

1. Run `node server.mjs` in this folder using Node.js 20 or newer.
2. Open http://127.0.0.1:4174 and expand CSS Email Builder.
3. Select Google Gemini, enter your API key from Google AI Studio and choose Connect Gemini.
4. Enter a design brief and select Generate with AI. Automatic model fallback is enabled by default.

The key stays in the current tab and is sent to the local server and Google for requests. It is not saved in browser storage or the repository. The server lists compatible text models and tries up to four if a model returns an availability or quota error. Project-wide limits may still prevent generation. API usage may incur charges.

### OpenAI

The optional AI Builder uses the OpenAI Responses API through a local Node.js server. Node.js 20 or newer is required. API usage may incur charges. GitHub Pages alone cannot run the server.

1. Select OpenAI in the builder and open PowerShell in this folder.
2. Set OPENAI_API_KEY in the current PowerShell session to your API key. Keep it private and do not commit it.
3. Run node server.mjs.
4. Open http://127.0.0.1:4174 and expand CSS Email Builder.
5. Enter a design brief and select Generate with AI.

The server defaults to gpt-6.3-astra. Set OPENAI_MODEL in the environment to use another model available to your account. The server listens only on the local machine. The API receives the design brief and selected builder settings. Generated CSS should be reviewed in the preview and tested in your target email clients.

For a shared hosted AI service, deploy a separate authenticated backend. Do not put an API key in index.html or a public repository.
