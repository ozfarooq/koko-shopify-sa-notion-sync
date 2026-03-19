import { Client } from '@notionhq/client';
import dotenv from 'dotenv';

dotenv.config();

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const DATABASE_ID = process.env.NOTION_DATABASE_ID!;

export interface OrderData {
  orderNumber: string;       // Shopify #1001
  customer: string;          // Full name
  phone: string;             // Customer phone
  address: string;           // Billing/shipping address
  place: string;             // City
  amountPKR: number;         // Total order price
  advancePaidPKR: number;    // Sum of successful payment transactions
  balanceDuePKR: number;     // Amount - Advance Paid
  orderDate: string;         // ISO date string
  deliveryDate?: string;     // ISO date string (if available)
  product: string;           // Formatted line items
  measurements: string;      // From order note_attributes
  paymentNotes: string;      // Payment gateway + note
  specialInstructions: string; // Order note
}

export async function addOrderToNotion(order: OrderData): Promise<void> {
  const properties: Record<string, unknown> = {
    // Title property
    'Order': {
      title: [{ text: { content: order.orderNumber } }],
    },
    'Customer': {
      rich_text: [{ text: { content: order.customer } }],
    },
    'Phone': {
      rich_text: [{ text: { content: order.phone } }],
    },
    'Address': {
      rich_text: [{ text: { content: order.address } }],
    },
    'Amount (PKR)': {
      number: order.amountPKR,
    },
    'Advance Paid (PKR)': {
      number: order.advancePaidPKR,
    },
    'Balance Due (PKR)': {
      number: order.balanceDuePKR,
    },
    'Order Date': {
      date: { start: order.orderDate.split('T')[0] },
    },
    'Product': {
      rich_text: [{ text: { content: order.product } }],
    },
    'Measurements': {
      rich_text: [{ text: { content: order.measurements } }],
    },
    'Payment Notes': {
      rich_text: [{ text: { content: order.paymentNotes } }],
    },
    'Special Instructions': {
      rich_text: [{ text: { content: order.specialInstructions } }],
    },
    'Status': {
      select: { name: 'NEW' },
    },
  };

  if (order.deliveryDate) {
    properties['Delivery Date'] = {
      date: { start: order.deliveryDate.split('T')[0] },
    };
  }

  await notion.pages.create({
    parent: { database_id: DATABASE_ID },
    properties: properties as Parameters<typeof notion.pages.create>[0]['properties'],
  });

  console.log(`[Notion] Created entry for order ${order.orderNumber}`);
}
