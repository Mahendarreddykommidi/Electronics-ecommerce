import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { auth, googleProvider } from '../../lib/firebase';
import { Button } from '../ui';

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success('Signed in successfully.');
      onClose();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user') {
        toast.error('Sign-in could not be completed. Please allow popups and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-2xl dark:border-neutral-800 dark:bg-neutral-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              Sign in to Voltra
            </h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              Access saved addresses, live order tracking, GST invoices, and wishlists.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-8 space-y-4">
          <Button
            variant="dark"
            size="lg"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={loading}
          >
            {loading ? 'Opening Google...' : 'Continue with Google'}
          </Button>
          <div className="flex items-start gap-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-900 p-3.5 text-xs text-neutral-600 dark:text-neutral-400">
            <ShieldCheck className="h-4 w-4 text-[#0066FF] shrink-0 mt-0.5" />
            <span>
              Secured by Google OAuth via Firebase Authentication. Administrator accounts unlock the /admin console automatically.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
