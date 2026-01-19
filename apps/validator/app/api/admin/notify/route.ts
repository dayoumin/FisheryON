export const dynamic = 'force-static';

import { NextRequest, NextResponse } from 'next/server';

// Tauri 빌드 시 정적 내보내기 지원

interface NotificationData {
  type: 'col_index_update' | 'col_version_update' | 'lpsn_update' | 'system_error';
  title: string;
  message: string;
  fileUrl?: string;
  metadata?: {
    totalSpecies?: number;
    indexedSpecies?: number;
    totalKeys?: number;
    fileSizeMB?: number;
    oldVersion?: string;
    newVersion?: string;
    oldModified?: string;
    newModified?: string;
    alias?: string;
    [key: string]: string | number | boolean | undefined;
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, title, message, fileUrl, metadata }: NotificationData = body;

    // 강화된 입력 검증
    if (!type || !title || !message) {
      return NextResponse.json(
        { error: 'Type, title, and message are required' },
        { status: 400 }
      );
    }

    // 타입 검증
    if (typeof type !== 'string' || typeof title !== 'string' || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Type, title, and message must be strings' },
        { status: 400 }
      );
    }

    // 길이 제한 검증
    if (title.length > 256 || message.length > 2000) {
      return NextResponse.json(
        { error: 'Title max 256 chars, message max 2000 chars' },
        { status: 400 }
      );
    }

    // 허용된 타입 검증
    const validTypes = ['col_index_update', 'col_version_update', 'lpsn_update', 'system_error'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid notification type' },
        { status: 400 }
      );
    }

    // URL 검증 (fileUrl이 제공된 경우)
    if (fileUrl) {
      try {
        const url = new URL(fileUrl);
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new Error('Invalid protocol');
        }
      } catch {
        return NextResponse.json(
          { error: 'Invalid fileUrl format' },
          { status: 400 }
        );
      }
    }

    // XSS 방지를 위한 기본 sanitization
    const sanitize = (str: string) => str.replace(/<[^>]*>/g, '').trim();
    const sanitizedTitle = sanitize(title);
    const sanitizedMessage = sanitize(message);

    const discordWebhookUrl = process.env.DISCORD_WEBHOOK_URL;

    if (!discordWebhookUrl) {
      console.log('Development mode - Notification:', { type, title, message });
      return NextResponse.json({
        success: true,
        message: 'Notification logged (development mode)'
      });
    }

    // Create Discord embed based on notification type
    let embed;

    switch (type) {
      case 'col_index_update':
        embed = {
          title: sanitizedTitle,
          description: sanitizedMessage,
          color: 0x2E7D32, // Green
          fields: [
            {
              name: '📁 파일 위치',
              value: fileUrl || 'public/data/col-typo-index.json',
              inline: false
            }
          ],
          timestamp: new Date().toISOString()
        };

        if (metadata) {
          if (metadata.totalSpecies) {
            embed.fields.push({
              name: '📊 통계',
              value: `• 총 학명: ${metadata.totalSpecies?.toLocaleString()}개\n• 인덱싱된 학명: ${metadata.indexedSpecies?.toLocaleString()}개\n• 인덱스 키: ${metadata.totalKeys?.toLocaleString()}개`,
              inline: false
            });
          }

          if (metadata.fileSizeMB) {
            embed.fields.push({
              name: '💾 파일 크기',
              value: `${metadata.fileSizeMB}MB`,
              inline: true
            });
          }
        }
        break;

      case 'col_version_update':
        embed = {
          title: sanitizedTitle,
          description: sanitizedMessage,
          color: 0xFF9800, // Orange
          fields: [
            {
              name: '📊 버전 변경',
              value: `• 이전: ${metadata?.oldVersion || 'Unknown'} (${metadata?.oldModified || 'Unknown'})\n• 현재: ${metadata?.newVersion || 'Unknown'} (${metadata?.newModified || 'Unknown'})`,
              inline: false
            }
          ],
          timestamp: new Date().toISOString()
        };

        if (metadata?.alias) {
          embed.fields.push({
            name: '🏷️ DB 별칭',
            value: metadata.alias,
            inline: true
          });
        }
        break;

      case 'lpsn_update':
        embed = {
          title: sanitizedTitle,
          description: sanitizedMessage,
          color: 0x1976D2, // Blue
          timestamp: new Date().toISOString()
        };
        break;

      case 'system_error':
        embed = {
          title: sanitizedTitle,
          description: sanitizedMessage,
          color: 0xD32F2F, // Red
          timestamp: new Date().toISOString()
        };
        break;
    }

    // Send Discord notification
    try {
      const response = await fetch(discordWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'Species Checker Bot',
          embeds: [embed]
        })
      });

      if (!response.ok) {
        throw new Error(`Discord API returned ${response.status}`);
      }

      console.log(`✅ Discord notification sent: ${type}`);

    } catch (discordError) {
      console.error('Discord notification failed:', discordError);
      return NextResponse.json(
        { error: 'Failed to send Discord notification' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Notification sent successfully'
    });

  } catch (error) {
    console.error('Notification processing error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}