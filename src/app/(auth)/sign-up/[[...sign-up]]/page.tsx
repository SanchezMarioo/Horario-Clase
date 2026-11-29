import { SignUp } from '@clerk/nextjs';
import { ClerkAuthFrame, clerkWarmPaperAppearance } from '@/components/auth/ClerkAuthFrame';

export default function SignUpPage() {
  return (
    <ClerkAuthFrame>
      <SignUp appearance={clerkWarmPaperAppearance} />
    </ClerkAuthFrame>
  );
}
