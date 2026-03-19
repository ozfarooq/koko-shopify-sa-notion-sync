import express from 'express';
import dotenv from 'dotenv';
import { handleOrderCreate } from './webhookHandler';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Raw body required for Shopify HMAC verification
app.post('/webhooks/orders/create', express.raw({ type: 'application/json' }), handleOrderCreate);

// Health check
app.get('/health', (_req, res) => res.send('OK'));

app.listen(PORT, () => {
  console.log(`[Server] Listening on port ${PORT}`);
  console.log(`[Server] Webhook endpoint: POST http://localhost:${PORT}/webhooks/orders/create`);
});
