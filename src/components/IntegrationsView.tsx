import { useEffect, useState } from "react";
import {
  Cloud,
  HardDrive,
  Mail,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
  ExternalLink,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  Music2,
  Cpu,
  GitBranch,
  ArrowRight,
  Lock,
  FolderOpen,
  CalendarDays,
} from "lucide-react";
import {
  deleteDriveFile,
  DriveFileItem,
  GmailMessageSummary,
  listDriveFiles,
  listGmailMessages,
  sendGmailMessage,
  STUDIO_DRIVE_FOLDER_ID,
  STUDIO_DRIVE_FOLDER_URL,
  uploadBackupToDrive,
  WorkspaceAuthError,
} from "../lib/workspaceApi";
import { NavView, PatternChannel, PublishingInfo } from "../types/studio";
import { audioEngine } from "../lib/audioEngine";

export interface ConfirmRequest {
  title: string;
  description: string;
  items?: string[];
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface IntegrationsViewProps {
  userEmail: string | null;
  accessToken: string | null;
  onSignIn: () => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onBuildBackupJson: () => string;
  channels: PatternChannel[];
  bpm: number;
  swing: number;
  activeSlot: "A" | "B";
  projectId: string;
  onNavigate: (view: NavView) => void;
  publishingInfo?: PublishingInfo;
}

function formatBytes(size?: string): string {
  const n = Number(size);
  if (!n || Number.isNaN(n)) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function IntegrationsView({
  userEmail,
  accessToken,
  onSignIn,
  onRequestConfirm,
  onBuildBackupJson,
  channels,
  bpm,
  swing,
  activeSlot,
  projectId,
  onNavigate,
  publishingInfo,
}: IntegrationsViewProps) {
  // Google Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveQuery, setDriveQuery] = useState("");
  const [driveScope, setDriveScope] = useState<"studio" | "all">("studio");
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveNeedsReauth, setDriveNeedsReauth] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const [uploadingJson, setUploadingJson] = useState(false);
  const [uploadingWav, setUploadingWav] = useState(false);

  // Gmail state
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [mailQuery, setMailQuery] = useState("");
  const [mailLoading, setMailLoading] = useState(false);
  const [mailError, setMailError] = useState<string | null>(null);
  const [mailNeedsReauth, setMailNeedsReauth] = useState(false);
  const [mailNotice, setMailNotice] = useState<string | null>(null);
  const [mailTo, setMailTo] = useState("");
  const [mailSubject, setMailSubject] = useState("");
  const [mailBody, setMailBody] = useState("");

  const fetchDrive = async (q = driveQuery, scope = driveScope) => {
    if (!accessToken) return;
    setDriveLoading(true);
    setDriveError(null);
    setDriveNeedsReauth(false);
    try {
      const files = await listDriveFiles(
        accessToken,
        q,
        25,
        scope === "studio" ? STUDIO_DRIVE_FOLDER_ID : undefined
      );
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setDriveNeedsReauth(true);
      }
      setDriveError(err instanceof Error ? err.message : "Could not load Google Drive files.");
    } finally {
      setDriveLoading(false);
    }
  };

