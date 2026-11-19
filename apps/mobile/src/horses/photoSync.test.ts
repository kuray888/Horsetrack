import { describe, expect, it } from "vitest";
import { horseIdsWithUnsentPhoto, horsePhotoAction, photoRemovedAfterEdit } from "./photoSync";

const exists = () => true;

describe("horseIdsWithUnsentPhoto", () => {
  it("désigne un cheval créé avec sa photo, jamais envoyée", () => {
    expect(
      horseIdsWithUnsentPhoto(
        [{ id: "h1", photoUrl: "file:///Documents/horse-1.jpg", photoPath: null }],
        [{ id: "h1", photoPath: null }],
        exists
      )
    ).toEqual(["h1"]);
  });

  it("ignore une photo déjà sur le serveur, ici ou d'après la relecture", () => {
    expect(
      horseIdsWithUnsentPhoto(
        [
          { id: "a", photoUrl: "file:///a.jpg", photoPath: "a/photo.jpg" },
          { id: "b", photoUrl: "file:///b.jpg", photoPath: null },
        ],
        [
          { id: "a", photoPath: "a/photo.jpg" },
          { id: "b", photoPath: "b/photo.jpg" },
        ],
        exists
      )
    ).toEqual([]);
  });

  it("ignore un cheval partagé, un cheval pas encore en base, une photo distante ou un fichier disparu", () => {
    expect(
      horseIdsWithUnsentPhoto(
        [
          { id: "partage", photoUrl: "file:///p.jpg", photoPath: null, sharedRole: "COACH" },
          { id: "pas-en-base", photoUrl: "file:///n.jpg", photoPath: null },
          { id: "distante", photoUrl: "https://signee", photoPath: null },
          { id: "fichier-perdu", photoUrl: "file:///perdu.jpg", photoPath: null },
        ],
        [
          { id: "partage", photoPath: null },
          { id: "distante", photoPath: null },
          { id: "fichier-perdu", photoPath: null },
        ],
        (uri) => uri !== "file:///perdu.jpg"
      )
    ).toEqual([]);
  });
});

describe("horsePhotoAction : la photo du serveur n'est supprimée que sur demande", () => {
  it("photo fraîchement choisie : envoyée", () => {
    expect(horsePhotoAction({ photoUrl: "file:///p.jpg", photoPath: "h/photo.jpg" })).toBe("upload");
  });

  it("lien signé non obtenu à la restauration (photoUrl vide) : la photo du serveur est GARDÉE", () => {
    // Cause de photos de chevaux disparues après une reconnexion : cette
    // absence de lien suffisait à supprimer la photo au prochain envoi.
    expect(horsePhotoAction({ photoUrl: null, photoPath: "h/photo.jpg" })).toBe("keep");
  });

  it("photo retirée par l'utilisateur : supprimée", () => {
    expect(horsePhotoAction({ photoUrl: null, photoPath: "h/photo.jpg", photoRemoved: true })).toBe("delete");
  });

  it("rien à faire sans photo, ou avec une photo déjà en ligne", () => {
    expect(horsePhotoAction({ photoUrl: null, photoPath: null, photoRemoved: true })).toBe("keep");
    expect(horsePhotoAction({ photoUrl: "https://signee", photoPath: "h/photo.jpg" })).toBe("keep");
  });
});

describe("photoRemovedAfterEdit", () => {
  it("vrai seulement si une photo était affichée et que le formulaire la retire", () => {
    expect(photoRemovedAfterEdit({ photoUrl: "https://signee", photoRemoved: false }, null)).toBe(true);
    expect(photoRemovedAfterEdit({ photoUrl: null }, null)).toBe(false);
    expect(photoRemovedAfterEdit({ photoUrl: "https://signee" }, "https://signee")).toBe(false);
    expect(photoRemovedAfterEdit({ photoUrl: null, photoRemoved: true }, "file:///nouvelle.jpg")).toBe(false);
  });

  it("une suppression pas encore envoyée le reste après une autre modification", () => {
    expect(photoRemovedAfterEdit({ photoUrl: null, photoRemoved: true }, null)).toBe(true);
  });
});
