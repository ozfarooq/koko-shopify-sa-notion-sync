/**
 * Test script: simulates Shopify sending order #1163 webhook to our local server.
 * Run with: npx ts-node scripts/test-webhook.ts
 */
import crypto from 'crypto';
import http from 'http';
import dotenv from 'dotenv';

dotenv.config();

const WEBHOOK_SECRET = process.env.SHOPIFY_WEBHOOK_SECRET!;
const PORT = process.env.PORT || 3000;

// Simulated Shopify order payload for order #1163
const order = {
  id: 7026131533992,
  order_number: 1163,
  name: '#1163',
  created_at: new Date().toISOString(),
  financial_status: 'paid',
  total_price: '0.00',
  payment_gateway: 'manual',
  note: '',
  note_attributes: [],
  customer: {
    first_name: 'Test',
    last_name: 'Customer',
    phone: '',
  },
  billing_address: {
    name: 'Test Customer',
    address1: '',
    city: '',
    phone: '',
  },
  shipping_address: null,
  line_items: [
    {
      title: 'Test Product',
      variant_title: '',
      sku: '',
      quantity: 1,
    },
  ],
  transactions: [
    {
      kind: 'sale',
      status: 'success',
      amount: '0.00',
    },
  ],
};

const body = JSON.stringify(order);
const hmac = crypto
  .createHmac('sha256', WEBHOOK_SECRET)
  .update(body)
  .digest('base64');

const options: http.RequestOptions = {
  hostname: 'localhost',
  port: PORT,
  path: '/webhooks/orders/create',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'X-Shopify-Hmac-Sha256': hmac,
    'X-Shopify-Topic': 'orders/create',
  },
};

console.log(`Sending test order ${order.name} to localhost:${PORT}...`);

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => (data += chunk));
  res.on('end', () => {
    if (res.statusCode === 200) {
      console.log('✓ Success! Check your Notion database for the new entry.');
    } else {
      console.error(`✗ Server responded with ${res.statusCode}: ${data}`);
    }
  });
});

req.on('error', (err) => {
  console.error('✗ Request failed:', err.message);
  console.error('Make sure the server is running: npm run dev');
});

req.write(body);
req.end();
