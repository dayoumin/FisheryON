/**
 * 이메일 전송 유틸리티 (MailerSend)
 *
 * 사용법:
 * 1. MailerSend에서 API 키 발급
 * 2. 도메인 인증 (Cloudflare DNS)
 * 3. .env.local에 MAILERSEND_API_KEY 추가
 */

import { MailerSend, EmailParams, Sender, Recipient } from 'mailersend';

const mailerSend = new MailerSend({
  apiKey: process.env.MAILERSEND_API_KEY || '',
});

export interface TrendEmailData {
  to: string;
  toName?: string;
  trends: Array<{
    title: string;
    url: string;
    authors: string[];
    journal?: string;
    publicationYear?: number;
    matchedKeywords: string[];
  }>;
  keywords: string[];
  frequency: 'daily' | 'weekly';
}

/**
 * 연구동향 이메일 전송
 */
export async function sendTrendsEmail(data: TrendEmailData): Promise<boolean> {
  try {
    if (!process.env.MAILERSEND_API_KEY) {
      console.error('[Email] MAILERSEND_API_KEY not set');
      return false;
    }

    if (!process.env.MAILERSEND_FROM_EMAIL) {
      console.error('[Email] MAILERSEND_FROM_EMAIL not set');
      return false;
    }

    const { to, toName = '연구자님', trends, keywords, frequency } = data;

    // 이메일 HTML 생성
    const html = generateTrendsHTML(trends, keywords, frequency);
    const text = generateTrendsText(trends, keywords, frequency);

    const sentFrom = new Sender(
      process.env.MAILERSEND_FROM_EMAIL,
      'FisheryON 연구동향'
    );

    const recipients = [new Recipient(to, toName)];

    const subject =
      frequency === 'daily'
        ? `[FisheryON] 오늘의 연구동향 (${keywords.join(', ')})`
        : `[FisheryON] 이번 주 연구동향 (${keywords.join(', ')})`;

    const emailParams = new EmailParams()
      .setFrom(sentFrom)
      .setTo(recipients)
      .setSubject(subject)
      .setHtml(html)
      .setText(text);

    const response = await mailerSend.email.send(emailParams);

    console.log('[Email] Sent successfully:', response);
    return true;
  } catch (error) {
    console.error('[Email] Send failed:', error);
    return false;
  }
}

/**
 * HTML 이메일 생성
 */
