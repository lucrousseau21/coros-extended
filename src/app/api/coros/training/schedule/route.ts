import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "schedule" | "create_scheduled" | "create_library";
    workoutId?: string;
    date?: string;
    course?: Record<string, unknown>;
    quickTitle?: string;
    quickSportType?: number;
    quickMinutes?: number;
  };

  const session = await readCorosSession();
  const compactDate = body.date ? body.date.replace(/-/g, "") : undefined;

  if (!session) {
    return NextResponse.json(
      {
        error:
          "Mode Démo actif. Connectez votre compte COROS dans l'onglet Connexion pour synchroniser des séances sur votre calendrier COROS.",
      },
      { status: 401 },
    );
  }

  const client = new CorosMcpClient(session);
  let outcome: { rawText: string; structuredContent?: unknown; isError: boolean };

  if (body.action === "schedule" && body.workoutId && compactDate) {
    outcome = await client.callTool("scheduleWorkout", {
      workoutId: String(body.workoutId),
      date: compactDate,
    });
  } else if (body.action === "create_library") {
    const course = body.course ?? buildQuickCourse(body);
    outcome = await client.callTool("createSingleWorkout", { course });
  } else {
    if (!compactDate) {
      return NextResponse.json(
        { error: "Date requise au format YYYY-MM-DD." },
        { status: 400 },
      );
    }
    const course = body.course ?? buildQuickCourse(body);
    outcome = await client.callTool("createScheduledWorkout", {
      date: compactDate,
      course,
    });
  }

  const response = NextResponse.json(
    {
      ok: !outcome.isError,
      rawText: outcome.rawText,
      structuredContent: outcome.structuredContent,
    },
    { status: outcome.isError ? 422 : 200 },
  );

  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}

function buildQuickCourse(body: {
  quickTitle?: string;
  quickSportType?: number;
  quickMinutes?: number;
}): Record<string, unknown> {
  const minutes = Math.max(10, Math.min(300, Number(body.quickMinutes ?? 40)));
  const sportType = Number(body.quickSportType ?? 1);
  return {
    name: body.quickTitle?.trim() || "Séance COROS Extended",
    sportType,
    sections: [
      {
        name: "Bloc principal",
        sectionType: 2,
        targetType: 2,
        targetValue: minutes * 60,
        intensityType: 0,
      },
    ],
  };
}
