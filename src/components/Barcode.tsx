import JsBarcode from 'jsbarcode/bin/barcodes';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Rect } from 'react-native-svg';

/**
 * Draws a scanned card back in its own symbology so a terminal can read it from the screen.
 * expo-camera type names → jsbarcode encoders (MIT); QR codes use react-native-qrcode-svg.
 */
/** Encoders to try, in order, for each expo-camera type. Android reports every ITF code as "itf14". */
const ENCODERS: Record<string, string[]> = {
  code128: ['CODE128'],
  code39: ['CODE39'],
  code93: ['CODE93', 'CODE93FullASCII'],
  ean13: ['EAN13'],
  ean8: ['EAN8'],
  upc_a: ['UPC', 'EAN13'],
  upc_e: ['UPCE'],
  itf14: ['ITF14', 'ITF'],
  itf: ['ITF', 'ITF14'],
  codabar: ['codabar'],
};

type Encoded = { data: string } | { data: string }[];

function tryEncode(name: string, value: string): string | null {
  try {
    const enc = new JsBarcode[name](value, {});
    if (!enc.valid()) return null;
    const out: Encoded = enc.encode();
    return Array.isArray(out) ? out.map((p) => p.data).join('') : out.data;
  } catch {
    return null;
  }
}

/**
 * Bit string for a 1D barcode in the card's own symbology. If that fails, falls back to
 * Code 128, which nearly every canteen terminal reads (`exact: false`).
 */
export function encode1D(type: string, value: string): { bits: string; exact: boolean } | null {
  for (const name of ENCODERS[type.toLowerCase()] ?? []) {
    const bits = tryEncode(name, value);
    if (bits) return { bits, exact: true };
  }
  const bits = tryEncode('CODE128', value);
  return bits ? { bits, exact: false } : null;
}

/** 2D formats we read but can't redraw. */
const TWO_D = ['pdf417', 'datamatrix', 'aztec'];

/** True if we can show this scanned code (exactly or as Code 128). */
export const canDraw = (type: string, value: string) => type.toLowerCase() === 'qr' || (!TWO_D.includes(type.toLowerCase()) && encode1D(type, value) !== null);

export function Barcode({ value, type, width, height = 120 }: { value: string; type: string; width: number; height?: number }) {
  if (type.toLowerCase() === 'qr') {
    const size = Math.min(width, 280);
    return (
      <View style={{ padding: 16, backgroundColor: '#FFFFFF', borderRadius: 12 }}>
        <QRCode value={value} size={size} />
      </View>
    );
  }
  const enc = encode1D(type, value);
  if (!enc) return null;
  const { bits } = enc;
  // quiet zone of 10 modules on each side, as scanners expect
  const quiet = 10;
  const module = Math.max(1, Math.floor(width / (bits.length + quiet * 2)));
  const w = module * (bits.length + quiet * 2);
  const rects: { x: number; w: number }[] = [];
  for (let i = 0; i < bits.length; ) {
    if (bits[i] !== '1') {
      i++;
      continue;
    }
    let j = i;
    while (j < bits.length && bits[j] === '1') j++;
    rects.push({ x: (quiet + i) * module, w: (j - i) * module });
    i = j;
  }
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 16 }}>
      <Svg width={w} height={height}>
        <Rect x={0} y={0} width={w} height={height} fill="#FFFFFF" />
        {rects.map((r) => (
          <Rect key={r.x} x={r.x} y={0} width={r.w} height={height} fill="#000000" />
        ))}
      </Svg>
    </View>
  );
}
