# CSS Studio for Vercel

Deploy this directory as a Vercel project using the Other framework preset. The static index and the Node.js functions in api are deployed together.

Open CSS Email Builder, select Gemini or OpenAI, and enter your own provider API key. For Gemini, connect to list available models before generating. Keys are held in the current browser tab and forwarded through the app's functions to the selected provider. They are not saved in this repository or browser storage.

API requests may incur provider charges. Model access, quota and function duration limits can affect generation. Review generated CSS in the preview.

OpenAI defaults to gpt-4.1-mini. Set the optional OPENAI_MODEL environment variable to change the model used by the function.
