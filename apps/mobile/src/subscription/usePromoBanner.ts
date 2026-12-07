import { useMemo } from "react";
import { Platform } from "react-native";
import { usePaywallOffer, useOfferingInfo } from "./paywall";
import { parseOfferingPromo, promoBannerState, type PromoBannerState } from "./offeringPromo";

/** Promo en cours d'après l'offering courante et les prix du store :
 * `undefined` tant que l'un des deux charge, `null` s'il n'y en a pas (ou
 * plus : la date de fin est vérifiée sur l'appareil). */
export function usePromoBanner(): PromoBannerState | null | undefined {
  const offer = usePaywallOffer();
  const info = useOfferingInfo();
  return useMemo(() => {
    if (offer === undefined || info === undefined) return undefined;
    const annual = offer.ANNUAL
      ? { price: offer.ANNUAL.price, currencyCode: offer.ANNUAL.currencyCode, priceString: offer.ANNUAL.priceString }
      : undefined;
    return promoBannerState(parseOfferingPromo(info?.metadata, Platform.OS === "android" ? "android" : "ios"), annual);
  }, [offer, info]);
}
