import { Loader2, HardDrive, Mail, ShieldCheck, Cloud } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ASSETS } from "../data/studioData";

interface AuthGateProps {
  isChecking: boolean;
  isSigningIn: boolean;
  notice: string | null;
  onSignIn: () => void;
  onContinueLocal: () => void;
}

export function AuthGate({
  isChecking,
  isSigningIn,
  notice,
  onSignIn,
  onContinueLocal,
}: AuthGateProps) {
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-[#a9b3c4]">
          <Loader2 size={18} className="animate-spin text-[#ff6b35]" />
          <span>Opening Nastor AI Studio...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-[4px] overflow-hidden border border-[#ff6b35]/28 bg-[#18120e] shadow-2xl">
        {/* Visual column */}
        <div className="md:col-span-5 relative min-h-[240px] flex flex-col justify-end p-6">
          <img
            src={ASSETS.studioBanner}
            alt="Lukulu Recordings analog studio control room"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c0d10] via-[#0c0d10]/65 to-[#0c0d10]/20" />
          <div className="relative z-10 space-y-2">
            <BrandMark />
            <p className="text-xs text-[#a9b3c4] leading-relaxed">
              Afro House, Afro-Tech & 3-Step production command centre · Lukulu Recordings, Ladysmith.
            </p>
          </div>
        </div>

        {/* Connect column */}
        <div className="md:col-span-7 p-7 sm:p-9 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#ff6b35]">Studio sign-in</p>
            <h1 className="font-display text-3xl font-semibold text-[#e8ecf4] tracking-tight leading-tight">
              Connect your studio account
            </h1>
            <p className="text-sm text-[#a9b3c4] leading-relaxed">
              Sign in with Google to sync projects, calendars, presets, and sound profiles in Firestore, back up stems and manifests to Google Drive, and manage studio emails through Gmail with your explicit permission.
            </p>
          </div>

          <ul className="space-y-2.5 text-xs text-[#a9b3c4]">
            <li className="flex items-center gap-2.5">
              <Cloud size={15} className="text-[#ff6b35] shrink-0" />
              Cloud-synced projects, sound profile, presets & calendar via Firestore
            </li>
            <li className="flex items-center gap-2.5">
              <HardDrive size={15} className="text-[#ff6b35] shrink-0" />
              Google Drive browser and manual project backup uploads
            </li>
            <li className="flex items-center gap-2.5">
              <Mail size={15} className="text-[#ff6b35] shrink-0" />
              Gmail inbox view and confirmed release/collaboration sends
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck size={15} className="text-[#00f2a1] shrink-0" />
              Access tokens remain in memory only; every send or delete requires confirmation
            </li>
          </ul>

          {notice && (
            <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-4 py-2.5 text-xs text-[#e8ecf4]">
              {notice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {/* Official-style Sign in with Google button */}
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center gap-3 px-5 py-2.5 rounded-[4px] bg-white text-[#1f1f1f] hover:bg-[#f2f2f2] font-medium text-sm shadow transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isSigningIn ? "Signing in..." : "Sign in with Google"}</span>
            </button>

            <button
              type="button"
              onClick={onContinueLocal}
              className="px-4 py-2.5 rounded-[4px] text-xs font-medium text-[#a9b3c4] hover:text-[#e8ecf4] hover:bg-[#e8ecf4]/8 transition-colors cursor-pointer"
            >
              Work offline locally
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
