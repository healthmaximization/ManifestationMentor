import { NextResponse } from "next/server";
import { hasProductAccess } from "@/lib/access";
import { createAdminSupabase, createRouteSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SubliminalProjectMetadata = {
  style?: string;
  duration?: number;
  affirmationCount?: number;
  ambience?: string;
  binaural?: boolean;
  musicFileName?: string | null;
  voiceSource?: string;
  voiceVolume?: number;
  voiceSpeed?: number;
  layerCount?: number;
  layerOffset?: number;
  layerSpread?: number;
  soundVolume?: number;
  beatVolume?: number;
  importSource?: string;
  storagePath?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  script?: string;
  binauralRange?: string;
};

function normalizeMetadata(value: unknown): SubliminalProjectMetadata {
  if (!value || typeof value !== "object") return {};
  const metadata = value as Record<string, unknown>;
  return {
    style: typeof metadata.style === "string" ? metadata.style : undefined,
    duration: typeof metadata.duration === "number" ? metadata.duration : undefined,
    affirmationCount: typeof metadata.affirmationCount === "number" ? metadata.affirmationCount : undefined,
    ambience: typeof metadata.ambience === "string" ? metadata.ambience : undefined,
    binaural: typeof metadata.binaural === "boolean" ? metadata.binaural : undefined,
    musicFileName: typeof metadata.musicFileName === "string" ? metadata.musicFileName : null,
    voiceSource: typeof metadata.voiceSource === "string" ? metadata.voiceSource : undefined,
    voiceVolume: typeof metadata.voiceVolume === "number" ? metadata.voiceVolume : undefined,
    voiceSpeed: typeof metadata.voiceSpeed === "number" ? metadata.voiceSpeed : undefined,
    script: typeof metadata.script === "string" ? metadata.script : undefined,
    binauralRange: typeof metadata.binauralRange === "string" ? metadata.binauralRange : undefined,
    layerCount: typeof metadata.layerCount === "number" ? metadata.layerCount : undefined,
    layerOffset: typeof metadata.layerOffset === "number" ? metadata.layerOffset : undefined,
    layerSpread: typeof metadata.layerSpread === "number" ? metadata.layerSpread : undefined,
    soundVolume: typeof metadata.soundVolume === "number" ? metadata.soundVolume : undefined,
    beatVolume: typeof metadata.beatVolume === "number" ? metadata.beatVolume : undefined,
    importSource: typeof metadata.importSource === "string" ? metadata.importSource : undefined,
    storagePath: typeof metadata.storagePath === "string" ? metadata.storagePath : undefined,
    fileName: typeof metadata.fileName === "string" ? metadata.fileName : undefined,
    fileSize: typeof metadata.fileSize === "number" ? metadata.fileSize : undefined,
    mimeType: typeof metadata.mimeType === "string" ? metadata.mimeType : undefined
  };
}

function safeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

async function toClientProject(
  project: {
  id: string;
  title: string;
  intention: string | null;
  created_at: string;
  metadata: unknown;
  },
  admin = createAdminSupabase()
) {
  const metadata = normalizeMetadata(project.metadata);
  const signed = metadata.storagePath
    ? await admin.storage.from("subliminal-imports").createSignedUrl(metadata.storagePath, 60 * 60)
    : { data: null };

  return {
    id: project.id,
    title: project.title,
    intention: project.intention,
    style: metadata.style ?? "normal",
    createdAt: project.created_at,
    duration: metadata.duration ?? 180,
    affirmationCount: metadata.affirmationCount ?? 0,
    ambience: metadata.ambience ?? "none",
    binaural: metadata.binaural ?? false,
    imported: metadata.importSource === "upload",
    fileName: metadata.fileName,
    script: metadata.script ?? "",
    mix: {
      voiceSource: metadata.voiceSource, voiceVolume: metadata.voiceVolume, voiceSpeed: metadata.voiceSpeed,
      layerCount: metadata.layerCount, layerOffset: metadata.layerOffset, layerSpread: metadata.layerSpread,
      soundVolume: metadata.soundVolume, beatVolume: metadata.beatVolume, binauralRange: metadata.binauralRange,
      musicFileName: metadata.musicFileName
    },
    audioUrl: signed.data?.signedUrl ?? null
  };
}

export async function GET() {
  const supabase = createRouteSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminSupabase();

  const { data, error } = await supabase
    .from("subliminal_projects")
    .select("id,title,intention,created_at,metadata")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const projects = await Promise.all((data ?? []).map((project) => toClientProject(project, admin)));
  const legacyIds = projects.filter((project) => !project.imported && !project.script).map((project) => project.id);
  if (legacyIds.length) {
    const { data: scripts, error: scriptError } = await supabase.from("subliminal_scripts")
      .select("project_id,script_text").eq("user_id", user.id).in("project_id", legacyIds).order("created_at", { ascending: false });
    if (scriptError) return NextResponse.json({ error: "Could not load affirmation scripts." }, { status: 500 });
    const byProject = new Map<string, string>();
    for (const row of scripts ?? []) if (!byProject.has(row.project_id)) byProject.set(row.project_id, row.script_text);
    for (const project of projects) {
      if (project.script) continue;
      const saved = byProject.get(project.id) ?? "";
      const lines = saved.split(/\. +/);
      project.script = !saved.includes("\n") && project.affirmationCount > 1 && lines.length === project.affirmationCount
        ? lines.join("\n") : saved;
    }
  }
  const { data: history, error: historyError } = await admin.from("studio_project_history")
    .select("user_id").eq("user_id", user.id).maybeSingle();
  if (historyError) return NextResponse.json({ error: "Could not load creation history." }, { status: 500 });
  return NextResponse.json({ projects, hasCreated: Boolean(history) });
}

export async function PUT(request: Request) {
  const supabase = createRouteSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { fileName, projectId } = await request.json().catch(() => ({}));
  if (typeof fileName !== "string" || !/\.(wav|webm|mp4)$/i.test(fileName)) {
    return NextResponse.json({ error: "Unsupported export format." }, { status: 400 });
  }
  const admin = createAdminSupabase();
  const hasPro = await hasProductAccess(admin, user);
  if (projectId && !hasPro) {
    return NextResponse.json({ error: "Editing requires Pro." }, { status: 403 });
  }
  if (!hasPro) {
    const { data: history, error } = await admin.from("studio_project_history")
      .select("user_id").eq("user_id", user.id).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not check your creation limit." }, { status: 500 });
    if (history) return NextResponse.json({ error: "Lite includes one custom creation per account." }, { status: 403 });
  }
  const path = `${user.id}/exports/${crypto.randomUUID()}-${safeFileName(fileName)}`;
  const { data, error } = await admin.storage.from("subliminal-imports").createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: "Could not prepare audio upload." }, { status: 500 });
  return NextResponse.json({ path, token: data.token });
}