  const fetchGmail = async (q = mailQuery) => {
    if (!accessToken) return;
    setMailLoading(true);
    setMailError(null);
    setMailNeedsReauth(false);
    try {
      const items = await listGmailMessages(accessToken, q, 12);
      setMessages(items);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setMailNeedsReauth(true);
      }
      setMailError(err instanceof Error ? err.message : "Could not load Gmail messages.");
    } finally {
      setMailLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchDrive("");
      fetchGmail("");
    } else {
      setDriveFiles([]);
      setMessages([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleUploadBackupJson = async () => {
    if (!accessToken) return;
    const targetFolder = driveScope === "studio" ? STUDIO_DRIVE_FOLDER_ID : undefined;
    const filename = `nastor-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    onRequestConfirm({
      title: "Upload workspace backup to Google Drive?",
      description: targetFolder
        ? "This saves a JSON backup of your projects, calendar, presets, lyrics, prompts, and sound profile inside your linked Studio Drive folder."
        : "This creates a JSON backup of your projects, calendar, presets, lyrics, prompts, and sound profile inside your Google Drive.",
      items: [filename, targetFolder ? `Folder: ${STUDIO_DRIVE_FOLDER_ID}` : "Location: My Drive root"],
      confirmLabel: "Upload backup",
      onConfirm: async () => {
        setUploadingJson(true);
        setDriveNotice(null);
        setDriveError(null);
        try {
          const json = onBuildBackupJson();
          const uploaded = await uploadBackupToDrive(
            accessToken,
            filename,
            json,
            "application/json",
            targetFolder
          );
          setDriveNotice(
            `Uploaded "${uploaded.name}" to ${targetFolder ? "Studio Drive folder" : "Google Drive"}.`
          );
          await fetchDrive(driveQuery, driveScope);
        } catch (err) {
          if (err instanceof WorkspaceAuthError) setDriveNeedsReauth(true);
          setDriveError(err instanceof Error ? err.message : "Backup upload failed.");
        } finally {
          setUploadingJson(false);
        }
      },
    });
  };

  const handleUploadWavLoop = async () => {
    if (!accessToken) return;
    const targetFolder = driveScope === "studio" ? STUDIO_DRIVE_FOLDER_ID : undefined;
    const filename = `${projectId}-pattern-${bpm}bpm.wav`;
    onRequestConfirm({
      title: "Render & upload .wav loop to Google Drive?",
      description: targetFolder
        ? "Renders 2 bars of the active Pattern Desk loop locally via Web Audio and uploads it into your linked Studio Drive folder."
        : "Renders 2 bars of the active Pattern Desk loop locally via Web Audio and uploads it to your Google Drive.",
      items: [filename, targetFolder ? `Folder: ${STUDIO_DRIVE_FOLDER_ID}` : "Location: My Drive root"],
      confirmLabel: "Render & upload",
      onConfirm: async () => {
        setUploadingWav(true);
        setDriveNotice(null);
        setDriveError(null);
        try {
          const blob = await audioEngine.renderPatternToWavBlob(bpm, swing, channels, activeSlot, 2);
          const uploaded = await uploadBackupToDrive(
            accessToken,
            filename,
            blob,
            "audio/wav",
            targetFolder
          );
          setDriveNotice(
            `Uploaded "${uploaded.name}" to ${targetFolder ? "Studio Drive folder" : "Google Drive"}.`
          );
          await fetchDrive(driveQuery, driveScope);
        } catch (err) {
          if (err instanceof WorkspaceAuthError) setDriveNeedsReauth(true);
          setDriveError(err instanceof Error ? err.message : "WAV upload failed.");
        } finally {
          setUploadingWav(false);
        }
      },
    });
  };

  const handleDeleteDrive = (file: DriveFileItem) => {
    if (!accessToken) return;
    onRequestConfirm({
      title: "Delete file from Google Drive?",
      description:
        "This permanently removes the file from your Google Drive. Make sure you have another backup copy before continuing.",
      items: [file.name],
      confirmLabel: "Delete file",
      destructive: true,
      onConfirm: async () => {
        setDriveNotice(null);
        setDriveError(null);
        try {
          await deleteDriveFile(accessToken, file.id);
          setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
          setDriveNotice(`Deleted "${file.name}" from Google Drive.`);
        } catch (err) {
          if (err instanceof WorkspaceAuthError) setDriveNeedsReauth(true);
          setDriveError(err instanceof Error ? err.message : "Could not delete file.");
        }
      },
    });
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !mailTo.trim() || !mailSubject.trim() || !mailBody.trim()) return;
    const to = mailTo.trim();
    const subject = mailSubject.trim();
    const body = mailBody.trim();
    onRequestConfirm({
      title: "Send studio email via Gmail?",
      description: "Confirm the recipient and subject before Nastor AI Studio sends this email on your behalf.",
      items: [`To: ${to}`, `Subject: ${subject}`],
      confirmLabel: "Send email",
      onConfirm: async () => {
        setMailError(null);
        setMailNotice(null);
        try {
          await sendGmailMessage(accessToken, to, subject, body);
          setMailNotice(`Sent "${subject}" to ${to}.`);
          setMailTo("");
          setMailSubject("");
          setMailBody("");
          await fetchGmail(mailQuery);
        } catch (err) {
          if (err instanceof WorkspaceAuthError) setMailNeedsReauth(true);
          setMailError(err instanceof Error ? err.message : "Failed to send email.");
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#a9b3c4] mb-1">Connections & honest capability map</p>
          <h1 className="font-display text-3xl font-semibold text-[#e8ecf4] tracking-tight">
            Cloud, Drive, Gmail & external services
          </h1>
        </div>
        {userEmail && accessToken ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 text-xs text-[#00f2a1] bg-[#00f2a1]/10 border border-[#00f2a1]/25 rounded-[4px] px-3 py-2">
              <ShieldCheck size={14} />
              <span>Connected as {userEmail}</span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 py-2 rounded-[4px] bg-[#181d26] border border-[#e8ecf4]/16 text-[#e8ecf4] hover:border-[#ff6b35] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Google account
          </button>
        )}
      </div>

      {/* FL Studio Cloud (FL Cloud) Honest Explanation Card */}
      <section className="studio-surface-warm rounded-[4px] p-6 space-y-3 border border-[#ff6b35]/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-[4px] bg-[#ff6b35]/18 text-[#ff6b35] flex items-center justify-center shrink-0">
              <Cloud size={19} />
            </div>
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-[#e8ecf4]">
                  FL Studio Cloud (FL Cloud)
                </h2>
                <span className="font-mono-tabular text-[11px] text-[#ff6b35]">
                  No official public API
                </span>
              </div>
              <p className="text-sm text-[#a9b3c4] leading-relaxed">
                Image-Line does not currently publish an official public OAuth or REST API for connecting FL Cloud accounts to third-party apps. For security, Nastor AI Studio will never ask for your FL Cloud password or scrape private Image-Line services.
              </p>
              <p className="text-xs text-[#e8ecf4]/85 leading-relaxed">
                Recommended workflow today: save your <span className="font-mono-tabular">.flp</span> zipped loop packages and stems to your local FL Studio folder and back them up to <strong>Google Drive</strong> below for reliable cross-device cloud storage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("flbridge")}
            className="px-3.5 py-2 rounded-[4px] bg-[#e8ecf4]/10 text-[#e8ecf4] hover:bg-[#ff6b35] hover:text-[#0c0d10] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open FL Bridge
            <ArrowRight size={13} />
          </button>
        </div>
      </section>

      {/* Google Drive & Gmail live panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Google Drive */}
        <section className="xl:col-span-6 studio-surface rounded-[4px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <HardDrive size={18} className="text-[#ff6b35]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#e8ecf4]">Google Drive</h2>
                <p className="text-[11px] text-[#8b96a8]">
                  {accessToken ? "Live API · manual backup destination" : "Sign in to connect Drive"}
                </p>
              </div>
            </div>
            {accessToken && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUploadWavLoop}
                  disabled={uploadingWav}
                  className="px-2.5 py-1.5 rounded-[4px] bg-[#e8ecf4]/10 text-[#e8ecf4] hover:bg-[#e8ecf4]/18 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {uploadingWav ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  Save .wav
                </button>
                <button
                  type="button"
                  onClick={handleUploadBackupJson}
                  disabled={uploadingJson}
                  className="px-3 py-1.5 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {uploadingJson ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  Backup JSON
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] bg-[#0f1218] border border-[#e8ecf4]/8 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen size={14} className="text-[#ff6b35] shrink-0" />
              <span className="text-[11px] font-mono-tabular text-[#a9b3c4] truncate">
                Studio folder: <span className="text-[#e8ecf4]">{STUDIO_DRIVE_FOLDER_ID}</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {accessToken && (
                <div className="flex items-center p-0.5 rounded-[4px] bg-[#181d26] border border-[#e8ecf4]/10">
                  <button
                    type="button"
                    onClick={() => {
                      setDriveScope("studio");
                      fetchDrive(driveQuery, "studio");
                    }}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-mono-tabular cursor-pointer ${
                      driveScope === "studio"
                        ? "bg-[#ff6b35] text-[#0c0d10] font-bold"
                        : "text-[#8b96a8] hover:text-[#e8ecf4]"
                    }`}
                  >
                    Studio folder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDriveScope("all");
                      fetchDrive(driveQuery, "all");
                    }}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-mono-tabular cursor-pointer ${
                      driveScope === "all"
                        ? "bg-[#ff6b35] text-[#0c0d10] font-bold"
                        : "text-[#8b96a8] hover:text-[#e8ecf4]"
                    }`}
                  >
                    All Drive
                  </button>
                </div>
              )}
              <a
                href={STUDIO_DRIVE_FOLDER_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-[#e8ecf4]/12 text-[10px] font-mono-tabular text-[#e8ecf4] hover:border-[#ff6b35]"
              >
                Open
                <ExternalLink size={11} />
              </a>
            </div>
          </div>

          {!accessToken ? (
            <div className="flex-1 rounded-[4px] bg-[#0c0d10]/70 border border-[#e8ecf4]/10 p-6 flex flex-col items-center justify-center text-center gap-3">
              <Lock size={22} className="text-[#8b96a8]" />
              <p className="text-sm text-[#a9b3c4] max-w-sm">
                Connect your Google account to browse your linked Studio Drive folder, upload `.wav` pattern loops, or back up your studio manifest.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 rounded-[4px] bg-white text-[#1f1f1f] hover:bg-[#f2f2f2] text-xs font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchDrive(driveQuery, driveScope);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b96a8]" />
                  <input
                    type="search"
                    value={driveQuery}
                    onChange={(e) => setDriveQuery(e.target.value)}
                    placeholder={
                      driveScope === "studio"
                        ? "Filter Studio Drive folder by name..."
                        : "Filter all Drive files by name..."
                    }
                    className="w-full bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] pl-9 pr-3 py-2 text-xs text-[#e8ecf4] placeholder:text-[#8b96a8] focus:border-[#ff6b35] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={driveLoading}
                  className="h-8 w-8 rounded-[4px] bg-[#e8ecf4]/10 text-[#e8ecf4] hover:bg-[#e8ecf4]/18 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Refresh Drive files"
                >
                  <RefreshCw size={14} className={driveLoading ? "animate-spin" : ""} />
                </button>
              </form>

              {driveNotice && (
                <p className="text-xs text-[#00f2a1] bg-[#00f2a1]/10 border border-[#00f2a1]/25 rounded-[4px] px-3 py-2">
                  {driveNotice}
                </p>
              )}

              {driveError && (
                <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-3 py-2.5 text-xs text-[#e8ecf4] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    {driveError}
                  </span>
                  {driveNeedsReauth && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="px-2.5 py-1 rounded bg-[#e8ecf4] text-[#0c0d10] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sign in again
                    </button>
                  )}
                </div>
              )}

              <div className="flex-1 divide-y divide-[#e8ecf4]/8 max-h-[340px] overflow-y-auto rounded-[4px] bg-[#0c0d10]/60 border border-[#e8ecf4]/8">
                {driveLoading ? (
                  <div className="p-6 text-center text-xs text-[#8b96a8] inline-flex items-center justify-center gap-2 w-full">
                    <Loader2 size={14} className="animate-spin text-[#ff6b35]" />
                    Loading Drive files...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#8b96a8]">
                    No matching files found in your Google Drive.
                  </div>
                ) : (
                  driveFiles.map((file) => (
                    <div key={file.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#e8ecf4]/[0.03]">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#e8ecf4] truncate">{file.name}</p>
                        <p className="text-[11px] text-[#8b96a8] font-mono-tabular">
                          {file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : ""}
                          {file.size ? ` · ${formatBytes(file.size)}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${file.name} in Google Drive`}
                            className="h-7 w-7 rounded text-[#a9b3c4] hover:text-[#e8ecf4] hover:bg-[#e8ecf4]/10 flex items-center justify-center"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteDrive(file)}
                          aria-label={`Delete ${file.name}`}
                          className="h-7 w-7 rounded text-[#8b96a8] hover:text-[#e8ecf4] hover:bg-[#8e2b18]/50 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>

        {/* Gmail */}
        <section className="xl:col-span-6 studio-surface rounded-[4px] p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mail size={18} className="text-[#ff6b35]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#e8ecf4]">Gmail</h2>
                <p className="text-[11px] text-[#8b96a8]">
                  {accessToken ? "Live API · send requires confirmation" : "Sign in to connect Gmail"}
                </p>
              </div>
            </div>
            {accessToken && (
              <button
                type="button"
                onClick={() => fetchGmail(mailQuery)}
                disabled={mailLoading}
                className="h-8 w-8 rounded-[4px] bg-[#e8ecf4]/10 text-[#e8ecf4] hover:bg-[#e8ecf4]/18 flex items-center justify-center cursor-pointer"
                aria-label="Refresh Gmail"
              >
                <RefreshCw size={14} className={mailLoading ? "animate-spin" : ""} />
              </button>
            )}
          </div>

          {!accessToken ? (
            <div className="flex-1 rounded-[4px] bg-[#0c0d10]/70 border border-[#e8ecf4]/10 p-6 flex flex-col items-center justify-center text-center gap-3">
              <Lock size={22} className="text-[#8b96a8]" />
              <p className="text-sm text-[#a9b3c4] max-w-sm">
                Connect your Google account to view recent studio emails and send label or collaboration updates after confirming.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 rounded-[4px] bg-white text-[#1f1f1f] hover:bg-[#f2f2f2] text-xs font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchGmail(mailQuery);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b96a8]" />
                  <input
                    type="search"
                    value={mailQuery}
                    onChange={(e) => setMailQuery(e.target.value)}
                    placeholder="Search Gmail (e.g. stems, master, remix)..."
                    className="w-full bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] pl-9 pr-3 py-2 text-xs text-[#e8ecf4] placeholder:text-[#8b96a8] focus:border-[#ff6b35] focus:outline-none"
                  />
                </div>
              </form>

              {mailNotice && (
                <p className="text-xs text-[#00f2a1] bg-[#00f2a1]/10 border border-[#00f2a1]/25 rounded-[4px] px-3 py-2">
                  {mailNotice}
                </p>
              )}

              {mailError && (
                <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-3 py-2.5 text-xs text-[#e8ecf4] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    {mailError}
                  </span>
                  {mailNeedsReauth && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="px-2.5 py-1 rounded bg-[#e8ecf4] text-[#0c0d10] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sign in again
                    </button>
                  )}
                </div>
              )}

              <div className="divide-y divide-[#e8ecf4]/8 max-h-[160px] overflow-y-auto rounded-[4px] bg-[#0c0d10]/60 border border-[#e8ecf4]/8">
                {mailLoading ? (
                  <div className="p-5 text-center text-xs text-[#8b96a8] inline-flex items-center justify-center gap-2 w-full">
                    <Loader2 size={14} className="animate-spin text-[#ff6b35]" />
                    Loading inbox...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-5 text-center text-xs text-[#8b96a8]">
                    No Gmail messages matched this search.
                  </div>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="px-3.5 py-2.5 space-y-0.5 hover:bg-[#e8ecf4]/[0.03]">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-medium text-[#e8ecf4] truncate">{m.subject}</p>
                        <span className="text-[10px] text-[#8b96a8] shrink-0">{m.from.split("<")[0].trim()}</span>
                      </div>
                      <p className="text-[11px] text-[#8b96a8] truncate">{m.snippet}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span className="text-[10px] font-mono-tabular uppercase text-[#8b96a8] mr-1">
                  Studio emails (all 3):
                </span>
                {[
                  { label: "Nastor", email: publishingInfo?.artistEmail || "nastor@expand.co.za" },
                  { label: "Lukulu Recordings", email: publishingInfo?.labelEmail || "lukulurecordings@gmail.com" },
                  { label: "PhushiPlan", email: publishingInfo?.publishingEmail || "phushiplan@gmail.com" },
                ].map((c) => (
                  <div
                    key={c.email}
                    className="inline-flex items-center rounded-[4px] overflow-hidden border border-[#e8ecf4]/16 bg-[#0f1218]"
                  >
                    <button
                      type="button"
                      onClick={() => setMailTo(c.email)}
                      title={`Compose to ${c.email}`}
                      className="px-2 py-1 text-[10px] font-mono-tabular text-[#e8ecf4] hover:bg-[#ff6b35] hover:text-[#0c0d10] transition-colors cursor-pointer"
                    >
                      {c.label} · {c.email}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMailQuery(c.email);
                        fetchGmail(c.email);
                      }}
                      title={`Search inbox for ${c.email}`}
                      className="px-1.5 py-1 border-l border-[#e8ecf4]/12 text-[10px] font-mono-tabular text-[#8b96a8] hover:text-[#00f2a1] cursor-pointer"
                    >
                      Inbox
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendEmail} className="space-y-2 pt-2 border-t border-[#e8ecf4]/10">
                <p className="text-xs font-medium text-[#a9b3c4]">Compose release / collab email</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    value={mailTo}
                    onChange={(e) => setMailTo(e.target.value)}
                    placeholder="To (e.g. lukulurecordings@gmail.com)"
                    className="bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#e8ecf4] placeholder:text-[#8b96a8] focus:border-[#ff6b35] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={mailSubject}
                    onChange={(e) => setMailSubject(e.target.value)}
                    placeholder="Subject"
                    className="bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#e8ecf4] placeholder:text-[#8b96a8] focus:border-[#ff6b35] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#e8ecf4] placeholder:text-[#8b96a8] focus:border-[#ff6b35] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={13} />
                    Review & send
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Honest status directory for remaining studio integrations */}
      <section className="studio-surface rounded-[4px] p-6 space-y-4">
        <div>
          <p className="text-xs text-[#8b96a8]">Honest capability matrix</p>
          <h2 className="font-display text-xl font-semibold text-[#e8ecf4]">
            External studio & AI integrations
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Cpu,
              name: "FL Studio Local Bridge",
              status: "Desktop companion required",
              color: "text-[#ff6b35]",
              desc: "Browser apps cannot safely talk to local FL Studio MIDI/FLP folders directly. planned via an Electron/Tauri local companion.",
              actionLabel: "Open FL Bridge plan",
              onClick: () => onNavigate("flbridge"),
            },
            {
              icon: Music2,
              name: "Lyria 4 Music Generation",
              status: "Awaiting paid API key",
              color: "text-[#ff6b35]",
              desc: "Server-side Lyria 4 stems & loop sketches require activating a paid Gemini API key before live audio generation can run.",
            },
            {
              icon: Cloud,
              name: "Gemini Live Voice",
              status: "In development",
              color: "text-[#8b96a8]",
              desc: "Real-time bidirectional voice producer sessions are planned on top of the current text Copilot and voice memo transcription.",
            },
            {
              icon: Music2,
              name: "Suno / Splice",
              status: "Awaiting authorized API",
              color: "text-[#8b96a8]",
              desc: "No public user-account APIs are connected here. Use the Prompt Desk to prepare rights-safe creative briefs manually.",
              actionLabel: "Open Prompts",
              onClick: () => onNavigate("prompts"),
            },
            {
              icon: GitBranch,
              name: "GitHub Repository",
              status: "Linked read-only reference",
              color: "text-[#00f2a1]",
              desc: "DjNastor/Music-production-assistant (branches: main, feat/producer-collab-daw-redesign; draft PR #3 untouched).",
            },
            {
              icon: Music2,
              name: "python-audio-separator",
              status: "Local CLI builder ready",
              color: "text-[#00f2a1]",
              desc: "Open-source PyTorch/ONNX stem separator (nomadkaraoke/python-audio-separator). Build exact commands and a Windows .bat runner inside Mastering.",
              actionLabel: "Open Stem Separator",
              onClick: () => onNavigate("mastering"),
            },
            {
              icon: Cpu,
              name: "Nota DAW (nota-daw/nota)",
              status: "External open-source DAW",
              color: "text-[#8b96a8]",
              desc: "Free AGPL-3.0 desktop DAW with built-in local Demucs, basic-pitch Audio-to-MIDI, VST3 hosting, Git-like save branching, and MCP AI assistant support.",
              actionLabel: "Open Studio Console",
              onClick: () => onNavigate("studio"),
            },
            {
              icon: CalendarDays,
              name: "Google Calendar",
              status: "Active Workspace sync",
              color: "text-[#00f2a1]",
              desc: "View upcoming studio dates, push work calendar milestones to your primary Google Calendar, and delete events after confirmation.",
              actionLabel: "Open Calendar",
              onClick: () => onNavigate("calendar"),
            },
            {
              icon: ShieldCheck,
              name: "Publishing & Record Label",
              status: publishingInfo?.labelName || publishingInfo?.publisherName ? "Linked profile" : "Add details in Settings",
              color: publishingInfo?.labelName || publishingInfo?.publisherName ? "text-[#00f2a1]" : "text-[#ff6b35]",
              desc: `${publishingInfo?.labelEmail || "lukulurecordings@gmail.com"} · ${publishingInfo?.publishingEmail || "phushiplan@gmail.com"}${publishingInfo?.proOrg ? ` · ${publishingInfo.proOrg}` : ""}${publishingInfo?.isrcPrefix ? ` · ISRC ${publishingInfo.isrcPrefix}` : ""}`,
              actionLabel: "Edit label & publishing",
              onClick: () => onNavigate("settings"),
            },
            {
              icon: ShieldCheck,
              name: "Firebase Firestore",
              status: "Active cloud sync",
              color: "text-[#00f2a1]",
              desc: "Owner-scoped cloud database (europe-west2) syncing projects, calendar, presets, cover prompts, lyrics, and sound profile. Use Switch account above to connect any of your 3 Google emails without raw API keys.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.name}
                className="rounded-[4px] bg-[#0c0d10]/75 border border-[#e8ecf4]/10 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#e8ecf4]">
                      <Icon size={15} className="text-[#ff6b35]" />
                      {card.name}
                    </span>
                  </div>
                  <p className={`text-[11px] font-mono-tabular ${card.color}`}>{card.status}</p>
                  <p className="text-xs text-[#a9b3c4] leading-relaxed">{card.desc}</p>
                </div>
                {card.actionLabel && card.onClick && (
                  <button
                    type="button"
                    onClick={card.onClick}
                    className="self-start text-xs font-medium text-[#ff6b35] hover:text-[#e8ecf4] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {card.actionLabel}
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
