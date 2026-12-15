// The Playwright process owns this short-lived server. Fail if the test port is in use.
import { preview } from 'vite';
await preview({ root: 'showcase', preview: { host: '127.0.0.1', port: 4193, strictPort: true } });
