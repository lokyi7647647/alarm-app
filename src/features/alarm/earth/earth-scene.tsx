'use dom';

import { useDOMImperativeHandle, type DOMImperativeFactory, type DOMProps } from 'expo/dom';
import { useEffect, useEffectEvent, useRef, type Ref } from 'react';

import { createScene } from './create-scene';
import type { SceneLayout } from './earth-layout';

/** The bridge to the web view accepts any JSON, so the arguments are turned into numbers below. */
type BridgeValue = Parameters<DOMImperativeFactory[string]>[number];

export interface EarthSceneRef extends DOMImperativeFactory {
  /** 0 = sheet up, 1 = sheet down. */
  setPulled: (pulled: BridgeValue) => void;
  zoomBy: (factor: BridgeValue) => void;
}

type Props = SceneLayout & {
  ref?: Ref<EarthSceneRef>;
  minute: number;
  onReady: () => Promise<void>;
  onZoomIn: () => Promise<void>;
  dom?: DOMProps;
};

/** The live Earth and its sky. Runs in a web view on iPhone, because it needs WebGL 2. */
export default function EarthScene({
  ref,
  minute,
  barBottom,
  sheetHeight,
  peekHeight,
  onReady,
  onZoomIn,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createScene> | null>(null);

  const start = useEffectEvent((element: HTMLElement) =>
    createScene(element, {
      minute,
      layout: { barBottom, sheetHeight, peekHeight },
      onReady: () => void onReady(),
      onZoomIn: () => void onZoomIn(),
    })
  );
  useEffect(() => {
    const created = start(host.current!);
    scene.current = created;
    return () => {
      scene.current = null;
      created.destroy();
    };
  }, []);

  useEffect(() => scene.current?.setMinute(minute), [minute]);
  useEffect(
    () => scene.current?.setLayout({ barBottom, sheetHeight, peekHeight }),
    [barBottom, sheetHeight, peekHeight]
  );
  useDOMImperativeHandle(
    ref ?? null,
    () => ({
      setPulled: (pulled: BridgeValue) => scene.current?.setPulled(Number(pulled)),
      zoomBy: (factor: BridgeValue) => scene.current?.zoomBy(Number(factor)),
    }),
    []
  );

  return (
    <div
      ref={host}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        cursor: 'grab',
      }}
    />
  );
}
