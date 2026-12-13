import { NextResponse } from "next/server";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { exportAllOwnerArchive } from "@/lib/db/owner-archive";

export async function GET() {
  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentification COROS requise." },
      { status: 401 },
    );
  }

  const ownerCtx = await resolveOwnerContext(session);
  if (!ownerCtx.isOwner || !ownerCtx.userId) {
    return NextResponse.json(
      { error: "Accès réservé au propriétaire du site." },
      { status: 403 },
    );
  }

  if (!ownerCtx.archiveReady) {
    return NextResponse.json(
      {
        error: "Base Neon PostgreSQL ou clé de chiffrement non configurée.",
        missingConfig: ownerCtx.missingArchiveConfig,
      },
      { status: 503 },
    );
  }

  try {
    const exported = await exportAllOwnerArchive(ownerCtx.userId);
    const today = new Date().toISOString().slice(0, 10);
    const response = new NextResponse(JSON.stringify(exported, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="coros-extended-archive-${today}.json"`,
        "Cache-Control": "no-store",
      },
    });
    if (ownerCtx.sessionMutated) {
      writeCorosSessionCookies(response, ownerCtx.updatedSession);
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Impossible d'exporter l'archive Neon.",
      },
      { status: 500 },
    );
  }
}
