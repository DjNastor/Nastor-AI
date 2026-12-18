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
  getDriveFolderMeta,
  GmailMessageSummary,
  listDriveFiles,
  listGmailMessages,
  sendGmailMessage,
  STUDIO_DRIVE_FOLDERS,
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
  const [driveScope, setDriveScope] = useState<string>(STUDIO_DRIVE_FOLDERS[0].id);
  const [folderNames, setFolderNames] = useState<Record<string, string>>({});
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveNeedsReauth, setDriveNeedsReauth] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const [uploadingJson, setUploadingJson] = useState(false);
  const [uploadingWav, setUploadingWav] = useState(false);

  const activeFolder =
    driveScope === "all"
      ? null
      : STUDIO_DRIVE_FOLDERS.find((f) => f.id === driveScope) ?? STUDIO_DRIVE_FOLDERS[0];
  const getFolderLabel = (folderId: string, fallback: string) =>
    folderNames[folderId] || fallback;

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
        scope === "all" ? undefined : scope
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
      fetchDrive("", driveScope);
      fetchGmail("");
      Promise.all(
        STUDIO_DRIVE_FOLDERS.map(async (f) => {
          const meta = await getDriveFolderMeta(accessToken, f.id);
          return meta ? ([f.id, meta.name] as const) : null;
        })
      ).then((entries) => {
        const next: Record<string, string> = {};
        for (const e of entries) {
          if (e) next[e[0]] = e[1];
        }
        if (Object.keys(next).length > 0) setFolderNames(next);
      });
    } else {
      setDriveFiles([]);
      setMessages([]);
      setFolderNames({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleUploadBackupJson = async () => {
    if (!accessToken) return;
    const targetFolder = activeFolder?.id;
    const targetLabel = activeFolder
      ? getFolderLabel(activeFolder.id, activeFolder.label)
      : "My Drive root";
    const filename = `nastor-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    onRequestConfirm({
      title: "Upload workspace backup to Google Drive?",
      description: targetFolder
        ? `This saves a JSON backup of your projects, calendar, presets, lyrics, prompts, and sound profile inside "${targetLabel}".`
        : "This creates a JSON backup of your projects, calendar, presets, lyrics, prompts, and sound profile inside your Google Drive.",
      items: [filename, targetFolder ? `Folder: ${targetLabel} (${targetFolder})` : "Location: My Drive root"],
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
            `Uploaded "${uploaded.name}" to ${targetFolder ? `"${targetLabel}"` : "Google Drive"}.`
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
    const targetFolder = activeFolder?.id;
    const targetLabel = activeFolder
      ? getFolderLabel(activeFolder.id, activeFolder.label)
      : "My Drive root";
    const filename = `${projectId}-pattern-${bpm}bpm.wav`;
    onRequestConfirm({
      title: "Render & upload .wav loop to Google Drive?",
      description: targetFolder
        ? `Renders 2 bars of the active Pattern Desk loop locally via Web Audio and uploads it into "${targetLabel}".`
        : "Renders 2 bars of the active Pattern Desk loop locally via Web Audio and uploads it to your Google Drive.",
      items: [filename, targetFolder ? `Folder: ${targetLabel} (${targetFolder})` : "Location: My Drive root"],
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
            `Uploaded "${uploaded.name}" to ${targetFolder ? `"${targetLabel}"` : "Google Drive"}.`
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
          <p className="text-xs text-[#b8a89b] mb-1">Connections & honest capability map</p>
          <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
            Cloud, Drive, Gmail & external services
          </h1>
        </div>
        {userEmail && accessToken ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 text-xs text-[#c9f34a] bg-[#c9f34a]/10 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
              <ShieldCheck size={14} />
              <span>Connected as {userEmail}</span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 py-2 rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/16 text-[#fdfaf6] hover:border-[#e8863c] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Google account
          </button>
        )}
      </div>

      {/* FL Studio Cloud (FL Cloud) Honest Explanation Card */}
      <section className="studio-surface-warm rounded-[4px] p-6 space-y-3 border border-[#e8863c]/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-[4px] bg-[#e8863c]/18 text-[#e8863c] flex items-center justify-center shrink-0">
              <Cloud size={19} />
            </div>
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">
                  FL Studio Cloud (FL Cloud)
                </h2>
                <span className="font-mono-tabular text-[11px] text-[#e8863c]">
                  No official public API
                </span>
              </div>
              <p className="text-sm text-[#b8a89b] leading-relaxed">
                Image-Line does not currently publish an official public OAuth or REST API for connecting FL Cloud accounts to third-party apps. For security, Nastor AI Studio will never ask for your FL Cloud password or scrape private Image-Line services.
              </p>
              <p className="text-xs text-[#fdfaf6]/85 leading-relaxed">
                Recommended workflow today: save your <span className="font-mono-tabular">.flp</span> zipped loop packages and stems to your local FL Studio folder and back them up to <strong>Google Drive</strong> below for reliable cross-device cloud storage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("flbridge")}
            className="px-3.5 py-2 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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
              <HardDrive size={18} className="text-[#e8863c]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">Google Drive</h2>
                <p className="text-[11px] text-[#9e8e80]">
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
                  className="px-2.5 py-1.5 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {uploadingWav ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  Save .wav
                </button>
                <button
                  type="button"
                  onClick={handleUploadBackupJson}
                  disabled={uploadingJson}
                  className="px-3 py-1.5 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {uploadingJson ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  Backup JSON
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FolderOpen size={14} className="text-[#e8863c] shrink-0" />
                <span className="text-[11px] font-mono-tabular text-[#b8a89b] truncate">
                  {activeFolder ? (
                    <>
                      Folder: <span className="text-[#fdfaf6]">{getFolderLabel(activeFolder.id, activeFolder.label)}</span>{" "}
                      <span className="text-[#9e8e80]">({activeFolder.id.slice(0, 10)}…)</span>
                    </>
                  ) : (
                    <>
                      Scope: <span className="text-[#fdfaf6]">All Google Drive</span>
                    </>
                  )}
                </span>
              </div>
              {activeFolder && (
                <a
                  href={activeFolder.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-[#fdfaf6]/12 text-[10px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] shrink-0"
                >
                  Open
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {STUDIO_DRIVE_FOLDERS.map((folder) => {
                const selected = driveScope === folder.id;
                const label = getFolderLabel(folder.id, folder.label);
                return accessToken ? (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setDriveScope(folder.id);
                      fetchDrive(driveQuery, folder.id);
                    }}
                    className={`px-2 py-1 rounded-[3px] text-[10px] font-mono-tabular border cursor-pointer truncate max-w-[190px] ${
                      selected
                        ? "bg-[#e8863c] border-[#e8863c] text-[#15110d] font-bold"
                        : "bg-[#271f19] border-[#fdfaf6]/10 text-[#b8a89b] hover:text-[#fdfaf6]"
                    }`}
                  >
                    {label}
                  </button>
                ) : (
                  <a
                    key={folder.id}
                    href={folder.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] text-[10px] font-mono-tabular border bg-[#271f19] border-[#fdfaf6]/10 text-[#b8a89b] hover:text-[#fdfaf6] hover:border-[#e8863c]"
                  >
                    {label}
                    <ExternalLink size={10} />
                  </a>
                );
              })}
              {accessToken && (
                <button
                  type="button"
                  onClick={() => {
                    setDriveScope("all");
                    fetchDrive(driveQuery, "all");
                  }}
                  className={`px-2 py-1 rounded-[3px] text-[10px] font-mono-tabular border cursor-pointer ${
                    driveScope === "all"
                      ? "bg-[#e8863c] border-[#e8863c] text-[#15110d] font-bold"
                      : "bg-[#271f19] border-[#fdfaf6]/10 text-[#b8a89b] hover:text-[#fdfaf6]"
                  }`}
                >
                  All Drive
                </button>
              )}
            </div>
          </div>

          {!accessToken ? (
            <div className="flex-1 rounded-[4px] bg-[#15110d]/70 border border-[#fdfaf6]/10 p-6 flex flex-col items-center justify-center text-center gap-3">
              <Lock size={22} className="text-[#9e8e80]" />
              <p className="text-sm text-[#b8a89b] max-w-sm">
                Connect your Google account to browse both linked Studio Drive folders, upload `.wav` pattern loops, or back up your studio manifest.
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
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9e8e80]" />
                  <input
                    type="search"
                    value={driveQuery}
                    onChange={(e) => setDriveQuery(e.target.value)}
                    placeholder={
                      activeFolder
                        ? `Filter "${getFolderLabel(activeFolder.id, activeFolder.label)}" by name...`
                        : "Filter all Drive files by name..."
                    }
                    className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] pl-9 pr-3 py-2 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={driveLoading}
                  className="h-8 w-8 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Refresh Drive files"
                >
                  <RefreshCw size={14} className={driveLoading ? "animate-spin" : ""} />
                </button>
              </form>

              {driveNotice && (
                <p className="text-xs text-[#c9f34a] bg-[#c9f34a]/10 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
                  {driveNotice}
                </p>
              )}

              {driveError && (
                <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-3 py-2.5 text-xs text-[#fdfaf6] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    {driveError}
                  </span>
                  {driveNeedsReauth && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="px-2.5 py-1 rounded bg-[#fdfaf6] text-[#15110d] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sign in again
                    </button>
                  )}
                </div>
              )}

              <div className="flex-1 divide-y divide-[#fdfaf6]/8 max-h-[340px] overflow-y-auto rounded-[4px] bg-[#15110d]/60 border border-[#fdfaf6]/8">
                {driveLoading ? (
                  <div className="p-6 text-center text-xs text-[#9e8e80] inline-flex items-center justify-center gap-2 w-full">
                    <Loader2 size={14} className="animate-spin text-[#e8863c]" />
                    Loading Drive files...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#9e8e80]">
                    No matching files found in your Google Drive.
                  </div>
                ) : (
                  driveFiles.map((file) => (
                    <div key={file.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#fdfaf6]/[0.03]">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#fdfaf6] truncate">{file.name}</p>
                        <p className="text-[11px] text-[#9e8e80] font-mono-tabular">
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
                            className="h-7 w-7 rounded text-[#b8a89b] hover:text-[#fdfaf6] hover:bg-[#fdfaf6]/10 flex items-center justify-center"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteDrive(file)}
                          aria-label={`Delete ${file.name}`}
                          className="h-7 w-7 rounded text-[#9e8e80] hover:text-[#fdfaf6] hover:bg-[#8e2b18]/50 flex items-center justify-center cursor-pointer"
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
              <Mail size={18} className="text-[#e8863c]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">Gmail</h2>
                <p className="text-[11px] text-[#9e8e80]">
                  {accessToken ? "Live API · send requires confirmation" : "Sign in to connect Gmail"}
                </p>
              </div>
            </div>
            {accessToken && (
              <button
                type="button"
                onClick={() => fetchGmail(mailQuery)}
                disabled={mailLoading}
                className="h-8 w-8 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 flex items-center justify-center cursor-pointer"
                aria-label="Refresh Gmail"
              >
                <RefreshCw size={14} className={mailLoading ? "animate-spin" : ""} />
              </button>
            )}
          </div>

          {!accessToken ? (
            <div className="flex-1 rounded-[4px] bg-[#15110d]/70 border border-[#fdfaf6]/10 p-6 flex flex-col items-center justify-center text-center gap-3">
              <Lock size={22} className="text-[#9e8e80]" />
              <p className="text-sm text-[#b8a89b] max-w-sm">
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
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9e8e80]" />
                  <input
                    type="search"
                    value={mailQuery}
                    onChange={(e) => setMailQuery(e.target.value)}
                    placeholder="Search Gmail (e.g. stems, master, remix)..."
                    className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] pl-9 pr-3 py-2 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
                  />
                </div>
              </form>

              {mailNotice && (
                <p className="text-xs text-[#c9f34a] bg-[#c9f34a]/10 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
                  {mailNotice}
                </p>
              )}

              {mailError && (
                <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-3 py-2.5 text-xs text-[#fdfaf6] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    {mailError}
                  </span>
                  {mailNeedsReauth && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="px-2.5 py-1 rounded bg-[#fdfaf6] text-[#15110d] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sign in again
                    </button>
                  )}
                </div>
              )}

              <div className="divide-y divide-[#fdfaf6]/8 max-h-[160px] overflow-y-auto rounded-[4px] bg-[#15110d]/60 border border-[#fdfaf6]/8">
                {mailLoading ? (
                  <div className="p-5 text-center text-xs text-[#9e8e80] inline-flex items-center justify-center gap-2 w-full">
                    <Loader2 size={14} className="animate-spin text-[#e8863c]" />
                    Loading inbox...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-5 text-center text-xs text-[#9e8e80]">
                    No Gmail messages matched this search.
                  </div>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="px-3.5 py-2.5 space-y-0.5 hover:bg-[#fdfaf6]/[0.03]">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-medium text-[#fdfaf6] truncate">{m.subject}</p>
                        <span className="text-[10px] text-[#9e8e80] shrink-0">{m.from.split("<")[0].trim()}</span>
                      </div>
                      <p className="text-[11px] text-[#9e8e80] truncate">{m.snippet}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span className="text-[10px] font-mono-tabular uppercase text-[#9e8e80] mr-1">
                  Studio emails (all 3):
                </span>
                {[
                  { label: "Nastor", email: publishingInfo?.artistEmail || "nastor@expand.co.za" },
                  { label: "Lukulu Recordings", email: publishingInfo?.labelEmail || "lukulurecordings@gmail.com" },
                  { label: "PhushiPlan", email: publishingInfo?.publishingEmail || "phushiplan@gmail.com" },
                ].map((c) => (
                  <div
                    key={c.email}
                    className="inline-flex items-center rounded-[4px] overflow-hidden border border-[#fdfaf6]/16 bg-[#0c0907]"
                  >
                    <button
                      type="button"
                      onClick={() => setMailTo(c.email)}
                      title={`Compose to ${c.email}`}
                      className="px-2 py-1 text-[10px] font-mono-tabular text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] transition-colors cursor-pointer"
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
                      className="px-1.5 py-1 border-l border-[#fdfaf6]/12 text-[10px] font-mono-tabular text-[#9e8e80] hover:text-[#c9f34a] cursor-pointer"
                    >
                      Inbox
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendEmail} className="space-y-2 pt-2 border-t border-[#fdfaf6]/10">
                <p className="text-xs font-medium text-[#b8a89b]">Compose release / collab email</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    value={mailTo}
                    onChange={(e) => setMailTo(e.target.value)}
                    placeholder="To (e.g. lukulurecordings@gmail.com)"
                    className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={mailSubject}
                    onChange={(e) => setMailSubject(e.target.value)}
                    placeholder="Subject"
                    className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
          <p className="text-xs text-[#9e8e80]">Honest capability matrix</p>
          <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">
            External studio & AI integrations
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Cpu,
              name: "FL Studio Local Bridge",
              status: "Desktop companion required",
              color: "text-[#e8863c]",
              desc: "Browser apps cannot safely talk to local FL Studio MIDI/FLP folders directly. planned via an Electron/Tauri local companion.",
              actionLabel: "Open FL Bridge plan",
              onClick: () => onNavigate("flbridge"),
            },
            {
              icon: Music2,
              name: "Lyria 4 Music Generation",
              status: "Awaiting paid API key",
              color: "text-[#e8863c]",
              desc: "Server-side Lyria 4 stems & loop sketches require activating a paid Gemini API key before live audio generation can run.",
            },
            {
              icon: Cloud,
              name: "Gemini Live Voice",
              status: "In development",
              color: "text-[#9e8e80]",
              desc: "Real-time bidirectional voice producer sessions are planned on top of the current text Copilot and voice memo transcription.",
            },
            {
              icon: Music2,
              name: "Suno / Splice",
              status: "Awaiting authorized API",
              color: "text-[#9e8e80]",
              desc: "No public user-account APIs are connected here. Use the Prompt Desk to prepare rights-safe creative briefs manually.",
              actionLabel: "Open Prompts",
              onClick: () => onNavigate("prompts"),
            },
            {
              icon: GitBranch,
              name: "GitHub Repository",
              status: "Linked read-only reference",
              color: "text-[#c9f34a]",
              desc: "DjNastor/Music-production-assistant (branches: main, feat/producer-collab-daw-redesign; draft PR #3 untouched).",
            },
            {
              icon: Music2,
              name: "python-audio-separator",
              status: "Local CLI builder ready",
              color: "text-[#c9f34a]",
              desc: "Open-source PyTorch/ONNX stem separator (nomadkaraoke/python-audio-separator). Build exact commands and a Windows .bat runner inside Mastering.",
              actionLabel: "Open Stem Separator",
              onClick: () => onNavigate("mastering"),
            },
            {
              icon: Cpu,
              name: "Nota DAW (nota-daw/nota)",
              status: "External open-source DAW",
              color: "text-[#9e8e80]",
              desc: "Free AGPL-3.0 desktop DAW with built-in local Demucs, basic-pitch Audio-to-MIDI, VST3 hosting, Git-like save branching, and MCP AI assistant support.",
              actionLabel: "Open Studio Console",
              onClick: () => onNavigate("studio"),
            },
            {
              icon: CalendarDays,
              name: "Google Calendar",
              status: "Active Workspace sync",
              color: "text-[#c9f34a]",
              desc: "View upcoming studio dates, push work calendar milestones to your primary Google Calendar, and delete events after confirmation.",
              actionLabel: "Open Calendar",
              onClick: () => onNavigate("calendar"),
            },
            {
              icon: ShieldCheck,
              name: "Publishing & Record Label",
              status: publishingInfo?.labelName || publishingInfo?.publisherName ? "Linked profile" : "Add details in Settings",
              color: publishingInfo?.labelName || publishingInfo?.publisherName ? "text-[#c9f34a]" : "text-[#e8863c]",
              desc: `${publishingInfo?.labelEmail || "lukulurecordings@gmail.com"} · ${publishingInfo?.publishingEmail || "phushiplan@gmail.com"}${publishingInfo?.proOrg ? ` · ${publishingInfo.proOrg}` : ""}${publishingInfo?.isrcPrefix ? ` · ISRC ${publishingInfo.isrcPrefix}` : ""}`,
              actionLabel: "Edit label & publishing",
              onClick: () => onNavigate("settings"),
            },
            {
              icon: ShieldCheck,
              name: "Firebase Firestore",
              status: "Active cloud sync",
              color: "text-[#c9f34a]",
              desc: "Owner-scoped cloud database (europe-west2) syncing projects, calendar, presets, cover prompts, lyrics, and sound profile. Use Switch account above to connect any of your 3 Google emails without raw API keys.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.name}
                className="rounded-[4px] bg-[#15110d]/75 border border-[#fdfaf6]/10 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#fdfaf6]">
                      <Icon size={15} className="text-[#e8863c]" />
                      {card.name}
                    </span>
                  </div>
                  <p className={`text-[11px] font-mono-tabular ${card.color}`}>{card.status}</p>
                  <p className="text-xs text-[#b8a89b] leading-relaxed">{card.desc}</p>
                </div>
                {card.actionLabel && card.onClick && (
                  <button
                    type="button"
                    onClick={card.onClick}
                    className="self-start text-xs font-medium text-[#e8863c] hover:text-[#fdfaf6] inline-flex items-center gap-1 cursor-pointer"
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
