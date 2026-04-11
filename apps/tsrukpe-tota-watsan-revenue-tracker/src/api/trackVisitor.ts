import { z } from 'zod';
import { createEndpoint, Email } from 'zite-integrations-backend-sdk';

const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';
const NOTIFY_EMAIL = 'watsancommitteetsrukpetota@gmail.com';

export default createEndpoint({
  description: 'Send email notification when someone visits or logs into the website',
  inputSchema: z.object({
    eventType: z.enum(['page_visit', 'login']),
    deviceBrand: z.string(),
    deviceModel: z.string(),
    deviceType: z.string(), // Mobile / Tablet / Desktop
    os: z.string(),
    browser: z.string(),
    screenSize: z.string(),
    username: z.string().optional(),
    ipAddress: z.string().optional(),
    city: z.string().optional(),
    region: z.string().optional(),
    country: z.string().optional(),
    isp: z.string().optional(),
    userAgent: z.string(),
    timestamp: z.string(),
  }),
  outputSchema: z.object({ sent: z.boolean() }),
  execute: async ({ input }) => {
    const isLogin = input.eventType === 'login';
    const eventLabel = isLogin ? '🔐 Login Detected' : '👁️ Website Visitor';
    const eventColor = isLogin ? '#dc2626' : '#1e3a8a';

    const locationStr = [input.city, input.region, input.country].filter(Boolean).join(', ') || 'Unknown Location';
    const timeStr = new Date(input.timestamp).toLocaleString('en-GH', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
    });

    await Email.send({
      to: NOTIFY_EMAIL,
      subject: `${eventLabel} — WATSAN Website | ${timeStr}`,
      logo: { url: LOGO_URL, width: 80, height: 80 },
      body: [
        {
          type: 'text',
          content: `<strong>Tsrukpe-Tota WATSAN — Visitor Alert</strong>\n\nSomeone just <strong>${isLogin ? 'logged into' : 'visited'}</strong> your WATSAN website.\n\nHere are the full details:`,
        },
        { type: 'divider', borderColor: eventColor },
        {
          type: 'text',
          content: `<strong>🗓️ Date & Time</strong>\n${timeStr}\n\n<strong>📋 Event Type</strong>\n${isLogin ? '🔐 Login — User signed in successfully' : '👁️ Page Visit — Someone opened the website'}\n\n<strong>👤 Account Used</strong>\n${input.username ? `Username: ${input.username}` : 'Not logged in (visitor)'}`,
        },
        { type: 'divider' },
        {
          type: 'text',
          content: `<strong>📱 Device Information</strong>\n\n<strong>Brand:</strong> ${input.deviceBrand}\n<strong>Model/Series:</strong> ${input.deviceModel}\n<strong>Device Type:</strong> ${input.deviceType}\n<strong>Operating System:</strong> ${input.os}\n<strong>Browser:</strong> ${input.browser}\n<strong>Screen Size:</strong> ${input.screenSize}`,
        },
        { type: 'divider' },
        {
          type: 'text',
          content: `<strong>📍 Location & Network</strong>\n\n<strong>IP Address:</strong> ${input.ipAddress || 'Unknown'}\n<strong>City:</strong> ${input.city || 'Unknown'}\n<strong>Region/State:</strong> ${input.region || 'Unknown'}\n<strong>Country:</strong> ${input.country || 'Unknown'}\n<strong>Internet Provider:</strong> ${input.isp || 'Unknown'}\n<strong>Full Location:</strong> ${locationStr}`,
        },
        { type: 'divider' },
        {
          type: 'text',
          content: `<strong>🔍 Technical Details</strong>\n\n<strong>User Agent:</strong>\n${input.userAgent}\n\n<em>Note: The device's personal email account (e.g. Gmail/Apple ID) cannot be accessed by websites for security and privacy reasons set by the browser.</em>`,
        },
        { type: 'spacer', height: 8 },
        {
          type: 'text',
          content: `If you did not expect this activity, please review your WATSAN system access and change passwords if necessary.\n\n— <strong>Tsrukpe-Tota WATSAN Automated Alert System</strong>`,
        },
      ],
    });

    return { sent: true };
  },
});
