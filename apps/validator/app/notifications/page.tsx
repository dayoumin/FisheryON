'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bell } from 'lucide-react';

export default function NotificationsPage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="h-6 w-6" />
          알림
        </h1>
        <p className="text-muted-foreground">
          새 소식 알림
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>알림 목록</CardTitle>
          <CardDescription>
            팔로우한 항목의 새 소식
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>알림이 없습니다</p>
            <p className="text-sm mt-2">
              팔로우한 항목에 새 소식이 있으면 여기에 표시됩니다
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
