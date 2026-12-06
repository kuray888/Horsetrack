import { useCallback, useEffect, useMemo, useState } from "react";
import type { Horse } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { useHorseTeam } from "@/horses/team";
import { fetchRecentBravos, isHorseShared, myUserId } from "@/community/api";
import { BRAVO_RECENT_DAYS, isMine, pickReceivedBravo, type BravoRow, type ReceivedBravo } from "@/community/bravo";
import { readJson, writeJson } from "@/lib/localStore";
import { TEAM_BRAVO_ENABLED } from "@/lib/features";

const SEEN_KEY = "bravo_seen_v1";
const SEEN_MAX = 200;

export type ReceivedBravoView = ReceivedBravo & { horseId: string; name: string; dismiss: () => void };

/**
 * Dernier bravo reçu pour ce cheval partagé (cf. community/bravo.ts), lu une
 * fois à l'affichage. En ligne seulement : hors ligne, rien.
 */
export function useReceivedBravo(horse: Horse): ReceivedBravoView | null {
  const { sessions } = useSessions();
  const { journal } = useAgenda();
  const team = useHorseTeam(TEAM_BRAVO_ENABLED ? horse.id : null);
  const [me, setMe] = useState<string | null>(null);
  const [rows, setRows] = useState<BravoRow[]>([]);
  const [seen, setSeen] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    if (!TEAM_BRAVO_ENABLED) return;
    let cancelled = false;
    void (async () => {
      const [id, shared, seenList] = await Promise.all([myUserId(), isHorseShared(horse.id, horse.sharedRole), readJson<string[]>(SEEN_KEY, [])]);
      if (cancelled) return;
      setSeen(new Set(seenList));
      if (!id || !shared) return;
      setMe(id);
      const recent = await fetchRecentBravos(horse.id, new Date(Date.now() - BRAVO_RECENT_DAYS * 86_400_000));
      if (!cancelled && recent) setRows(recent);
    })();
    return () => {
      cancelled = true;
    };
  }, [horse.id, horse.sharedRole]);

  const received = useMemo(() => {
    if (!me || !seen || rows.length === 0) return null;
    const iOwn = !horse.sharedRole;
    const mineTargets = new Set<string>();
    for (const s of sessions) if (s.horseId === horse.id && isMine(s, me, iOwn)) mineTargets.add(`session:${s.id}`);
    for (const j of journal) if (j.horseId === horse.id && isMine(j, me, iOwn)) mineTargets.add(`journal:${j.id}`);
    return pickReceivedBravo({ rows, me, mineTargets, seen });
  }, [me, seen, rows, sessions, journal, horse.id, horse.sharedRole]);

  const dismiss = useCallback(() => {
    if (!received) return;
    setSeen((prev) => {
      const next = new Set(prev ?? []);
      next.add(received.id);
      void writeJson(SEEN_KEY, [...next].slice(-SEEN_MAX));
      return next;
    });
  }, [received]);

  if (!received) return null;
  const name = team.find((m) => m.userId === received.userId)?.name;
  if (!name) return null;
  return { ...received, horseId: horse.id, name, dismiss };
}
