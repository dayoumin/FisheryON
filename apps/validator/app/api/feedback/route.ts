export const dynamic = 'force-static';

import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const message = formData.get('message') as string;

    // Input validation
    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    // Message length validation (1-2000 characters)
    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 1 || trimmedMessage.length > 2000) {
      return NextResponse.json(
        { error: 'Message must be between 1 and 2000 characters' },
        { status: 400 }
      );
    }

    // Environment variables
    const naverUser = process.env.NAVER_MAIL_USER; // 네이버 메일 주소
    const naverPass = process.env.NAVER_MAIL_PASS; // 네이버 앱 비밀번호
    const recipientEmail = process.env.FEEDBACK_RECIPIENT_EMAIL || naverUser;

    // In production, require proper configuration
    if (process.env.NODE_ENV === 'production') {
      if (!naverUser || !naverPass) {
        console.error('Missing required email configuration in production');
        return NextResponse.json(
          { error: 'Service temporarily unavailable' },
          { status: 503 }
        );
      }
    }

    // Development mode fallback
    if (!naverUser || !naverPass) {
      console.log('Development mode - Feedback:', trimmedMessage);
      return NextResponse.json({
        success: true,
        message: 'Feedback received (development mode)'
      });
    }

    // Get request metadata
    const referer = request.headers.get('referer') || '';
    const page = referer ? new URL(referer).pathname : '(직접 접속)';

    const forwarded = request.headers.get('x-forwarded-for');
    const real = request.headers.get('x-real-ip');
    const clientIP = forwarded ? forwarded.split(',')[0].trim() : (real || 'unknown');

    const userAgent = request.headers.get('user-agent') || 'unknown';

    // HTML escape helper function
    const escapeHtml = (text: string): string => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Create Nodemailer transporter for Naver SMTP
    const transporter = nodemailer.createTransport({
      host: 'smtp.naver.com',
      port: 465,
      secure: true, // use SSL
      auth: {
        user: naverUser,
        pass: naverPass,
      },
    });

    // Send email
    await transporter.sendMail({
      from: `"NIFS 학명검증" <${naverUser}>`,
      to: recipientEmail,
      subject: `💌 새로운 사용자 피드백 - ${new Date().toLocaleDateString('ko-KR')}`,
      html: `
        <h2>💌 새로운 사용자 피드백</h2>

        <h3>📋 메타데이터</h3>
        <ul>
          <li><strong>작성 시간:</strong> ${escapeHtml(new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }))}</li>
          <li><strong>페이지:</strong> ${escapeHtml(page)}</li>
          <li><strong>IP 주소:</strong> ${escapeHtml(clientIP)}</li>
          <li><strong>User Agent:</strong> ${escapeHtml(userAgent)}</li>
        </ul>

        <h3>📝 피드백 내용</h3>
        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; white-space: pre-wrap;">
${escapeHtml(trimmedMessage)}
        </div>

        <hr style="margin: 20px 0; border: none; border-top: 1px solid #ddd;">
        <p style="color: #666; font-size: 12px;">
          이 이메일은 NIFS 학명 검증 플랫폼에서 자동으로 발송되었습니다.
        </p>
      `
    });

    return NextResponse.json({
      success: true,
      message: 'Feedback sent successfully'
    });
  } catch (error) {
    console.error('Feedback processing error:', error);

    // Don't expose internal error details to client in production
    const errorMessage = process.env.NODE_ENV === 'production'
      ? 'Failed to send feedback'
      : `Error: ${error instanceof Error ? error.message : String(error)}`;

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
