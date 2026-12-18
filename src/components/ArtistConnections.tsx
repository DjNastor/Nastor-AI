import type { ComponentType } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Code2,
  Globe2,
  Link2,
  Music2,
  RadioTower,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

type CardIcon = ComponentType<{ size?: number; className?: string }>;

function ConnectionCard({
  icon: Icon,
  title,
  eyebrow,
  description,
  href,
  status,
}: {
  icon: CardIcon;
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  status: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="studio-surface rounded-xl p-5 flex flex-col min-h-[190px] hover:border-[#e8863c]/55 transition-colors group"
      aria-label={`Open ${title} in a new tab`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="h-10 w-10 rounded-lg bg-[#e8863c]/12 text-[#e8863c] flex items-center justify-center">
          <Icon size={19} />
        </span>
        <span className="text-[10px] uppercase tracking-[0.14em] text-[#c3b5a4] border border-[#f4eae0]/10 rounded-full px-2 py-1">
          {status}
        </span>
      </div>
      <div className="mt-5 flex-1">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[#938574]">{eyebrow}</p>
        <h3 className="font-display text-lg font-semibold text-[#f4eae0] mt-1 group-hover:text-[#e8863c] transition-colors">
          {title}
        </h3>
        <p className="text-xs text-[#c3b5a4] leading-relaxed mt-2">{description}</p>
      </div>
      <div className="flex items-center justify-between mt-4 text-xs text-[#e8863c]">
        <span>Open platform</span>
        <ArrowUpRight size={14} />
      </div>
    </a>
  );
}

export default function ArtistConnections() {
  const artistCards = [
    {
      icon: Globe2,
      title: "FFM.bio",
      eyebrow: "Artist link hub",
      description: "Open the public DJ Nastor hub for the bio, EPK and linked music and social destinations.",
      href: "https://ffm.bio/djnastor",
      status: "Link verified",
    },
    {
      icon: Music2,
      title: "Spotify Artist",
      eyebrow: "Streaming profile",
      description: "Open the DJ Nastor artist profile and use it as the starting point for music and release references.",
      href: "https://open.spotify.com/artist/4LrRxXahvTwwytwPFl3vgF",
      status: "Profile verified",
    },
    {
      icon: RadioTower,
      title: "DJ Nastor Website",
      eyebrow: "Public website",
      description: "Visit the website linked from the artist hub.",
      href: "https://djnastor.created.app",
      status: "Link verified",
    },
  ];

  const workspaceCards = [
    {
      icon: Code2,
      title: "GitHub Repository",
      eyebrow: "Source control",
      description: "Review the Nastor AI Studio source, commits and proposed changes.",
      href: "https://github.com/DjNastor/Nastor-AI",
      status: "Main repo",
    },
    {
      icon: Sparkles,
      title: "Google AI Studio",
      eyebrow: "App development",
      description: "Open the existing AI Studio app and its assistant and preview workspace.",
      href: "https://aistudio.google.com/apps/44fbfbc5-3f79-4596-83ed-e34e11b82790?showAssistant=true&showPreview=true",
      status: "Workspace link",
    },
    {
      icon: Globe2,
      title: "Cloud Run Preview",
      eyebrow: "Hosted application",
      description: "Open the current hosted Nastor AI Studio preview for browser and responsive testing.",
      href: "https://ais-dev-badjoa3whzh7dvle5xydiw-1039620816381.europe-west2.run.app",
      status: "Preview reachable",
    },
    {
      icon: Link2,
      title: "Microsoft Edge Test",
      eyebrow: "Browser workflow",
      description: "Launch the hosted preview in a browser tab, then check navigation, layout and audio controls in Edge.",
      href: "https://ais-dev-badjoa3whzh7dvle5xydiw-1039620816381.europe-west2.run.app",
      status: "Manual test",
    },
  ];

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#e8863c] mb-2">Artist workspace</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#f4eae0]">
            Artist & Platform Connections
          </h1>
          <p className="text-sm text-[#c3b5a4] mt-2 max-w-2xl leading-relaxed">
            A single launch point for DJ Nastor’s public artist destinations and the tools used to build and test Nastor AI Studio.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-[11px] text-[#c3b5a4] border border-[#f4eae0]/10 rounded-full px-3 py-2">
          <BadgeCheck size={14} className="text-[#c9f34a]" />
          Verified destinations
        </span>
      </header>

      <section className="studio-surface-warm rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#c9f34a]">Artist identity</p>
            <h2 className="font-display text-3xl font-semibold text-[#f4eae0] mt-2">DJ Nastor</h2>
            <p className="text-sm text-[#c3b5a4] mt-2 leading-relaxed">
              South African DJ, producer and sound engineer working across Afro House, Afro-Tech, 3-Step and electronic music.
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              {["Lukulu Recordings", "Ladysmith, South Africa", "Afro House", "Afro-Tech", "3-Step"].map((tag) => (
                <span key={tag} className="text-[10px] text-[#d8c8b8] bg-[#120d0a]/55 border border-[#f4eae0]/10 rounded-full px-2.5 py-1.5">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href="https://ffm.bio/djnastor"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#e8863c] text-[#120d0a] px-4 py-2.5 text-xs font-semibold hover:bg-[#f0964f] transition-colors"
            >
              <Globe2 size={15} />
              Open Artist Hub
              <ArrowUpRight size={13} />
            </a>
            <a
              href="https://open.spotify.com/artist/4LrRxXahvTwwytwPFl3vgF"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[#f4eae0]/15 text-[#f4eae0] px-4 py-2.5 text-xs font-semibold hover:border-[#e8863c]/60 transition-colors"
            >
              <Music2 size={15} />
              Spotify Profile
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
      </section>

      <section className="grid sm:grid-cols-3 gap-3">
        <div className="studio-surface rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-[0.15em] text-[#938574]">Public destinations</p>
          <p className="font-display text-2xl text-[#f4eae0] mt-2">3</p>
          <p className="text-xs text-[#c3b5a4] mt-1">Artist hub, Spotify and website</p>
        </div>
        <div className="studio-surface rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-[0.15em] text-[#938574]">Development links</p>
          <p className="font-display text-2xl text-[#f4eae0] mt-2">4</p>
          <p className="text-xs text-[#c3b5a4] mt-1">GitHub, AI Studio, Cloud Run and Edge testing</p>
        </div>
        <div className="studio-surface rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-[0.15em] text-[#938574]">API authorization</p>
          <p className="font-display text-xl text-[#f4eae0] mt-2">Not connected</p>
          <p className="text-xs text-[#c3b5a4] mt-1">Spotify API access is not enabled by these profile links.</p>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <p className="text-xs text-[#938574]">Public artist channels</p>
          <h2 className="font-display text-xl font-semibold text-[#f4eae0]">Music, profile & website</h2>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {artistCards.map((card) => <ConnectionCard key={card.title} {...card} />)}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <p className="text-xs text-[#938574]">Build & test</p>
          <h2 className="font-display text-xl font-semibold text-[#f4eae0]">Development workspaces</h2>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {workspaceCards.map((card) => <ConnectionCard key={card.title} {...card} />)}
        </div>
      </section>

      <section className="studio-surface rounded-xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck size={17} className="text-[#e8863c]" />
          <h2 className="font-display text-lg font-semibold text-[#f4eae0]">Connection status & boundaries</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div>
            <p className="text-sm font-medium text-[#f4eae0]">What is verified</p>
            <p className="text-xs text-[#c3b5a4] leading-relaxed mt-1">
              The public artist links, the GitHub repository, the linked AI Studio workspace and the Cloud Run preview address have been opened or checked.
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-[#f4eae0]">What is not connected yet</p>
            <p className="text-xs text-[#c3b5a4] leading-relaxed mt-1">
              This page provides secure outbound links only. It does not sign in to Spotify, read private streaming analytics, publish releases, or store platform passwords or API keys.
            </p>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-[#f4eae0]/10 text-xs text-[#938574] flex items-start gap-2">
          <ShieldCheck size={14} className="shrink-0 mt-0.5" />
          <span>Opening a destination does not grant this app access to that platform. API integrations should be added later through server-side OAuth and secret storage.</span>
        </div>
      </section>
    </div>
  );
}
