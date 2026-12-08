// Presentation presets from the supplied packaging design. Backend IDs are resolved separately.
export type PackagingPreset = {
  key: string;
  name: string;
  description: string;
  type: "box" | "envelope" | "tube";
  length: number;
  width: number;
  height?: number;
  dimensionsLabel: string;
  image: string;
};

export const packagingPresets: PackagingPreset[] = [
  { key: "envelope", name: "Document envelop", description: "Standard / Legal pages", type: "envelope", length: 24.1, width: 31.8, dimensionsLabel: "24.1 x 31.8 cm", image: "/images/packaging/document-envelope.png" },
  { key: "small", name: "Small box", description: "small documents or file folders", type: "box", length: 27.6, width: 31.1, height: 3.8, dimensionsLabel: "27.6 x 31.1 x 3.8 cm", image: "/images/packaging/small-box.png" },
  { key: "medium", name: "Medium box", description: "books or large document", type: "box", length: 29.2, width: 33, height: 6, dimensionsLabel: "29.2 x 33 x 6 cm", image: "/images/packaging/medium-box.png" },
  { key: "large", name: "Large box", description: "machine parts or print outs", type: "box", length: 31.4, width: 45.4, height: 7.6, dimensionsLabel: "31.4 x 45.4 x 7.6 cm", image: "/images/packaging/large-box.png" },
  { key: "tube", name: "Tube", description: "fabric, drawings or photographs", type: "tube", length: 96.5, width: 15.2, height: 15.2, dimensionsLabel: "96.5 x 15.2 x 15.2 cm", image: "/images/packaging/tube.png" },
  { key: "10kg", name: "10kg box", description: "Best for light everyday items", type: "box", length: 40.16, width: 32.86, height: 25.8, dimensionsLabel: "40.16 x 32.86 x 25.8 cm", image: "/images/packaging/10kg-box.png" },
  { key: "25kg", name: "25kg box", description: "Best for heavier packages", type: "box", length: 54.76, width: 42.06, height: 33.49, dimensionsLabel: "54.76 x 42.06 x 33.49 cm", image: "/images/packaging/25kg-box.png" },
];
