import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  MonitorDown,
  Smartphone,
  Terminal,
  WifiOff,
  X,
} from "lucide-react";
import {
  DEFAULT_SAMPLE_PATH,
  DEFAULT_WINDOWS_FL_EXE,
  DEFAULT_WINDOWS_FL_PATH,
  generateUnixEasyInstallerSh,
  generateWindowsEasyInstallerBat,
  normalizeWindowsPathInput,
  triggerTextDownload,
} from "../lib/flBridgeKit";
import { useOnlineStatus, usePWAInstall } from "../lib/usePWAInstall";

function getSavedComputerPaths() {
  try {
    const rawFlPath = normalizeWindowsPathInput(localStorage.getItem("nastor_fl_folder_note") || "");
    const rawFlExe = normalizeWindowsPathInput(localStorage.getItem("nastor_fl_exe_note") || "");
    const rawSample = normalizeWindowsPathInput(localStorage.getItem("nastor_sample_folder_note") || "");
    return {
      flPath:
        !rawFlPath || rawFlPath === "D:\\Image-Line\\FL Studio"
          ? DEFAULT_WINDOWS_FL_PATH
          : rawFlPath,
      flExe:
        !rawFlExe || rawFlExe === "D:\\Image-Line\\FL Studio\\FL64.exe"
          ? DEFAULT_WINDOWS_FL_EXE
          : rawFlExe,
      samplePath: rawSample || DEFAULT_SAMPLE_PATH,
    };
  } catch {
    return {
      flPath: DEFAULT_WINDOWS_FL_PATH,
      flExe: DEFAULT_WINDOWS_FL_EXE,
      samplePath: DEFAULT_SAMPLE_PATH,
    };
  }
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-[4px] border border-[#e8863c]/50 bg-[#1e1813] px-3 py-2 text-xs font-mono-tabular text-[#fdfaf6] shadow-2xl"
    >
      <WifiOff size={13} className="text-[#e8863c] shrink-0" />
      <span>Offline Mode — Local workspace & Web Audio tools ready</span>
    </div>
  );
}

