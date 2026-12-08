export type ShippingPackage = {
  id: number;
  name: string;
  type: string;
  description: string | null;
  length: number;
  width: number;
  height: number;
  weight: number;
  size_unit: string;
  weight_unit: string;
  images: string[];
  provider?: string;
  [key: string]: unknown;
};
export type PackageDimensions = { length: number; width: number; height: number; weight: number };
