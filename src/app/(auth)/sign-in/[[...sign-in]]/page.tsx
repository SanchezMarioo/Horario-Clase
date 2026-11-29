import { SignIn } from '@clerk/nextjs';
import { ClerkAuthFrame, clerkWarmPaperAppearance } from '@/components/auth/ClerkAuthFrame';

export default function SignInPage() {
  return (
    <ClerkAuthFrame>
      <SignIn appearance={clerkWarmPaperAppearance} />
    </ClerkAuthFrame>
  );
}
