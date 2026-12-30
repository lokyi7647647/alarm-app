/** Where the Earth sits above the alarm sheet. Shared by the native screen and the web view. */

export type SceneLayout = {
  /** Bottom edge of the Cancel and Save buttons. */
  barBottom: number;
  /** Height of the sheet when it is up. */
  sheetHeight: number;
  /** Height that still shows when the sheet is pulled down. */
  peekHeight: number;
};

export type Placement = { x: number; y: number; radius: number };

/** `pulled` goes from 0 (sheet up) to 1 (sheet down). `zoom` only counts when it is down. */
export function placeEarth(
  width: number,
  height: number,
  { barBottom, sheetHeight, peekHeight }: SceneLayout,
  pulled: number,
  zoom: number
): Placement {
  const sheetTop = height - sheetHeight;
  const restRadius = Math.min(width * 0.43, (sheetTop - barBottom) * 0.53 + 10);
  const restY = barBottom + 6 + restRadius;

  const openHeight = height - peekHeight - barBottom;
  const openRadius = Math.min(width * 0.465, (openHeight - 28) * 0.46) * zoom;
  const openY = barBottom + 4 + (openHeight - 4) / 2;

  return {
    x: width / 2,
    y: restY + (openY - restY) * pulled,
    radius: Math.max(20, restRadius + (openRadius - restRadius) * pulled),
  };
}
