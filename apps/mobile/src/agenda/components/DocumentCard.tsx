import { Alert, Linking, TouchableOpacity, View } from "react-native";
import { IconChip } from "@/components/IconChip";
import { Text } from "@/components/AppText";
import { PressableCard } from "@/components/PressableCard";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Image } from "@/components/AppImage";
import { colors } from "@/theme/colors";
import { formatDate } from "@/lib/dateFormat";
import { Locked } from "@/components/Locked";
import { runNativeInteraction } from "@/lib/nativeInteraction";
import type { Doc } from "@/agenda/store";
import { DOC_META } from "@/agenda/meta";
import { animateNextLayout } from "@/lib/motion";
import { t } from "@/i18n";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Un PDF ne peut pas être décodé par <Image> (cf. audit pré-publication :
 * écran vide à l'ouverture) — détecté via filePath (chemin Storage brut,
 * une fois synchronisé) ou fileUri (fichier local pas encore synchronisé,
 * cf. lib/imagePicker.ts pickAndPersistDocument). Pas via l'URL signée
 * elle-même : son "?token=..." final empêcherait un simple `.endsWith`. */
function isPdfDoc(doc: Doc): boolean {
  return (doc.filePath ?? doc.fileUri ?? "").toLowerCase().endsWith(".pdf");
}

/** Ouvre un PDF. Fichier local (pas encore synchronisé) : feuille de partage
 * système — ce N'EST PAS un lecteur (elle propose d'enregistrer ou de
 * partager, cf. le commentaire erroné d'origine qui parlait de Quick Look) ;
 * un vrai affichage in-app d'un PDF exige un module natif que le projet n'a
 * pas. URL signée distante : Safari/Chrome, qui l'affichent tel quel.
 *
 * Les PHOTOS n'utilisent plus cette fonction : elles ont leur visionneur
 * plein écran (cf. app/document-viewer.tsx, `openPhoto` ci-dessous). */
async function openDocument(fileUri: string, mimeType: string) {
  // `runNativeInteraction` : feuille de partage et navigateur sont des
  // activités Android distinctes, qui rejoueraient sinon le verrou biométrique
  // au retour (cf. lib/nativeInteraction.ts). Sans effet sur iOS.
  if (fileUri.startsWith("file://")) {
    if (await Sharing.isAvailableAsync()) {
      await runNativeInteraction(() => Sharing.shareAsync(fileUri, { mimeType }));
    } else {
      Alert.alert(t("Impossible d'ouvrir"), t("Aucune application disponible pour afficher ce document."));
    }
    return;
  }
  await runNativeInteraction(() => Linking.openURL(fileUri));
}

/** Ouvre une photo de document en grand dans la visionneuse intégrée. */
function openPhoto(uri: string, title: string) {
  router.push({ pathname: "/document-viewer", params: { uri, title } });
}

export function DocumentCard({
  doc,
  expanded,
  onToggleExpand,
  onDelete,
  onEdit,
}: {
  doc: Doc;
  expanded: boolean;
  onToggleExpand: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const meta = DOC_META[doc.category];
  return (
    <PressableCard accessibilityRole="button" activeOpacity={0.85} onPress={() => {
      animateNextLayout();
      onToggleExpand();
    }} className={CARD}>
      <View className="flex-row items-center gap-3">
        <IconChip name={meta.icon.name} color={meta.icon.color} size={44} />
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-bold text-text">{doc.name}</Text>
          <Text className="text-subhead text-muted">{formatDate(doc.date)}</Text>
        </View>
        <Text className={`text-footnote font-bold ${meta.tag}`}>{meta.label}</Text>
      </View>

      {expanded ? (
        <View className="mt-4 gap-2 border-t border-border pt-4">
          {doc.fileUri && isPdfDoc(doc) ? (
            <TouchableOpacity accessibilityRole="button"
              onPress={() => openDocument(doc.fileUri!, "application/pdf")}
              activeOpacity={0.8}
              className="flex-row items-center justify-center gap-2 rounded-card border border-border p-4"
            >
              <MaterialCommunityIcons name="file-pdf-box" size={20} color={colors.danger} />
              <Text className="text-subhead font-semibold text-link">{t("Consulter le PDF")}</Text>
            </TouchableOpacity>
          ) : doc.fileUri ? (
            <TouchableOpacity
              onPress={() => openPhoto(doc.fileUri!, doc.name)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t("Ouvrir le document en grand")}
              className="gap-2"
            >
              <Image
                source={{ uri: doc.fileUri }}
                style={{ width: "100%", height: 260, borderRadius: 20 }}
                contentFit="contain"
              />
              <Text className="text-center text-footnote font-semibold text-link">{t("Toucher pour ouvrir en grand")}</Text>
            </TouchableOpacity>
          ) : (
            <View className="flex-row items-center gap-2">
              <MaterialCommunityIcons name="paperclip" size={16} color={colors.textMuted} />
              <Text className="text-subhead text-muted">{t("Aucun fichier joint")}</Text>
            </View>
          )}
          {/* Modifier/supprimer un document existant est écrit côté serveur (RLS
              documents_update_own/delete_own) sous la même condition Premium que
              la création (cf. DocumentForm) — sans ce verrou, un essai expiré
              voyait son "Modifier"/"Supprimer" mettre à jour l'affichage local
              en silence pendant que le serveur rejetait l'écriture, cf. audit
              pré-publication. */}
          <Locked message={t("Tes documents restent consultables. Pour les modifier ou les supprimer, Premium doit être actif.")} placement="vault" feature="document_manage">
            <View className="mt-1 flex-row items-center gap-4">
              <TouchableOpacity accessibilityRole="button" onPress={onEdit} activeOpacity={0.7}>
                <Text className="text-subhead font-semibold text-link">{t("Modifier")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={onDelete} activeOpacity={0.7}>
                <Text className="text-subhead font-semibold text-danger">{t("Supprimer ce document")}</Text>
              </TouchableOpacity>
            </View>
          </Locked>
        </View>
      ) : null}
    </PressableCard>
  );
}
