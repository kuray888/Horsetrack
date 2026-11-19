import { describe, expect, it } from "vitest";
import { hasUnsentJournalMedia, journalVideoAction, mergeJournalVideo, videoRemovedAfterEdit } from "@/agenda/journalMedia";

const base = { horseId: "h1", photoUri: null, photoPath: null, videoUri: null, videoPath: null };

describe("médias d'un souvenir", () => {
  it("repère une photo ou une vidéo restée sur le téléphone", () => {
    expect(hasUnsentJournalMedia({ ...base, photoUri: "file:///p.jpg" })).toBe(true);
    expect(hasUnsentJournalMedia({ ...base, videoUri: "file:///v.mp4" })).toBe(true);
    expect(hasUnsentJournalMedia({ ...base, videoUri: "file:///v.mp4", videoPath: "h1/journal/j1.mp4" })).toBe(false);
    expect(hasUnsentJournalMedia({ ...base, photoUri: "https://signed/p.jpg", photoPath: "h1/journal/j1.jpg" })).toBe(false);
    expect(hasUnsentJournalMedia({ ...base, horseId: null, photoUri: "file:///p.jpg" })).toBe(false);
    expect(hasUnsentJournalMedia(base)).toBe(false);
  });

  it("colonne absente côté serveur : la vidéo locale est gardée", () => {
    const local = { ...base, videoUri: "file:///v.mp4", videoPath: "h1/journal/j1.mp4" };
    expect(mergeJournalVideo(local, { ...base, videoUri: undefined, videoPath: undefined }, "missing")).toEqual({
      videoUri: "file:///v.mp4",
      videoPath: "h1/journal/j1.mp4",
      resend: false,
    });
  });

  it("colonne tout juste créée : la vidéo envoyée avant est gardée et la ligne renvoyée", () => {
    const local = { ...base, videoUri: "file:///v.mp4", videoPath: "h1/journal/j1.mp4" };
    expect(mergeJournalVideo(local, base, "catching_up")).toEqual({
      videoUri: "file:///v.mp4",
      videoPath: "h1/journal/j1.mp4",
      resend: true,
    });
  });

  it("sinon le serveur fait foi : vidéo retirée ailleurs, ou ajoutée ailleurs", () => {
    const local = { ...base, videoUri: "file:///v.mp4", videoPath: "h1/journal/j1.mp4" };
    expect(mergeJournalVideo(local, base, "present")).toEqual({ videoUri: null, videoPath: null, resend: false });
    const remote = { ...base, videoUri: "https://signed/v.mp4", videoPath: "h1/journal/j1.mp4" };
    expect(mergeJournalVideo(base, remote, "present")).toEqual({
      videoUri: "https://signed/v.mp4",
      videoPath: "h1/journal/j1.mp4",
      resend: false,
    });
  });
});

describe("journalVideoAction : la vidéo du serveur n'est supprimée que sur demande", () => {
  it("lien signé non obtenu (videoUri vide) : la vidéo du serveur est gardée", () => {
    expect(journalVideoAction({ videoUri: null, videoPath: "h/journal/e.mp4" })).toBe("keep");
  });
  it("vidéo retirée par l'utilisateur : supprimée", () => {
    expect(journalVideoAction({ videoUri: null, videoPath: "h/journal/e.mp4", videoRemoved: true })).toBe("delete");
  });
  it("vidéo choisie sur le téléphone : envoyée", () => {
    expect(journalVideoAction({ videoUri: "file:///v.mp4", videoPath: null })).toBe("upload");
  });
});

describe("videoRemovedAfterEdit", () => {
  it("vrai seulement quand une vidéo affichée est retirée", () => {
    expect(videoRemovedAfterEdit({ videoUri: "https://signee" }, { videoUri: null })).toBe(true);
    expect(videoRemovedAfterEdit({ videoUri: null }, { videoUri: null })).toBe(false);
    expect(videoRemovedAfterEdit({ videoUri: "https://signee" }, { notes: "x" })).toBe(false);
    expect(videoRemovedAfterEdit({ videoUri: null, videoRemoved: true }, { notes: "x" })).toBe(true);
    expect(videoRemovedAfterEdit({ videoUri: null, videoRemoved: true }, { videoUri: "file:///v.mp4" })).toBe(false);
  });
});

describe("mergeJournalVideo : vidéo retirée ici, pas encore supprimée du serveur", () => {
  it("ne réapparaît pas à la relecture", () => {
    const local = { horseId: "h", photoUri: null, photoPath: null, videoUri: null, videoPath: "h/journal/e.mp4", videoRemoved: true };
    const remote = { horseId: "h", photoUri: null, photoPath: null, videoUri: "https://signee", videoPath: "h/journal/e.mp4" };
    expect(mergeJournalVideo(local, remote, "present")).toEqual({ videoUri: null, videoPath: "h/journal/e.mp4", videoRemoved: true, resend: false });
  });
});
