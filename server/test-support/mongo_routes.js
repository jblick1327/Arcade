// Test-only Express API with a fresh, isolated MongoDB and real session cookies.
// Never reads MONGODB_URI or SESSION_SECRET.
import express from 'express';
import session from 'express-session';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import User from '../models/user_model.js';
import authRoutes from '../routes/auth_routes.js';

export async function startTestApi(...routers) {
  const mongo = await MongoMemoryServer.create({
    instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] },
  });
  let server;
  try {
    await mongoose.connect(mongo.getUri('arcade-route-tests'));
    await User.init(); // the unique username index must exist before testing duplicates
    const app = express();
    app.use(express.json());
    app.use(session({
      secret: randomBytes(32).toString('hex'),
      resave: false,
      saveUninitialized: false,
    }));
    app.use('/api', authRoutes, ...routers);
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
  } catch (error) {
    server?.close();
    await mongoose.disconnect();
    await mongo.stop();
    throw error;
  }
  const base = `http://127.0.0.1:${server.address().port}/api`;

  return {
    client() {
      let cookie;
      return async (method, path, body) => {
        const response = await fetch(base + path, {
          method,
          headers: {
            ...(cookie ? { Cookie: cookie } : {}),
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const setCookie = response.headers.get('set-cookie');
        if (setCookie) cookie = setCookie.split(';')[0];
        // JSON is parsed; anything else (e.g. an avatar photo) comes back as a Buffer
        const isJson = (response.headers.get('content-type') || '').includes('json');
        return {
          status: response.status,
          headers: response.headers,
          data: response.status === 204
            ? null
            : isJson ? await response.json() : Buffer.from(await response.arrayBuffer()),
        };
      };
    },
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}
