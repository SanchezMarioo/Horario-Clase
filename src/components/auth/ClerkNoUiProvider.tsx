import React from 'react';
import { ClerkProvider } from '@clerk/nextjs';

const CLERK_NO_UI_PROPS: { prefetchUI: false } = { prefetchUI: false };

export default function ClerkNoUiProvider({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <ClerkProvider {...CLERK_NO_UI_PROPS}>{children}</ClerkProvider>;
}
