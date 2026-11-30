import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Animated, PanResponder, View, type GestureResponderHandlers, type LayoutChangeEvent } from "react-native";
import { useThemeColors } from "@/theme/ThemeProvider";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout, prefersReducedMotion } from "@/lib/motion";
import { useScrollLock } from "@/components/ScrollLock";
import { t } from "@/i18n";

type Layout = { y: number; h: number };

/** Ce que chaque ligne branche sur son élément touchable pour être déplacée. */
export type DragHandlers = {
  /** À brancher sur `onLongPress` (la ligne entière ou une poignée). */
  onLongPress: () => void;
  /** À brancher sur `onPressOut` : relâché sans bouger, la ligne se repose. */
  onPressOut: () => void;
  /** Cette ligne est en train d'être déplacée. */
  dragging: boolean;
};

/**
 * Liste qu'on réordonne au doigt, la même partout dans l'app (À faire,
 * check-list des concours ; décision du 2026-11-30) :
 * - appui long : la ligne se soulève (vibration), on la fait glisser, les
 *   autres s'écartent, on relâche : elle se pose (vibration) ;
 * - la page arrête de défiler pendant le geste (cf. ScrollLock) ;
 * - VoiceOver : actions « Monter » et « Descendre » sur chaque ligne.
 * La liste ne garde rien : `onMove(from, to)` enregistre le nouvel ordre.
 */