export function InstallAppModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { isInstallable, isInstalled, isIOS, isMac, isInIframe, install } = usePWAInstall();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  if (!open) return null;

  const appUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleNativeInstall = async () => {
    const ok = await install();
    if (ok) {
      setDownloadedNotice("Nastor AI Studio installed! You can launch it from your Desktop / Start Menu.");
    }
  };

  const handleDownloadWindowsInstaller = () => {
    const paths = getSavedComputerPaths();
    const bat = generateWindowsEasyInstallerBat({
      appUrl,
      flPath: paths.flPath,
      flExe: paths.flExe,
      samplePath: paths.samplePath,
    });
    triggerTextDownload("Nastor-AI-Studio-Easy-Setup.bat", bat, "application/x-bat;charset=utf-8");
    setDownloadedNotice(
      "Downloaded Nastor-AI-Studio-Easy-Setup.bat — double-click it to create your Desktop/Start Menu app & FL Bridge."
    );
  };

  const handleDownloadUnixInstaller = () => {
    const paths = getSavedComputerPaths();
    const sh = generateUnixEasyInstallerSh({
      appUrl,
      flPath: paths.flPath,
      flExe: paths.flExe,
      samplePath: paths.samplePath,
    });
    triggerTextDownload("Nastor-AI-Studio-Setup.sh", sh, "text/x-shellscript;charset=utf-8");
    setDownloadedNotice(
      "Downloaded Nastor-AI-Studio-Setup.sh — run `bash ~/Downloads/Nastor-AI-Studio-Setup.sh` to install desktop launcher."
    );
  };

  const copyAppUrl = () => {
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
        className="w-full max-w-2xl studio-surface-warm border border-[#f8eee4]/15 rounded-[6px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#f8eee4]/10 flex items-center justify-between gap-4 bg-[#15110d]">
          <div>
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#c87a32]">
              Lukulu Heritage Record House · Desktop & Offline Install
            </p>
            <h2 id="install-modal-title" className="font-display text-2xl font-semibold text-[#fdfaf6]">
              Install Nastor AI Studio on Your Computer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="h-8 w-8 rounded-[4px] border border-[#f8eee4]/12 bg-[#271f19] text-[#b8a89b] hover:text-[#fdfaf6] hover:border-[#e8863c] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {downloadedNotice && (
            <div className="rounded-[4px] border border-[#c9f34a]/45 bg-[#c9f34a]/10 px-4 py-2.5 text-xs text-[#c9f34a] font-mono-tabular">
              {downloadedNotice}
            </div>
          )}

          {/* Option 1: 1-Click Windows Easy Installer */}
          <section className="rounded-[4px] border border-[#e8863c]/40 bg-[#15110d] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-[4px] bg-[#e8863c]/15 border border-[#e8863c]/40 flex items-center justify-center shrink-0">
                  <MonitorDown size={18} className="text-[#e8863c]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#fdfaf6]">
                      1-Click Windows Desktop + FL Bridge Installer
                    </h3>
                    <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#c9f34a]">
                      Recommended · Windows 10/11
                    </span>
                  </div>
                  <p className="text-xs text-[#b8a89b] leading-relaxed mt-0.5">
                    Downloads one tiny <span className="font-mono-tabular text-[#fdfaf6]">.bat</span> installer. Double-click it once to install into{" "}
                    <span className="font-mono-tabular text-[#fdfaf6]">%LOCALAPPDATA%\NastorAIStudio</span>, create Desktop & Start Menu icons, set up your local FL Studio Bridge, and launch Nastor AI Studio in its own app window.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadWindowsInstaller}
                className="btn-wood-primary px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Download size={14} />
                Download Easy Windows Setup (.bat)
              </button>
              <button
                type="button"
                onClick={handleDownloadUnixInstaller}
                className="btn-wood px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Terminal size={13} className="text-[#c87a32]" />
                {isMac ? "Download macOS Easy Setup (.sh)" : "macOS / Linux Setup (.sh)"}
              </button>
            </div>
          </section>

          {/* Option 2: Direct Browser App (PWA) */}
          <section className="rounded-[4px] border border-[#f8eee4]/12 bg-[#15110d] p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-[4px] bg-[#271f19] border border-[#f8eee4]/12 flex items-center justify-center shrink-0">
                {isIOS ? <Smartphone size={18} className="text-[#c87a32]" /> : <Laptop size={18} className="text-[#c87a32]" />}
              </div>
              <div className="space-y-1 flex-1">
                <h3 className="font-display text-lg font-semibold text-[#fdfaf6]">
                  Instant Browser App Install (PWA · Offline Ready)
                </h3>
                {isInstalled ? (
                  <p className="text-xs text-[#c9f34a]">
                    Running in installed standalone mode right now.
                  </p>
                ) : isInstallable ? (
                  <p className="text-xs text-[#b8a89b]">
                    Your browser is ready to install Nastor AI Studio directly onto your desktop and dock with offline caching.
                  </p>
                ) : isIOS ? (
                  <p className="text-xs text-[#b8a89b] leading-relaxed">
                    On iPhone or iPad Safari: tap the <strong className="text-[#fdfaf6]">Share</strong> button, scroll down, and tap{" "}
                    <strong className="text-[#fdfaf6]">Add to Home Screen</strong>.
                  </p>
                ) : isInIframe ? (
                  <p className="text-xs text-[#b8a89b] leading-relaxed">
                    You are currently viewing inside an embedded frame. Open the standalone studio tab first, then click{" "}
                    <strong className="text-[#fdfaf6]">Install App</strong> in the header or address bar.
                  </p>
                ) : (
                  <p className="text-xs text-[#b8a89b] leading-relaxed">
                    In Chrome or Microsoft Edge, click the <strong className="text-[#fdfaf6]">Install</strong> icon at the right edge of the address bar (or menu &rarr; <strong className="text-[#fdfaf6]">Save and share / Apps &rarr; Install Nastor AI Studio</strong>).
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={handleNativeInstall}
                  className="btn-wood-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorDown size={14} />
                  Install Desktop App Now
                </button>
              )}
              {isInIframe && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-wood px-3.5 py-2 text-xs inline-flex items-center gap-1.5 text-[#fdfaf6] hover:border-[#e8863c]"
                >
                  <ExternalLink size={13} className="text-[#e8863c]" />
                  Open Standalone Studio Tab
                </a>
              )}
              <button
                type="button"
                onClick={copyAppUrl}
                className="btn-wood px-3 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedUrl ? <Check size={13} className="text-[#c9f34a]" /> : <Copy size={13} />}
                {copiedUrl ? "Studio URL copied" : "Copy Studio URL"}
              </button>
            </div>
          </section>

          {/* Option 3: Running source folder locally */}
          <section className="rounded-[4px] border border-[#f8eee4]/10 bg-[#0c0907] px-4 py-3 text-[11.5px] text-[#b8a89b] space-y-1">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#c87a32]">
              Full Local Source Setup (Optional)
            </p>
            <p>
              If you also downloaded the full project source folder, double-click{" "}
              <span className="font-mono-tabular text-[#fdfaf6]">install.bat</span> on Windows (or run{" "}
              <span className="font-mono-tabular text-[#fdfaf6]">./install.sh</span> on Mac/Linux) to install dependencies, build, and launch locally on{" "}
              <span className="font-mono-tabular text-[#fdfaf6]">http://localhost:3000</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function PWAInstallButton({
  onOpenInstallModal,
  variant = "masthead",
}: {
  onOpenInstallModal: () => void;
  variant?: "masthead" | "drawer";
}) {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Hide masthead CTA once already launched in standalone installed window
  if (isInstalled && variant === "masthead") {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    onOpenInstallModal();
  };

  if (variant === "drawer") {
    return (
      <button
        type="button"
        onClick={onOpenInstallModal}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[4px] border border-[#c9f34a]/35 bg-[#0c0907] text-xs font-medium text-[#c9f34a] hover:bg-[#c9f34a]/10 cursor-pointer"
      >
        <MonitorDown size={13} />
        <span>{isInstalled ? "Desktop Installer Kit" : "Install on Computer"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title="Install Nastor AI Studio on your computer"
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[#271f19] border border-[#e8863c]/40 text-[11px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] hover:text-[#e8863c] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
    >
      <MonitorDown size={12} className="text-[#e8863c]" />
      <span className="hidden sm:inline">{isInstallable ? "Install App" : "Desktop Install"}</span>
    </button>
  );
}
