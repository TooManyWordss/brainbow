import { getRequestListener } from '@hono/node-server';
import { app } from '../backend/src/app.js';

export default getRequestListener(app.fetch);
