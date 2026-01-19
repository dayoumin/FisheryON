/**
 * @jest-environment node
 */

// Skip DOM setup for Node environment tests
jest.mock('@testing-library/jest-dom', () => ({}));

import { POST } from '@/app/api/feedback/route';
import { NextRequest } from 'next/server';

// Mock Nodemailer
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' })
  })
}));

describe('/api/feedback', () => {
  const mockEnv = {
    NAVER_MAIL_USER: 'test@naver.com',
    NAVER_MAIL_PASS: 'test-password',
    FEEDBACK_RECIPIENT_EMAIL: 'test@example.com',
    NODE_ENV: 'test'
  };

  beforeEach(() => {
    // Set environment variables
    Object.assign(process.env, mockEnv);
  });

  afterEach(() => {
    // Clean up
    jest.clearAllMocks();
  });

  it('should return 400 if message is missing', async () => {
    const formData = new FormData();
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Message is required');
  });

  it('should return 400 if message is too short (empty string)', async () => {
    const formData = new FormData();
    formData.append('message', '');
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    // Empty string is treated as missing message by FormData
    expect(json.error).toMatch(/Message|characters/);
  });

  it('should return 400 if message is too long', async () => {
    const formData = new FormData();
    formData.append('message', 'a'.repeat(2001));
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Message must be between 1 and 2000 characters');
  });

  it('should return success in development mode without env vars', async () => {
    delete process.env.NAVER_MAIL_USER;
    delete process.env.NAVER_MAIL_PASS;
    delete process.env.FEEDBACK_RECIPIENT_EMAIL;

    const formData = new FormData();
    formData.append('message', 'Test feedback');
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toBe('Feedback received (development mode)');
  });

  it('should send email successfully with valid message', async () => {
    const formData = new FormData();
    formData.append('message', 'This is a test feedback message');
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData,
      headers: {
        'user-agent': 'Jest Test',
        'x-forwarded-for': '127.0.0.1',
        'referer': 'http://localhost:3000/test-page'
      }
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toBe('Feedback sent successfully');
  });

  it('should escape HTML in message content', async () => {
    const nodemailer = require('nodemailer');
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test-id' });
    const mockTransport = { sendMail: mockSendMail };
    nodemailer.createTransport = jest.fn().mockReturnValue(mockTransport);

    const formData = new FormData();
    formData.append('message', '<script>alert("XSS")</script>');
    const request = new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: formData
    });

    await POST(request);

    expect(mockSendMail).toHaveBeenCalled();
    const emailHtml = mockSendMail.mock.calls[0][0].html;
    expect(emailHtml).toContain('&lt;script&gt;');
    expect(emailHtml).not.toContain('<script>');
  });
});