export function ReorderableList<T>({
  items,
  keyOf,
  renderItem,
  onMove,
  onDraggingChange,
  disabled = false,
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number, drag: DragHandlers) => ReactNode;
  /** Déplacement terminé (`voiceover` : par les actions d'accessibilité). */
  onMove: (from: number, to: number, how: { voiceover: boolean }) => void;
  onDraggingChange?: (dragging: boolean) => void;
  /** Lecture seule (cheval partagé) : aucune ligne ne se déplace. */
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  const setScrollLocked = useScrollLock();
  const layouts = useRef<Record<string, Layout>>({});
  const [drag, setDrag] = useState<{ key: string; from: number } | null>(null);
  const [target, setTarget] = useState(-1);
  const [dy] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  // Décalage animé de chaque ligne pendant qu'une autre passe.
  const [offsets] = useState(() => new Map<string, Animated.Value>());
  // Miroir de l'état pour les gestionnaires du geste (créés une seule fois).
  const state = useRef({ drag, target, keys: items.map(keyOf), moved: false });
  useLayoutEffect(() => {
    state.current.drag = drag;
    state.current.target = target;
    state.current.keys = items.map(keyOf);
  }, [drag, target, items, keyOf]);

  const offsetOf = useCallback(
    (key: string) => {
      let v = offsets.get(key);
      if (!v) {
        v = new Animated.Value(0);
        offsets.set(key, v);
      }
      return v;
    },
    [offsets]
  );

  // Les autres lignes s'écartent pour laisser la place à celle qu'on déplace.
  useEffect(() => {
    if (!drag) return;
    const h = layouts.current[drag.key]?.h ?? 0;
    items.forEach((item, i) => {
      const key = keyOf(item);
      if (key === drag.key) return;
      let shift = 0;
      if (drag.from < target && i > drag.from && i <= target) shift = -h;
      if (drag.from > target && i < drag.from && i >= target) shift = h;
      const value = offsetOf(key);
      if (prefersReducedMotion()) value.setValue(shift);
      else Animated.spring(value, { toValue: shift, useNativeDriver: true, speed: 24, bounciness: 4 }).start();
    });
  }, [drag, target, items, keyOf, offsetOf]);

  function setDragging(dragging: boolean) {
    setScrollLocked(dragging);
    onDraggingChange?.(dragging);
  }

  function start(key: string, from: number) {
    if (disabled || items.length < 2) return;
    hapticTap();
    state.current.moved = false;
    dy.setValue(0);
    setDrag({ key, from });
    setTarget(from);
    setDragging(true);
    if (!prefersReducedMotion()) Animated.spring(lift, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 6 }).start();
    else lift.setValue(1);
  }

  function finish() {
    const { drag: d, target: to } = state.current;
    if (!d) return;
    for (const v of offsets.values()) v.setValue(0);
    dy.setValue(0);
    lift.setValue(0);
    if (to >= 0 && to !== d.from) {
      hapticSuccess();
      animateNextLayout();
      onMove(d.from, to, { voiceover: false });
    }
    setDrag(null);
    setTarget(-1);
    setDragging(false);
  }

  // `finish` change à chaque rendu : le geste, créé une fois, appelle
  // toujours la dernière version.
  const finishRef = useRef(finish);
  useLayoutEffect(() => {
    finishRef.current = finish;
  });

  // Gestionnaires du geste, créés une fois après le montage (ils ne lisent
  // l'état qu'à travers `state`, jamais pendant le rendu).
  const [panHandlers, setPanHandlers] = useState<GestureResponderHandlers | undefined>(undefined);
  useEffect(() => {
    const responder = PanResponder.create({
      // Pris seulement après l'appui long : sinon le toucher reste aux
      // lignes (ouvrir, cocher) et au défilement de la page.
      onMoveShouldSetPanResponderCapture: () => state.current.drag !== null,
      onPanResponderTerminationRequest: () => false,
      // Pris = le doigt a bougé : la ligne qui perd le toucher ne doit pas
      // croire qu'on l'a relâchée sans bouger (cf. onPressOut).
      onPanResponderGrant: () => {
        state.current.moved = true;
      },
      onPanResponderMove: (_, g) => {
        const { drag: d, keys } = state.current;
        if (!d) return;
        state.current.moved = true;
        dy.setValue(g.dy);
        const me = layouts.current[d.key];
        if (!me) return;
        const center = me.y + me.h / 2 + g.dy;
        let to = 0;
        keys.forEach((key) => {
          if (key === d.key) return;
          const l = layouts.current[key];
          if (l && l.y + l.h / 2 < center) to++;
        });
        if (to !== state.current.target) {
          hapticSelection();
          setTarget(to);
        }
      },
      onPanResponderRelease: () => finishRef.current(),
      onPanResponderTerminate: () => finishRef.current(),
    });
    setPanHandlers(responder.panHandlers);
  }, [dy]);

  // Écran quitté pendant le geste : la page ne reste pas bloquée.
  useEffect(() => () => setScrollLocked(false), [setScrollLocked]);

  return (
    <View {...panHandlers}>
      {items.map((item, index) => {
        const key = keyOf(item);
        const dragging = drag?.key === key;
        const transform = dragging
          ? [{ translateY: dy }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }]
          : [{ translateY: offsetOf(key) }];
        return (
          <Animated.View
            key={key}
            onLayout={(e: LayoutChangeEvent) => {
              layouts.current[key] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
            }}
            style={{
              transform,
              zIndex: dragging ? 10 : 0,
              backgroundColor: dragging ? colors.surface : undefined,
              borderRadius: 12,
              shadowColor: colors.text,
              shadowOpacity: dragging ? 0.15 : 0,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
            }}
            accessibilityActions={
              disabled
                ? []
                : [
                    ...(index > 0 ? [{ name: "moveUp", label: t("Monter") }] : []),
                    ...(index < items.length - 1 ? [{ name: "moveDown", label: t("Descendre") }] : []),
                  ]
            }
            onAccessibilityAction={(e) => {
              const to = e.nativeEvent.actionName === "moveUp" ? index - 1 : index + 1;
              if (disabled || to < 0 || to >= items.length) return;
              onMove(index, to, { voiceover: true });
            }}
          >
            <Row
              item={item}
              index={index}
              render={renderItem}
              dragging={dragging}
              onLongPress={() => start(key, index)}
              onPressOut={() => {
                if (state.current.drag && !state.current.moved) finish();
              }}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Une ligne : les gestionnaires arrivent en propriétés (ils ne lisent l'état
 * du geste qu'au toucher, jamais pendant le rendu). */
function Row<T>({
  item,
  index,
  render,
  dragging,
  onLongPress,
  onPressOut,
}: {
  item: T;
  index: number;
  render: (item: T, index: number, drag: DragHandlers) => ReactNode;
  dragging: boolean;
  onLongPress: () => void;
  onPressOut: () => void;
}) {
  return <>{render(item, index, { onLongPress, onPressOut, dragging })}</>;
}
