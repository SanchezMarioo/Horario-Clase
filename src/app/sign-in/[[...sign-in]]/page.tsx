import { SignIn } from '@clerk/nextjs';
import Link from 'next/link';

export default function SignInPage() {
  return (
    <div className="w-full max-w-md flex flex-col items-center justify-center min-h-[75vh] py-8">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors bg-[var(--bg-panel)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] px-3.5 py-2 rounded-[3px]"
      >
        <span>←</span> Volver al horario
      </Link>

      <div className="w-full flex justify-center">
        <SignIn
          appearance={{
            elements: {
              card: 'bg-[#131715] border border-[rgba(242,239,233,0.17)] rounded-[4px] shadow-2xl',
              headerTitle: 'text-[#f2efe9]',
              headerSubtitle: 'text-[#aeb5ac]',
              socialButtonsBlockButton: 'bg-[#1b211e] border-[rgba(242,239,233,0.17)] text-[#f2efe9] hover:bg-[#222a26]',
              formFieldLabel: 'text-[#aeb5ac]',
              formFieldInput: 'bg-[#090c0b] border-[rgba(242,239,233,0.17)] text-[#f2efe9] placeholder-[#70786e]',
              formButtonPrimary: 'bg-[#34d399] hover:bg-[#4adeaa] text-[#05140e] font-bold',
              footerActionLink: 'text-[#34d399] hover:text-[#4adeaa]',
            },
          }}
        />
      </div>
    </div>
  );
}
