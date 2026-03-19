import crypto from 'crypto';
import { Request, Response } from 'express';
import { addOrderToNotion, OrderData } from './notionClient';

interface ShopifyAddress {
  name?: string;
  address1?: string;
  city?: string;
  phone?: string;
}

interface ShopifyLineItem {
  title: string;
  variant_title?: string;
  sku?: string;
  quantity: number;
}

interface ShopifyTransaction {
  kind: string;
  status: string;
  amount: string;
}

interface ShopifyNoteAttribute {
  name: string;
  value: string;
}

interface ShopifyOrder {
  order_number: number;
  name: string;
  created_at: string;
  financial_status: string;
  total_price: string;
  customer?: {
    first_name?: string;
    last_name?: string;
    phone?: string;
  };
  billing_address?: ShopifyAddress;
  shipping_address?: ShopifyAddress;
  line_items: ShopifyLineItem[];
  transactions?: ShopifyTransaction[];
  note?: string;
  note_attributes?: ShopifyNoteAttribute[];
  payment_gateway?: string;
}

function verifyShopifyHmac(rawBody: Buffer, hmacHeader: string): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET!;
  const computed = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('base64');
  try {
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hmacHeader));
  } catch {
    return false;
  }
}

function parseOrderData(order: ShopifyOrder): OrderData {
  // Customer name
  const customer =
    order.billing_address?.name ||
    [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(' ') ||
    'Unknown';

  // Phone
  const phone =
    order.customer?.phone ||
    order.billing_address?.phone ||
    order.shipping_address?.phone ||
    '';

  // Address
  const addressParts = [
    order.billing_address?.address1 || order.shipping_address?.address1,
  ].filter(Boolean);
  const address = addressParts.join(', ');

  // Place (city)
  const place =
    order.billing_address?.city || order.shipping_address?.city || '';

  // Amount
  const amountPKR = parseFloat(order.total_price) || 0;

  // Advance paid — sum successful sale/capture transactions
  const advancePaidPKR = (order.transactions || [])
    .filter((t) => t.status === 'success' && ['sale', 'capture'].includes(t.kind))
    .reduce((sum, t) => sum + parseFloat(t.amount), 0);

  const balanceDuePKR = Math.max(0, amountPKR - advancePaidPKR);

  // Product — format line items
  const product = order.line_items
    .map((item) => {
      const parts = [item.sku, item.title, item.variant_title]
        .filter(Boolean)
        .join(' | ');
      return item.quantity > 1 ? `${parts} [x${item.quantity}]` : parts;
    })
    .join('\n');

  // Measurements — from note_attributes
  const measurements =
    order.note_attributes?.find(
      (a) => a.name.toLowerCase() === 'measurements'
    )?.value || '';

  // Payment notes
  const paymentNotes = [order.payment_gateway, order.note]
    .filter(Boolean)
    .join(' — ');

  // Special instructions — order note (if not already used as payment note)
  const specialInstructions = order.note || '';

  return {
    orderNumber: order.name, // e.g. "#1001"
    customer,
    phone,
    address,
    place,
    amountPKR,
    advancePaidPKR,
    balanceDuePKR,
    orderDate: order.created_at,
    product,
    measurements,
    paymentNotes,
    specialInstructions,
  };
}

export async function handleOrderCreate(req: Request, res: Response): Promise<void> {
  const hmacHeader = req.headers['x-shopify-hmac-sha256'] as string;

  if (!hmacHeader) {
    res.status(401).send('Missing HMAC header');
    return;
  }

  const rawBody = req.body as Buffer;

  if (!verifyShopifyHmac(rawBody, hmacHeader)) {
    console.warn('[Webhook] HMAC verification failed');
    res.status(401).send('Invalid signature');
    return;
  }

  let order: ShopifyOrder;
  try {
    order = JSON.parse(rawBody.toString('utf8'));
  } catch {
    res.status(400).send('Invalid JSON');
    return;
  }

  console.log(`[Webhook] Received order ${order.name}`);

  try {
    const orderData = parseOrderData(order);
    await addOrderToNotion(orderData);
    res.status(200).send('OK');
  } catch (err) {
    console.error('[Webhook] Failed to add order to Notion:', err);
    res.status(500).send('Internal error');
  }
}
