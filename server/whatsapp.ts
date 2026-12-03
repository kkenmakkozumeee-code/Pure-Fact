import { db, getPublicSettings } from './db.ts';
import type { OrderRecord, WhatsAppConfigStatus, WhatsAppTemplateType } from '../src/types.ts';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatServiceSummary(
  order: Pick<OrderRecord, 'service_name' | 'addons'>,
): string {
  if (order.addons && order.addons.length > 0) {
    const addonNames = order.addons.map((a) => a.name).join(', ');
    return `${order.service_name} (+ ${addonNames})`;
  }
  return order.service_name;
}

export function getWhatsAppConfigStatus(): WhatsAppConfigStatus {
  const hasAccessToken = Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim());
  const hasPhoneNumberId = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim());
  const envBusinessNumber = process.env.WHATSAPP_BUSINESS_NUMBER?.trim();
  const settings = getPublicSettings();
  const businessNumber = envBusinessNumber || settings.whatsapp_business_number || '6281200000000';
  const isPlaceholderNumber = !envBusinessNumber && businessNumber === '6281200000000';

  return {
    cloudApiConfigured: hasAccessToken && hasPhoneNumberId,
    hasAccessToken,
    hasPhoneNumberId,
    businessNumber,
    isPlaceholderNumber,
    requiredEnvVars: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_BUSINESS_NUMBER'],
  };
}

export function buildWhatsAppMessage(
  templateType: WhatsAppTemplateType,
  order: Pick<
    OrderRecord,
    | 'id'
    | 'customer_name'
    | 'service_name'
    | 'addons'
    | 'quantity'
    | 'estimated_total'
    | 'final_price'
    | 'dropoff_date'
    | 'dropoff_time'
    | 'fulfillment_method'
  >,
): string {
  const totalAmount = formatRupiah(order.final_price ?? order.estimated_total);
  const serviceDisplay = formatServiceSummary(order);

  switch (templateType) {
    case 'booking_confirmation':
      return [
        `Hello ${order.customer_name}!`,
        ``,
        `Thank you for choosing PURE-FACT!`,
        ``,
        `Your cleaning order has been successfully received.`,
        ``,
        `Order ID: ${order.id}`,
        `Service: ${serviceDisplay}`,
        `Quantity: ${order.quantity}`,
        `Estimated Total: ${totalAmount}`,
        `Schedule: ${order.dropoff_date} (${order.dropoff_time}) · Store Drop-off`,
        ``,
        `We will keep you updated on your order progress.`,
        ``,
        `Thank you for trusting PURE-FACT!`,
      ].join('\n');

    case 'order_received':
      return [
        `Hello ${order.customer_name}!`,
        ``,
        `We have logged your item(s) at PURE-FACT.`,
        `Order ID: ${order.id}`,
        `Service: ${serviceDisplay} (Qty: ${order.quantity})`,
        `Current Status: Order Received & Inspected`,
        ``,
        `You can track live progress anytime using your Order ID on our website.`,
      ].join('\n');

    case 'cleaning_in_progress':
      return [
        `Hello ${order.customer_name}!`,
        ``,
        `Update from PURE-FACT: Your order ${order.id} (${serviceDisplay}) is now Cleaning in Progress.`,
        `Our team is carefully treating your item(s) and will notify you once quality checking is complete.`,
      ].join('\n');

    case 'ready_for_pickup':
      return [
        `Hello ${order.customer_name}!`,
        ``,
        `Great news from PURE-FACT — your essentials are fresh, clean, and Ready for Pickup!`,
        `Order ID: ${order.id}`,
        `Service: ${serviceDisplay} (Qty: ${order.quantity})`,
        `Total Due / Final: ${totalAmount}`,
        ``,
        `Please visit our store around FEB UI, Depok to pick up your item(s).`,
      ].join('\n');

    case 'order_completed':
      return [
        `Hello ${order.customer_name}!`,
        ``,
        `Your PURE-FACT order ${order.id} has been marked Completed.`,
        `Thank you for trusting us with your everyday essentials! We appreciate your feedback anytime.`,
      ].join('\n');
  }
}

export function buildClickToChatUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/\D/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export async function dispatchWhatsAppNotification(
  order: OrderRecord,
  templateType: WhatsAppTemplateType,
): Promise<{
  deliveryMode: 'cloud_api' | 'template_preview_manual';
  deliveryStatus: 'sent' | 'awaiting_api_config' | 'failed';
  messageBody: string;
  clickToChatUrl: string;
  providerResponse: string;
}> {
  const messageBody = buildWhatsAppMessage(templateType, order);
  const clickToChatUrl = buildClickToChatUrl(order.whatsapp_phone, messageBody);
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const now = new Date().toISOString();

  let deliveryMode: 'cloud_api' | 'template_preview_manual' = 'template_preview_manual';
  let deliveryStatus: 'sent' | 'awaiting_api_config' | 'failed' = 'awaiting_api_config';
  let providerResponse = 'WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are not configured; generated template preview and click-to-chat fallback.';

  if (accessToken && phoneNumberId) {
    deliveryMode = 'cloud_api';
    try {
      const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: order.whatsapp_phone,
          type: 'text',
          text: { body: messageBody },
        }),
      });

      const responseText = await response.text();
      if (response.ok) {
        deliveryStatus = 'sent';
        providerResponse = responseText;
      } else {
        deliveryStatus = 'failed';
        providerResponse = `HTTP ${response.status}: ${responseText}`;
      }
    } catch (err) {
      deliveryStatus = 'failed';
      providerResponse = err instanceof Error ? err.message : 'Network error calling Meta Graph API';
    }
  }

  db.prepare(`
    INSERT INTO whatsapp_logs (
      order_id, template_type, recipient_phone, message_body,
      delivery_mode, delivery_status, provider_response, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    order.id,
    templateType,
    order.whatsapp_phone,
    messageBody,
    deliveryMode,
    deliveryStatus,
    providerResponse,
    now,
  );

  db.prepare(`
    UPDATE orders SET whatsapp_dispatch_status = ?, updated_at = ? WHERE id = ?
  `).run(deliveryStatus, now, order.id);

  return {
    deliveryMode,
    deliveryStatus,
    messageBody,
    clickToChatUrl,
    providerResponse,
  };
}
