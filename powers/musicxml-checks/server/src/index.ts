import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.ts';

createServer()
  .connect(new StdioServerTransport())
  .catch((error: unknown) => {
    console.error('musicxml-checks failed to start:', error);
    process.exit(1);
  });
