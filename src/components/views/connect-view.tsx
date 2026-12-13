"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  LogOut,
  RefreshCw,
  Smartphone,
  Terminal,
  Watch,
  Wrench,
} from "lucide-react";
import { GlassButton } from "@/components/liquid-glass";
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from "@/components/liquid-glass/glass-accordion";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { toast } from "@/components/liquid-glass/glass-toast";
import { usePwaInstall } from "@/components/pwa-register";
import { OFFICIAL_CATALOG_FALLBACK } from "@/lib/coros/catalog";
import {
  COROS_REGIONS,
  type CorosRegion,
  type DashboardPayload,
  type McpToolInfo,
} from "@/lib/coros/types";

interface AuthStatusState {
  connected: boolean;
  region?: CorosRegion;
  issuer?: string;
  mcpUrl?: string;
  expiresAtEpoch?: number;
  hasLocalCliToken?: boolean;
  localCliRegion?: CorosRegion | null;
}

interface ConnectViewProps {
  data: DashboardPayload;
  authStatus: AuthStatusState;
  onAuthChanged: () => void;
}

export function ConnectView({
  data,
  authStatus,
  onAuthChanged,
}: ConnectViewProps) {
  const [region, setRegion] = useState<CorosRegion>(
    authStatus.region || "eu",
  );
  const [deviceLoginUrl, setDeviceLoginUrl] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [tools, setTools] = useState<McpToolInfo[]>(OFFICIAL_CATALOG_FALLBACK);
  const [toolsSource, setToolsSource] = useState<string>("catalog-spec");
  const [selectedTool, setSelectedTool] = useState<string>("queryRecoveryStatus");
  const [toolArgsJson, setToolArgsJson] = useState<string>("{}");
  const [toolOutput, setToolOutput] = useState<string | null>(null);
  const [callingTool, setCallingTool] = useState(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { canInstall, isStandalone, isIos, promptInstall } = usePwaInstall();

  useEffect(() => {
    if (!authStatus.connected) return;
    let cancelled = false;
    fetch("/api/coros/mcp/tools")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { source?: string; tools?: McpToolInfo[] } | null) => {
        if (cancelled || !json) return;
        if (json.tools) setTools(json.tools);
        if (json.source) setToolsSource(json.source);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authStatus.connected]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  async function handleStartDeviceFlow() {
    try {
      const res = await fetch("/api/auth/coros/device/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region }),
      });
      const json = (await res.json()) as {
        loginUrl?: string;
        intervalSeconds?: number;
        error?: string;
      };
      if (!res.ok || !json.loginUrl) {
        toast.error(json.error || "Impossible de créer la session COROS.");
        return;
      }
      setDeviceLoginUrl(json.loginUrl);
      setPolling(true);
      toast.info(
        "Ouvrez le lien COROS ci-dessous pour autoriser l'application.",
      );

      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      const intervalMs = Math.max(2500, (json.intervalSeconds ?? 3) * 1000);

      pollTimerRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch("/api/auth/coros/device/poll", {
            method: "POST",
          });
          const pollJson = (await pollRes.json()) as {
            status?: string;
            error?: string;
          };
          if (pollJson.status === "authorized") {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            setPolling(false);
            setDeviceLoginUrl(null);
            toast.success("Compte COROS connecté !");
            onAuthChanged();
          } else if (
            pollJson.status === "expired" ||
            pollJson.status === "failed"
          ) {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            setPolling(false);
            toast.error(pollJson.error || "Autorisation expirée ou annulée.");
          }
        } catch {
          // Keep polling until timeout
        }
      }, intervalMs);
    } catch {
      toast.error("Erreur lors du démarrage de l'authentification.");
    }
  }

  async function handleImportLocalCli() {
    try {
      const res = await fetch("/api/auth/coros/import-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Aucun jeton CLI local trouvé.");
        return;
      }
      toast.success("Session COROS locale importée !");
      onAuthChanged();
    } catch {
      toast.error("Erreur lors de l'import local.");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/coros/logout", { method: "POST" });
    toast.success("Déconnecté — retour en mode Démo.");
    onAuthChanged();
  }

  async function handleCallMcpTool() {
    setCallingTool(true);
    try {
      let parsedArgs: Record<string, unknown> = {};
      if (toolArgsJson.trim()) {
        parsedArgs = JSON.parse(toolArgsJson) as Record<string, unknown>;
      }
      const res = await fetch("/api/coros/mcp/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: selectedTool,
          arguments: parsedArgs,
        }),
      });
      const json = (await res.json()) as {
        rawText?: string;
        structuredContent?: unknown;
        error?: string;
      };
      if (!res.ok) {
        setToolOutput(json.error || "Erreur d'appel MCP.");
        return;
      }
      setToolOutput(
        json.rawText ||
          JSON.stringify(json.structuredContent ?? json, null, 2),
      );
    } catch (err) {
      setToolOutput(
        err instanceof Error ? err.message : "JSON d'arguments invalide.",
      );
    } finally {
      setCallingTool(false);
    }
  }

  const expiryLabel = authStatus.expiresAtEpoch
    ? new Date(authStatus.expiresAtEpoch * 1000).toLocaleString("fr-FR")
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-white">
          Connexion COROS MCP & App PWA
        </h2>
        <p className="text-xs text-slate-400">
          Liez votre compte officiel COROS (OAuth 2.1 + PKCE) sans mot de passe stocké et installez l&apos;app sur smartphone
        </p>
      </div>

      {/* Status + Account & Devices */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="carbon-surface rounded-[26px] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  Statut du serveur MCP officiel
                </h3>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${
                    authStatus.connected
                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                      : "bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/35"
                  }`}
                >
                  {authStatus.connected ? "LIVE" : "DÉMO"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {authStatus.connected
                  ? `Connecté sur ${authStatus.mcpUrl} (renouvellement automatique actif)`
                  : "Mode aperçu actif. Connectez votre compte COROS ci-dessous pour charger vos vraies données."}
              </p>
              {expiryLabel ? (
                <p className="mt-1 font-mono text-[11px] text-emerald-300">
                  Jeton actif jusqu&apos;au {expiryLabel} (refresh 180 jours)
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <GlassSelect
              label="Région de votre compte COROS"
              value={region}
              onValueChange={(v) => v && setRegion(v as CorosRegion)}
              className="w-full"
              options={(Object.keys(COROS_REGIONS) as CorosRegion[]).map(
                (key) => ({
                  value: key,
                  label: COROS_REGIONS[key].label,
                }),
              )}
            />

            <div className="flex flex-wrap gap-2">
              <GlassButton
                asChild
                size="lg"
                material="tinted"
                className="bg-sky-500 text-white"
                icon={<Link2 />}
              >
                <a href={`/api/auth/coros/start?region=${region}`}>
                  Connexion Web 1-clic
                </a>
              </GlassButton>

              <GlassButton
                size="lg"
                material="tinted"
                className="bg-emerald-500/85 text-white"
                icon={<Smartphone />}
                onClick={handleStartDeviceFlow}
              >
                Connexion PWA (Lien externe)
              </GlassButton>

              {authStatus.connected ? (
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="bg-rose-500/80 text-white"
                  icon={<LogOut />}
                  onClick={handleLogout}
                >
                  Déconnecter
                </GlassButton>
              ) : null}
            </div>

            {/* External-link PWA login box */}
            {deviceLoginUrl ? (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-200">
                    Autorisation en attente sur COROS...
                  </span>
                  {polling ? (
                    <RefreshCw className="size-3.5 animate-spin text-emerald-300" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Appuyez sur le bouton ci-dessous pour vous identifier sur le portail officiel COROS. Revenez ensuite ici : la synchronisation démarre automatiquement.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={deviceLoginUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <ExternalLink className="size-3.5" />
                    Ouvrir le portail COROS
                  </a>
                </div>
              </div>
            ) : null}

            {/* Local dev CLI token detection */}
            {!authStatus.connected && authStatus.hasLocalCliToken ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-300">
                    Session CLI COROS détectée localement (
                    <span className="font-mono text-sky-300">
                      {authStatus.localCliRegion?.toUpperCase()}
                    </span>
                    )
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    className="bg-white/15 text-white"
                    icon={<KeyRound />}
                    onClick={handleImportLocalCli}
                  >
                    Importer
                  </GlassButton>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* PWA Install + Bound Devices + Profile */}
        <div className="space-y-4">
          <section className="carbon-surface rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Smartphone className="size-4 text-sky-400" />
                  Installer en App Smartphone (PWA)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {isStandalone
                    ? "Application déjà installée en mode plein écran standalone."
                    : isIos
                      ? "Sur iPhone/iPad (Safari) : appuyez sur Partager puis « Sur l'écran d'accueil »."
                      : "Installez COROS Extended sur Android, iOS ou ordinateur pour un accès plein écran."}
                </p>
              </div>
              {isStandalone ? (
                <CheckCircle2 className="size-5 text-emerald-400" />
              ) : canInstall ? (
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-sky-500 text-white"
                  icon={<Download />}
                  onClick={promptInstall}
                >
                  Installer
                </GlassButton>
              ) : null}
            </div>

            <div className="mt-3 grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
              <div className="carbon-subsurface rounded-2xl p-3">
                <div className="font-semibold text-white">iOS / iPadOS</div>
                <p className="mt-1 text-slate-400">
                  Safari → icône Partager (carré avec flèche) → « Sur l&apos;écran d&apos;accueil ».
                </p>
              </div>
              <div className="carbon-subsurface rounded-2xl p-3">
                <div className="font-semibold text-white">Android / Chrome</div>
                <p className="mt-1 text-slate-400">
                  Menu ⋮ → « Installer l&apos;application » ou bouton Installer ci-dessus.
                </p>
              </div>
            </div>
          </section>

          <section className="carbon-surface rounded-[26px] p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Watch className="size-4 text-emerald-400" />
              Profil & Appareils liés (`queryUserInfo` · `queryDevices`)
            </h3>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="carbon-subsurface rounded-2xl p-3 text-xs">
                <div className="text-slate-400">Athlète</div>
                <div className="mt-0.5 font-semibold text-white">
                  {data.userProfile?.nickname || "Compte COROS"}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {data.userProfile?.heightCm
                    ? `${data.userProfile.heightCm} cm`
                    : "—"}{" "}
                  ·{" "}
                  {data.userProfile?.weightKg
                    ? `${data.userProfile.weightKg} kg`
                    : "—"}{" "}
                  · {data.userProfile?.timezone || "Europe/Paris"}
                </div>
              </div>

              <div className="carbon-subsurface rounded-2xl p-3 text-xs">
                <div className="text-slate-400">Montres & Capteurs</div>
                {data.devices.length > 0 ? (
                  <div className="mt-1 space-y-1">
                    {data.devices.map((dev, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between font-medium text-white"
                      >
                        <span>{dev.name}</span>
                        <span className="font-mono text-[11px] text-emerald-300">
                          {dev.batteryPercent !== undefined
                            ? `${dev.batteryPercent}%`
                            : dev.firmware || "Lié"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-1 text-slate-400">Aucun appareil remonté</div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Live MCP Explorer for ALL 27+ Tools */}
      <section className="carbon-surface rounded-[26px] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="size-4 text-orange-400" />
              Explorateur COROS MCP ({tools.length} outils officiels)
            </h3>
            <p className="text-xs text-slate-400">
              Source : {toolsSource === "live-mcp" ? "Serveur MCP COROS en direct" : "Spécification officielle coroslab/COROS-MCP"}
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <GlassSelect
              label="Outil MCP à exécuter"
              value={selectedTool}
              onValueChange={(v) => v && setSelectedTool(v)}
              className="w-full"
              options={tools.map((t) => ({
                value: t.name,
                label: t.name,
              }))}
            />

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-white">
                Arguments JSON
              </label>
              <GlassInput
                value={toolArgsJson}
                onValueChange={setToolArgsJson}
                placeholder='{"days": 7}'
                className="w-full font-mono"
              />
            </div>

            <GlassButton
              size="md"
              material="tinted"
              className="bg-orange-500/85 text-white"
              icon={<Wrench />}
              onClick={handleCallMcpTool}
              disabled={callingTool}
            >
              {callingTool ? "Exécution..." : `Appeler ${selectedTool}`}
            </GlassButton>

            {toolOutput ? (
              <pre className="max-h-60 overflow-auto rounded-2xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-emerald-200">
                {toolOutput}
              </pre>
            ) : null}
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-sky-500/10 via-emerald-500/10 to-orange-500/10 p-3">
            <GlassAccordion variant="tiles" className="w-full">
              <GlassAccordionItem value="guide-cli">
                <GlassAccordionTrigger>
                  Comment connecter via CLI ou Claude/ChatGPT ?
                </GlassAccordionTrigger>
                <GlassAccordionContent>
                  <div className="space-y-2 text-xs leading-relaxed">
                    <p>
                      Endpoint officiel unifié :{" "}
                      <code className="text-sky-300">
                        https://mcp.coros.com/mcp
                      </code>{" "}
                      (ou régional Europe{" "}
                      <code className="text-sky-300">
                        https://mcpeu.coros.com/mcp
                      </code>
                      ).
                    </p>
                    <p>
                      Sur cette app Next.js, utilisez simplement le bouton{" "}
                      <strong>Connexion Web 1-clic</strong> ou{" "}
                      <strong>Connexion PWA</strong> ci-dessus : l&apos;application enregistre dynamiquement un client OAuth 2.1 + PKCE auprès de COROS et chiffre votre session dans un cookie HttpOnly.
                    </p>
                    <p>
                      En local sur votre poste, vous pouvez aussi exécuter{" "}
                      <code className="text-emerald-300">
                        npx @coros_open/coros-mcp-login login
                      </code>{" "}
                      puis cliquer sur <strong>Importer</strong>.
                    </p>
                  </div>
                </GlassAccordionContent>
              </GlassAccordionItem>

              <GlassAccordionItem value="catalog">
                <GlassAccordionTrigger>
                  Catalogue complet des outils exploités ({tools.length})
                </GlassAccordionTrigger>
                <GlassAccordionContent>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                    {tools.map((t) => (
                      <div
                        key={t.name}
                        className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-1.5"
                      >
                        <div className="font-mono font-semibold text-sky-300">
                          {t.name}
                        </div>
                        {t.description ? (
                          <div className="mt-0.5 text-[11px] opacity-80">
                            {t.description}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </GlassAccordionContent>
              </GlassAccordionItem>

              <GlassAccordionItem value="diagnostics">
                <GlassAccordionTrigger>
                  Diagnostics & Réponses brutes de la dernière synchro
                </GlassAccordionTrigger>
                <GlassAccordionContent>
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1 font-mono text-[11px]">
                    {Object.keys(data.toolErrors).length > 0 ? (
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-200">
                        <div className="font-semibold">Erreurs outils :</div>
                        {Object.entries(data.toolErrors).map(([k, v]) => (
                          <div key={k}>
                            {k}: {v}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {Object.keys(data.rawResponses).length > 0 ? (
                      Object.entries(data.rawResponses).map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-lg border border-white/10 bg-black/30 p-2"
                        >
                          <div className="font-semibold text-emerald-300">
                            {k}
                          </div>
                          <pre className="mt-1 whitespace-pre-wrap text-[10px] text-slate-300">
                            {v.slice(0, 600)}
                          </pre>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-400">
                        Aucune réponse brute (Mode Démo actif).
                      </div>
                    )}
                  </div>
                </GlassAccordionContent>
              </GlassAccordionItem>
            </GlassAccordion>
          </div>
        </div>
      </section>
    </div>
  );
}