export async function POST(request: Request) {
  const supabase = createRouteSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminSupabase();
  const hasPro = await hasProductAccess(admin, { id: user.id, email: user.email }, "subliminal_maker");
  const payload = await request.json().catch(() => null);
  if (!payload) return NextResponse.json({ error: "Invalid project data." }, { status: 400 });
  const projectId = typeof payload.projectId === "string" ? payload.projectId : "";
  if (!hasPro && (projectId || payload.style === "layered" || payload.musicFileName)) {
    return NextResponse.json({ error: "Editing, layered audio and custom music require Pro." }, { status: 403 });
  }
  const storagePath = typeof payload.storagePath === "string" ? payload.storagePath : "";
  const prefix = `${user.id}/exports/`;
  if (!storagePath.startsWith(prefix) || !/^[a-f0-9-]{36}-[a-zA-Z0-9._-]+\.(wav|webm|mp4)$/i.test(storagePath.slice(prefix.length))) {
    return NextResponse.json({ error: "Missing export audio." }, { status: 400 });
  }
  const bucket = admin.storage.from("subliminal-imports");
  const { data: info, error: audioError } = await bucket.info(storagePath);
  if (audioError || !info) return NextResponse.json({ error: "Export audio was not uploaded." }, { status: 400 });
  const fileName = storagePath.slice(prefix.length + 37);
  const readValue = (key: string) => payload[key];
  const readString = (key: string) => {
    const value = readValue(key);
    return typeof value === "string" ? value : "";
  };
  const readNumber = (key: string, fallback: number) => {
    const value = readValue(key);
    const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    return Number.isFinite(number) ? number : fallback;
  };

  const title = readString("title").trim() || "Untitled subliminal";
  const intention = readString("intention").trim();
  const script = readString("script").trim();
  const metadata: SubliminalProjectMetadata = {
    script,
    style: readString("style") || "normal",
    duration: readNumber("duration", 180),
    affirmationCount: script.split(/\r?\n/).filter((line) => line.trim()).length,
    ambience: readString("ambience") || "none",
    binaural: readValue("binaural") === true || readString("binaural") === "true",
    binauralRange: readString("binauralRange") || "theta",
    musicFileName: readString("musicFileName") || null,
    voiceSource: readString("voiceSource") || "unknown",
    voiceVolume: readNumber("voiceVolume", 0.15),
    voiceSpeed: readNumber("voiceSpeed", 1),
    layerCount: readNumber("layerCount", 4),
    layerOffset: readNumber("layerOffset", 0.45),
    layerSpread: readNumber("layerSpread", 0.75),
    soundVolume: readNumber("soundVolume", 0.5),
    beatVolume: readNumber("beatVolume", 0.25),
    importSource: "generated",
    storagePath,
    fileName,
    fileSize: info.size,
    mimeType: info.contentType
  };

  const { data: saved, error: projectError } = await admin.rpc("save_studio_project", {
    p_user_id: user.id, p_has_pro: hasPro, p_project_id: projectId || null,
    p_title: title, p_intention: intention || null, p_metadata: metadata
  });
  if (projectError || !saved?.project) {
    const limited = projectError?.message === "studio_creation_limit";
    return NextResponse.json({ error: limited ? "Lite includes one custom creation per account. Upgrade to create another." :
      "Could not save this export. Reopen the project and try again." }, { status: limited ? 403 : 500 });
  }
  return NextResponse.json({ project: await toClientProject(saved.project, admin) });
}
