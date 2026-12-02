import React from 'react';
import ClerkNoUiProvider from '@/components/auth/ClerkNoUiProvider';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <ClerkNoUiProvider>{children}</ClerkNoUiProvider>;
}
