// jsbarcode ships no typings for its raw encoders (bin/barcodes); only what Barcode.tsx uses.
declare module 'jsbarcode/bin/barcodes' {
  type Encoded = { data: string } | { data: string }[];
  type Encoder = new (value: string, options: object) => { valid: () => boolean; encode: () => Encoded };
  const encoders: Record<string, Encoder>;
  export default encoders;
}
