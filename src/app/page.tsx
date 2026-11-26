import React from 'react';
import ScheduleClient from '@/components/ScheduleClient';
import { loadHomeDashboardData } from '@/lib/homeData';

export const dynamic = 'force-dynamic';

export default async function SchedulePage() {
  const initialData = await loadHomeDashboardData();
  return <ScheduleClient initialData={initialData} />;
}
