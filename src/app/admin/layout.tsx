import React from 'react';
import { ClerkProvider } from '@clerk/nextjs';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkNoUiProps = { prefetchUI: false } as Record<string, unknown>;
  return <ClerkProvider {...clerkNoUiProps}>{children}</ClerkProvider>;
}
