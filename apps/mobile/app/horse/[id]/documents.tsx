import { useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useLocalSearchParams } from "expo-router";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { colors } from "@/theme/colors";
import { useHorses } from "@/horses/store";
import { useAgenda, type Doc } from "@/agenda/store";
import { DocumentForm } from "@/agenda/components/DocumentForm";
import { DocumentCard } from "@/agenda/components/DocumentCard";
import { useDocumentForm } from "@/agenda/hooks/useDocumentForm";
import { t } from "@/i18n";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { hapticTap } from "@/lib/haptics";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/**
 * Coffre-fort de documents d'UN cheval — carnet de vaccination, licence,
 * factures. Reprend la section « documents » de l'ancien écran Agenda, sans
 * changement de comportement : mêmes composants (DocumentForm/DocumentCard),
 * même hook, mêmes données.
 *
 * Vit ici plutôt que dans un onglet parce que c'est ce que la fiche cheval
 * annonçait déjà : son module « Documents » pointait vers Agenda, un écran
 * sorti de la barre d'onglets et laissé en place « le temps que son
 * remplacement soit fonctionnel » (cf. l'ancien commentaire de
 * app/(tabs)/_layout.tsx). C'est ce remplacement.
 *
 * Même forme que les autres sous-écrans de la fiche (santé, poids,
 * historique) : cadré sur le cheval de l'URL, sans toucher au cheval actif
 * global (cf. app/horse/[id]/index.tsx).
 */
export default function HorseDocumentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses } = useHorses();
  const { documents, addDocument, updateDocument, deleteDocument } = useAgenda();

  const horse = horses.find((h) => h.id === id);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [shownDocs, setShownDocs] = useState(LIST_PAGE_SIZE);

  const {
    showDocForm,
    setShowDocForm,
    docForm,
    setDocForm,
    editingDocId,
    startEditDoc,
    cancelDocForm,
    handleSubmitDocument,
    handlePickDocument,
  } = useDocumentForm({
    addDocument,
    updateDocument,
    // Cet écran ne change pas le cheval actif : il doit donc dire lui-même à
    // quel cheval rattacher le document (cf. app/horse/[id]/index.tsx).
    horse: horse ?? null,
    onEditStart: () => setExpandedDocId(null),
  });

  if (!horse) {
    return (
      <Screen>
        <FadeInView>
          <View className={`${CARD} items-center gap-2`}>
            <MaterialCommunityIcons name="horse-variant" size={28} color={colors.textMuted} />
            <Text className="text-subhead text-muted">{t("Ce cheval est introuvable.")}</Text>
          </View>
        </FadeInView>
      </Screen>
    );
  }

  // Documents de CE cheval seulement, le plus récent en premier — même tri
  // que l'ancien écran Agenda.
  const sortedDocs = documents
    .filter((d) => d.horseId === horse.id)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  function confirmDeleteDocument(doc: Doc) {
    Alert.alert(
      t("Supprimer « {name} » ?", { name: doc.name }),
      t("Ce document sera définitivement supprimé et ne pourra pas être récupéré."),
      [
        { text: t("Annuler"), style: "cancel" },
        { text: t("Supprimer"), style: "destructive", onPress: () => deleteDocument(doc.id) },
      ]
    );
  }

  return (
    <>
      <Screen>
        <FadeInView>
          <SubScreenHeader title={t("Documents")} subtitle={horse.name} />
        </FadeInView>

        <FadeInView delay={40}>
          <DocumentForm
            show={showDocForm}
            form={docForm}
            setForm={setDocForm}
            editingDocId={editingDocId}
            onOpen={() => setShowDocForm(true)}
            onCancel={cancelDocForm}
            onSubmit={handleSubmitDocument}
            onPickDocument={handlePickDocument}
          />
        </FadeInView>

        {sortedDocs.length === 0 ? (
          <FadeInView delay={80}>
            <View className={`${CARD} items-center gap-2`}>
              <View className="h-12 w-12 items-center justify-center rounded-full bg-border">
                <MaterialCommunityIcons name="folder-outline" size={24} color={colors.textMuted} />
              </View>
              <Text className="text-center text-subhead text-muted">
                {t("Aucun document pour l'instant. Carnet de vaccination, licence, factures : rangés ici, ils restent consultables même sans réseau.")}
              </Text>
              {!showDocForm ? (
                <TouchableOpacity accessibilityRole="button" onPress={() => { hapticTap(); setShowDocForm(true); }} activeOpacity={0.7}>
                  <Text className="text-subhead font-semibold text-link">{t("Ajouter un document")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </FadeInView>
        ) : (
          <>
            {/* Par pages : des années de papiers ralentiraient l'écran. */}
            {sortedDocs.slice(0, shownDocs).map((doc, i) => (
              <FadeInView key={doc.id} delay={80 + i * 60}>
                <DocumentCard
                  doc={doc}
                  expanded={expandedDocId === doc.id}
                  onToggleExpand={() => setExpandedDocId(expandedDocId === doc.id ? null : doc.id)}
                  onDelete={() => confirmDeleteDocument(doc)}
                  onEdit={() => startEditDoc(doc)}
                />
              </FadeInView>
            ))}
            {sortedDocs.length > shownDocs ? (
              <ShowMoreButton
                hidden={sortedDocs.length - shownDocs}
                label={t("Afficher la suite")}
                onPress={() => setShownDocs((n) => n + LIST_PAGE_SIZE)}
              />
            ) : null}
          </>
        )}
      </Screen>
      <PickerOverlaySlot />
    </>
  );
}
