import React from 'react';
import ScheduleClient from '@/components/ScheduleClient';
import { loadPublicHomeData } from '@/lib/homeData';

export const revalidate = 300;

export default async function SchedulePage() {
  const initialData = await loadPublicHomeData();
  return <ScheduleClient initialData={initialData} />;
}