function generateTrendsHTML(
  trends: TrendEmailData['trends'],
  keywords: string[],
  frequency: 'daily' | 'weekly'
): string {
  const periodText = frequency === 'daily' ? '오늘' : '이번 주';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FisheryON 연구동향</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      line-height: 1.6;
      color: #1f2937;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f9fafb;
    }
    .header {
      background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%);
      color: white;
      padding: 30px;
      border-radius: 12px 12px 0 0;
      text-align: center;
    }
    .header h1 {
      margin: 0 0 10px 0;
      font-size: 24px;
    }
    .header p {
      margin: 0;
      opacity: 0.9;
    }
    .content {
      background: white;
      padding: 30px;
      border-radius: 0 0 12px 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    .keywords {
      background: #f0fdfa;
      border-left: 4px solid #14b8a6;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
    }
    .keywords strong {
      color: #0f766e;
    }
    .trend-item {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 20px;
      margin: 15px 0;
      transition: box-shadow 0.2s;
    }
    .trend-item:hover {
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }
    .trend-title {
      font-size: 16px;
      font-weight: 600;
      color: #0891b2;
      margin: 0 0 10px 0;
    }
    .trend-title a {
      color: inherit;
      text-decoration: none;
    }
    .trend-title a:hover {
      text-decoration: underline;
    }
    .trend-meta {
      font-size: 14px;
      color: #6b7280;
      margin: 8px 0;
    }
    .trend-keywords {
      margin-top: 10px;
    }
    .keyword-tag {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      margin: 4px 4px 4px 0;
    }
    .footer {
      text-align: center;
      margin-top: 30px;
      padding: 20px;
      color: #6b7280;
      font-size: 14px;
    }
    .footer a {
      color: #0891b2;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🐟 FisheryON 연구동향</h1>
    <p>${periodText} 수산과학 최신 연구를 확인하세요</p>
  </div>

  <div class="content">
    <div class="keywords">
      <strong>추적 중인 키워드:</strong> ${keywords.join(', ')}
    </div>

    ${trends.length === 0 ? `
      <p style="text-align: center; color: #6b7280; padding: 40px 20px;">
        ${periodText} 새로운 논문이 없습니다.
      </p>
    ` : `
      <p><strong>총 ${trends.length}개의 새 논문을 발견했습니다:</strong></p>

      ${trends.map((trend, idx) => `
        <div class="trend-item">
          <div class="trend-title">
            ${idx + 1}. <a href="${trend.url}" target="_blank">${trend.title}</a>
          </div>
          ${trend.authors.length > 0 ? `
            <div class="trend-meta">
              📝 ${trend.authors.slice(0, 3).join(', ')}${trend.authors.length > 3 ? ' et al.' : ''}
            </div>
          ` : ''}
          ${trend.journal ? `
            <div class="trend-meta">
              📚 ${trend.journal}
            </div>
          ` : ''}
          ${trend.publicationYear ? `
            <div class="trend-meta">
              📅 ${trend.publicationYear}
            </div>
          ` : ''}
          <div class="trend-keywords">
            ${trend.matchedKeywords.map(kw => `<span class="keyword-tag">${kw}</span>`).join('')}
          </div>
        </div>
      `).join('')}
    `}
  </div>

  <div class="footer">
    <p>
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/trends">FisheryON에서 더 보기</a> |
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/settings">구독 설정</a>
    </p>
    <p style="margin-top: 15px; font-size: 12px;">
      이 메일을 받고 싶지 않으시다면 설정에서 구독을 취소할 수 있습니다.
    </p>
  </div>
</body>
</html>
  `.trim();
}

/**
 * 텍스트 이메일 생성 (HTML 미지원 클라이언트용)
 */
function generateTrendsText(
  trends: TrendEmailData['trends'],
  keywords: string[],
  frequency: 'daily' | 'weekly'
): string {
  const periodText = frequency === 'daily' ? '오늘' : '이번 주';

  let text = `FisheryON 연구동향 - ${periodText}\n\n`;
  text += `추적 중인 키워드: ${keywords.join(', ')}\n\n`;
  text += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (trends.length === 0) {
    text += `${periodText} 새로운 논문이 없습니다.\n\n`;
  } else {
    text += `총 ${trends.length}개의 새 논문을 발견했습니다:\n\n`;

    trends.forEach((trend, idx) => {
      text += `${idx + 1}. ${trend.title}\n`;
      if (trend.authors.length > 0) {
        text += `   저자: ${trend.authors.slice(0, 3).join(', ')}${trend.authors.length > 3 ? ' et al.' : ''}\n`;
      }
      if (trend.journal) {
        text += `   저널: ${trend.journal}\n`;
      }
      if (trend.publicationYear) {
        text += `   발행연도: ${trend.publicationYear}\n`;
      }
      text += `   키워드: ${trend.matchedKeywords.join(', ')}\n`;
      text += `   링크: ${trend.url}\n\n`;
    });
  }

  text += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `FisheryON에서 더 보기: ${process.env.NEXT_PUBLIC_APP_URL}/trends\n`;
  text += `구독 설정: ${process.env.NEXT_PUBLIC_APP_URL}/settings\n`;

  return text;
}

/**
 * 테스트 이메일 전송
 */
export async function sendTestEmail(to: string): Promise<boolean> {
  const testData: TrendEmailData = {
    to,
    toName: '테스트 사용자',
    trends: [
      {
        title: 'Climate change impacts on fisheries: a test paper',
        url: 'https://example.com/paper1',
        authors: ['Kim J', 'Lee S', 'Park M'],
        journal: 'Marine Biology',
        publicationYear: 2026,
        matchedKeywords: ['climate change', 'fisheries'],
      },
    ],
    keywords: ['climate change', 'fisheries'],
    frequency: 'daily',
  };

  return sendTrendsEmail(testData);
}
